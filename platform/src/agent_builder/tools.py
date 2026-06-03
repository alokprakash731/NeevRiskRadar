"""Tool framework — Python functions registered as agent tools.

The same registry feeds both the in-process agent runtime and the MCP server
(`mcp_server.py`), mirroring Neev's Agent & Tools Framework.
"""
from __future__ import annotations

import inspect
from dataclasses import dataclass
from typing import Any, Callable, Optional, get_type_hints

_JSON_TYPES = {
    str: "string",
    int: "integer",
    float: "number",
    bool: "boolean",
    list: "array",
    dict: "object",
}


@dataclass
class ToolSpec:
    name: str
    description: str
    func: Callable[..., Any]
    parameters: dict[str, Any]

    def openai_schema(self) -> dict[str, Any]:
        return {
            "type": "function",
            "function": {
                "name": self.name,
                "description": self.description,
                "parameters": self.parameters,
            },
        }


class ToolRegistry:
    def __init__(self) -> None:
        self._tools: dict[str, ToolSpec] = {}

    def register(self, func: Callable[..., Any], name: str = "", description: str = "") -> ToolSpec:
        name = name or func.__name__
        description = description or (inspect.getdoc(func) or "").split("\n\n")[0].strip()
        params = _build_param_schema(func)
        spec = ToolSpec(name=name, description=description, func=func, parameters=params)
        self._tools[name] = spec
        return spec

    def get(self, name: str) -> Optional[ToolSpec]:
        return self._tools.get(name)

    def names(self) -> list[str]:
        return list(self._tools)

    def specs(self, names: Optional[list[str]] = None) -> list[ToolSpec]:
        if names is None:
            return list(self._tools.values())
        return [self._tools[n] for n in names if n in self._tools]

    def schemas(self, names: Optional[list[str]] = None) -> list[dict[str, Any]]:
        return [s.openai_schema() for s in self.specs(names)]

    def call(self, name: str, arguments: dict[str, Any]) -> Any:
        spec = self._tools.get(name)
        if not spec:
            return {"error": f"unknown tool: {name}"}
        try:
            return spec.func(**(arguments or {}))
        except TypeError as e:
            return {"error": f"bad arguments for {name}: {e}"}
        except Exception as e:  # noqa: BLE001 - surface tool failures to the agent
            return {"error": f"tool {name} failed: {e}"}


def _build_param_schema(func: Callable[..., Any]) -> dict[str, Any]:
    sig = inspect.signature(func)
    try:
        hints = get_type_hints(func)
    except Exception:  # noqa: BLE001
        hints = {}
    props: dict[str, Any] = {}
    required: list[str] = []
    for pname, p in sig.parameters.items():
        if pname in {"self", "cls"}:
            continue
        ann = hints.get(pname, str)
        origin = getattr(ann, "__origin__", ann)
        jtype = _JSON_TYPES.get(origin, "string")
        props[pname] = {"type": jtype}
        if p.default is inspect.Parameter.empty:
            required.append(pname)
    schema: dict[str, Any] = {"type": "object", "properties": props}
    if required:
        schema["required"] = required
    return schema


# Global registry + decorator (Neev pattern: tools self-register on import).
registry = ToolRegistry()


def tool(name: str = "", description: str = "") -> Callable[[Callable[..., Any]], Callable[..., Any]]:
    def deco(func: Callable[..., Any]) -> Callable[..., Any]:
        registry.register(func, name=name, description=description)
        return func

    return deco
