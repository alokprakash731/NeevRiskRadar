import { NextResponse } from "next/server";
import { askQuestion } from "@/lib/engine/insights";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const question = (body?.question ?? "").toString().trim();
  if (!question) {
    return NextResponse.json({ error: "question is required" }, { status: 400 });
  }
  const answer = await askQuestion(question);
  return NextResponse.json(answer);
}
