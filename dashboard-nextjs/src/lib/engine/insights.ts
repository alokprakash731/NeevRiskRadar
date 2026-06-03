import type { AskResponse, Citation, Digest, Finding } from "@/lib/types";
import { chat, llmInfo } from "@/lib/ai/client";
import { runEngine, retrieve } from "./detect";

function sevLine(f: Finding): string {
  const refs = f.impactedRefs.map((r) => r.id).join(", ");
  return `${f.title} — impacts ${refs}. ${f.recommendedAction}`;
}

export async function buildDigest(period: "daily" | "weekly" = "daily"): Promise<Digest> {
  const { findings } = runEngine();
  const top = findings.slice(0, 10);
  const critical = findings.filter((f) => f.severity === "critical");
  const repeats = findings.filter((f) => (f.repeatCount ?? 0) > 1);

  // Compact, grounded context handed to the LLM (or the mock).
  const context = top
    .map((f, i) => `${i + 1}. [${f.severity.toUpperCase()}] ${f.title} :: ${f.whyItViolates}`)
    .join("\n");

  const mock = () =>
    `Compliance readiness is being pressured by ${critical.length} critical and ${repeats.length} repeat exposures. ` +
    `The sharpest risks are failed-transaction TAT breaches (RBI T+5) with an SOP still on a 7-day cycle, and a digital-lending journey missing KFS, direct disbursal and cooling-off. ` +
    `Both are recurring audit themes and should be escalated to the Operations and Digital Lending heads this week. ` +
    `Penal-interest capitalisation and the 6-hour cyber incident reporting gap are next in line and are fixable through policy reissue and system gating.`;

  const res = await chat(
    [
      {
        role: "system",
        content:
          "You are the RBI & Audit Risk Radar running on Neev. Write a crisp, board-ready compliance digest. Be specific, cite the nature of each breach, and prioritise critical and repeat items. 4-6 sentences.",
      },
      { role: "user", content: `Top detected risks today:\n${context}\n\nWrite the executive summary.` },
    ],
    { mock, temperature: 0.3 }
  );

  return {
    generatedAt: new Date().toISOString(),
    period,
    headline: `${critical.length} critical · ${repeats.length} repeat · ${findings.length} active compliance risks`,
    executiveSummary: res.text,
    topRisks: top.map((f) => ({ id: f.id, title: f.title, severity: f.severity, line: sevLine(f) })),
    likelyAuditQuestions: top
      .map((f) => f.auditQuestion)
      .filter((q): q is string => Boolean(q))
      .slice(0, 7),
    watchlist: [
      "Andheri East — operational complaint cluster + highest SLA breach rate",
      "Digital Lending — KFS / cooling-off remediation before partner go-lives",
      "Information Security — UPI switch VAPT 13 months overdue",
      "Collections (T Nagar) — recovery-agent calling-hours complaints",
    ],
    modelInfo: res.provider === "mock" ? llmInfo() : `Neev · ${res.provider} · ${res.model}`,
  };
}

export async function askQuestion(question: string): Promise<AskResponse> {
  const hits = retrieve(question, 5).filter((h) => h.score > 0.02);

  const citations: Citation[] = hits.map((h) => ({
    id: h.ref.id,
    title: h.ref.title,
    type: h.ref.type,
    refNo: h.ref.refNo,
    snippet: h.ref.text.slice(0, 220) + (h.ref.text.length > 220 ? "…" : ""),
    score: Math.round(h.score * 1000) / 1000,
  }));

  const context = citations
    .map((c, i) => `[${i + 1}] (${c.type} ${c.refNo ?? c.id}) ${c.title}: ${c.snippet}`)
    .join("\n");

  const mock = () => {
    if (citations.length === 0)
      return "I couldn't find anything in the internal corpus relevant to that question. Try referencing a circular, policy, SOP, complaint or audit observation.";
    const lead = citations[0];
    return (
      `Based on the internal corpus, the most relevant source is ${lead.type} ${lead.refNo ?? lead.id} — "${lead.title}". ` +
      `${lead.snippet} ` +
      (citations[1]
        ? `This connects to ${citations[1].type} ${citations[1].refNo ?? citations[1].id} ("${citations[1].title}"), which is where the Risk Radar detects the gap. `
        : "") +
      `See the cited sources below for the full basis of this answer.`
    );
  };

  const res = await chat(
    [
      {
        role: "system",
        content:
          "You are the Risk Radar assistant on Neev. Answer ONLY from the provided internal sources and cite them as [n]. If sources don't cover it, say so. Be concise and compliance-accurate.",
      },
      { role: "user", content: `Question: ${question}\n\nSources:\n${context}` },
    ],
    { mock, temperature: 0.2 }
  );

  return {
    answer: res.text,
    citations,
    modelInfo: res.provider === "mock" ? llmInfo() : `Neev · ${res.provider} · ${res.model}`,
  };
}
