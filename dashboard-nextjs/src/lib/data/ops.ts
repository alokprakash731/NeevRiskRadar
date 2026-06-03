import type { SLARecord } from "@/lib/types";

export interface Branch {
  name: string;
  region: string;
}

export const branches: Branch[] = [
  { name: "Andheri East", region: "West" },
  { name: "Karol Bagh", region: "North" },
  { name: "T Nagar", region: "South" },
  { name: "Salt Lake", region: "East" },
  { name: "Banjara Hills", region: "South" },
  { name: "Koramangala", region: "South" },
  { name: "Sector 18 Noida", region: "North" },
  { name: "Digital", region: "Central" },
];

const processes = [
  { process: "Failed Txn Reversal", function: "Operations", slaHours: 120, refCircularId: "RBI-ATM-2024" },
  { process: "Complaint Resolution", function: "Customer Service", slaHours: 720, refCircularId: "RBI-CMS-2024" },
  { process: "Cyber Incident Reporting", function: "Information Security", slaHours: 6, refCircularId: "RBI-CYB-2024" },
  { process: "KYC Periodic Update", function: "Compliance", slaHours: 24 * 30, refCircularId: "RBI-KYC-2024" },
];

/**
 * Deterministic pseudo-random generator so the dashboard is stable across
 * reloads (important for a live demo) while still looking realistic.
 */
function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function buildSLARecords(): SLARecord[] {
  const rand = seeded(42);
  const records: SLARecord[] = [];
  let n = 0;
  // breach rates are tuned per branch to create realistic hotspots
  const breachBias: Record<string, number> = {
    "Andheri East": 0.42,
    "T Nagar": 0.34,
    "Karol Bagh": 0.22,
    "Salt Lake": 0.28,
    "Banjara Hills": 0.12,
    "Koramangala": 0.1,
    "Sector 18 Noida": 0.18,
    Digital: 0.3,
  };

  for (let day = 0; day < 30; day++) {
    const date = new Date(2025, 0, 1 + day).toISOString().slice(0, 10);
    for (const b of branches) {
      for (const p of processes) {
        if (b.name === "Digital" && p.function !== "Information Security" && p.process !== "Complaint Resolution") {
          // digital channel mostly handles complaints + cyber
        }
        const bias = breachBias[b.name] ?? 0.2;
        const breached = rand() < bias;
        const actualHours = breached
          ? p.slaHours * (1.1 + rand() * 1.6)
          : p.slaHours * (0.4 + rand() * 0.55);
        records.push({
          id: `SLA-${(n++).toString().padStart(5, "0")}`,
          process: p.process,
          function: p.function,
          branch: b.name,
          date,
          slaHours: p.slaHours,
          actualHours: Math.round(actualHours * 10) / 10,
          breached,
          refCircularId: p.refCircularId,
        });
      }
    }
  }
  return records;
}
