# RBI & Audit Risk Radar — on Neev

> **Problem Statement 8 (BYOP)** · HDFC Bank **Neev** Hackathon

An always-on, AI-powered **compliance sentinel** that continuously connects RBI
circulars, internal policies/SOPs, complaints, incidents, SLA logs and audit
observations — and surfaces regulatory & audit risk **before** an inspection does.

It is built **Neev-native**: a faithful, runnable clone of the
`genai-platform-agent-sdk` Agent Builder pattern (YAML apps/agents, Markdown
prompts, Python tools over MCP, a LiteLLM proxy, and a Knowledge Service for RAG).

## ▶ Primary deliverable — `platform/` (Neev-native)

```bash
cd platform
./run.sh
# open http://localhost:8000
```

Runs with **zero keys** (grounded mock). Drop in the Neev LiteLLM proxy keys in
`platform/.env` to go live on `gemini-2.5-flash` — no code change.
See **[`platform/README.md`](platform/README.md)** for the full Neev mapping,
agents, tools and API.

What you get:
- A **Router Flow** that detects compliance intent and routes to **6 specialist
  agents** (digest, policy-gap, SLA, circular-interpreter, incident-pattern, Q&A).
- **14 Python tools** served in-process and over **MCP** (`mcp_server.py`).
- A **detection engine** (policy contradictions, outdated SOPs, SLA/TAT breaches,
  control gaps, repeat findings, branch hotspots) with explained findings.
- A **CXO dashboard + agent chat** UI showing the live routing & tool trace
  (like the Neev Agent Builder chat).

## Detect → Explain → Brief

Each finding answers: **what is risky · why it violates policy · which
circular/control is impacted · recommended corrective action**, plus the likely
audit question. Leaders get a daily/weekly Risk Digest, readiness score, top-10
risks and branch hotspots.

## How it maps to Neev (5-layer stack)

`UI for AI` → dashboard + chat · `Domain Agents` → 6 compliance agents ·
`Capability` → Knowledge Service (RAG) + Agent/Tools Framework ·
`Core` → Guardrails, Prompt Hub (`.md`), Observability, Unified APIs ·
`Model & Infra` → LiteLLM proxy (`gemini-2.5-flash` / Qwen), embeddings, Vector DB.

---

### `dashboard-nextjs/` *(optional alternate UI)*

The repo root also contains an earlier polished **Next.js** CXO dashboard built in
the first iteration. It runs standalone (`npm install && npm run dev`) but uses its
own TypeScript engine — the **Neev-native `platform/` app is the canonical demo**.
It can be repointed to the Neev backend if a separate React front-end is desired.

> Security: a screenshot during the Neev demo exposed a UAT LiteLLM key — please
> ensure it is rotated. This project never commits `.env`.
