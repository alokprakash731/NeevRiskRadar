import { NextResponse } from "next/server";
import { runEngine } from "@/lib/engine/detect";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const severity = searchParams.get("severity");
  const category = searchParams.get("category");
  const fn = searchParams.get("function");

  let { findings } = runEngine();
  if (severity) findings = findings.filter((f) => f.severity === severity);
  if (category) findings = findings.filter((f) => f.category === category);
  if (fn) findings = findings.filter((f) => f.function === fn);

  return NextResponse.json({ findings, total: findings.length });
}
