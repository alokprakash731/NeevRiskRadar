"""Agent runtime — system prompt + tools + LiteLLM, with a tool-calling loop."""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Optional

from .config import AgentConfig
from .guardrails import redact_output
from .llm import LLMClient
from .observability import Trace
from .tools import ToolRegistry

MAX_TOOL_ITERS = 4


@dataclass
class AgentResult:
    agent: str
    content: str
    tool_calls: list[dict[str, Any]] = field(default_factory=list)
    raw_tool_results: list[dict[str, Any]] = field(default_factory=list)


class Agent:
    def __init__(self, cfg: AgentConfig, llm: LLMClient, registry: ToolRegistry) -> None:
        self.cfg = cfg
        self.llm = llm
        self.registry = registry

    @property
    def name(self) -> str:
        return self.cfg.name

    def run(self, user_input: str, trace: Trace, history: Optional[list[dict[str, Any]]] = None) -> AgentResult:
        trace.add("agent_start", f"Agent: {self.cfg.name}", intent=self.cfg.intent)
        messages: list[dict[str, Any]] = [{"role": "system", "content": self.cfg.prompt or self.cfg.description}]
        messages.extend(history or [])
        messages.append({"role": "user", "content": user_input})

        tool_schemas = self.registry.schemas(self.cfg.tools) if self.cfg.tools else None
        tool_results: list[dict[str, Any]] = []
        called: list[dict[str, Any]] = []

        for _ in range(MAX_TOOL_ITERS):
            res = self.llm.chat(messages, tools=tool_schemas)
            if res.tool_calls:
                # assistant turn that requested the tools
                messages.append(
                    {
                        "role": "assistant",
                        "content": res.content or "",
                        "tool_calls": [
                            {
                                "id": tc.id,
                                "type": "function",
                                "function": {"name": tc.name, "arguments": json.dumps(tc.arguments)},
                            }
                            for tc in res.tool_calls
                        ],
                    }
                )
                for tc in res.tool_calls:
                    trace.add("tool_call", f"→ {tc.name}", arguments=tc.arguments)
                    out = self.registry.call(tc.name, tc.arguments)
                    tool_results.append({"tool": tc.name, "result": out})
                    called.append({"name": tc.name, "arguments": tc.arguments})
                    trace.add("tool_result", f"✓ {tc.name}", preview=_preview(out))
                    messages.append({"role": "tool", "tool_call_id": tc.id, "name": tc.name, "content": _dump(out)})
                continue
            # final answer
            content = redact_output(res.content or "")
            trace.add("agent_final", f"Agent {self.cfg.name} responded", provider=res.provider)
            return AgentResult(self.cfg.name, content, called, tool_results)

        # exhausted tool iterations -> synthesize from gathered results
        content = redact_output(self.llm.chat(messages).content or "")
        return AgentResult(self.cfg.name, content, called, tool_results)


def _dump(obj: Any) -> str:
    if isinstance(obj, str):
        return obj
    try:
        return json.dumps(obj, default=str)
    except TypeError:
        return str(obj)


def _preview(obj: Any) -> str:
    s = _dump(obj)
    return s[:200] + ("…" if len(s) > 200 else "")
