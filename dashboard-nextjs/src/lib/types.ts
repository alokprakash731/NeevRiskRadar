export type Severity = "critical" | "high" | "medium" | "low";

export type RiskCategory =
  | "Policy Contradiction"
  | "Outdated SOP"
  | "SLA Breach"
  | "Control Gap"
  | "Repeat Finding"
  | "Unusual Pattern";

export type SourceType =
  | "RBI Circular"
  | "Internal Policy"
  | "SOP"
  | "Complaint"
  | "Incident"
  | "Audit Observation"
  | "Ops/SLA Log";

/** A normalized document that lives in the Neev RAG corpus. */
export interface Doc {
  id: string;
  type: SourceType;
  title: string;
  refNo?: string;
  date: string; // ISO
  function: string; // owning function / department
  text: string; // body used for embeddings + retrieval
  tags?: string[];
  branch?: string;
  status?: string;
}

export interface Circular extends Doc {
  type: "RBI Circular";
  effectiveDate: string;
  supersedes?: string;
}

export interface SLARecord {
  id: string;
  process: string;
  function: string;
  branch: string;
  date: string;
  slaHours: number;
  actualHours: number;
  breached: boolean;
  refCircularId?: string;
}

/** A risk finding produced by the detection engine. */
export interface Finding {
  id: string;
  title: string;
  category: RiskCategory;
  severity: Severity;
  score: number; // 0-100 risk score
  function: string;
  branch?: string;
  detectedOn: string;
  status: "open" | "in-review" | "mitigating" | "closed";
  whatIsRisky: string;
  whyItViolates: string;
  impactedRefs: { id: string; label: string; type: SourceType }[];
  recommendedAction: string;
  evidence: string[]; // doc ids / log ids backing the finding
  confidence: number; // 0-1
  repeatCount?: number;
  auditQuestion?: string;
}

export interface FunctionReadiness {
  function: string;
  score: number; // 0-100
  openRisks: number;
  criticalRisks: number;
  trend: number; // delta vs last period
}

export interface BranchHotspot {
  branch: string;
  region: string;
  riskScore: number;
  openFindings: number;
  topCategory: RiskCategory;
}

export interface Overview {
  readinessScore: number;
  readinessDelta: number;
  generatedAt: string;
  counts: {
    openRisks: number;
    critical: number;
    high: number;
    slaBreaches: number;
    repeatFindings: number;
    docsMonitored: number;
  };
  bySeverity: { severity: Severity; count: number }[];
  byCategory: { category: RiskCategory; count: number }[];
  trend: { label: string; risks: number; readiness: number }[];
  functions: FunctionReadiness[];
  hotspots: BranchHotspot[];
}

export interface Digest {
  generatedAt: string;
  period: "daily" | "weekly";
  headline: string;
  executiveSummary: string;
  topRisks: { id: string; title: string; severity: Severity; line: string }[];
  likelyAuditQuestions: string[];
  watchlist: string[];
  modelInfo: string;
}

export interface Citation {
  id: string;
  title: string;
  type: SourceType;
  refNo?: string;
  snippet: string;
  score: number;
}

export interface AskResponse {
  answer: string;
  citations: Citation[];
  modelInfo: string;
}
