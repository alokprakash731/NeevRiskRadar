import { NextResponse } from "next/server";
import { buildOverview } from "@/lib/engine/aggregate";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(buildOverview());
}
