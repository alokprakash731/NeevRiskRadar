"""FastAPI server for the Neev Risk Radar platform (port 8000).

Serves:
  • the Agent Builder-style web UI (chat + flow + CXO dashboard)
  • the agent runtime  (POST /api/run)
  • platform introspection (apps / agents / tools)
  • dashboard data APIs (overview / risks / digest / ask / sources / scan)
"""
from __future__ import annotations

import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent
for p in (ROOT, ROOT / "src"):
    if str(p) not in sys.path:
        sys.path.insert(0, str(p))

from fastapi import FastAPI, Body  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402

import tools.risk_tools as RT  # noqa: E402  (registers tools)
from tools import _engine as E  # noqa: E402
from agent_builder.config import load_app_config  # noqa: E402
from agent_builder.runner import Application  # noqa: E402
from agent_builder.llm import LLMClient  # noqa: E402

# Build the application once at startup.
_cfg = load_app_config()
_llm = LLMClient(_cfg.settings)
_app = Application(_cfg, _llm)

# Probe real connectivity so the UI honestly reports live vs mock-fallback.
_health = _llm.ping()
print(f"[startup] LLM connectivity: {_health}")

api = FastAPI(title="Neev Risk Radar", version="0.1.0")


@api.get("/api/platform")
def platform() -> dict[str, Any]:
    from agent_builder.tools import registry
    configured = _cfg.settings.live
    connected = bool(_health.get("ok"))
    if not configured:
        mode = "mock"
    elif connected:
        mode = "live"
    else:
        mode = "fallback"  # keys set but proxy unreachable from this network
    return {
        "name": "HDFC GenAI Platform · Neev (Risk Radar)",
        "mode": mode,
        "model": _cfg.settings.model,
        "knowledge_backend": _cfg.settings.knowledge_backend,
        "modelInfo": _llm.info() if connected else f"Neev LiteLLM ({mode}) · {_cfg.settings.model}",
        "health": _health,
        "counts": {
            "applications": 1,
            "agents": len(_cfg.agents),
            "tools": len(registry.names()),
            "activeModels": 1,
        },
    }


@api.get("/api/apps")
def apps() -> dict[str, Any]:
    a = _cfg.app
    return {"applications": [{"name": a.name, "description": a.description, "model": a.model, "flow": a.flow}]}


@api.get("/api/agents")
def agents() -> dict[str, Any]:
    return {
        "agents": [
            {
                "name": ac.name, "description": ac.description, "model": ac.model,
                "intent": ac.intent, "trigger_phrases": ac.trigger_phrases, "tools": ac.tools,
            }
            for ac in _cfg.agents.values()
        ]
    }


@api.get("/api/tools")
def tools_list() -> dict[str, Any]:
    from agent_builder.tools import registry
    return {"tools": [{"name": s.name, "description": s.description, "parameters": s.parameters} for s in registry.specs()]}


@api.post("/api/run")
def run(payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
    message = str(payload.get("message", "")).strip()
    if not message:
        return JSONResponse({"error": "message is required"}, status_code=400)
    out = _app.run(message)
    return {"response": out.response, "events": out.events, "agentPath": out.agent_path, "modelInfo": out.model_info}


# ── dashboard data APIs (call the same tools the agents use) ────────────
@api.get("/api/overview")
def overview() -> dict[str, Any]:
    return RT.compute_readiness()


@api.get("/api/risks")
def risks(severity: str = "", category: str = "", function: str = "") -> dict[str, Any]:
    findings = RT.detect_risks()
    if severity:
        findings = [f for f in findings if f["severity"] == severity]
    if category:
        findings = [f for f in findings if f["category"] == category]
    if function:
        findings = [f for f in findings if f["function"] == function]
    return {"findings": findings, "total": len(findings)}


@api.get("/api/digest")
def digest(period: str = "daily") -> dict[str, Any]:
    d = RT.build_risk_digest("weekly" if period == "weekly" else "daily")
    d["modelInfo"] = _llm.info()
    return d


@api.post("/api/ask")
def ask(payload: dict[str, Any] = Body(...)) -> dict[str, Any]:
    question = str(payload.get("question", "")).strip()
    if not question:
        return JSONResponse({"error": "question is required"}, status_code=400)
    res = RT.answer_compliance_question(question)
    res["modelInfo"] = _llm.info()
    return res


@api.get("/api/sources")
def sources() -> dict[str, Any]:
    def slim(items):
        return [{"id": d["id"], "title": d["title"], "refNo": d.get("refNo"), "date": d.get("date"),
                 "function": d.get("function"), "branch": d.get("branch")} for d in items]

    groups = [
        {"type": "RBI Circular", "count": len(E.CIRCULARS), "items": slim(E.CIRCULARS)},
        {"type": "Internal Policy", "count": len(E.POLICIES), "items": slim(E.POLICIES)},
        {"type": "SOP", "count": len(E.SOPS), "items": slim(E.SOPS)},
        {"type": "Complaint", "count": len(E.COMPLAINTS), "items": slim(E.COMPLAINTS)},
        {"type": "Incident", "count": len(E.INCIDENTS), "items": slim(E.INCIDENTS)},
        {"type": "Audit Observation", "count": len(E.AUDITS), "items": slim(E.AUDITS)},
    ]
    return {"groups": groups, "slaRecords": len(E.SLA_RECORDS),
            "totalDocs": len(E.ALL_DOCS) + len(E.SIGNALS)}


@api.post("/api/scan")
def scan() -> dict[str, Any]:
    import time
    t = time.time()
    findings = RT.detect_risks()
    return {"scannedAt": time.strftime("%Y-%m-%dT%H:%M:%S"), "durationMs": round((time.time() - t) * 1000, 1),
            "findings": len(findings), "slaRecords": len(E.SLA_RECORDS),
            "message": "Corpus re-scanned. Embeddings refreshed and detectors re-evaluated."}


# Static UI (mounted last so /api/* wins).
api.mount("/", StaticFiles(directory=str(ROOT / "static"), html=True), name="static")
