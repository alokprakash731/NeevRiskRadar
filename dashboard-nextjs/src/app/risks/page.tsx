"use client";

import { useMemo, useState } from "react";
import { useApi } from "@/lib/useApi";
import type { Finding, Severity } from "@/lib/types";
import { Card, SeverityBadge, Pill } from "@/components/ui";
import { Icon } from "@/components/icons";

const SEVERITIES: Severity[] = ["critical", "high", "medium", "low"];

export default function RisksPage() {
  const { data, loading } = useApi<{ findings: Finding[] }>("/api/risks");
  const [sev, setSev] = useState<Severity | "all">("all");
  const [cat, setCat] = useState<string>("all");
  const [open, setOpen] = useState<string | null>(null);

  const findings = data?.findings ?? [];
  const categories = useMemo(
    () => Array.from(new Set(findings.map((f) => f.category))),
    [findings]
  );

  const filtered = findings.filter(
    (f) => (sev === "all" || f.severity === sev) && (cat === "all" || f.category === cat)
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Risk Findings</h1>
        <p className="mt-1 text-sm text-muted">
          Each finding is explained by the Neev reasoning layer: what is risky, why it violates policy, which circular/control is impacted, and the recommended fix.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <FilterBtn active={sev === "all"} onClick={() => setSev("all")}>All severities</FilterBtn>
        {SEVERITIES.map((s) => (
          <FilterBtn key={s} active={sev === s} onClick={() => setSev(s)}>
            <span className={`chip sev-${s} !px-2 !py-0`}>{s}</span>
          </FilterBtn>
        ))}
        <span className="mx-1 h-5 w-px bg-line" />
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value)}
          className="rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-xs text-soft outline-none"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <span className="ml-auto text-xs text-muted">{filtered.length} of {findings.length} findings</span>
      </div>

      {loading && <div className="grid h-40 place-items-center text-muted">Detecting risks…</div>}

      <div className="space-y-3">
        {filtered.map((f) => (
          <Card key={f.id} className="!p-0 overflow-hidden">
            <button
              onClick={() => setOpen(open === f.id ? null : f.id)}
              className="flex w-full items-center gap-4 px-5 py-4 text-left"
            >
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold"
                style={{
                  background:
                    f.severity === "critical"
                      ? "rgba(255,77,94,0.14)"
                      : f.severity === "high"
                        ? "rgba(255,138,61,0.14)"
                        : "rgba(91,155,213,0.14)",
                  color: f.severity === "critical" ? "#ff4d5e" : f.severity === "high" ? "#ff8a3d" : "#5b9bd5",
                }}
              >
                {f.score}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={f.severity} />
                  <span className="chip border-line bg-panel-2 text-soft">{f.category}</span>
                  {(f.repeatCount ?? 0) > 1 && (
                    <span className="chip sev-critical">
                      <Icon name="repeat" size={11} /> Repeat ×{f.repeatCount}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 truncate text-sm font-semibold text-white">{f.title}</div>
                <div className="mt-0.5 text-xs text-muted">
                  {f.function}
                  {f.branch ? ` · ${f.branch}` : ""} · confidence {Math.round(f.confidence * 100)}%
                </div>
              </div>
              <Icon name="chevron" size={18} className={`shrink-0 text-muted transition-transform ${open === f.id ? "rotate-90" : ""}`} />
            </button>

            {open === f.id && (
              <div className="border-t border-line bg-panel-2/40 px-5 py-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <Explain icon="alert" label="What is risky" tone="#ff8a3d" text={f.whatIsRisky} />
                  <Explain icon="shield" label="Why it violates policy" tone="#ff4d5e" text={f.whyItViolates} />
                  <Explain icon="check" label="Recommended corrective action" tone="#2dd4bf" text={f.recommendedAction} />
                  <div>
                    <Label icon="layers" tone="#5b9bd5">Impacted circulars / controls</Label>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {f.impactedRefs.map((r) => (
                        <span key={r.id} className="chip border-line bg-panel text-soft" title={r.label}>
                          <Icon name="doc" size={11} /> {r.id}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {f.auditQuestion && (
                  <div className="mt-4 rounded-lg border border-navy/40 bg-navy/10 p-3">
                    <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-navy-300">
                      <Icon name="chat" size={13} /> Likely audit question
                    </div>
                    <p className="text-sm text-soft">{f.auditQuestion}</p>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                  <span className="font-semibold text-soft">Evidence:</span>
                  {f.evidence.map((e, i) => (
                    <Pill key={i}>{e}</Pill>
                  ))}
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

function FilterBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
        active ? "border-navy/50 bg-navy/20 text-white" : "border-line bg-panel-2 text-soft hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function Label({ icon, tone, children }: { icon: Parameters<typeof Icon>[0]["name"]; tone: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: tone }}>
      <Icon name={icon} size={13} /> {children}
    </div>
  );
}

function Explain({ icon, label, tone, text }: { icon: Parameters<typeof Icon>[0]["name"]; label: string; tone: string; text: string }) {
  return (
    <div>
      <Label icon={icon} tone={tone}>{label}</Label>
      <p className="mt-1.5 text-sm leading-relaxed text-soft">{text}</p>
    </div>
  );
}
