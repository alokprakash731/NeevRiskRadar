"""Risk Radar tools — registered with the Agent Builder tool registry.

These are the capabilities agents call (and the dashboard renders). The same
functions are exposed over MCP by `mcp_server.py`, matching Neev's pattern of
Python tools served to agents.
"""
from __future__ import annotations

from typing import Any

import sys
from pathlib import Path

_ROOT = Path(__file__).resolve().parents[1]
if str(_ROOT / "src") not in sys.path:
    sys.path.insert(0, str(_ROOT / "src"))

from agent_builder.tools import tool  # noqa: E402
from tools import _engine as E  # noqa: E402


@tool(description="List RBI circulars and guidelines currently monitored by the Risk Radar.")
def get_circulars() -> list[dict[str, Any]]:
    return E.CIRCULARS


@tool(description="List internal policies in the corpus.")
def get_policies() -> list[dict[str, Any]]:
    return E.POLICIES


@tool(description="List internal SOPs in the corpus.")
def get_sops() -> list[dict[str, Any]]:
    return E.SOPS


@tool(description="Get customer complaints, optionally filtered by a tag (e.g. 'failed-transaction', 'penal-interest', 'recovery').")
def get_complaints(tag: str = "") -> list[dict[str, Any]]:
    if not tag:
        return E.COMPLAINTS
    return [c for c in E.COMPLAINTS if tag in (c.get("tags") or [])]


@tool(description="Get operational incident and fraud reports.")
def get_incidents() -> list[dict[str, Any]]:
    return E.INCIDENTS


@tool(description="Get past audit / inspection observations (includes repeat findings).")
def get_audit_observations() -> list[dict[str, Any]]:
    return E.AUDITS


@tool(description="Get SLA/TAT breach records, optionally filtered by the related RBI circular id.")
def get_sla_breaches(ref_circular: str = "") -> dict[str, Any]:
    recs = [r for r in E.SLA_RECORDS if r["breached"]]
    if ref_circular:
        recs = [r for r in recs if r["refCircularId"] == ref_circular]
    return {"breaches": len(recs), "sample": recs[:20]}


@tool(description="Semantic search (RAG) over the internal corpus of circulars, policies, SOPs, complaints, incidents and audits. Returns cited snippets.")
def search_corpus(query: str, top_k: int = 5) -> list[dict[str, Any]]:
    return E.search_corpus(query, top_k)


@tool(description="Run the full risk detection engine. Returns explained findings: what is risky, why it violates policy, which circular/control is impacted, and the recommended action.")
def detect_risks() -> list[dict[str, Any]]:
    return E.detect_all_risks()


@tool(description="Detect gaps between RBI circulars and internal policies/SOPs (policy contradictions and outdated SOPs).")
def detect_policy_gaps() -> list[dict[str, Any]]:
    return [f for f in E.detect_all_risks() if f["category"] in {"Policy Contradiction", "Outdated SOP", "Control Gap"}]


@tool(description="Compute the bank-wide audit-readiness overview: readiness score, counts, severity/category breakdown, function readiness and branch hotspots.")
def compute_readiness() -> dict[str, Any]:
    return E.compute_overview()


@tool(description="Return the top N ranked compliance risks.")
def rank_top_risks(top_k: int = 10) -> list[dict[str, Any]]:
    return E.detect_all_risks()[:top_k]


@tool(description="Generate the CXO Risk Digest (executive summary, top risks, likely audit questions, watchlist). period = 'daily' or 'weekly'.")
def build_risk_digest(period: str = "daily") -> dict[str, Any]:
    return E.build_digest(period)


@tool(description="Answer a compliance question grounded in the internal corpus, with citations.")
def answer_compliance_question(question: str) -> dict[str, Any]:
    return E.answer_question(question)
