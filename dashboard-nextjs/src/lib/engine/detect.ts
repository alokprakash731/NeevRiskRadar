import type {
  Doc,
  Finding,
  RiskCategory,
  Severity,
  SLARecord,
  SourceType,
} from "@/lib/types";
import { circulars, policies, sops, allDocs } from "@/lib/data/corpus";
import { complaints, incidents, auditObservations } from "@/lib/data/signals";
import { buildSLARecords } from "@/lib/data/ops";
import { buildIndex, search } from "@/lib/ai/embeddings";

const byId = new Map<string, Doc>(allDocs.map((d) => [d.id, d]));
const sigById = new Map<string, Doc>(
  [...complaints, ...incidents, ...auditObservations].map((d) => [d.id, d])
);

function ref(id: string): { id: string; label: string; type: SourceType } {
  const d = byId.get(id) ?? sigById.get(id);
  return { id, label: d ? `${d.refNo ?? d.id} — ${d.title}` : id, type: d?.type ?? "Internal Policy" };
}

function sevToScore(s: Severity): number {
  return { critical: 92, high: 78, medium: 58, low: 38 }[s];
}

const SEVERITY_RANK: Record<Severity, number> = { critical: 4, high: 3, medium: 2, low: 1 };

interface Draft {
  id: string;
  title: string;
  category: RiskCategory;
  severity: Severity;
  function: string;
  branch?: string;
  whatIsRisky: string;
  whyItViolates: string;
  impactedIds: string[];
  recommendedAction: string;
  evidence: string[];
  confidence: number;
  repeatCount?: number;
  auditQuestion: string;
  scoreBoost?: number;
}

function finalize(d: Draft): Finding {
  const score = Math.min(99, sevToScore(d.severity) + (d.scoreBoost ?? 0));
  return {
    id: d.id,
    title: d.title,
    category: d.category,
    severity: d.severity,
    score,
    function: d.function,
    branch: d.branch,
    detectedOn: "2025-01-26",
    status: d.severity === "critical" ? "open" : d.repeatCount && d.repeatCount > 1 ? "open" : "in-review",
    whatIsRisky: d.whatIsRisky,
    whyItViolates: d.whyItViolates,
    impactedRefs: d.impactedIds.map(ref),
    recommendedAction: d.recommendedAction,
    evidence: d.evidence,
    confidence: d.confidence,
    repeatCount: d.repeatCount,
    auditQuestion: d.auditQuestion,
  };
}

function complaintsByTag(tag: string): Doc[] {
  return complaints.filter((c) => c.tags?.includes(tag));
}

/** Rule-driven detectors grounded in the seeded corpus + signals + SLA logs. */
function detectDrafts(sla: SLARecord[]): Draft[] {
  const drafts: Draft[] = [];

  // 1. Outdated SOP vs failed-transaction TAT circular + SLA breach + repeat audit
  {
    const atmComplaints = complaintsByTag("failed-transaction");
    const atmBreaches = sla.filter(
      (r) => r.refCircularId === "RBI-ATM-2024" && r.breached
    );
    drafts.push({
      id: "RISK-ATM-TAT",
      title: "Failed-transaction reversals breaching RBI T+5 TAT; SOP still says 7 working days",
      category: "Outdated SOP",
      severity: "critical",
      function: "Operations",
      branch: "Andheri East",
      whatIsRisky:
        "ATM/UPI failed transactions are being reversed beyond the RBI-mandated T+5 calendar-day window and suo-moto compensation of ₹100/day is not credited. The operations SOP still prescribes a 7 working-day chargeback with manual, spreadsheet-based tracking.",
      whyItViolates:
        "RBI's TAT harmonisation circular (effective 01-Oct-2024) requires auto-reversal within T+5 calendar days and automatic ₹100/day compensation. SOP/OPS/ATM/v2.0 (last updated May 2023) predates the circular and contradicts it on both timeline and compensation.",
      impactedIds: ["RBI-ATM-2024", "SOP-ATM-REV"],
      recommendedAction:
        "Update SOP/OPS/ATM/v2.0 to T+5 calendar days, enable automated pendency monitoring + suo-moto compensation in the dispute system, and back-credit pending compensation for the affected accounts.",
      evidence: [
        ...atmComplaints.map((c) => c.id),
        "AUD-2024-Q4-07",
        `${atmBreaches.length} SLA breach records in last 30 days`,
      ],
      confidence: 0.93,
      repeatCount: 3,
      scoreBoost: 6,
      auditQuestion:
        "Demonstrate the auto-reversal TAT and suo-moto compensation MIS for failed transactions over the last 6 months, with exceptions and remediation.",
    });
  }

  // 2. Policy contradiction — penal interest capitalisation
  {
    const c = complaintsByTag("penal-interest");
    drafts.push({
      id: "RISK-PENAL",
      title: "Loan Charges Policy levies compounding 'penal interest' — contradicts RBI fair-lending norms",
      category: "Policy Contradiction",
      severity: "high",
      function: "Retail Lending",
      whatIsRisky:
        "POL/RL/CHG/v3.1 levies 2%/month penal interest that is compounded into principal and is not itemised in the loan agreement.",
      whyItViolates:
        "RBI's penal charges circular requires penalties to be levied as 'penal charges' (not penal interest), prohibits capitalisation/further interest on them, and mandates disclosure in the Key Facts Statement and loan agreement.",
      impactedIds: ["RBI-PEN-2024", "POL-PEN"],
      recommendedAction:
        "Reissue the charges policy to replace penal interest with flat penal charges, stop capitalisation, refund excess collected, and disclose charges in the KFS and agreement.",
      evidence: [...c.map((x) => x.id), "AUD-2024-Q3-19"],
      confidence: 0.9,
      repeatCount: 2,
      auditQuestion:
        "Provide the methodology for penal charge computation post Apr-2024 and confirm no capitalisation occurs on overdue accounts.",
    });
  }

  // 3. Control gap — digital lending KFS + LSP pass-through + cooling-off
  {
    const c = complaintsByTag("digital-lending");
    drafts.push({
      id: "RISK-DL-KFS",
      title: "Digital lending journey lacks KFS, routes disbursal via LSP, and has no cooling-off period",
      category: "Control Gap",
      severity: "critical",
      function: "Digital Lending",
      branch: "Digital",
      whatIsRisky:
        "The digital loan onboarding SOP disburses through the Loan Service Provider's pooled nodal account, shares only an email sanction letter, and configures no Key Facts Statement or cooling-off / look-up period in the journey.",
      whyItViolates:
        "RBI digital lending guidelines require disbursal/repayment directly between borrower and regulated-entity accounts (no LSP pass-through), a standardised KFS with all-inclusive APR, and a cooling-off period to exit without penalty.",
      impactedIds: ["RBI-DL-2024", "SOP-DL-ONBOARD"],
      recommendedAction:
        "Re-architect the journey to direct-to-bank disbursal, auto-generate the KFS with APR, and implement a configurable cooling-off window; block go-live of non-compliant partner flows.",
      evidence: [...c.map((x) => x.id), "AUD-2024-Q3-12"],
      confidence: 0.91,
      scoreBoost: 4,
      auditQuestion:
        "Show a sample of digital loans evidencing KFS issuance, direct disbursal flow, and exercised cooling-off options in the last quarter.",
    });
  }

  // 4. Policy contradiction — cyber incident reporting timeline + VAPT frequency
  {
    drafts.push({
      id: "RISK-CYB-IR",
      title: "Cyber policy/SOP report incidents in 24h and VAPT annually — RBI now mandates 6h and half-yearly",
      category: "Outdated SOP",
      severity: "high",
      function: "Information Security",
      whatIsRisky:
        "The cyber policy and incident-response SOP both reference a 24-hour regulator reporting window and annual VAPT. A recent incident was reported ~9 hours after detection and the UPI switch VAPT is 13 months overdue.",
      whyItViolates:
        "RBI's cyber resilience master direction (effective Nov-2024) mandates reporting material incidents within 6 hours of detection and VAPT of critical systems at least half-yearly and before major releases.",
      impactedIds: ["RBI-CYB-2024", "POL-CYB", "SOP-CYB-IR"],
      recommendedAction:
        "Amend the policy/SOP to a 6-hour reporting clock with automated alerting to the CISO and RBI liaison, and schedule half-yearly + pre-release VAPT with tracked closure.",
      evidence: ["INC-5021", "INC-5044", "AUD-2024-Q4-03"],
      confidence: 0.88,
      auditQuestion:
        "Provide the incident reporting register with detection-to-reporting timestamps and the VAPT calendar for critical systems.",
    });
  }

  // 5. Fair-practice contradiction — recovery agent calling hours + unusual branch pattern
  {
    const c = complaintsByTag("recovery");
    drafts.push({
      id: "RISK-REC-HOURS",
      title: "Recovery policy permits calls 7AM–9PM; RBI restricts to 8AM–7PM (harassment complaints rising)",
      category: "Policy Contradiction",
      severity: "high",
      function: "Collections",
      branch: "T Nagar",
      whatIsRisky:
        "POL/COL/FPC/v3.0 allows recovery agents to contact borrowers between 7:00 AM and 9:00 PM. T Nagar is seeing a cluster of complaints about calls before 8 AM and after 7 PM with intimidating tone.",
      whyItViolates:
        "RBI fair-practices code for recovery agents restricts contact to 8:00 AM–7:00 PM and prohibits harassment/intimidation, holding the bank responsible for agent conduct.",
      impactedIds: ["RBI-REC-2023", "POL-REC"],
      recommendedAction:
        "Correct the policy to the 8AM–7PM window, enforce call-window controls in the dialer, retrain/penalise the T Nagar agency, and review call recordings.",
      evidence: [...c.map((x) => x.id)],
      confidence: 0.86,
      auditQuestion:
        "Share dialer call-time logs for empanelled recovery agencies and the action taken on borrower harassment complaints.",
    });
  }

  // 6. Control gap — DLG cap breach in co-lending
  {
    drafts.push({
      id: "RISK-COL-DLG",
      title: "Co-lending DLG cover at 8% exceeds the 5% ceiling; provisioning may be understated",
      category: "Control Gap",
      severity: "high",
      function: "Digital Lending",
      whatIsRisky:
        "A co-lending partner provided Default Loss Guarantee cover at 8% of the outstanding portfolio, and NPA provisioning appears to lean on the DLG rather than standard asset classification.",
      whyItViolates:
        "RBI caps DLG at 5% of the outstanding portfolio and requires the regulated entity to recognise NPAs and provision irrespective of DLG cover.",
      impactedIds: ["RBI-COL-2024", "POL-COL"],
      recommendedAction:
        "Renegotiate the DLG to ≤5%, recompute provisioning on a gross basis, and add a pre-disbursal control that rejects partner structures exceeding the cap.",
      evidence: ["INC-5077"],
      confidence: 0.84,
      auditQuestion:
        "Reconcile DLG cover percentages across active partnerships against the 5% ceiling and the corresponding provisioning.",
    });
  }

  // 7. Control gap — fraud classified without natural justice
  {
    drafts.push({
      id: "RISK-FRAUD-NJ",
      title: "Account classified as fraud without mandatory 21-day show-cause notice",
      category: "Control Gap",
      severity: "medium",
      function: "Risk",
      whatIsRisky:
        "An NPA account was classified as fraud without issuing a show-cause notice or providing the 21-day response window, despite the SOP describing the correct process.",
      whyItViolates:
        "RBI fraud risk management directions require a reasoned show-cause notice and at least 21 days to respond before fraud classification, per principles of natural justice (Supreme Court mandate).",
      impactedIds: ["RBI-FRAUD-2024", "SOP-FRAUD-RFA"],
      recommendedAction:
        "Make the 21-day show-cause step a hard system gate before fraud tagging, and review accounts classified in the last 6 months for procedural lapses.",
      evidence: ["INC-5090"],
      confidence: 0.8,
      auditQuestion:
        "Evidence the show-cause notices and response windows for all accounts classified as fraud this year.",
    });
  }

  // 8. SOP drift — locker CCTV retention 90 vs 180 days
  {
    drafts.push({
      id: "RISK-LOCK-CCTV",
      title: "Locker CCTV retained only 90 days vs RBI-required 180 days; agreement copy not provided",
      category: "Outdated SOP",
      severity: "medium",
      function: "Branch Banking",
      branch: "Andheri East",
      whatIsRisky:
        "The locker policy/SOP retain CCTV footage for 90 days and a customer reports the revised locker agreement copy was never provided at allotment.",
      whyItViolates:
        "RBI's revised locker guidelines require CCTV retention of 180 days and that a copy of the executed agreement be provided to the customer.",
      impactedIds: ["RBI-LOCK-2023", "POL-LOCK", "SOP-LOCKER"],
      recommendedAction:
        "Increase CCTV storage retention to 180 days, add an allotment checklist control to hand over the agreement copy, and remediate the open complaint.",
      evidence: ["CMP-10330"],
      confidence: 0.79,
      auditQuestion:
        "Confirm CCTV retention period for locker areas and the proportion of locker holders with a provided agreement copy.",
    });
  }

  // 9. SLA breach — complaint resolution beyond 30 days, no IO referral
  {
    const breaches = sla.filter((r) => r.refCircularId === "RBI-CMS-2024" && r.breached);
    drafts.push({
      id: "RISK-CMS-SLA",
      title: "Complaints breaching 30-day resolution SLA without Internal Ombudsman referral",
      category: "SLA Breach",
      severity: "high",
      function: "Customer Service",
      branch: "Salt Lake",
      whatIsRisky:
        `Several complaints remain unresolved beyond 30 days and at least one was partly rejected without referral to the Internal Ombudsman. ${breaches.length} complaint-resolution SLA breaches recorded in the last 30 days.`,
      whyItViolates:
        "RBI's grievance redressal strengthening requires resolution within 30 days and mandatory Internal Ombudsman referral before communicating rejection of a complaint.",
      impactedIds: ["RBI-CMS-2024", "POL-CMS", "SOP-COMPLAINT"],
      recommendedAction:
        "Add a hard SLA + IO-referral gate in the CRM before any rejection closure, and run root-cause analysis on the aged complaint cohort for the Board committee.",
      evidence: ["CMP-10318", `${breaches.length} SLA breach records`],
      confidence: 0.83,
      auditQuestion:
        "Provide the ageing of complaints over 30 days and evidence of Internal Ombudsman referral prior to rejection.",
    });
  }

  // 10. Unusual pattern — branch hotspot concentration
  {
    const ae = complaints.filter((c) => c.branch === "Andheri East");
    drafts.push({
      id: "RISK-PATTERN-AE",
      title: "Unusual concentration of failed-transaction & locker complaints at Andheri East",
      category: "Unusual Pattern",
      severity: "medium",
      function: "Operations",
      branch: "Andheri East",
      whatIsRisky:
        `Andheri East shows an above-baseline cluster of failed-transaction and locker complaints (${ae.length} active) alongside the highest SLA breach rate among branches.`,
      whyItViolates:
        "The concentration correlates with repeat audit observations and the TAT/locker control gaps, indicating localised control breakdown rather than isolated incidents.",
      impactedIds: ["RBI-ATM-2024", "RBI-LOCK-2023"],
      recommendedAction:
        "Trigger a targeted branch control review at Andheri East, validate ATM dispute handling and locker processes, and place under enhanced monitoring for one quarter.",
      evidence: ae.map((c) => c.id),
      confidence: 0.76,
      auditQuestion:
        "What branch-level corrective action plan exists for Andheri East given recurring operational complaints?",
    });
  }

  return drafts;
}

let cache: { findings: Finding[]; sla: SLARecord[] } | null = null;

export function runEngine(force = false): { findings: Finding[]; sla: SLARecord[] } {
  if (cache && !force) return cache;
  const sla = buildSLARecords();
  const findings = detectDrafts(sla)
    .map(finalize)
    .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || b.score - a.score);
  cache = { findings, sla };
  return cache;
}

/** Corpus index for the Ask / RAG endpoint. */
export const corpusIndex = buildIndex<Doc>(
  [...allDocs, ...complaints, ...incidents, ...auditObservations],
  (d) => `${d.title}. ${d.text} ${(d.tags ?? []).join(" ")}`
);

export function retrieve(query: string, topK = 5) {
  return search(corpusIndex, query, topK);
}

export { circulars, policies, sops, complaints, incidents, auditObservations };
