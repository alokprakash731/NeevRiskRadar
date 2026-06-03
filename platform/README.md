# Neev Risk Radar — RBI & Audit Risk Radar (Neev-native)

> Problem Statement 8 (BYOP) · HDFC Bank **Neev** Hackathon

An **always-on, AI-powered compliance sentinel**, built the way Neev expects:
**YAML apps + agents, Markdown prompts, Python tools (over MCP), a LiteLLM proxy,
and a Knowledge Service (RAG)** — a faithful, runnable clone of the
`genai-platform-agent-sdk` Agent Builder pattern.

It continuously connects RBI circulars, internal policies/SOPs, complaints,
incidents, SLA logs and audit observations to **detect and explain** regulatory &
audit risk *before* an inspection raises it.

---

## Requirements

- **Python 3.9.7+** (works on the locked-down bank laptop — no upgrade needed).
  Validated end-to-end on CPython 3.9. All pinned deps ship 3.9 wheels; no
  compiler/Rust toolchain required.
- The optional **MCP server** (`mcp_server.py`) needs Python ≥3.10 and is **not**
  required for the demo — tools are served in-process by the Agent Builder
  registry.

## Quick start (zero keys needed)

```bash
cd platform
./run.sh
# open http://localhost:8000
```

`run.sh` auto-detects `python3` (override with `PY=/path/to/python ./run.sh`),
creates the venv, installs deps, copies `.env`, and serves the platform.
Without LiteLLM keys it runs in a **grounded mock mode** so the whole demo works
offline. CLI alternatives:

```bash
python main.py agents                 # list configured agents
python main.py run "risk digest"      # run the app once from the CLI

# Optional, Python >=3.10 only:
pip install -r requirements-mcp.txt
python mcp_server.py                  # serve the tools over MCP (SSE)
```

## Go live on Neev (no code change)

Edit `.env` with the Neev LiteLLM proxy values from the demo:

```bash
LITELLM_PROXY_API_BASE=https://genai-proxy-uat.hdfcbankuat.com/UAT/litellm
LITELLM_PROXY_API_KEY=sk-********        # chat key
LLM_MODEL=gemini-2.5-flash-payg
EMBEDDING_API_KEY=sk-********            # separate embedding key
EMBEDDING_MODEL=BAAI/bge-m3
KNOWLEDGE_BACKEND=neev                   # Neev embeddings + vector search
USE_LITELLM_PROXY=true
SSL_VERIFY=false
```

The LLM client switches to real chat-completions + tool-calling automatically; if
the endpoint is unreachable it falls back to the grounded mock so the demo never
breaks. `/api/platform` reports the true state: **`live`** (proxy reachable),
**`fallback`** (keys set but proxy unreachable from this network — common outside
the bank VPN), or **`mock`** (no keys).

> The UAT proxy sits behind a corporate gateway that sets a `_gp_pc=1` pre-check
> cookie — the client sends it automatically (`NEEV_PROXY_COOKIE`). The endpoint
> resolves only from inside the bank network / VPN.

---

## How it maps to the Neev platform

| Neev layer | In this project |
|---|---|
| **UI for AI** | Dashboard + agent chat at `:8000` (`static/`) |
| **Domain Agents** | 6 agents in `config/agents/*.yaml` + `MD_Files/*.md` prompts |
| **Capability** | Knowledge Service / RAG (`src/agent_builder/knowledge.py`), Agent & Tools Framework (`tools.py`) |
| **Core** | Guardrails, Prompt Hub (`.md`), Observability (event trace), Unified APIs (`server.py`) |
| **Model & Infra** | LiteLLM proxy client (`llm.py`), embeddings, vector search |

### The application (Router Flow → specialist agents)

`config/apps/risk_radar_app.yaml` defines a **Router Flow** (exactly like the Neev
CQR / home-loan apps). The router detects the compliance intent and routes to:

| Agent | Intent | Tools (Python, MCP-served) |
|---|---|---|
| `Risk_Digest_Agent` | RISK_DIGEST | `build_risk_digest`, `compute_readiness`, `rank_top_risks` |
| `Policy_Gap_Agent` | POLICY_GAP | `detect_policy_gaps`, `search_corpus` |
| `SLA_Breach_Agent` | SLA_BREACH | `get_sla_breaches`, `get_complaints` |
| `Circular_Interpreter_Agent` | CIRCULAR_INTERPRET | `get_circulars`, `search_corpus` |
| `Incident_Pattern_Agent` | INCIDENT_PATTERN | `get_incidents`, `get_audit_observations`, `detect_risks` |
| `Knowledge_QA_Agent` | KNOWLEDGE_QA | `answer_compliance_question`, `search_corpus` |

## Project layout

```
platform/
  config/
    app_config.yaml              # platform config (model, app, agents, tools)
    apps/risk_radar_app.yaml     # the application + router flow
    agents/*.yaml                # 6 agent configs
    tools_config.yaml            # tool registry + MCP service config
  MD_Files/*.md                  # agent system prompts (Neev style)
  tools/
    risk_tools.py                # @tool functions (self-register)
    _engine.py                   # ingestion + detection + aggregation + RAG
  data/*.json                    # ingested corpus (circulars/policies/SOPs/signals)
  src/agent_builder/             # the Neev-compatible harness
    config.py llm.py tools.py knowledge.py agent.py flows.py runner.py
    guardrails.py observability.py
  mcp_server.py                  # exposes tools over MCP (SSE)
  server.py                      # FastAPI: agent runtime + dashboard APIs + UI
  main.py                        # entrypoint (serve / run / agents)
  static/                        # web UI (dashboard + agent chat trace)
```

## API endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/run` | Run the agent app; returns response + full event trace |
| GET | `/api/agents` · `/api/apps` · `/api/tools` | Platform introspection |
| GET | `/api/overview` | Readiness score, counts, hotspots |
| GET | `/api/risks` | Detected findings (filter by severity/category/function) |
| GET | `/api/digest` | CXO Risk Digest |
| POST | `/api/ask` | RAG Q&A with citations |
| GET | `/api/sources` | Ingested corpus inventory |
| POST | `/api/scan` | Re-run the detection pipeline |

> Data in `data/` is **illustrative** and crafted for the demo — it mirrors the
> spirit of real RBI directions but is not verbatim. In production these are
> replaced by real internal sources via Neev's Data Pipelines connectors.
