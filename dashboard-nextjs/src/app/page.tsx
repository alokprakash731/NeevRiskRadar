"use client";

import Link from "next/link";
import { useApi } from "@/lib/useApi";
import type { Overview } from "@/lib/types";
import { Card, SectionTitle, Stat, SeverityBadge, Pill } from "@/components/ui";
import { Gauge, Donut, HBars, TrendArea } from "@/components/charts";
import { Icon } from "@/components/icons";

const CAT_COLOR: Record<string, string> = {
  "Policy Contradiction": "#ff6b8a",
  "Outdated SOP": "#ff8a3d",
  "SLA Breach": "#ffd166",
  "Control Gap": "#5b9bd5",
  "Repeat Finding": "#c084fc",
  "Unusual Pattern": "#2dd4bf",
};

export default function OverviewPage() {
  const { data, loading } = useApi<Overview>("/api/overview");

  if (loading || !data) {
    return <div className="grid h-64 place-items-center text-muted">Loading risk posture…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">RBI &amp; Audit Risk Radar</h1>
          <p className="mt-1 text-sm text-muted">
            Always-on compliance intelligence across policies, processes, complaints, incidents &amp; audit logs.
          </p>
        </div>
        <Pill>
          <Icon name="clock" size={13} /> Updated {new Date(data.generatedAt).toLocaleString("en-IN")}
        </Pill>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Stat label="Open compliance risks" value={data.counts.openRisks} icon="alert" tone="high" sub="across 7 functions" />
        <Stat label="Critical exposures" value={data.counts.critical} icon="bolt" tone="crit" sub="need leadership attention" />
        <Stat label="SLA breaches (30d)" value={data.counts.slaBreaches} icon="clock" sub="TAT & resolution timers" />
        <Stat label="Repeat findings" value={data.counts.repeatFindings} icon="repeat" tone="crit" sub="recurring across cycles" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <SectionTitle title="Audit Readiness Score" hint="Composite of all functions" icon="shield" />
          <div className="flex flex-col items-center">
            <Gauge value={data.readinessScore} />
            <div className="mt-2 flex items-center gap-1.5 text-xs">
              <span className={`chip ${data.readinessDelta >= 0 ? "sev-low" : "sev-high"}`}>
                <Icon name={data.readinessDelta >= 0 ? "arrow-up" : "arrow-down"} size={12} />
                {Math.abs(data.readinessDelta)} pts vs last week
              </span>
            </div>
            <p className="mt-3 text-center text-xs text-muted">
              Inspection readiness rises as critical &amp; repeat findings are remediated.
            </p>
          </div>
        </Card>

        <Card className="xl:col-span-2">
          <SectionTitle title="Readiness Trend" hint="Last 6 weeks" icon="spark" />
          <TrendArea data={data.trend} />
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <SectionTitle title="Risk by Severity" icon="alert" />
          <Donut data={data.bySeverity} />
        </Card>

        <Card>
          <SectionTitle title="Risk by Category" icon="layers" />
          <HBars
            data={data.byCategory.map((c) => ({
              label: c.category,
              value: c.count,
              color: CAT_COLOR[c.category],
            }))}
          />
        </Card>

        <Card>
          <SectionTitle title="Function Readiness" hint="Lowest first" icon="grid" />
          <div className="space-y-2.5">
            {data.functions.slice(0, 6).map((f) => (
              <div key={f.function} className="flex items-center gap-3">
                <div className="w-28 shrink-0 truncate text-xs text-soft" title={f.function}>
                  {f.function}
                </div>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#1f2a44]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${f.score}%`,
                      background: f.score >= 80 ? "#2dd4bf" : f.score >= 65 ? "#ffd166" : "#ff8a3d",
                    }}
                  />
                </div>
                <div className="w-8 text-right text-xs font-semibold text-white">{f.score}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <SectionTitle
          title="Branch / Process Hotspots"
          hint="Where control drift concentrates"
          icon="radar"
          right={
            <Link href="/risks" className="text-xs font-medium text-navy-300 hover:underline">
              View all findings →
            </Link>
          }
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {data.hotspots.slice(0, 8).map((h) => (
            <div key={h.branch} className="card-2 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-white">{h.branch}</span>
                <span className="text-[10px] uppercase tracking-wider text-muted">{h.region}</span>
              </div>
              <div className="mt-3 flex items-end justify-between">
                <div>
                  <div className="text-2xl font-bold" style={{ color: h.riskScore >= 60 ? "#ff4d5e" : h.riskScore >= 40 ? "#ff8a3d" : "#2dd4bf" }}>
                    {h.riskScore}
                  </div>
                  <div className="text-[11px] text-muted">risk index</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-semibold text-soft">{h.openFindings}</div>
                  <div className="text-[11px] text-muted">open</div>
                </div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#1f2a44]">
                <div className="h-full rounded-full" style={{ width: `${h.riskScore}%`, background: h.riskScore >= 60 ? "#ff4d5e" : h.riskScore >= 40 ? "#ff8a3d" : "#2dd4bf" }} />
              </div>
              <div className="mt-2 text-[11px] text-muted">Top: {h.topCategory}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
