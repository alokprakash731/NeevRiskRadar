"""MCP server — exposes Risk Radar tools over MCP (SSE), like Neev's mcp_server.py.

Run:  python mcp_server.py   (requires Python >=3.10 + `pip install -r requirements-mcp.txt`)

OPTIONAL component. The core demo serves tools in-process via the Agent Builder
registry, so this is only needed to prove the same tools are MCP-served. The MCP
Python SDK needs Python >=3.10, so this won't run on the 3.9 bank laptop — that's
fine, nothing else depends on it.
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
for p in (ROOT, ROOT / "src"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

try:
    from mcp.server.fastmcp import FastMCP  # noqa: E402
except ImportError:
    sys.exit(
        "The 'mcp' package is not installed (it requires Python >=3.10).\n"
        "This MCP server is OPTIONAL — the main demo runs without it via:\n"
        "    python main.py serve\n"
        "To enable it on a Python 3.10+ machine:\n"
        "    pip install -r requirements-mcp.txt"
    )

import tools.risk_tools  # noqa: E402,F401  (registers @tool functions)
from agent_builder.tools import registry  # noqa: E402

mcp = FastMCP("risk-radar-mcp-service")

# Re-expose every registered Agent Builder tool as an MCP tool.
for spec in registry.specs():
    mcp.add_tool(spec.func, name=spec.name, description=spec.description)


if __name__ == "__main__":
    print(f"[mcp] serving {len(registry.names())} Risk Radar tools over MCP/SSE")
    mcp.run(transport="sse")
