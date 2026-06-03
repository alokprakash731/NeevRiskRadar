"""MCP server — exposes Risk Radar tools over MCP (SSE), like Neev's mcp_server.py.

Run:  python mcp_server.py
The Agent Builder can consume these tools over MCP; the in-process registry is
the default path for the demo, this proves the same tools are MCP-served.
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
for p in (ROOT, ROOT / "src"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from mcp.server.fastmcp import FastMCP  # noqa: E402

import tools.risk_tools  # noqa: E402,F401  (registers @tool functions)
from agent_builder.tools import registry  # noqa: E402

mcp = FastMCP("risk-radar-mcp-service")

# Re-expose every registered Agent Builder tool as an MCP tool.
for spec in registry.specs():
    mcp.add_tool(spec.func, name=spec.name, description=spec.description)


if __name__ == "__main__":
    print(f"[mcp] serving {len(registry.names())} Risk Radar tools over MCP/SSE")
    mcp.run(transport="sse")
