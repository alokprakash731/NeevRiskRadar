import { Card, SectionTitle } from "@/components/ui";
import { Icon } from "@/components/icons";

const STAGES = [
  {
    title: "1 · Ingest",
    color: "#5b9bd5",
    items: [
      "RBI circulars & master directions",
      "Internal policies & SOPs",
      "Transaction / ops & SLA logs",
      "Complaints & escalations",
      "Incident & fraud reports",
      "Audit & inspection observations",
    ],
    note: "Connectors + scheduled crawlers normalise every source into the Neev document store.",
  },
  {
    title: "2 · Understand",
    color: "#c084fc",
    items: [
      "Chunking + private embeddings",
      "Vector store (semantic index)",
      "Policy-aware retrieval (RAG)",
      "GenAI summarisation",
      "Circular ↔ policy ↔ SOP linking",
    ],
    note: "Neev's private LLM + embedding models run inside the bank — no data leaves.",
  },
  {
    title: "3 · Detect",
    color: "#ff8a3d",
    items: [
      "Policy contradictions",
      "Outdated SOPs vs new RBI rules",
      "SLA / TAT breaches",
      "Control gaps & repeat failures",
      "Unusual risk patterns",
    ],
    note: "Rule + similarity + signal-correlation detectors score and rank every exposure.",
  },
  {
    title: "4 · Explain & Act",
    color: "#2dd4bf",
    items: [
      "What is risky / why it violates",
      "Which circular & control is impacted",
      "Recommended corrective action",
      "Likely audit questions",
      "CXO digest, readiness score, hotspots",
    ],
    note: "Grounded, cited reasoning surfaced to leaders before audits raise it.",
  },
];

export default function ArchitecturePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Built on Neev</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">
          Risk Radar is a continuous intelligence layer on the bank&apos;s internal GenAI platform (Neev). It cannot be
          outsourced — it runs on highly confidential data with private LLM usage, RAG over internal docs, and
          bank-specific policy language, with no vendor lock-in.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        {STAGES.map((s) => (
          <Card key={s.title} className="flex flex-col">
            <div className="mb-3 flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ background: s.color }} />
              <h3 className="text-sm font-bold text-white">{s.title}</h3>
            </div>
            <ul className="space-y-1.5">
              {s.items.map((it) => (
                <li key={it} className="flex gap-2 text-xs text-soft">
                  <Icon name="check" size={13} className="mt-0.5 shrink-0" style={{ color: s.color }} />
                  {it}
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">{s.note}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <SectionTitle title="Reference data flow" icon="sitemap" />
          <div className="space-y-3 text-sm">
            <FlowRow from="Source systems (CBS, CRM, SOC, GRC, audit)" to="Neev ingestion connectors" />
            <FlowRow from="Ingestion" to="Chunking + embedding (private models)" />
            <FlowRow from="Vector store + metadata" to="Retrieval & policy-aware reasoning" />
            <FlowRow from="Detection engine" to="Findings · scores · explanations" />
            <FlowRow from="Findings API" to="CXO dashboard · digest · alerts" last />
          </div>
        </Card>

        <Card>
          <SectionTitle title="Swap the demo LLM for Neev" icon="bolt" />
          <p className="text-xs text-muted">
            The app ships with a grounded mock so it runs offline. Point it at Neev (or any OpenAI-compatible
            endpoint) with env vars — no code change:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg border border-line bg-ink p-3 text-[11px] leading-relaxed text-soft">
{`LLM_PROVIDER=neev
LLM_BASE_URL=https://neev.internal/v1
LLM_API_KEY=********
LLM_MODEL=neev-llm-pro`}
          </pre>
          <p className="mt-3 text-[11px] text-muted">
            Embeddings &amp; retrieval are abstracted behind a single interface, ready to delegate to Neev&apos;s vector service.
          </p>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { k: "30–50%", v: "fewer audit observations", icon: "shield" as const },
          { k: "40–60%", v: "less manual compliance review", icon: "spark" as const },
          { k: "weeks → days", v: "audit prep time", icon: "clock" as const },
          { k: "₹20–50+ Cr", v: "annual cost avoided", icon: "bolt" as const },
        ].map((m) => (
          <Card key={m.v} className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy/15 text-navy-300">
              <Icon name={m.icon} size={18} />
            </span>
            <div>
              <div className="text-lg font-bold text-white">{m.k}</div>
              <div className="text-[11px] text-muted">{m.v}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function FlowRow({ from, to, last }: { from: string; to: string; last?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex-1 rounded-lg border border-line bg-panel-2 px-3 py-2 text-xs text-soft">{from}</span>
      <Icon name="chevron" size={16} className="shrink-0 text-navy-300" />
      <span
        className={`flex-1 rounded-lg border px-3 py-2 text-xs ${
          last ? "border-brand/40 bg-brand/10 text-white" : "border-line bg-panel-2 text-soft"
        }`}
      >
        {to}
      </span>
    </div>
  );
}
