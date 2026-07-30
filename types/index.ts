/**
 * CasaVida Growth & Customer Value Engine — shared domain model.
 *
 * Every figure that flows through these types comes from a synthetic,
 * deterministic dataset. Nothing here reflects a real customer or a real
 * commercial result.
 */

/* -------------------------------------------------------------------------- */
/* Markets & filters                                                          */
/* -------------------------------------------------------------------------- */

export type CountryCode = 'ES' | 'AE';

/** `ALL` is a UI filter value only — it is never stored on a record. */
export type CountryFilter = CountryCode | 'ALL';

export interface Market {
  code: CountryCode;
  name: string;
  shortName: string;
  currency: 'EUR';
  /** Blended contribution margin assumption used for value-at-risk. */
  contributionMargin: number;
  role: 'Established market' | 'Growth market';
  flag: string;
}

export type PeriodId = 'last-30' | 'last-90' | 'last-180' | 'last-365';

export interface Period {
  id: PeriodId;
  label: string;
  days: number;
  /** Short label used in "vs previous period" comparisons. */
  comparisonLabel: string;
}

/* -------------------------------------------------------------------------- */
/* Segmentation                                                               */
/* -------------------------------------------------------------------------- */

export type SegmentId =
  | 'core-value-loyalists'
  | 'at-risk-functional-homemakers'
  | 'aspirational-home-enhancers'
  | 'premium-design-advocates'
  | 'promotion-driven-experimenters';

/** The five-way posture label shown on every segment card. */
export type StrategicPosture = 'Protect' | 'Grow' | 'Rescue' | 'Nurture' | 'Limit';

export interface SegmentCountrySplit {
  country: CountryCode;
  customers: number;
  /** Share of the *segment* located in this market. */
  shareOfSegment: number;
  averageBasket: number;
  averageClv: number;
  predictedChurnRisk: number;
  valueAtRisk: number;
}

export interface Segment {
  id: SegmentId;
  name: string;
  /** Two to four words, used in dense chart legends. */
  shortName: string;
  posture: StrategicPosture;
  strategicAction: string;
  colour: string;
  customers: number;
  /** Share of the 5,000-customer portfolio. */
  portfolioShare: number;
  /** Share of this segment located in the UAE. */
  uaeShare: number;
  averageBasket: number;
  averageClv24m: number;
  predictedChurnRisk: number;
  nps: number;
  valueAtRisk: number;
  countrySplit: SegmentCountrySplit[];
  profile: SegmentProfile;
}

export interface SegmentProfile {
  summary: string;
  behaviour: string[];
  needs: string[];
  valueDrivers: string[];
  sacrifices: string[];
  risks: string[];
  recommendedActions: string[];
  /** Channels and categories that dominate this segment's synthetic behaviour. */
  dominantCategories: string[];
  preferredChannels: string[];
}

/* -------------------------------------------------------------------------- */
/* Customers, churn and next-best action                                      */
/* -------------------------------------------------------------------------- */

export type ChurnReasonCode =
  | 'long-purchase-inactivity'
  | 'high-return-rate'
  | 'reduced-engagement'
  | 'repeated-service-issue'
  | 'promotion-dependence'
  | 'delivery-failure'
  | 'low-nps'
  | 'reduced-purchase-frequency';

export type NextBestActionId =
  | 'human-service-recovery'
  | 'personalised-product-bundle'
  | 'optional-design-consultation'
  | 'value-quality-reassurance'
  | 'delivery-issue-resolution'
  | 'loyalty-benefit-reminder'
  | 'sustainability-evidence-content'
  | 'no-marketing-action'
  | 'suppressed-consent-or-cap';

export type ConsentStatus =
  | 'granted-all'
  | 'granted-service-only'
  | 'granted-email-only'
  | 'withdrawn'
  | 'not-collected';

export type ContactFrequencyStatus = 'within-cap' | 'approaching-cap' | 'at-cap' | 'over-cap';

export type RiskBand = 'low' | 'moderate' | 'elevated' | 'high';

export type ReviewStatus =
  | 'pending-review'
  | 'approved'
  | 'edited'
  | 'suppressed'
  | 'escalated'
  | 'holdout';

export type ModelConfidence = 'low' | 'medium' | 'high';

export interface ScoreContribution {
  /** Human-readable driver name, e.g. "Days since last purchase". */
  feature: string;
  /** Signed contribution to the log-odds of churn. */
  contribution: number;
  /** Observed value for this customer, already formatted for display. */
  observed: string;
  direction: 'increases-risk' | 'reduces-risk';
}

export interface NextBestActionRecommendation {
  action: NextBestActionId;
  label: string;
  rationale: string;
  expectedIncrementalValue: number;
  confidence: ModelConfidence;
  /** True when policy — not the model — determined the outcome. */
  policyDriven: boolean;
  /** Governance guardrail that fired, if any. */
  guardrail?: string;
  requiresHumanApproval: boolean;
}

export interface Customer {
  id: string;
  country: CountryCode;
  segmentId: SegmentId;
  clv24m: number;
  churnProbability: number;
  riskBand: RiskBand;
  valueAtRisk: number;
  lastPurchaseDate: string;
  /** Purchases in the trailing 12 months. */
  purchaseFrequency: number;
  averageBasket: number;
  nps: number;
  returnRate: number;
  primaryChurnReason: ChurnReasonCode;
  consentStatus: ConsentStatus;
  contactFrequencyStatus: ContactFrequencyStatus;
  contactsLast30Days: number;
  openServiceCase: boolean;
  /** True when the customer is reserved as an untreated control. */
  holdout: boolean;
  tenureMonths: number;
  scoreContributions: ScoreContribution[];
  recommendation: NextBestActionRecommendation;
  reviewStatus: ReviewStatus;
}

/** A human decision recorded against a customer recommendation. */
export interface CustomerDecision {
  customerId: string;
  status: ReviewStatus;
  /** Action after any human edit. */
  action: NextBestActionId;
  justification: string;
  decidedBy: string;
  decidedAt: string;
}

/* -------------------------------------------------------------------------- */
/* Initiative portfolio                                                       */
/* -------------------------------------------------------------------------- */

export type PortfolioCriterionId =
  | 'businessImpact'
  | 'growthAlignment'
  | 'dataReadiness'
  | 'feasibility'
  | 'learningSpeed'
  | 'ethicalSafety';

export interface PortfolioCriterion {
  id: PortfolioCriterionId;
  label: string;
  description: string;
  /** Default weight as a fraction of 1. */
  defaultWeight: number;
}

export type PortfolioWeights = Record<PortfolioCriterionId, number>;
export type PortfolioScores = Record<PortfolioCriterionId, number>;

export type InitiativeDecision =
  | 'start-now'
  | 'controlled-pilot'
  | 'integrate-wave-2'
  | 'postpone-wave-3'
  | 'merge-into-platform'
  | 'cancel';

export type InitiativeStatus = 'active' | 'piloting' | 'queued' | 'postponed' | 'merged' | 'stopped';

export type DeliveryTeam = 'data' | 'engineering' | 'crm' | 'marketing' | 'legal' | 'brand';

export interface Initiative {
  id: string;
  name: string;
  summary: string;
  scores: PortfolioScores;
  /** Weighted score under the default weights, kept for reference. */
  baselineScore: number;
  effortWeeks: number;
  decision: InitiativeDecision;
  status: InitiativeStatus;
  owner: string;
  /** Counts toward the strategic work-in-progress limit. */
  strategic: boolean;
  dependencies: string[];
  evidence: string[];
  nextGate: string;
  nextGateDate: string;
  /** 1–5 confidence that the team can execute as scoped. */
  executionConfidence: number;
  teamLoad: Record<DeliveryTeam, number>;
}

export interface TeamCapacity {
  team: DeliveryTeam;
  label: string;
  /** Available person-weeks in the planning window. */
  capacity: number;
}

export type PortfolioActionType = 'start' | 'stop' | 'postpone' | 'merge' | 'cancel' | 'reweight';

/* -------------------------------------------------------------------------- */
/* Experiments                                                                */
/* -------------------------------------------------------------------------- */

export type ExperimentStatus = 'design' | 'running' | 'analysis' | 'complete' | 'stopped';
export type ExperimentRecommendation = 'scale' | 'revise' | 'stop';

export interface ExperimentGuardrail {
  name: string;
  threshold: string;
  observed: string;
  status: 'pass' | 'watch' | 'breach';
}

export interface ExperimentResult {
  /** Primary KPI in the control arm. */
  controlValue: number;
  /** Primary KPI in the treatment arm. */
  treatmentValue: number;
  /** Absolute lift in the primary KPI, treatment minus control. */
  incrementalAbsolute: number;
  /** Relative lift as a fraction. */
  incrementalRelative: number;
  confidenceIntervalLow: number;
  confidenceIntervalHigh: number;
  /** Incremental gross margin generated by the treatment, in euros. */
  incrementalGrossMargin: number;
  /** Campaign plus service cost, in euros. */
  campaignAndServiceCost: number;
  incrementalRomi: number;
  pValue: number;
  statisticallyMeaningful: boolean;
}

export interface Experiment {
  id: string;
  name: string;
  hypothesis: string;
  segmentId: SegmentId | 'multi-segment';
  country: CountryFilter;
  treatment: string;
  control: string;
  primaryKpi: string;
  guardrails: ExperimentGuardrail[];
  startDate: string;
  endDate: string;
  sampleSize: number;
  controlSampleSize: number;
  owner: string;
  status: ExperimentStatus;
  result: ExperimentResult | null;
  recommendation: ExperimentRecommendation | null;
  /** Weekly primary-KPI readings for control and treatment. */
  timeline: Array<{ week: string; control: number; treatment: number }>;
}

export interface ExperimentDecision {
  experimentId: string;
  decision: ExperimentRecommendation;
  justification: string;
  decidedBy: string;
  decidedAt: string;
}

/* -------------------------------------------------------------------------- */
/* Governed GenAI content                                                     */
/* -------------------------------------------------------------------------- */

export type ContentLanguage = 'en' | 'es' | 'ar';
export type ContentChannel = 'email' | 'social' | 'app' | 'banner' | 'product-description';
export type CampaignObjective =
  | 'retention'
  | 'reactivation'
  | 'cross-sell'
  | 'new-market-acquisition'
  | 'loyalty-appreciation'
  | 'sustainability-education';

export interface ApprovedFact {
  id: string;
  claim: string;
  category: string;
  source: string;
  /** ISO date the fact was last verified by the brand team. */
  verifiedOn: string;
  markets: CountryCode[];
}

export type CheckStatus = 'pass' | 'warning' | 'fail' | 'not-applicable';

export interface ComplianceCheck {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
}

export interface ClaimTrace {
  sentence: string;
  /** Approved fact id backing this sentence, or null when unsupported. */
  evidenceId: string | null;
  evidence: string | null;
  supported: boolean;
}

export type DraftStatus = 'draft' | 'in-review' | 'approved' | 'rejected';

export interface GenAiDraft {
  id: string;
  version: number;
  createdAt: string;
  status: DraftStatus;
  request: GenAiRequest;
  subject: string | null;
  body: string;
  callToAction: string;
  /** "template" for the offline deterministic engine, or a model id. */
  engine: string;
  claimTrace: ClaimTrace[];
  unsupportedClaims: string[];
  checks: ComplianceCheck[];
  reviewer: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
}

export interface GenAiRequest {
  country: CountryCode;
  language: ContentLanguage;
  segmentId: SegmentId;
  objective: CampaignObjective;
  channel: ContentChannel;
  productCategory: string;
  approvedFactIds: string[];
  sustainabilityFactIds: string[];
  toneOfVoice: string;
  prohibitedClaims: string[];
  callToAction: string;
}

/* -------------------------------------------------------------------------- */
/* Governance & risk                                                          */
/* -------------------------------------------------------------------------- */

export type Likelihood = 'low' | 'medium' | 'high';
export type Impact = 'low' | 'medium' | 'high' | 'severe';
export type RiskRating = 'low' | 'moderate' | 'high' | 'critical';
export type RiskStatus = 'open' | 'mitigating' | 'monitored' | 'accepted';

export interface GovernanceRisk {
  id: string;
  name: string;
  category: string;
  failureMode: string;
  likelihood: Likelihood;
  impact: Impact;
  rating: RiskRating;
  preventiveControls: string[];
  detectiveControls: string[];
  owner: string;
  reviewDate: string;
  status: RiskStatus;
  /** Conceptual alignment references — not a compliance certification. */
  frameworkReferences: string[];
}

export type GateStatus = 'met' | 'partially-met' | 'not-met';

export interface ReleaseGate {
  id: string;
  name: string;
  purpose: string;
  criteria: Array<{ label: string; status: GateStatus; note: string }>;
  status: GateStatus;
  owner: string;
  decisionRight: string;
}

/* -------------------------------------------------------------------------- */
/* Audit                                                                      */
/* -------------------------------------------------------------------------- */

export type AuditDomain = 'retention' | 'portfolio' | 'genai' | 'experiments' | 'governance';

export interface AuditEvent {
  id: string;
  timestamp: string;
  domain: AuditDomain;
  entityId: string;
  entityLabel: string;
  action: string;
  actor: string;
  justification: string;
  /** Optional before/after snapshot for overrides. */
  previousValue?: string;
  newValue?: string;
}

/* -------------------------------------------------------------------------- */
/* KPIs & dashboard                                                           */
/* -------------------------------------------------------------------------- */

export type KpiFormat = 'currency' | 'percent' | 'number' | 'decimal' | 'multiple';
export type KpiTone = 'positive' | 'neutral' | 'negative';

export interface KpiComparison {
  label: string;
  /** Signed delta expressed in the KPI's own unit. */
  delta: number;
  /** How to read the delta — some KPIs are better when they fall. */
  tone: KpiTone;
  format: KpiFormat;
}

export interface Kpi {
  id: string;
  label: string;
  value: number;
  format: KpiFormat;
  /** One-sentence plain-language definition shown in a tooltip. */
  definition: string;
  comparisons: KpiComparison[];
  group: 'scale' | 'value' | 'risk' | 'model';
  /** Set when the figure is a model diagnostic rather than a business result. */
  modelMetric?: boolean;
}

export interface TrendPoint {
  month: string;
  riskAdjustedClv: number;
  potentialClv: number;
  churnRate: number;
  valueAtRisk: number;
}

export interface FunnelStage {
  stage: string;
  customers: number;
  description: string;
}

export type AlertSeverity = 'info' | 'warning' | 'critical';

export interface DashboardAlert {
  id: string;
  category: 'brand' | 'churn' | 'data-quality' | 'fairness' | 'portfolio-capacity';
  severity: AlertSeverity;
  title: string;
  detail: string;
  recommendedResponse: string;
  owner: string;
  raisedAt: string;
}

export interface ManagementBrief {
  headline: string;
  whatChanged: string[];
  whyItMatters: string[];
  recommendedAction: string[];
  confidence: ModelConfidence;
  confidenceRationale: string;
  humanDecisionRequired: string;
  generatedFor: string;
}

/* -------------------------------------------------------------------------- */
/* Model diagnostics                                                          */
/* -------------------------------------------------------------------------- */

export interface ModelDiagnostics {
  auc: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  decisionThreshold: number;
  baseChurnRate: number;
  topDecileLift: number;
  silhouette: number;
  populationSize: number;
}
