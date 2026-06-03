"""Flow orchestration — Router / Parallel / Loop / Conditional.

Matches the flow types in the Neev Agent Builder node library. A flow exposes
the same `run(user_input, trace, history)` signature as an Agent, so flows and
agents compose interchangeably.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Optional, Protocol

from .agent import Agent, AgentResult
from .observability import Trace


class Node(Protocol):
    name: str

    def run(self, user_input: str, trace: Trace, history: Optional[list[dict[str, Any]]] = None) -> AgentResult: ...


def _tokens(text: str) -> set[str]:
    return set(re.findall(r"[a-z0-9]+", text.lower()))


@dataclass
class Route:
    node: Node
    intent: str = ""
    triggers: list[str] = field(default_factory=list)


class RouterFlow:
    """Detects intent and routes to the best-matching child agent/flow."""

    def __init__(self, name: str, routes: list[Route], llm: Any = None, router_agent: Optional[Agent] = None) -> None:
        self.name = name
        self.routes = routes
        self.llm = llm
        self.router_agent = router_agent

    def _score(self, route: Route, user_input: str) -> float:
        ut = _tokens(user_input)
        score = 0.0
        for phrase in route.triggers:
            pt = _tokens(phrase)
            if pt and pt <= ut:  # all phrase tokens present
                score += 2.0 + len(pt)
            else:
                score += len(pt & ut) * 0.5
        score += len(_tokens(route.intent) & ut)
        return score

    def run(self, user_input: str, trace: Trace, history: Optional[list[dict[str, Any]]] = None) -> AgentResult:
        ranked = sorted(self.routes, key=lambda r: self._score(r, user_input), reverse=True)
        chosen = ranked[0] if ranked else None
        if chosen is None:
            return AgentResult(self.name, "No route available.")
        trace.add(
            "router",
            f"Router → {chosen.node.name}",
            intent=chosen.intent,
            candidates=[r.node.name for r in ranked[:3]],
        )
        return chosen.node.run(user_input, trace, history)


class ParallelFlow:
    """Runs all children and merges their outputs."""

    def __init__(self, name: str, children: list[Node]) -> None:
        self.name = name
        self.children = children

    def run(self, user_input: str, trace: Trace, history: Optional[list[dict[str, Any]]] = None) -> AgentResult:
        trace.add("parallel", f"Parallel: {self.name}", children=[c.name for c in self.children])
        parts: list[str] = []
        calls: list[dict[str, Any]] = []
        for child in self.children:
            res = child.run(user_input, trace, history)
            if res.content:
                parts.append(f"### {child.name}\n{res.content}")
            calls.extend(res.tool_calls)
        return AgentResult(self.name, "\n\n".join(parts), calls)


class LoopFlow:
    """Repeats a child up to `max_iters` (e.g., iterative refinement)."""

    def __init__(self, name: str, child: Node, max_iters: int = 2) -> None:
        self.name = name
        self.child = child
        self.max_iters = max_iters

    def run(self, user_input: str, trace: Trace, history: Optional[list[dict[str, Any]]] = None) -> AgentResult:
        result = AgentResult(self.name, "")
        for i in range(self.max_iters):
            trace.add("loop", f"Loop {self.name} iter {i + 1}/{self.max_iters}")
            result = self.child.run(user_input, trace, history)
        return result


class ConditionalFlow:
    """Runs `then` when any keyword matches the input, else `otherwise`."""

    def __init__(self, name: str, keywords: list[str], then: Node, otherwise: Optional[Node] = None) -> None:
        self.name = name
        self.keywords = [k.lower() for k in keywords]
        self.then = then
        self.otherwise = otherwise

    def run(self, user_input: str, trace: Trace, history: Optional[list[dict[str, Any]]] = None) -> AgentResult:
        hit = any(k in user_input.lower() for k in self.keywords)
        branch = self.then if hit or self.otherwise is None else self.otherwise
        trace.add("conditional", f"Conditional {self.name} → {branch.name}", matched=hit)
        return branch.run(user_input, trace, history)
