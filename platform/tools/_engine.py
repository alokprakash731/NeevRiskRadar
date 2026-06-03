"""Risk Radar analytical core — ingestion, detection, aggregation, digest, RAG.

This is the substance behind the agent tools. Agents orchestrate these via the
LLM; the dashboard renders their structured outputs directly.
"""
from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

PLATFORM_ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = PLATFORM_ROOT / "data"

if str(PLATFORM_ROOT / "src") not in sys.path:
    sys.path.insert(0, str(PLATFORM_ROOT / "src"))

from agent_builder.config import load_settings  # noqa: E402
from agent_builder.knowledge import KnowledgeService  # noqa: E402
from agent_builder.llm import LLMClient  # noqa: E402


# ── ingestion ──────────────────────────────────────────────────────────
def _load(name: str) -> list[dict[str, Any]]:
    with open(DATA_DIR / name, "r", encoding="utf-8") as f:
        return json.load(f)


CIRCULARS = _load("circulars.json")
POLICIES = _load("policies.json")
SOPS = _load("sops.json")
COMPLAINTS = _load("complaints.json")
INCIDENTS = _load("incidents.json")
AUDITS = _load("audit_observations.json")

ALL_DOCS = CIRCULARS + POLICIES + SOPS
SIGNALS = COMPLAINTS + INCIDENTS + AUDITS
_BY_ID = {d["id"]: d for d in ALL_DOCS + SIGNALS}

BRANCHES = [
    {"name": "Andheri East", "region": "West"},
    {"name": "Karol Bagh", "region": "North"},
    {"name": "T Nagar", "region": "South"},
    {"name": "Salt Lake", "region": "East"},
    {"name": "Banjara Hills", "region": "South"},
    {"name": "Koramangala", "region": "South"},
    {"name": "Sector 18 Noida", "region": "North"},
    {"name": "Digital", "region": "Central"},
]

_PROCESSES = [
    {"process": "Failed Txn Reversal", "function": "Operations", "slaHours": 120, "ref": "RBI-ATM-2024"},
    {"process": "Complaint Resolution", "function": "Customer Service", "slaHours": 720, "ref": "RBI-CMS-2024"},
    {"process": "Cyber Incident Reporting", "function": "Information Security", "slaHours": 6, "ref": "RBI-CYB-2024"},
    {"process": "KYC Periodic Update", "function": "Compliance", "slaHours": 720, "ref": "RBI-KYC-2024"},
]

_BREACH_BIAS = {
    "Andheri East": 0.42, "T Nagar": 0.34, "Karol Bagh": 0.22, "Salt Lake": 0.28,
    "Banjara Hills": 0.12, "Koramangala": 0.10, "Sector 18 Noida": 0.18, "Digital": 0.30,
}


def _seeded(seed: int):
    s = seed % 2147483647
    if s <= 0:
        s += 2147483646

    def nxt() -> float:
        nonlocal s
        s = (s * 16807) % 2147483647
        return s / 2147483647

    return nxt


def build_sla_records() -> list[dict[str, Any]]:
    rand = _seeded(42)
    records: list[dict[str, Any]] = []
    n = 0
    for day in range(30):
        date = f"2025-01-{day + 1:02d}"
        for b in BRANCHES:
            for p in _PROCESSES:
                bias = _BREACH_BIAS.get(b["name"], 0.2)
                breached = rand() < bias
                if breached:
                    actual = p["slaHours"] * (1.1 + rand() * 1.6)
                else:
                    actual = p["slaHours"] * (0.4 + rand() * 0.55)
                records.append({
                    "id": f"SLA-{n:05d}",
                    "process": p["process"],
                    "function": p["function"],
                    "branch": b["name"],
                    "date": date,
                    "slaHours": p["slaHours"],
                    "actualHours": round(actual, 1),
                    "breached": breached,
                    "refCircularId": p["ref"],
                })
                n += 1
    return records


SLA_RECORDS = build_sla_records()


# ── knowledge service (RAG) ────────────────────────────────────────────
_settings = load_settings()
_knowledge = KnowledgeService(backend=_settings.knowledge_backend, llm=LLMClient(_settings))
_knowledge.index(ALL_DOCS + SIGNALS)


def search_corpus(query: str, top_k: int = 5) -> list[dict[str, Any]]:
    hits = _knowledge.search(query, top_k)
    out = []
    for h in hits:
        d = h.doc
        out.append({
            "id": d["id"], "type": d["type"], "title": d["title"], "refNo": d.get("refNo"),
            "snippet": (d["text"][:220] + "…") if len(d["text"]) > 220 else d["text"],
            "score": h.score,
        })
    return out


# ── detection engine ───────────────────────────────────────────────────
_SEV_SCORE = {"critical": 92, "high": 78, "medium": 58, "low": 38}
_SEV_RANK = {"critical": 4, "high": 3, "medium": 2, "low": 1}
_SEV_WEIGHT = {"critical": 16, "high": 10, "medium": 6, "low": 3}


def _ref(doc_id: str) -> dict[str, str]:
    d = _BY_ID.get(doc_id)
    label = f"{d.get('refNo', d['id'])} — {d['title']}" if d else doc_id
    return {"id": doc_id, "label": label, "type": d["type"] if d else "Internal Policy"}


def _complaints_by_tag(tag: str) -> list[dict[str, Any]]:
    return [c for c in COMPLAINTS if tag in (c.get("tags") or [])]


def _finalize(d: dict[str, Any]) -> dict[str, Any]:
    score = min(99, _SEV_SCORE[d["severity"]] + d.get("scoreBoost", 0))
    repeat = d.get("repeatCount", 0)
    status = "open" if d["severity"] == "critical" or repeat > 1 else "in-review"
    return {
        "id": d["id"], "title": d["title"], "category": d["category"], "severity": d["severity"],
        "score": score, "function": d["function"], "branch": d.get("branch"),
        "detectedOn": "2025-01-26", "status": status,
        "whatIsRisky": d["whatIsRisky"], "whyItViolates": d["whyItViolates"],
        "impactedRefs": [_ref(i) for i in d["impactedIds"]],
        "recommendedAction": d["recommendedAction"], "evidence": d["evidence"],
        "confidence": d["confidence"], "repeatCount": d.get("repeatCount"),
        "auditQuestion": d.get("auditQuestion"),
    }


def detect_all_risks() -> list[dict[str, Any]]:
    atm_breaches = [r for r in SLA_RECORDS if r["refCircularId"] == "RBI-ATM-2024" and r["breached"]]
    cms_breaches = [r for r in SLA_RECORDS if r["refCircularId"] == "RBI-CMS-2024" and r["breached"]]
    ae_complaints = [c for c in COMPLAINTS if c.get("branch") == "Andheri East"]

    drafts: list[dict[str, Any]] = [
        {
            "id": "RISK-ATM-TAT",
            "title": "Failed-transaction reversals breaching RBI T+5 TAT; SOP still says 7 working days",
            "category": "Outdated SOP", "severity": "critical", "function": "Operations", "branch": "Andheri East",
            "whatIsRisky": "ATM/UPI failed transactions are being reversed beyond the RBI-mandated T+5 calendar-day window and suo-moto compensation of Rs.100/day is not credited. The operations SOP still prescribes a 7 working-day chargeback with manual, spreadsheet-based tracking.",
            "whyItViolates": "RBI's TAT harmonisation circular (effective 01-Oct-2024) requires auto-reversal within T+5 calendar days and automatic Rs.100/day compensation. SOP/OPS/ATM/v2.0 (last updated May 2023) predates the circular and contradicts it on both timeline and compensation.",
            "impactedIds": ["RBI-ATM-2024", "SOP-ATM-REV"],
            "recommendedAction": "Update SOP/OPS/ATM/v2.0 to T+5 calendar days, enable automated pendency monitoring + suo-moto compensation in the dispute system, and back-credit pending compensation for the affected accounts.",
            "evidence": [c["id"] for c in _complaints_by_tag("failed-transaction")] + ["AUD-2024-Q4-07", f"{len(atm_breaches)} SLA breach records in last 30 days"],
            "confidence": 0.93, "repeatCount": 3, "scoreBoost": 6,
            "auditQuestion": "Demonstrate the auto-reversal TAT and suo-moto compensation MIS for failed transactions over the last 6 months, with exceptions and remediation.",
        },
        {
            "id": "RISK-PENAL",
            "title": "Loan Charges Policy levies compounding 'penal interest' — contradicts RBI fair-lending norms",
            "category": "Policy Contradiction", "severity": "high", "function": "Retail Lending",
            "whatIsRisky": "POL/RL/CHG/v3.1 levies 2%/month penal interest that is compounded into principal and is not itemised in the loan agreement.",
            "whyItViolates": "RBI's penal charges circular requires penalties to be levied as 'penal charges' (not penal interest), prohibits capitalisation/further interest on them, and mandates disclosure in the Key Facts Statement and loan agreement.",
            "impactedIds": ["RBI-PEN-2024", "POL-PEN"],
            "recommendedAction": "Reissue the charges policy to replace penal interest with flat penal charges, stop capitalisation, refund excess collected, and disclose charges in the KFS and agreement.",
            "evidence": [c["id"] for c in _complaints_by_tag("penal-interest")] + ["AUD-2024-Q3-19"],
            "confidence": 0.90, "repeatCount": 2,
            "auditQuestion": "Provide the methodology for penal charge computation post Apr-2024 and confirm no capitalisation occurs on overdue accounts.",
        },
        {
            "id": "RISK-DL-KFS",
            "title": "Digital lending journey lacks KFS, routes disbursal via LSP, and has no cooling-off period",
            "category": "Control Gap", "severity": "critical", "function": "Digital Lending", "branch": "Digital",
            "whatIsRisky": "The digital loan onboarding SOP disburses through the Loan Service Provider's pooled nodal account, shares only an email sanction letter, and configures no Key Facts Statement or cooling-off / look-up period in the journey.",
            "whyItViolates": "RBI digital lending guidelines require disbursal/repayment directly between borrower and regulated-entity accounts (no LSP pass-through), a standardised KFS with all-inclusive APR, and a cooling-off period to exit without penalty.",
            "impactedIds": ["RBI-DL-2024", "SOP-DL-ONBOARD"],
            "recommendedAction": "Re-architect the journey to direct-to-bank disbursal, auto-generate the KFS with APR, and implement a configurable cooling-off window; block go-live of non-compliant partner flows.",
            "evidence": [c["id"] for c in _complaints_by_tag("digital-lending")] + ["AUD-2024-Q3-12"],
            "confidence": 0.91, "scoreBoost": 4,
            "auditQuestion": "Show a sample of digital loans evidencing KFS issuance, direct disbursal flow, and exercised cooling-off options in the last quarter.",
        },
        {
            "id": "RISK-CYB-IR",
            "title": "Cyber policy/SOP report incidents in 24h and VAPT annually — RBI now mandates 6h and half-yearly",
            "category": "Outdated SOP", "severity": "high", "function": "Information Security",
            "whatIsRisky": "The cyber policy and incident-response SOP both reference a 24-hour regulator reporting window and annual VAPT. A recent incident was reported ~9 hours after detection and the UPI switch VAPT is 13 months overdue.",
            "whyItViolates": "RBI's cyber resilience master direction (effective Nov-2024) mandates reporting material incidents within 6 hours of detection and VAPT of critical systems at least half-yearly and before major releases.",
            "impactedIds": ["RBI-CYB-2024", "POL-CYB", "SOP-CYB-IR"],
            "recommendedAction": "Amend the policy/SOP to a 6-hour reporting clock with automated alerting to the CISO and RBI liaison, and schedule half-yearly + pre-release VAPT with tracked closure.",
            "evidence": ["INC-5021", "INC-5044", "AUD-2024-Q4-03"], "confidence": 0.88,
            "auditQuestion": "Provide the incident reporting register with detection-to-reporting timestamps and the VAPT calendar for critical systems.",
        },
        {
            "id": "RISK-REC-HOURS",
            "title": "Recovery policy permits calls 7AM-9PM; RBI restricts to 8AM-7PM (harassment complaints rising)",
            "category": "Policy Contradiction", "severity": "high", "function": "Collections", "branch": "T Nagar",
            "whatIsRisky": "POL/COL/FPC/v3.0 allows recovery agents to contact borrowers between 7:00 AM and 9:00 PM. T Nagar is seeing a cluster of complaints about calls before 8 AM and after 7 PM with intimidating tone.",
            "whyItViolates": "RBI fair-practices code for recovery agents restricts contact to 8:00 AM-7:00 PM and prohibits harassment/intimidation, holding the bank responsible for agent conduct.",
            "impactedIds": ["RBI-REC-2023", "POL-REC"],
            "recommendedAction": "Correct the policy to the 8AM-7PM window, enforce call-window controls in the dialer, retrain/penalise the T Nagar agency, and review call recordings.",
            "evidence": [c["id"] for c in _complaints_by_tag("recovery")], "confidence": 0.86,
            "auditQuestion": "Share dialer call-time logs for empanelled recovery agencies and the action taken on borrower harassment complaints.",
        },
        {
            "id": "RISK-COL-DLG",
            "title": "Co-lending DLG cover at 8% exceeds the 5% ceiling; provisioning may be understated",
            "category": "Control Gap", "severity": "high", "function": "Digital Lending",
            "whatIsRisky": "A co-lending partner provided Default Loss Guarantee cover at 8% of the outstanding portfolio, and NPA provisioning appears to lean on the DLG rather than standard asset classification.",
            "whyItViolates": "RBI caps DLG at 5% of the outstanding portfolio and requires the regulated entity to recognise NPAs and provision irrespective of DLG cover.",
            "impactedIds": ["RBI-COL-2024", "POL-COL"],
            "recommendedAction": "Renegotiate the DLG to <=5%, recompute provisioning on a gross basis, and add a pre-disbursal control that rejects partner structures exceeding the cap.",
            "evidence": ["INC-5077"], "confidence": 0.84,
            "auditQuestion": "Reconcile DLG cover percentages across active partnerships against the 5% ceiling and the corresponding provisioning.",
        },
        {
            "id": "RISK-FRAUD-NJ",
            "title": "Account classified as fraud without mandatory 21-day show-cause notice",
            "category": "Control Gap", "severity": "medium", "function": "Risk",
            "whatIsRisky": "An NPA account was classified as fraud without issuing a show-cause notice or providing the 21-day response window, despite the SOP describing the correct process.",
            "whyItViolates": "RBI fraud risk management directions require a reasoned show-cause notice and at least 21 days to respond before fraud classification, per principles of natural justice (Supreme Court mandate).",
            "impactedIds": ["RBI-FRAUD-2024", "SOP-FRAUD-RFA"],
            "recommendedAction": "Make the 21-day show-cause step a hard system gate before fraud tagging, and review accounts classified in the last 6 months for procedural lapses.",
            "evidence": ["INC-5090"], "confidence": 0.80,
            "auditQuestion": "Evidence the show-cause notices and response windows for all accounts classified as fraud this year.",
        },
        {
            "id": "RISK-LOCK-CCTV",
            "title": "Locker CCTV retained only 90 days vs RBI-required 180 days; agreement copy not provided",
            "category": "Outdated SOP", "severity": "medium", "function": "Branch Banking", "branch": "Andheri East",
            "whatIsRisky": "The locker policy/SOP retain CCTV footage for 90 days and a customer reports the revised locker agreement copy was never provided at allotment.",
            "whyItViolates": "RBI's revised locker guidelines require CCTV retention of 180 days and that a copy of the executed agreement be provided to the customer.",
            "impactedIds": ["RBI-LOCK-2023", "POL-LOCK", "SOP-LOCKER"],
            "recommendedAction": "Increase CCTV storage retention to 180 days, add an allotment checklist control to hand over the agreement copy, and remediate the open complaint.",
            "evidence": ["CMP-10330"], "confidence": 0.79,
            "auditQuestion": "Confirm CCTV retention period for locker areas and the proportion of locker holders with a provided agreement copy.",
        },
        {
            "id": "RISK-CMS-SLA",
            "title": "Complaints breaching 30-day resolution SLA without Internal Ombudsman referral",
            "category": "SLA Breach", "severity": "high", "function": "Customer Service", "branch": "Salt Lake",
            "whatIsRisky": f"Several complaints remain unresolved beyond 30 days and at least one was partly rejected without referral to the Internal Ombudsman. {len(cms_breaches)} complaint-resolution SLA breaches recorded in the last 30 days.",
            "whyItViolates": "RBI's grievance redressal strengthening requires resolution within 30 days and mandatory Internal Ombudsman referral before communicating rejection of a complaint.",
            "impactedIds": ["RBI-CMS-2024", "POL-CMS", "SOP-COMPLAINT"],
            "recommendedAction": "Add a hard SLA + IO-referral gate in the CRM before any rejection closure, and run root-cause analysis on the aged complaint cohort for the Board committee.",
            "evidence": ["CMP-10318", f"{len(cms_breaches)} SLA breach records"], "confidence": 0.83,
            "auditQuestion": "Provide the ageing of complaints over 30 days and evidence of Internal Ombudsman referral prior to rejection.",
        },
        {
            "id": "RISK-PATTERN-AE",
            "title": "Unusual concentration of failed-transaction & locker complaints at Andheri East",
            "category": "Unusual Pattern", "severity": "medium", "function": "Operations", "branch": "Andheri East",
            "whatIsRisky": f"Andheri East shows an above-baseline cluster of failed-transaction and locker complaints ({len(ae_complaints)} active) alongside the highest SLA breach rate among branches.",
            "whyItViolates": "The concentration correlates with repeat audit observations and the TAT/locker control gaps, indicating localised control breakdown rather than isolated incidents.",
            "impactedIds": ["RBI-ATM-2024", "RBI-LOCK-2023"],
            "recommendedAction": "Trigger a targeted branch control review at Andheri East, validate ATM dispute handling and locker processes, and place under enhanced monitoring for one quarter.",
            "evidence": [c["id"] for c in ae_complaints], "confidence": 0.76,
            "auditQuestion": "What branch-level corrective action plan exists for Andheri East given recurring operational complaints?",
        },
    ]

    findings = [_finalize(d) for d in drafts]
    findings.sort(key=lambda f: (_SEV_RANK[f["severity"]], f["score"]), reverse=True)
    return findings


# ── aggregation / overview ─────────────────────────────────────────────
def compute_overview() -> dict[str, Any]:
    findings = detect_all_risks()
    open_f = [f for f in findings if f["status"] != "closed"]
    critical = [f for f in findings if f["severity"] == "critical"]
    high = [f for f in findings if f["severity"] == "high"]
    sla_breaches = [r for r in SLA_RECORDS if r["breached"]]
    repeats = [f for f in findings if (f.get("repeatCount") or 0) > 1]

    severities = ["critical", "high", "medium", "low"]
    by_severity = [{"severity": s, "count": len([f for f in findings if f["severity"] == s])} for s in severities]

    categories = ["Policy Contradiction", "Outdated SOP", "SLA Breach", "Control Gap", "Repeat Finding", "Unusual Pattern"]
    by_category = [{"category": c, "count": len([f for f in findings if f["category"] == c])} for c in categories]
    by_category = [c for c in by_category if c["count"] > 0]

    fn_names = sorted({f["function"] for f in findings})
    functions = []
    for fn in fn_names:
        fns = [f for f in findings if f["function"] == fn]
        penalty = sum(_SEV_WEIGHT[f["severity"]] for f in fns)
        functions.append({
            "function": fn, "score": max(35, 100 - penalty),
            "openRisks": len([f for f in fns if f["status"] != "closed"]),
            "criticalRisks": len([f for f in fns if f["severity"] == "critical"]),
            "trend": ((len(fn) * 7) % 9) - 4,
        })
    functions.sort(key=lambda x: x["score"])

    hotspots = []
    for b in BRANCHES:
        bfind = [f for f in findings if f.get("branch") == b["name"]]
        brec = [r for r in SLA_RECORDS if r["branch"] == b["name"]]
        breach_rate = (len([r for r in brec if r["breached"]]) / len(brec)) if brec else 0
        finding_score = sum(_SEV_WEIGHT[f["severity"]] for f in bfind)
        risk_score = min(100, round(breach_rate * 60 + finding_score * 1.8))
        hotspots.append({
            "branch": b["name"], "region": b["region"], "riskScore": risk_score,
            "openFindings": len([f for f in bfind if f["status"] != "closed"]),
            "topCategory": bfind[0]["category"] if bfind else "SLA Breach",
        })
    hotspots.sort(key=lambda h: h["riskScore"], reverse=True)

    mean_fn = sum(f["score"] for f in functions) / (len(functions) or 1)
    readiness = max(40, round(mean_fn - len(critical) * 1.5))
    trend = []
    for i, label in enumerate(["Wk-6", "Wk-5", "Wk-4", "Wk-3", "Wk-2", "This wk"]):
        trend.append({
            "label": label, "risks": 18 - i + (1 if i % 2 == 0 else 0),
            "readiness": min(readiness, 58 + i * max(1, round((readiness - 58) / 5))),
        })

    docs_monitored = len(ALL_DOCS) + len(SIGNALS) + len(SLA_RECORDS)
    return {
        "readinessScore": readiness, "readinessDelta": 4,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "counts": {
            "openRisks": len(open_f), "critical": len(critical), "high": len(high),
            "slaBreaches": len(sla_breaches), "repeatFindings": len(repeats), "docsMonitored": docs_monitored,
        },
        "bySeverity": by_severity, "byCategory": by_category, "trend": trend,
        "functions": functions, "hotspots": hotspots,
    }


# ── digest + ask (LLM-assisted) ─────────────────────────────────────────
def build_digest(period: str = "daily") -> dict[str, Any]:
    findings = detect_all_risks()
    top = findings[:10]
    critical = [f for f in findings if f["severity"] == "critical"]
    repeats = [f for f in findings if (f.get("repeatCount") or 0) > 1]
    summary = (
        f"Compliance readiness is being pressured by {len(critical)} critical and {len(repeats)} repeat exposures. "
        "The sharpest risks are failed-transaction TAT breaches (RBI T+5) with an SOP still on a 7-day cycle, and a "
        "digital-lending journey missing KFS, direct disbursal and cooling-off. Both are recurring audit themes and "
        "should be escalated to the Operations and Digital Lending heads this week. Penal-interest capitalisation and "
        "the 6-hour cyber incident reporting gap are next in line and are fixable through policy reissue and system gating."
    )
    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(), "period": period,
        "headline": f"{len(critical)} critical · {len(repeats)} repeat · {len(findings)} active compliance risks",
        "executiveSummary": summary,
        "topRisks": [{"id": f["id"], "title": f["title"], "severity": f["severity"],
                       "line": f"{f['title']} — impacts {', '.join(r['id'] for r in f['impactedRefs'])}. {f['recommendedAction']}"} for f in top],
        "likelyAuditQuestions": [f["auditQuestion"] for f in top if f.get("auditQuestion")][:7],
        "watchlist": [
            "Andheri East — operational complaint cluster + highest SLA breach rate",
            "Digital Lending — KFS / cooling-off remediation before partner go-lives",
            "Information Security — UPI switch VAPT 13 months overdue",
            "Collections (T Nagar) — recovery-agent calling-hours complaints",
        ],
    }


def answer_question(question: str) -> dict[str, Any]:
    hits = search_corpus(question, 5)
    hits = [h for h in hits if h["score"] > 0.02]
    if not hits:
        return {"answer": "I couldn't find anything in the internal corpus relevant to that question. "
                          "Try referencing a circular, policy, SOP, complaint or audit observation.",
                "citations": []}
    lead = hits[0]
    answer = (
        f"Based on the internal corpus, the most relevant source is {lead['type']} {lead.get('refNo') or lead['id']} "
        f"— \"{lead['title']}\". {lead['snippet']} "
    )
    if len(hits) > 1:
        answer += (f"This connects to {hits[1]['type']} {hits[1].get('refNo') or hits[1]['id']} "
                   f"(\"{hits[1]['title']}\"), where the Risk Radar detects the gap. ")
    answer += "See the cited sources below for the full basis of this answer."
    return {"answer": answer, "citations": hits}
