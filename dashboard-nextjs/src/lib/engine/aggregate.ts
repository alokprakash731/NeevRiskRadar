import type {
  BranchHotspot,
  FunctionReadiness,
  Overview,
  RiskCategory,
  Severity,
} from "@/lib/types";
import { allDocs } from "@/lib/data/corpus";
import { complaints, incidents, auditObservations } from "@/lib/data/signals";
import { branches } from "@/lib/data/ops";
import { runEngine } from "./detect";

const SEV_WEIGHT: Record<Severity, number> = { critical: 16, high: 10, medium: 6, low: 3 };

export function buildOverview(): Overview {
  const { findings, sla } = runEngine();

  const open = findings.filter((f) => f.status !== "closed");
  const critical = findings.filter((f) => f.severity === "critical").length;
  const high = findings.filter((f) => f.severity === "high").length;
  const slaBreaches = sla.filter((r) => r.breached).length;
  const repeatFindings = findings.filter((f) => (f.repeatCount ?? 0) > 1).length;

  const docsMonitored =
    allDocs.length + complaints.length + incidents.length + auditObservations.length + sla.length;

  const bySeverity: { severity: Severity; count: number }[] = (
    ["critical", "high", "medium", "low"] as Severity[]
  ).map((severity) => ({ severity, count: findings.filter((f) => f.severity === severity).length }));

  const categories: RiskCategory[] = [
    "Policy Contradiction",
    "Outdated SOP",
    "SLA Breach",
    "Control Gap",
    "Repeat Finding",
    "Unusual Pattern",
  ];
  const byCategory = categories
    .map((category) => ({ category, count: findings.filter((f) => f.category === category).length }))
    .filter((c) => c.count > 0);

  // Function readiness: start at 100 and subtract weighted open risk.
  const fnNames = Array.from(new Set(findings.map((f) => f.function)));
  const functions: FunctionReadiness[] = fnNames
    .map((fn) => {
      const fns = findings.filter((f) => f.function === fn);
      const penalty = fns.reduce((s, f) => s + SEV_WEIGHT[f.severity], 0);
      const score = Math.max(35, 100 - penalty);
      return {
        function: fn,
        score,
        openRisks: fns.filter((f) => f.status !== "closed").length,
        criticalRisks: fns.filter((f) => f.severity === "critical").length,
        trend: ((fn.length * 7) % 9) - 4, // deterministic illustrative delta
      };
    })
    .sort((a, b) => a.score - b.score);

  // Branch hotspots: combine findings + SLA breach rate per branch.
  const hotspots: BranchHotspot[] = branches
    .map((b) => {
      const bfind = findings.filter((f) => f.branch === b.name);
      const brec = sla.filter((r) => r.branch === b.name);
      const breachRate = brec.length ? brec.filter((r) => r.breached).length / brec.length : 0;
      const findingScore = bfind.reduce((s, f) => s + SEV_WEIGHT[f.severity], 0);
      const riskScore = Math.min(100, Math.round(breachRate * 60 + findingScore * 1.8));
      const topCategory = (bfind[0]?.category ?? "SLA Breach") as RiskCategory;
      return {
        branch: b.name,
        region: b.region,
        riskScore,
        openFindings: bfind.filter((f) => f.status !== "closed").length,
        topCategory,
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore);

  // Overall readiness = mean function readiness, nudged by critical load.
  const meanFn = functions.reduce((s, f) => s + f.score, 0) / (functions.length || 1);
  const readinessScore = Math.max(40, Math.round(meanFn - critical * 1.5));

  // 6-period trend (deterministic) showing improving readiness as risks close.
  const trend = ["Wk-6", "Wk-5", "Wk-4", "Wk-3", "Wk-2", "This wk"].map((label, i) => ({
    label,
    risks: 18 - i + (i % 2 === 0 ? 1 : 0),
    readiness: Math.min(readinessScore, 58 + i * Math.max(1, Math.round((readinessScore - 58) / 5))),
  }));

  return {
    readinessScore,
    readinessDelta: 4,
    generatedAt: new Date().toISOString(),
    counts: {
      openRisks: open.length,
      critical,
      high,
      slaBreaches,
      repeatFindings,
      docsMonitored,
    },
    bySeverity,
    byCategory,
    trend,
    functions,
    hotspots,
  };
}
