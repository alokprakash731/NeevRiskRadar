"use client";

import { useState } from "react";
import { useApi } from "@/lib/useApi";
import type { Digest } from "@/lib/types";
import { Card, SectionTitle, SeverityBadge } from "@/components/ui";
import { Icon } from "@/components/icons";

export default function DigestPage() {
  const [period, setPeriod] = useState<"daily" | "weekly">("daily");
  const { data, loading } = useApi<Digest>(`/api/digest?period=${period}`);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">CXO Risk Digest</h1>
          <p className="mt-1 text-sm text-muted">
            GenAI-authored executive briefing — the early-warning your leaders read instead of waiting for an audit.
          </p>
        </div>
        <div className="flex rounded-lg border border-line bg-panel-2 p-0.5 text-xs">
          {(["daily", "weekly"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`rounded-md px-3 py-1.5 font-medium capitalize ${
                period === p ? "bg-navy/30 text-white" : "text-soft"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {loading || !data ? (
        <div className="grid h-40 place-items-center text-muted">Generating digest on Neev…</div>
      ) : (
        <>
          <Card className="relative overflow-hidden">
            <div className="absolute right-4 top-4 opacity-10">
              <Icon name="radar" size={120} />
            </div>
            <div className="flex items-center gap-2 text-xs text-navy-300">
              <Icon name="spark" size={14} /> {data.modelInfo}
            </div>
            <h2 className="mt-2 text-lg font-bold text-white">{data.headline}</h2>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-soft">{data.executiveSummary}</p>
            <div className="mt-3 text-[11px] text-muted">
              Generated {new Date(data.generatedAt).toLocaleString("en-IN")} · {data.period} digest
            </div>
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <SectionTitle title="Top emerging compliance risks" icon="alert" />
              <ol className="space-y-2.5">
                {data.topRisks.map((r, i) => (
                  <li key={r.id} className="flex gap-3 rounded-lg border border-line bg-panel-2/40 p-3">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-navy/20 text-xs font-bold text-navy-300">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <SeverityBadge severity={r.severity} />
                        <span className="text-sm font-semibold text-white">{r.title}</span>
                      </div>
                      <p className="mt-1 text-xs text-muted">{r.line}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>

            <div className="space-y-4">
              <Card>
                <SectionTitle title="Likely audit questions" hint="Prepare answers now" icon="chat" />
                <ul className="space-y-2">
                  {data.likelyAuditQuestions.map((q, i) => (
                    <li key={i} className="flex gap-2 text-sm text-soft">
                      <Icon name="chevron" size={14} className="mt-1 shrink-0 text-navy-300" />
                      <span>{q}</span>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card>
                <SectionTitle title="Watchlist" hint="Hotspots to monitor" icon="radar" />
                <ul className="space-y-2">
                  {data.watchlist.map((w, i) => (
                    <li key={i} className="flex gap-2 text-sm text-soft">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-high" />
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
