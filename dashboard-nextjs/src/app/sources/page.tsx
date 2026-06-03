"use client";

import { useApi } from "@/lib/useApi";
import { Card, SectionTitle, Pill } from "@/components/ui";
import { Icon, type IconName } from "@/components/icons";

interface SourceItem {
  id: string;
  title: string;
  refNo?: string;
  date: string;
  function: string;
  branch?: string;
}
interface SourceGroup {
  type: string;
  count: number;
  items: SourceItem[];
}
interface SourcesData {
  groups: SourceGroup[];
  slaRecords: number;
  totalDocs: number;
}

const ICONS: Record<string, IconName> = {
  "RBI Circular": "doc",
  "Internal Policy": "shield",
  SOP: "layers",
  Complaint: "chat",
  Incident: "bolt",
  "Audit Observation": "alert",
};

export default function SourcesPage() {
  const { data, loading } = useApi<SourcesData>("/api/sources");

  if (loading || !data) {
    return <div className="grid h-40 place-items-center text-muted">Loading ingested corpus…</div>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Data Sources &amp; Ingestion</h1>
        <p className="mt-1 text-sm text-muted">
          The Neev pipeline normalises, chunks and embeds every source into a private vector store for continuous monitoring.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-3">
        <Card className="flex items-center gap-4">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-navy/15 text-navy-300">
            <Icon name="layers" size={20} />
          </span>
          <div>
            <div className="text-2xl font-semibold text-white">{data.totalDocs}</div>
            <div className="text-xs text-soft">Documents indexed</div>
          </div>
        </Card>
        <Card className="flex items-center gap-4">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-[rgba(45,212,191,0.12)] text-ok">
            <Icon name="clock" size={20} />
          </span>
          <div>
            <div className="text-2xl font-semibold text-white">{data.slaRecords.toLocaleString("en-IN")}</div>
            <div className="text-xs text-soft">Ops / SLA log records</div>
          </div>
        </Card>
        <Card className="flex items-center gap-4">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand/15 text-brand">
            <Icon name="radar" size={20} />
          </span>
          <div>
            <div className="text-2xl font-semibold text-white">{data.groups.length}</div>
            <div className="text-xs text-soft">Source types connected</div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {data.groups.map((g) => (
          <Card key={g.type}>
            <SectionTitle
              title={g.type}
              icon={ICONS[g.type] ?? "doc"}
              right={<Pill>{g.count}</Pill>}
            />
            <div className="space-y-2">
              {g.items.map((it) => (
                <div key={it.id} className="flex items-start gap-3 rounded-lg border border-line bg-panel-2/40 p-2.5">
                  <Icon name="doc" size={15} className="mt-0.5 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-soft">{it.title}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                      <span className="font-mono text-navy-300">{it.refNo ?? it.id}</span>
                      <span>· {it.function}</span>
                      {it.branch && <span>· {it.branch}</span>}
                      <span>· {it.date}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
