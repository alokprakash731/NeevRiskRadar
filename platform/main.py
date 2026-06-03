"""Entry point for the Neev Risk Radar platform.

Usage:
  python main.py serve            # run the web platform on :8000 (default)
  python main.py run "question"   # run the agent app once from the CLI
  python main.py agents           # list configured agents
"""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
for p in (ROOT, ROOT / "src"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))


def _serve() -> None:
    import uvicorn
    uvicorn.run("server:api", host="0.0.0.0", port=8000, reload=False)


def _run(query: str) -> None:
    import tools.risk_tools  # noqa: F401  (register tools)
    from agent_builder.runner import build_application
    app = build_application()
    out = app.run(query)
    print(f"\n=== Model: {out.model_info} ===")
    print(f"=== Path: {' → '.join(out.agent_path)} ===\n")
    print(out.response)
    print(f"\n[{len(out.events)} events]")


def _agents() -> None:
    from agent_builder.config import load_app_config
    cfg = load_app_config()
    print(f"Application: {cfg.app.name}  (model: {cfg.app.model})")
    for ac in cfg.agents.values():
        print(f"  • {ac.name:28s} intent={ac.intent:18s} tools={ac.tools}")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "serve"
    if cmd == "serve":
        _serve()
    elif cmd == "run":
        _run(" ".join(sys.argv[2:]) or "Give me the risk digest")
    elif cmd == "agents":
        _agents()
    else:
        print(__doc__)
