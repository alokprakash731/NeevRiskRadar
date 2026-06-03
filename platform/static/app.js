// ── icons ────────────────────────────────────────────────────────────
const I = {
  grid: '<circle cx="5" cy="5" r="0"/><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  alert: '<path d="M12 3 22 20H2L12 3Z"/><path d="M12 10v4"/><path d="M12 17h.01"/>',
  digest: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  chat: '<path d="M21 12a8 8 0 0 1-8 8H7l-4 3v-5a8 8 0 1 1 18-6Z"/>',
  layers: '<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="M3 13l9 5 9-5"/>',
  sitemap: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-2h12v2"/>',
  shield: '<path d="M12 3 20 6v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6l8-3Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  bolt: '<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 19 7"/>',
  check: '<path d="M5 12l5 5 9-11"/>',
  doc: '<path d="M6 2h8l4 4v16H6V2Z"/><path d="M14 2v4h4"/>',
};
const svg = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${I[n] || ""}</svg>`;
const SEVC = { critical: "#ff4d5e", high: "#ff8a3d", medium: "#ffd166", low: "#38d39f" };
const CATC = { "Policy Contradiction": "#ff6b8a", "Outdated SOP": "#ff8a3d", "SLA Breach": "#ffd166", "Control Gap": "#5b9bd5", "Repeat Finding": "#c084fc", "Unusual Pattern": "#2dd4bf" };
const api = (p, o) => fetch(p, o).then((r) => r.json());
const el = (id) => document.getElementById(id);

// ── nav ──────────────────────────────────────────────────────────────
const NAV = [
  { id: "overview", label: "Risk Overview", icon: "grid" },
  { id: "findings", label: "Risk Findings", icon: "alert" },
  { id: "digest", label: "Risk Digest", icon: "digest" },
  { id: "chat", label: "Ask &amp; Agents", icon: "chat" },
  { id: "sources", label: "Data Sources", icon: "layers" },
  { id: "flow", label: "Agent Flow", icon: "sitemap" },
  { id: "arch", label: "Neev Architecture", icon: "shield" },
];
const loaded = {};
function navTo(id) {
  document.querySelectorAll(".section").forEach((s) => s.classList.toggle("active", s.dataset.sec === id));
  document.querySelectorAll("#nav button").forEach((b) => b.classList.toggle("active", b.dataset.id === id));
  if (!loaded[id]) { RENDER[id](); loaded[id] = true; }
}
el("nav").innerHTML = NAV.map((n) => `<button data-id="${n.id}" class="${n.id === "overview" ? "active" : ""}">${svg(n.icon)} ${n.label}</button>`).join("");
document.querySelectorAll("#nav button").forEach((b) => (b.onclick = () => navTo(b.dataset.id)));

// ── charts ───────────────────────────────────────────────────────────
function gauge(v) {
  const c = Math.PI * 64, pct = Math.max(0, Math.min(100, v)) / 100;
  const col = v >= 80 ? "#2dd4bf" : v >= 65 ? "#ffd166" : v >= 50 ? "#ff8a3d" : "#ff4d5e";
  return `<svg width="200" height="120" viewBox="0 0 180 110"><path d="M16 100 A74 74 0 0 1 164 100" fill="none" stroke="#1f2a44" stroke-width="14" stroke-linecap="round"/><path d="M16 100 A74 74 0 0 1 164 100" fill="none" stroke="${col}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${pct * c * 1.61} ${c * 2}"/><text x="90" y="86" text-anchor="middle" font-size="34" font-weight="700" fill="#fff">${Math.round(v)}</text><text x="90" y="104" text-anchor="middle" font-size="11" fill="#8b97b5">/ 100</text></svg>`;
}
function donut(data) {
  const total = data.reduce((s, d) => s + d.count, 0) || 1, r = 52, circ = 2 * Math.PI * r;
  let off = 0;
  const segs = data.map((d) => { const len = (d.count / total) * circ; const s = `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${SEVC[d.severity] || "#5b9bd5"}" stroke-width="16" stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-off}"/>`; off += len; return s; }).join("");
  const legend = data.map((d) => `<div class="row" style="font-size:12px"><span style="width:10px;height:10px;border-radius:99px;background:${SEVC[d.severity]}"></span><span class="muted" style="text-transform:capitalize">${d.severity}</span><span style="margin-left:auto;font-weight:700">${d.count}</span></div>`).join("");
  return `<div class="row" style="gap:20px"><svg width="140" height="140" viewBox="0 0 140 140" style="transform:rotate(-90deg)"><circle cx="70" cy="70" r="${r}" fill="none" stroke="#1f2a44" stroke-width="16"/>${segs}</svg><div style="display:flex;flex-direction:column;gap:6px;min-width:120px">${legend}</div></div>`;
}
function hbars(data) {
  const m = Math.max(1, ...data.map((d) => d.value));
  return data.map((d) => `<div style="margin-bottom:10px"><div class="spread" style="font-size:12px;margin-bottom:4px"><span class="muted">${d.label}</span><span style="font-weight:700">${d.value}</span></div><div class="bar"><i style="width:${(d.value / m) * 100}%;background:${d.color || "#5b9bd5"}"></i></div></div>`).join("");
}
function trend(data) {
  const w = 520, h = 160, pad = 28, n = data.length;
  const xs = (i) => pad + (i * (w - pad * 2)) / (n - 1);
  const ready = data.map((d) => d.readiness), minY = Math.min(...ready) - 6, maxY = 100;
  const yR = (v) => h - pad - ((v - minY) / (maxY - minY)) * (h - pad * 2);
  const line = ready.map((v, i) => `${xs(i)},${yR(v)}`).join(" ");
  const area = `${pad},${h - pad} ${line} ${xs(n - 1)},${h - pad}`;
  const grid = [0, 1, 2, 3].map((g) => `<line x1="${pad}" x2="${w - pad}" y1="${pad + g * ((h - pad * 2) / 3)}" y2="${pad + g * ((h - pad * 2) / 3)}" stroke="#1f2a44"/>`).join("");
  const pts = ready.map((v, i) => `<circle cx="${xs(i)}" cy="${yR(v)}" r="3.5" fill="#0b1020" stroke="#2dd4bf" stroke-width="2"/><text x="${xs(i)}" y="${h - 8}" text-anchor="middle" font-size="10" fill="#8b97b5">${data[i].label}</text>`).join("");
  return `<svg width="100%" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#2dd4bf" stop-opacity="0.4"/><stop offset="100%" stop-color="#2dd4bf" stop-opacity="0"/></linearGradient></defs>${grid}<polygon points="${area}" fill="url(#ga)"/><polyline points="${line}" fill="none" stroke="#2dd4bf" stroke-width="2.5"/>${pts}</svg>`;
}

// ── renderers ──────────────────────────────────────────────────────────
const RENDER = {};

RENDER.overview = async () => {
  const c = el("sec-overview");
  c.innerHTML = `<div class="loading">Loading risk posture…</div>`;
  const d = await api("/api/overview");
  const stat = (v, l, ic, sub, tone) => `<div class="card stat"><span class="ic" style="${tone}">${svg(ic, 20)}</span><div><div class="v">${v}</div><div class="l">${l}</div><div class="muted" style="font-size:11px">${sub}</div></div></div>`;
  c.innerHTML = `
    <div class="spread" style="margin-bottom:18px"><div><h1 class="page">RBI &amp; Audit Risk Radar</h1><div class="sub">Always-on compliance intelligence across policies, processes, complaints, incidents &amp; audit logs.</div></div></div>
    <div class="grid g4" style="margin-bottom:16px">
      ${stat(d.counts.openRisks, "Open compliance risks", "alert", "across functions", "background:rgba(255,138,61,.12);color:#ff8a3d")}
      ${stat(d.counts.critical, "Critical exposures", "bolt", "need leadership attention", "background:rgba(255,77,94,.12);color:#ff4d5e")}
      ${stat(d.counts.slaBreaches, "SLA breaches (30d)", "clock", "TAT &amp; resolution timers", "")}
      ${stat(d.counts.repeatFindings, "Repeat findings", "repeat", "recurring across cycles", "background:rgba(255,77,94,.12);color:#ff4d5e")}
    </div>
    <div class="grid g3" style="margin-bottom:16px">
      <div class="card"><h3>${svg("shield", 16)} Audit Readiness Score</h3><div style="display:flex;flex-direction:column;align-items:center">${gauge(d.readinessScore)}<span class="chip sev-low" style="margin-top:8px">▲ ${d.readinessDelta} pts vs last week</span><p class="muted" style="font-size:12px;text-align:center;margin-top:10px">Inspection readiness rises as critical &amp; repeat findings are remediated.</p></div></div>
      <div class="card" style="grid-column:span 2"><h3>${svg("radar", 16)} Readiness Trend · last 6 weeks</h3>${trend(d.trend)}</div>
    </div>
    <div class="grid g3" style="margin-bottom:16px">
      <div class="card"><h3>${svg("alert", 16)} Risk by Severity</h3>${donut(d.bySeverity)}</div>
      <div class="card"><h3>${svg("layers", 16)} Risk by Category</h3>${hbars(d.byCategory.map((x) => ({ label: x.category, value: x.count, color: CATC[x.category] })))}</div>
      <div class="card"><h3>${svg("grid", 16)} Function Readiness</h3>${d.functions.slice(0, 6).map((f) => `<div class="row" style="margin-bottom:9px"><div class="muted" style="width:120px;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${f.function}</div><div class="bar" style="flex:1"><i style="width:${f.score}%;background:${f.score >= 80 ? "#2dd4bf" : f.score >= 65 ? "#ffd166" : "#ff8a3d"}"></i></div><div style="width:28px;text-align:right;font-weight:700;font-size:12px">${f.score}</div></div>`).join("")}</div>
    </div>
    <div class="card"><h3>${svg("radar", 16)} Branch / Process Hotspots</h3><div class="grid g4">${d.hotspots.slice(0, 8).map((h) => { const col = h.riskScore >= 60 ? "#ff4d5e" : h.riskScore >= 40 ? "#ff8a3d" : "#2dd4bf"; return `<div class="card2"><div class="spread"><b style="font-size:13px">${h.branch}</b><span class="muted" style="font-size:10px;text-transform:uppercase">${h.region}</span></div><div class="spread" style="align-items:flex-end;margin:10px 0"><div><div style="font-size:24px;font-weight:800;color:${col}">${h.riskScore}</div><div class="muted" style="font-size:11px">risk index</div></div><div style="text-align:right"><div style="font-weight:700">${h.openFindings}</div><div class="muted" style="font-size:11px">open</div></div></div><div class="bar"><i style="width:${h.riskScore}%;background:${col}"></i></div><div class="muted" style="font-size:11px;margin-top:6px">Top: ${h.topCategory}</div></div>`; }).join("")}</div></div>`;
};

RENDER.findings = async () => {
  const c = el("sec-findings");
  c.innerHTML = `<h1 class="page">Risk Findings</h1><div class="sub">Each finding is explained by the Neev reasoning layer: what is risky, why it violates policy, which circular/control is impacted, and the fix.</div><div id="ffilters" class="row" style="margin:16px 0;flex-wrap:wrap;gap:8px"></div><div id="flist"><div class="loading">Detecting risks…</div></div>`;
  const { findings } = await api("/api/risks");
  let sev = "all";
  const sevs = ["all", "critical", "high", "medium", "low"];
  el("ffilters").innerHTML = sevs.map((s) => `<button class="chip ${s !== "all" ? "sev-" + s : ""}" data-sev="${s}" style="cursor:pointer">${s === "all" ? "All severities" : s.toUpperCase()}</button>`).join("");
  const draw = () => {
    const list = findings.filter((f) => sev === "all" || f.severity === sev);
    el("flist").innerHTML = list.map((f) => {
      const col = SEVC[f.severity];
      const refs = f.impactedRefs.map((r) => `<span class="chip" title="${r.label}">${svg("doc", 11)} ${r.id}</span>`).join(" ");
      const ev = f.evidence.map((e) => `<span class="chip">${e}</span>`).join(" ");
      return `<div class="finding"><div class="head">
        <span class="score" style="background:${col}22;color:${col}">${f.score}</span>
        <div style="flex:1;min-width:0"><div class="pillset"><span class="chip sev-${f.severity}">${f.severity.toUpperCase()}</span><span class="chip">${f.category}</span>${(f.repeatCount || 0) > 1 ? `<span class="chip sev-critical">↻ Repeat ×${f.repeatCount}</span>` : ""}</div>
        <div style="font-weight:700;font-size:14px;margin-top:6px">${f.title}</div>
        <div class="muted" style="font-size:12px">${f.function}${f.branch ? " · " + f.branch : ""} · confidence ${Math.round(f.confidence * 100)}%</div></div>
        <span class="muted">▸</span></div>
        <div class="body"><div class="grid g2">
          <div class="explain"><div class="label" style="color:#ff8a3d">${svg("alert", 13)} What is risky</div><p>${f.whatIsRisky}</p></div>
          <div class="explain"><div class="label" style="color:#ff4d5e">${svg("shield", 13)} Why it violates policy</div><p>${f.whyItViolates}</p></div>
          <div class="explain"><div class="label" style="color:#2dd4bf">${svg("check", 13)} Recommended action</div><p>${f.recommendedAction}</p></div>
          <div class="explain"><div class="label" style="color:#5b9bd5">${svg("layers", 13)} Impacted circulars / controls</div><div class="pillset" style="margin-top:6px">${refs}</div></div>
        </div>
        ${f.auditQuestion ? `<div class="card2" style="margin-top:14px;border-color:rgba(0,76,143,.4);background:rgba(0,76,143,.1)"><div class="label" style="color:#5b9bd5;font-size:11px">${svg("chat", 13)} Likely audit question</div><p style="font-size:13.5px;color:var(--soft);margin-top:4px">${f.auditQuestion}</p></div>` : ""}
        <div class="pillset" style="margin-top:12px;align-items:center"><span class="muted" style="font-size:11px;font-weight:700">Evidence:</span> ${ev}</div></div></div>`;
    }).join("");
    document.querySelectorAll("#flist .finding .head").forEach((h) => (h.onclick = () => h.parentElement.classList.toggle("open")));
  };
  el("ffilters").querySelectorAll("button").forEach((b) => (b.onclick = () => { sev = b.dataset.sev; draw(); }));
  draw();
};

RENDER.digest = async () => {
  const c = el("sec-digest");
  c.innerHTML = `<div class="loading">Generating digest on Neev…</div>`;
  const d = await api("/api/digest?period=daily");
  c.innerHTML = `
    <h1 class="page">CXO Risk Digest</h1><div class="sub">GenAI-authored executive briefing — the early warning your leaders read instead of waiting for an audit.</div>
    <div class="card" style="margin:16px 0;position:relative;overflow:hidden">
      <div class="row" style="color:#5b9bd5;font-size:12px">${svg("radar", 14)} ${d.modelInfo}</div>
      <h2 style="margin-top:8px;font-size:18px">${d.headline}</h2>
      <p style="margin-top:12px;max-width:820px;color:var(--soft);line-height:1.6;font-size:14px">${d.executiveSummary}</p>
      <div class="muted" style="font-size:11px;margin-top:10px">${d.period} digest · generated ${new Date(d.generatedAt).toLocaleString("en-IN")}</div>
    </div>
    <div class="grid" style="grid-template-columns:2fr 1fr">
      <div class="card"><h3>${svg("alert", 16)} Top emerging compliance risks</h3><ol style="list-style:none;display:flex;flex-direction:column;gap:10px">${d.topRisks.map((r, i) => `<li class="card2 row" style="align-items:flex-start;gap:12px"><span style="width:24px;height:24px;border-radius:7px;display:grid;place-items:center;background:rgba(0,76,143,.2);color:#5b9bd5;font-weight:700;font-size:12px;flex-shrink:0">${i + 1}</span><div><div class="row"><span class="chip sev-${r.severity}">${r.severity.toUpperCase()}</span><b style="font-size:13.5px">${r.title}</b></div><p class="muted" style="font-size:12px;margin-top:4px">${r.line}</p></div></li>`).join("")}</ol></div>
      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="card"><h3>${svg("chat", 16)} Likely audit questions</h3>${d.likelyAuditQuestions.map((q) => `<div class="row" style="align-items:flex-start;gap:8px;margin-bottom:8px;font-size:13px;color:var(--soft)"><span style="color:#5b9bd5">▸</span><span>${q}</span></div>`).join("")}</div>
        <div class="card"><h3>${svg("radar", 16)} Watchlist</h3>${d.watchlist.map((w) => `<div class="row" style="align-items:flex-start;gap:8px;margin-bottom:8px;font-size:13px;color:var(--soft)"><span style="width:6px;height:6px;border-radius:99px;background:#ff8a3d;margin-top:7px"></span><span>${w}</span></div>`).join("")}</div>
      </div>
    </div>`;
};

const SAMPLES = [
  "Give me the risk digest and readiness score",
  "Is our penal interest policy compliant with RBI?",
  "Show me failed transaction SLA breaches",
  "What does the RBI digital lending circular require?",
  "Any repeat audit findings or branch hotspots?",
];
const EVTIC = { router: "⇄", input: "▸", agent_start: "◆", tool_call: "→", tool_result: "✓", agent_final: "✦", final: "✓", parallel: "⇉", guardrail: "⛨" };
RENDER.chat = async () => {
  const c = el("sec-chat");
  c.innerHTML = `
    <h1 class="page">Ask &amp; Agents</h1><div class="sub">Chat with the Risk Radar app. The router detects intent, routes to a specialist agent, and calls MCP tools — full trace on the right (like the Neev Agent Builder).</div>
    <div class="chatwrap" style="margin-top:16px">
      <div class="card chat">
        <div class="msgs" id="msgs"></div>
        <div class="samples" id="samples">${SAMPLES.map((s) => `<button>${s}</button>`).join("")}</div>
        <div class="composer"><input id="cinput" placeholder="Ask about a circular, policy gap, SLA, incident…" /><button class="btn" id="csend">Send</button></div>
      </div>
      <div class="card"><h3>${svg("sitemap", 16)} Agent &amp; tool trace</h3><div class="path" id="cpath"></div><div class="trace" id="ctrace"><p class="muted" style="font-size:12px">Run a query to see routing, agent selection and tool calls.</p></div></div>
    </div>`;
  const msgs = el("msgs"), trace = el("ctrace"), path = el("cpath");
  const add = (cls, html) => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight; return d; };
  async function send(q) {
    if (!q.trim()) return;
    add("bubble-u", q);
    const wait = add("bubble-a", `<span class="muted">${svg("radar", 14)} routing &amp; reasoning…</span>`);
    el("cinput").value = "";
    const r = await api("/api/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: q }) });
    wait.textContent = r.response;
    path.innerHTML = (r.agentPath || []).map((p) => `<span class="chip">${p}</span>`).join(' <span class="muted">›</span> ');
    trace.innerHTML = r.events.map((e) => `<div class="evt"><span class="e-ic">${EVTIC[e.type] || "•"}</span><div><div class="e-l">${e.label}</div><div class="e-d">${fmtData(e.data)}</div></div></div>`).join("") + `<div class="muted" style="font-size:11px;margin-top:8px">${r.events.length} events · ${r.modelInfo}</div>`;
  }
  function fmtData(d) {
    if (!d || !Object.keys(d).length) return "";
    if (d.arguments) return "args: " + JSON.stringify(d.arguments);
    if (d.preview) return d.preview;
    if (d.candidates) return "candidates: " + d.candidates.join(", ");
    if (d.intent) return "intent: " + d.intent;
    if (d.text) return d.text;
    return Object.entries(d).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ");
  }
  el("csend").onclick = () => send(el("cinput").value);
  el("cinput").addEventListener("keydown", (e) => e.key === "Enter" && send(el("cinput").value));
  el("samples").querySelectorAll("button").forEach((b) => (b.onclick = () => send(b.textContent)));
};

RENDER.sources = async () => {
  const c = el("sec-sources");
  c.innerHTML = `<div class="loading">Loading ingested corpus…</div>`;
  const d = await api("/api/sources");
  const stat = (v, l, ic) => `<div class="card stat"><span class="ic">${svg(ic, 20)}</span><div><div class="v">${v}</div><div class="l">${l}</div></div></div>`;
  c.innerHTML = `<h1 class="page">Data Sources &amp; Ingestion</h1><div class="sub">The Neev Data Pipeline normalises, chunks and embeds every source into the Knowledge Service for continuous monitoring.</div>
    <div class="grid g3" style="margin:16px 0">${stat(d.totalDocs, "Documents indexed", "layers")}${stat(d.slaRecords.toLocaleString("en-IN"), "Ops / SLA log records", "clock")}${stat(d.groups.length, "Source types connected", "radar")}</div>
    <div class="grid g2">${d.groups.map((g) => `<div class="card"><h3>${svg("doc", 16)} ${g.type} <span class="chip" style="margin-left:auto">${g.count}</span></h3>${g.items.map((it) => `<div class="card2" style="margin-bottom:8px"><div style="font-weight:600;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${it.title}</div><div class="muted" style="font-size:11px;margin-top:3px"><span style="color:#5b9bd5;font-family:ui-monospace">${it.refNo || it.id}</span> · ${it.function}${it.branch ? " · " + it.branch : ""} · ${it.date}</div></div>`).join("")}</div>`).join("")}</div>`;
};

RENDER.flow = async () => {
  const c = el("sec-flow");
  c.innerHTML = `<div class="loading">Loading agent graph…</div>`;
  const [apps, agents] = await Promise.all([api("/api/apps"), api("/api/agents")]);
  const a = apps.applications[0];
  c.innerHTML = `<h1 class="page">Agent Flow</h1><div class="sub">${a.name} · model ${a.model} — a Router Flow detects intent and routes to specialist agents (exactly the Neev Agent Builder pattern).</div>
    <div class="card" style="margin:16px 0"><div class="flowcanvas">
      <div class="node"><div class="nt">Input</div><div class="nn">User query</div></div>
      <span class="arrow">→</span>
      <div class="node router"><div class="nt">Router Flow</div><div class="nn">risk_intent_router</div><div class="muted" style="font-size:11px;margin-top:4px">${agents.agents.length} child agents</div></div>
      <span class="arrow">→</span>
      <div class="agentcol">${agents.agents.map((ag) => `<div class="node"><div class="nt">${ag.intent}</div><div class="nn">${ag.name}</div><div class="toolpill">${ag.tools.map((t) => "🔧 " + t).join("  ")}</div></div>`).join("")}</div>
    </div></div>
    <div class="card"><h3>${svg("sitemap", 16)} Agents</h3><table class="tbl"><thead><tr><th>Agent</th><th>Intent</th><th>Trigger phrases</th><th>Tools (MCP)</th></tr></thead><tbody>${agents.agents.map((ag) => `<tr><td><b>${ag.name}</b></td><td><span class="chip">${ag.intent}</span></td><td class="muted">${ag.trigger_phrases.slice(0, 4).join(", ")}…</td><td class="muted" style="font-size:12px">${ag.tools.join(", ")}</td></tr>`).join("")}</tbody></table></div>`;
};

RENDER.arch = async () => {
  const c = el("sec-arch");
  const p = await api("/api/platform").catch(() => ({}));
  const stages = [
    { t: "1 · Ingest", col: "#5b9bd5", items: ["RBI circulars & directions", "Policies & SOPs", "Complaints, incidents", "SLA/ops & audit logs"] },
    { t: "2 · Understand", col: "#c084fc", items: ["Chunk + private embeddings", "Knowledge Service / Vector DB", "Policy-aware RAG", "LiteLLM (gemini-2.5-flash)"] },
    { t: "3 · Detect", col: "#ff8a3d", items: ["Policy contradictions", "Outdated SOPs vs RBI", "SLA/TAT breaches", "Repeat findings & patterns"] },
    { t: "4 · Explain & Act", col: "#2dd4bf", items: ["What/why/which/action", "Likely audit questions", "CXO digest + readiness", "Hotspots & alerts"] },
  ];
  c.innerHTML = `<h1 class="page">Built on Neev</h1><div class="sub">A continuous compliance intelligence layer on the bank's internal GenAI platform — private LLM, RAG on internal docs, agentic tools over MCP. No data leaves the bank.</div>
    <div class="grid g4" style="margin:16px 0">${stages.map((s) => `<div class="card"><div class="row" style="margin-bottom:10px"><span style="width:12px;height:12px;border-radius:99px;background:${s.col}"></span><b>${s.t}</b></div>${s.items.map((it) => `<div class="row" style="gap:8px;margin-bottom:6px;font-size:12.5px;color:var(--soft)"><span style="color:${s.col}">${svg("check", 13)}</span>${it}</div>`).join("")}</div>`).join("")}</div>
    <div class="grid g2">
      <div class="card"><h3>${svg("sitemap", 16)} Maps to the Neev 5-layer stack</h3><table class="tbl"><tbody>
        <tr><td><b>UI for AI</b></td><td class="muted">Risk Radar dashboard + chat (this app)</td></tr>
        <tr><td><b>Domain Agents</b></td><td class="muted">6 compliance agents (router-orchestrated)</td></tr>
        <tr><td><b>Capability</b></td><td class="muted">Knowledge Service (RAG), Agent & Tools Framework, Search</td></tr>
        <tr><td><b>Core</b></td><td class="muted">Guardrails, Prompt Hub (.md), Observability (trace), Unified APIs</td></tr>
        <tr><td><b>Model & Infra</b></td><td class="muted">LiteLLM proxy · ${p.model || "gemini-2.5-flash"} · embeddings · vector DB</td></tr>
      </tbody></table></div>
      <div class="card"><h3>${svg("bolt", 16)} Runtime</h3>
        <p class="muted" style="font-size:13px">Current mode: <b style="color:${p.mode === "live" ? "#2dd4bf" : "#ffd166"}">${(p.mode || "mock").toUpperCase()}</b> · ${p.modelInfo || ""}</p>
        <p class="muted" style="font-size:13px;margin-top:8px">Swap to real Neev with env vars — no code change:</p>
        <pre style="background:#0b1020;border:1px solid var(--line);border-radius:10px;padding:12px;font-size:11px;color:var(--soft);overflow:auto;margin-top:8px">LITELLM_PROXY_API_BASE=https://genai-proxy-uat.hdfcbankuat.com/UAT/litellm
LITELLM_PROXY_API_KEY=********
LLM_MODEL=gemini-2.5-flash
KNOWLEDGE_BACKEND=neev</pre>
        <div class="grid g4" style="margin-top:14px">
          ${[["30–50%", "fewer audit obs"], ["40–60%", "less manual review"], ["weeks→days", "audit prep"], ["₹20–50Cr", "cost avoided"]].map((m) => `<div class="card2"><div style="font-weight:800;font-size:15px">${m[0]}</div><div class="muted" style="font-size:11px">${m[1]}</div></div>`).join("")}
        </div>
      </div>
    </div>`;
};

// ── boot ───────────────────────────────────────────────────────────────
RENDER.overview();
loaded.overview = true;
api("/api/platform").then((p) => {
  el("modeInfo").textContent = `· ${p.modelInfo}`;
  el("platformInfo").innerHTML = `${svg("shield", 14)} ${p.counts.agents} agents · ${p.counts.tools} tools · mode: ${p.mode}`;
}).catch(() => {});
el("scanBtn").onclick = async () => {
  const b = el("scanBtn"); b.disabled = true; b.textContent = "Scanning…";
  const r = await api("/api/scan", { method: "POST" });
  b.textContent = `✓ ${r.findings} risks · ${r.slaRecords} logs`;
  for (const k in loaded) loaded[k] = false;
  const active = document.querySelector(".section.active").dataset.sec;
  RENDER[active](); loaded[active] = true;
  setTimeout(() => { b.disabled = false; b.textContent = "⟳ Run Risk Scan"; }, 2500);
};
