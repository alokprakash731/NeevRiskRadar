"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "Risk Overview", icon: "grid" },
  { href: "/risks", label: "Risk Findings", icon: "alert" },
  { href: "/digest", label: "Risk Digest", icon: "digest" },
  { href: "/ask", label: "Ask the Radar", icon: "chat" },
  { href: "/sources", label: "Data Sources", icon: "layers" },
  { href: "/architecture", label: "Neev Architecture", icon: "sitemap" },
];

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-panel/70 backdrop-blur lg:flex">
      <div className="flex items-center gap-3 px-5 py-5">
        <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-brand/15 text-brand">
          <Icon name="radar" size={24} className="radar-sweep" />
        </span>
        <div className="leading-tight">
          <div className="text-sm font-bold tracking-tight text-white">Neev Risk Radar</div>
          <div className="text-[10px] uppercase tracking-widest text-muted">RBI &amp; Audit Sentinel</div>
        </div>
      </div>

      <div className="glow-line mx-4" />

      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV.map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                active
                  ? "bg-navy/25 text-white ring-1 ring-navy/40"
                  : "text-soft hover:bg-panel-2 hover:text-white"
              }`}
            >
              <Icon name={n.icon} size={18} className={active ? "text-navy-300" : ""} />
              {n.label}
            </Link>
          );
        })}
      </nav>

      <div className="mx-3 mb-4 rounded-xl border border-line bg-panel-2 p-3 text-[11px] leading-relaxed text-muted">
        <div className="mb-1 flex items-center gap-1.5 font-semibold text-soft">
          <span className="live-dot h-2 w-2 rounded-full bg-low" /> Always-on monitoring
        </div>
        Continuously scanning policies, SOPs, complaints, incidents &amp; audit logs on Neev.
      </div>
    </aside>
  );
}
