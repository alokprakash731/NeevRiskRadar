"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./icons";

export function Topbar() {
  const router = useRouter();
  const [scanning, setScanning] = useState(false);
  const [lastScan, setLastScan] = useState<string | null>(null);

  async function scan() {
    setScanning(true);
    try {
      const res = await fetch("/api/scan", { method: "POST" });
      const data = await res.json();
      setLastScan(`${data.findings} risks · ${data.slaRecords} logs · ${data.durationMs}ms`);
      router.refresh();
    } finally {
      setScanning(false);
    }
  }

  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-ink/70 px-6 py-3 backdrop-blur lg:px-8">
      <div className="flex items-center gap-2 text-xs text-muted">
        <span className="live-dot h-2 w-2 rounded-full bg-low" />
        <span className="font-medium text-soft">Live</span>
        <span className="hidden sm:inline">· compliance posture updated continuously</span>
        {lastScan && <span className="hidden md:inline">· last scan: {lastScan}</span>}
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden items-center gap-1.5 text-xs text-muted sm:flex">
          <Icon name="shield" size={14} /> Built on Neev · private LLM + RAG
        </span>
        <button
          onClick={scan}
          disabled={scanning}
          className="flex items-center gap-2 rounded-lg bg-brand px-3.5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <Icon name="bolt" size={16} className={scanning ? "animate-spin" : ""} />
          {scanning ? "Scanning…" : "Run Risk Scan"}
        </button>
      </div>
    </header>
  );
}
