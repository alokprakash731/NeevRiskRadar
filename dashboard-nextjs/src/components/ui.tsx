import type { Severity } from "@/lib/types";
import { Icon, type IconName } from "./icons";

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`card p-5 ${className}`}>{children}</div>;
}

export function SectionTitle({
  title,
  hint,
  icon,
  right,
}: {
  title: string;
  hint?: string;
  icon?: IconName;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {icon && (
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-navy/15 text-navy-300">
            <Icon name={icon} size={17} />
          </span>
        )}
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-white">{title}</h2>
          {hint && <p className="text-xs text-muted">{hint}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <span className={`chip sev-${severity}`}>{severity.toUpperCase()}</span>;
}

export function Stat({
  label,
  value,
  sub,
  icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: IconName;
  tone?: "default" | "crit" | "high" | "ok";
}) {
  const toneColor =
    tone === "crit"
      ? "text-crit bg-[rgba(255,77,94,0.12)]"
      : tone === "high"
        ? "text-high bg-[rgba(255,138,61,0.12)]"
        : tone === "ok"
          ? "text-ok bg-[rgba(45,212,191,0.12)]"
          : "text-navy-300 bg-navy/15";
  return (
    <Card className="flex items-center gap-4">
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${toneColor}`}>
        <Icon name={icon} size={20} />
      </span>
      <div className="min-w-0">
        <div className="text-2xl font-semibold leading-none text-white">{value}</div>
        <div className="mt-1 text-xs font-medium text-soft">{label}</div>
        {sub && <div className="text-[11px] text-muted">{sub}</div>}
      </div>
    </Card>
  );
}

export function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="chip border-line bg-panel-2 text-soft">{children}</span>
  );
}
