import { NextResponse } from "next/server";
import { buildDigest } from "@/lib/engine/insights";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const period = (searchParams.get("period") as "daily" | "weekly") ?? "daily";
  const digest = await buildDigest(period === "weekly" ? "weekly" : "daily");
  return NextResponse.json(digest);
}
