import { NextResponse } from "next/server";
import { circulars, policies, sops } from "@/lib/data/corpus";
import { complaints, incidents, auditObservations } from "@/lib/data/signals";
import { buildSLARecords } from "@/lib/data/ops";

export const dynamic = "force-dynamic";

export async function GET() {
  const sla = buildSLARecords();
  const groups = [
    { type: "RBI Circular", icon: "circular", count: circulars.length, items: circulars },
    { type: "Internal Policy", icon: "policy", count: policies.length, items: policies },
    { type: "SOP", icon: "sop", count: sops.length, items: sops },
    { type: "Complaint", icon: "complaint", count: complaints.length, items: complaints },
    { type: "Incident", icon: "incident", count: incidents.length, items: incidents },
    { type: "Audit Observation", icon: "audit", count: auditObservations.length, items: auditObservations },
  ].map((g) => ({
    ...g,
    items: g.items.map((d) => ({
      id: d.id,
      title: d.title,
      refNo: d.refNo,
      date: d.date,
      function: d.function,
      branch: d.branch,
    })),
  }));

  return NextResponse.json({
    groups,
    slaRecords: sla.length,
    totalDocs:
      circulars.length +
      policies.length +
      sops.length +
      complaints.length +
      incidents.length +
      auditObservations.length,
  });
}
