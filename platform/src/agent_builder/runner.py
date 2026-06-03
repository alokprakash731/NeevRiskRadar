"""Build an executable Application from the YAML flow + agents + tools."""
from __future__ import annotations

import importlib
from dataclasses import dataclass
from typing import Any, Optional

from .agent import Agent, AgentResult
from .config import PlatformConfig, load_app_config
from .flows import ConditionalFlow, LoopFlow, ParallelFlow, Route, RouterFlow
from .guardrails import check_input
from .knowledge import KnowledgeService
from .llm import LLMClient
from .observability import Trace
from .tools import registry as global_registry


@dataclass
class RunOutput:
    response: str
    events: list[dict[str, Any]]
    agent_path: list[str]
    model_info: str


def _import_tool_modules(cfg: PlatformConfig) -> None:
    """Import modules declared in tools_config.yaml so @tool fns self-register."""
    for mod in cfg.tools.get("modules", []) or []:
        try:
            importlib.import_module(mod)
        except Exception as e:  # noqa: BLE001
            print(f"[agent_builder] warning: could not import tool module {mod}: {e}")


class Application:
    def __init__(self, cfg: PlatformConfig, llm: LLMClient) -> None:
        self.cfg = cfg
        self.llm = llm
        _import_tool_modules(cfg)
        self.agents: dict[str, Agent] = {
            name: Agent(ac, llm, global_registry) for name, ac in cfg.agents.items()
        }
        self.root = self._build(cfg.app.flow)

    # ---- graph building -------------------------------------------------
    def _build(self, node: dict[str, Any]):
        ntype = (node.get("type") or "router").lower()
        if ntype == "agent" or "agent" in node:
            return self.agents[node["agent"]]
        if ntype == "router":
            routes = [self._route(r) for r in node.get("routes", [])]
            return RouterFlow(node.get("name", "router"), routes, llm=self.llm)
        if ntype == "parallel":
            children = [self._child(c) for c in node.get("children", [])]
            return ParallelFlow(node.get("name", "parallel"), children)
        if ntype == "loop":
            return LoopFlow(node.get("name", "loop"), self._child(node["child"]), int(node.get("max_iters", 2)))
        if ntype == "conditional":
            return ConditionalFlow(
                node.get("name", "conditional"),
                node.get("keywords", []),
                self._child(node["then"]),
                self._child(node["otherwise"]) if node.get("otherwise") else None,
            )
        raise ValueError(f"unknown flow node type: {ntype}")

    def _child(self, c: dict[str, Any]):
        if "agent" in c:
            return self.agents[c["agent"]]
        return self._build(c)

    def _route(self, r: dict[str, Any]) -> Route:
        node = self._child(r)
        if "agent" in r:
            ac = self.cfg.agents[r["agent"]]
            return Route(node=node, intent=ac.intent or ac.name, triggers=r.get("triggers", ac.trigger_phrases))
        return Route(node=node, intent=r.get("intent", node.name), triggers=r.get("triggers", []))

    # ---- execution ------------------------------------------------------
    def run(self, user_input: str) -> RunOutput:
        trace = Trace()
        ok, msg = check_input(user_input)
        if not ok:
            trace.add("guardrail", "Input blocked")
            return RunOutput(msg, trace.to_list(), [], self.llm.info())
        trace.add("input", "User query received", text=user_input)
        result: AgentResult = self.root.run(user_input, trace)
        trace.add("final", "Final response", agent=result.agent)
        path = [e["label"] for e in trace.to_list() if e["type"] in {"router", "agent_start", "parallel"}]
        return RunOutput(result.content, trace.to_list(), path, self.llm.info())


def build_application(config_path: Optional[str] = None) -> Application:
    cfg = load_app_config()
    if config_path:
        cfg.settings.config_path = config_path
        cfg = load_app_config(cfg.settings)
    llm = LLMClient(cfg.settings)
    return Application(cfg, llm)
