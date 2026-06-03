import { NextResponse } from "next/server";
import { runEngine } from "@/lib/engine/detect";

export const dynamic = "force-dynamic";

/** Simulates an on-demand re-scan of the corpus by the Neev pipeline. */
export async function POST() {
  const start = Date.now();
  const { findings, sla } = runEngine(true);
  return NextResponse.json({
    scannedAt: new Date().toISOString(),
    durationMs: Date.now() - start,
    findings: findings.length,
    slaRecords: sla.length,
    message: "Corpus re-scanned. Embeddings refreshed and detectors re-evaluated.",
  });
}
