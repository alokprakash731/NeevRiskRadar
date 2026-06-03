"""Lightweight observability — the event trace shown in the chat UI."""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any


@dataclass
class Event:
    type: str  # router | agent_start | llm_call | tool_call | tool_result | guardrail | final
    label: str
    data: dict[str, Any] = field(default_factory=dict)
    ts: float = field(default_factory=time.time)

    def to_dict(self) -> dict[str, Any]:
        return {"type": self.type, "label": self.label, "data": self.data, "ts": self.ts}


@dataclass
class Trace:
    events: list[Event] = field(default_factory=list)

    def add(self, type: str, label: str, **data: Any) -> None:
        self.events.append(Event(type=type, label=label, data=data))

    def to_list(self) -> list[dict[str, Any]]:
        return [e.to_dict() for e in self.events]

    def __len__(self) -> int:
        return len(self.events)
