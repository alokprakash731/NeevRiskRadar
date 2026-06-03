"use client";

const SEV_COLORS: Record<string, string> = {
  critical: "#ff4d5e",
  high: "#ff8a3d",
  medium: "#ffd166",
  low: "#38d39f",
};

export function Gauge({ value, label }: { value: number; label?: string }) {
  const r = 64;
  const c = Math.PI * r; // semicircle length
  const pct = Math.max(0, Math.min(100, value)) / 100;
  const color = value >= 80 ? "#2dd4bf" : value >= 65 ? "#ffd166" : value >= 50 ? "#ff8a3d" : "#ff4d5e";
  return (
    <div className="flex flex-col items-center">
      <svg width="180" height="110" viewBox="0 0 180 110">
        <path d="M16 100 A74 74 0 0 1 164 100" fill="none" stroke="#1f2a44" strokeWidth="14" strokeLinecap="round" />
        <path
          d="M16 100 A74 74 0 0 1 164 100"
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={`${pct * c * 1.61} ${c * 2}`}
        />
        <text x="90" y="86" textAnchor="middle" fontSize="34" fontWeight="700" fill="#fff">
          {Math.round(value)}
        </text>
        <text x="90" y="104" textAnchor="middle" fontSize="11" fill="#8b97b5">
          / 100
        </text>
      </svg>
      {label && <div className="mt-1 text-xs text-muted">{label}</div>}
    </div>
  );
}

export function Donut({
  data,
}: {
  data: { severity: string; count: number }[];
}) {
  const total = data.reduce((s, d) => s + d.count, 0) || 1;
  const r = 52;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <svg width="140" height="140" viewBox="0 0 140 140" className="-rotate-90">
        <circle cx="70" cy="70" r={r} fill="none" stroke="#1f2a44" strokeWidth="16" />
        {data.map((d) => {
          const frac = d.count / total;
          const len = frac * circ;
          const seg = (
            <circle
              key={d.severity}
              cx="70"
              cy="70"
              r={r}
              fill="none"
              stroke={SEV_COLORS[d.severity] ?? "#5b9bd5"}
              strokeWidth="16"
              strokeDasharray={`${len} ${circ - len}`}
              strokeDashoffset={-offset}
            />
          );
          offset += len;
          return seg;
        })}
      </svg>
      <div className="space-y-1.5">
        {data.map((d) => (
          <div key={d.severity} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: SEV_COLORS[d.severity] ?? "#5b9bd5" }} />
            <span className="capitalize text-soft">{d.severity}</span>
            <span className="ml-auto font-semibold text-white">{d.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HBars({
  data,
  max,
}: {
  data: { label: string; value: number; color?: string }[];
  max?: number;
}) {
  const m = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-2.5">
      {data.map((d) => (
        <div key={d.label}>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-soft">{d.label}</span>
            <span className="font-semibold text-white">{d.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#1f2a44]">
            <div
              className="h-full rounded-full"
              style={{ width: `${(d.value / m) * 100}%`, background: d.color ?? "#5b9bd5" }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TrendArea({
  data,
}: {
  data: { label: string; risks: number; readiness: number }[];
}) {
  const w = 520;
  const h = 160;
  const pad = 28;
  const xs = (i: number) => pad + (i * (w - pad * 2)) / (data.length - 1);
  const ready = data.map((d) => d.readiness);
  const minY = Math.min(...ready) - 6;
  const maxY = 100;
  const yR = (v: number) => h - pad - ((v - minY) / (maxY - minY)) * (h - pad * 2);
  const line = ready.map((v, i) => `${xs(i)},${yR(v)}`).join(" ");
  const area = `${pad},${h - pad} ${line} ${xs(data.length - 1)},${h - pad}`;
  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
      <defs>
        <linearGradient id="ga" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3].map((g) => (
        <line key={g} x1={pad} x2={w - pad} y1={pad + g * ((h - pad * 2) / 3)} y2={pad + g * ((h - pad * 2) / 3)} stroke="#1f2a44" strokeWidth="1" />
      ))}
      <polygon points={area} fill="url(#ga)" />
      <polyline points={line} fill="none" stroke="#2dd4bf" strokeWidth="2.5" />
      {ready.map((v, i) => (
        <g key={i}>
          <circle cx={xs(i)} cy={yR(v)} r="3.5" fill="#0b1020" stroke="#2dd4bf" strokeWidth="2" />
          <text x={xs(i)} y={h - 8} textAnchor="middle" fontSize="10" fill="#8b97b5">
            {data[i].label}
          </text>
        </g>
      ))}
    </svg>
  );
}
