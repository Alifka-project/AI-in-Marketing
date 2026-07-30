import type { DeliveryTeam, Initiative, InitiativeDecision, TeamCapacity } from '@/types';
import { calculatePriorityScore, DEFAULT_WEIGHTS } from '@/lib/analytics/portfolio';

/**
 * The AI initiative portfolio.
 *
 * Criterion scores are the ones agreed in the prioritisation workshop. Under
 * the default weights (30/20/15/15/10/10) they reproduce the published
 * priority scores exactly — 4.75, 4.50, 4.30, 3.70, 3.70, 3.40, 3.10, 2.30.
 * Changing the weights in the UI recalculates from these same scores.
 *
 * `strategic` marks work that would consume one of the three delivery slots,
 * whatever state it is currently in. Only active and piloting initiatives
 * actually hold a slot, so a queued strategic initiative correctly hits the
 * work-in-progress limit when someone tries to start it. The GenAI content
 * studio is deliberately NOT strategic: containing it to a small pilot is
 * precisely why it was allowed to proceed alongside three full programmes.
 */

/** An initiative before its baseline score is computed from the default weights. */
type InitiativeSeed = Omit<Initiative, 'baselineScore'>;

const SEEDS: InitiativeSeed[] = [
  {
    id: 'customer-360',
    name: 'Customer 360 + CLV/churn cockpit',
    summary:
      'A single governed customer view joining transactions, service history, consent state and model scores, surfaced as the executive cockpit. Everything else in the portfolio depends on it.',
    scores: {
      businessImpact: 5,
      growthAlignment: 5,
      dataReadiness: 4.5,
      feasibility: 4.5,
      learningSpeed: 4.5,
      ethicalSafety: 4.5,
    },
    effortWeeks: 12,
    decision: 'start-now',
    status: 'active',
    owner: 'Head of Customer Data',
    strategic: true,
    dependencies: [],
    evidence: [
      'Churn model reaches 0.874 AUC on the synthetic base, above the 0.80 acceptance gate.',
      'Contribution value at risk of €81,298 is currently invisible to commercial planning.',
      'Consent state is held in three systems today; a single view is a prerequisite for lawful targeting.',
    ],
    nextGate: 'Model validation gate — fairness slice review across market and tenure',
    nextGateDate: '2026-08-14',
    executionConfidence: 4.5,
    teamLoad: { data: 8, engineering: 6, crm: 2, marketing: 1, legal: 1.5, brand: 0.5 },
  },
  {
    id: 'nba-retention',
    name: 'Next-best-action retention engine',
    summary:
      'Turns churn scores into ranked, governed, human-approved retention actions with consent and contact-frequency suppression built into the decision path rather than bolted on afterwards.',
    scores: {
      businessImpact: 5,
      growthAlignment: 5,
      dataReadiness: 4,
      feasibility: 4,
      learningSpeed: 4.5,
      ethicalSafety: 3.5,
    },
    effortWeeks: 10,
    decision: 'start-now',
    status: 'active',
    owner: 'CRM & Retention Lead',
    strategic: true,
    dependencies: ['customer-360'],
    evidence: [
      'The top 20% of customers by score hold 58% of total contribution value at risk.',
      'Ranking by value at risk rather than churn probability changes the treated population substantially.',
      'Suppression rules must be enforced in the engine — reviewer discretion alone is not a control.',
    ],
    nextGate: 'Decision policy gate — suppression rules and override logging signed off by Legal',
    nextGateDate: '2026-08-28',
    executionConfidence: 4,
    teamLoad: { data: 4, engineering: 5, crm: 7, marketing: 3, legal: 2, brand: 0.5 },
  },
  {
    id: 'segment-experiment-engine',
    name: 'Segment experiment engine',
    summary:
      'Standing holdout infrastructure, guardrail monitoring and read-out tooling so that every treatment claim in the portfolio is settled by a controlled test rather than by argument.',
    scores: {
      businessImpact: 4.5,
      growthAlignment: 4.5,
      dataReadiness: 4,
      feasibility: 4,
      learningSpeed: 4.5,
      ethicalSafety: 4,
    },
    effortWeeks: 9,
    decision: 'start-now',
    status: 'active',
    owner: 'Marketing Effectiveness Lead',
    strategic: true,
    dependencies: ['customer-360'],
    evidence: [
      'Every uplift assumption in the next-best-action engine is currently a planning estimate, not a measured effect.',
      'Without a permanent holdout, retention spend cannot be distinguished from natural repurchase.',
      'Fastest learning loop in the portfolio: a read-out every four to six weeks.',
    ],
    nextGate: 'Experiment design gate — power calculation and holdout policy review',
    nextGateDate: '2026-08-07',
    executionConfidence: 4.5,
    teamLoad: { data: 5, engineering: 3, crm: 4, marketing: 5, legal: 1, brand: 1 },
  },
  {
    id: 'genai-content-studio',
    name: 'Governed GenAI content studio',
    summary:
      'Drafting assistant for campaign and product copy, grounded in an approved-fact library, with claim tracing, prohibited-claim detection and mandatory human approval before anything leaves the building.',
    scores: {
      businessImpact: 4,
      growthAlignment: 4,
      dataReadiness: 3,
      feasibility: 4,
      learningSpeed: 4,
      ethicalSafety: 2.5,
    },
    effortWeeks: 8,
    decision: 'controlled-pilot',
    status: 'piloting',
    owner: 'Brand & Content Director',
    strategic: false,
    dependencies: [],
    evidence: [
      'Trilingual output (EN/ES/AR) is a hard requirement for the UAE launch and a real bottleneck today.',
      'Hallucination and greenwashing risk make an ungoverned rollout unacceptable — hence pilot, not launch.',
      'Ethical safety scores 2.5 of 5: the lowest of any initiative still proceeding, and the reason for containment.',
    ],
    nextGate: 'GenAI safety gate — claim-tracing accuracy audit on 200 sampled drafts',
    nextGateDate: '2026-09-04',
    executionConfidence: 3.5,
    teamLoad: { data: 1, engineering: 3, crm: 1, marketing: 3, legal: 2.5, brand: 5 },
  },
  {
    id: 'social-listening',
    name: 'Social and competitor listening',
    summary:
      'Brand, sentiment and competitor monitoring feeding the alert panel. Valuable, but it makes more sense once the customer view it should be joined to actually exists.',
    scores: {
      businessImpact: 3.5,
      growthAlignment: 4,
      dataReadiness: 4,
      feasibility: 4,
      learningSpeed: 4,
      ethicalSafety: 2.5,
    },
    effortWeeks: 7,
    decision: 'integrate-wave-2',
    status: 'queued',
    owner: 'Brand & Content Director',
    strategic: true,
    dependencies: ['customer-360'],
    evidence: [
      'Scores identically to the GenAI studio at 3.70, but has no launch-blocking dependency behind it.',
      'Scraping and intellectual-property exposure caps ethical safety at 2.5 until sourcing is contracted.',
      'Standalone value is limited: the signal is only actionable when joined to the customer view.',
    ],
    nextGate: 'Data readiness gate — licensed data sourcing and IP review',
    nextGateDate: '2026-10-02',
    executionConfidence: 3.5,
    teamLoad: { data: 3, engineering: 2, crm: 0.5, marketing: 2, legal: 2, brand: 3 },
  },
  {
    id: 'ai-style-consultant',
    name: 'AI style consultant',
    summary:
      'Conversational interior-styling assistant for customers. Genuinely attractive to the Aspirational Home Enhancer segment, but the data and platform foundations are not there yet.',
    scores: {
      businessImpact: 4,
      growthAlignment: 4,
      dataReadiness: 2.5,
      feasibility: 2.5,
      learningSpeed: 3,
      ethicalSafety: 3.5,
    },
    effortWeeks: 15,
    decision: 'postpone-wave-3',
    status: 'postponed',
    owner: 'Digital Experience Lead',
    strategic: true,
    dependencies: ['customer-360', 'genai-content-studio'],
    evidence: [
      'Highest effort in the portfolio at 15 weeks, with the second-lowest feasibility score.',
      'Requires a product-attribute and imagery catalogue that does not exist at the needed quality.',
      'Postponing costs little: the underlying customer demand is not time-limited.',
    ],
    nextGate: 'Wave 3 re-scoring — revisit once the product-attribute catalogue lands',
    nextGateDate: '2027-01-15',
    executionConfidence: 2.5,
    teamLoad: { data: 6, engineering: 8, crm: 1, marketing: 2, legal: 1, brand: 3 },
  },
  {
    id: 'loyalty-app-redesign',
    name: 'Standalone loyalty-app redesign',
    summary:
      'A separate loyalty application. The customer need is real, but delivering it standalone duplicates the identity, consent and profile work already inside the Customer 360 programme.',
    scores: {
      businessImpact: 3,
      growthAlignment: 3,
      dataReadiness: 3,
      feasibility: 3,
      learningSpeed: 3,
      ethicalSafety: 4,
    },
    effortWeeks: 11,
    decision: 'merge-into-platform',
    status: 'merged',
    owner: 'Digital Experience Lead',
    strategic: true,
    dependencies: ['customer-360'],
    evidence: [
      'Roughly 60% of the scope overlaps with Customer 360 identity and consent work.',
      'A separate app would create a second consent store — precisely the problem Customer 360 exists to remove.',
      'Merging preserves the customer-facing benefit and removes eleven weeks of duplicated effort.',
    ],
    nextGate: 'Merged — loyalty scope tracked inside the Customer 360 backlog',
    nextGateDate: '2026-09-18',
    executionConfidence: 3,
    teamLoad: { data: 2, engineering: 7, crm: 3, marketing: 2, legal: 1, brand: 2 },
  },
  {
    id: 'dynamic-individual-pricing',
    name: 'Dynamic individual pricing',
    summary:
      'Individually varied prices set by model. Cancelled — not postponed. The fairness, consumer-trust and regulatory exposure is not something better execution would fix.',
    scores: {
      businessImpact: 3,
      growthAlignment: 2,
      dataReadiness: 3,
      feasibility: 2,
      learningSpeed: 1.5,
      ethicalSafety: 1,
    },
    effortWeeks: 14,
    decision: 'cancel',
    status: 'stopped',
    owner: 'Commercial Director',
    strategic: true,
    dependencies: [],
    evidence: [
      'Ethical safety scores 1 of 5 — the only initiative at the floor of the scale.',
      'Charging different customers different prices for the same item risks proxy discrimination on protected traits.',
      'Discovery by customers or press would damage brand trust well beyond any margin gained.',
      'Cancelled on principle rather than deferred, so it does not quietly return in the next planning round.',
    ],
    nextGate: 'Cancelled — no further gate. Decision recorded in the risk register.',
    nextGateDate: '2026-07-10',
    executionConfidence: 2,
    teamLoad: { data: 5, engineering: 6, crm: 2, marketing: 2, legal: 4, brand: 2 },
  },
];

export const INITIATIVES: Initiative[] = SEEDS.map((seed) => ({
  ...seed,
  baselineScore: calculatePriorityScore(seed.scores, DEFAULT_WEIGHTS),
}));

export function initiativeById(id: string): Initiative | undefined {
  return INITIATIVES.find((initiative) => initiative.id === id);
}

export const DECISION_LABELS: Record<InitiativeDecision, string> = {
  'start-now': 'Start now',
  'controlled-pilot': 'Controlled pilot',
  'integrate-wave-2': 'Integrate in Wave 2',
  'postpone-wave-3': 'Postpone to Wave 3',
  'merge-into-platform': 'Merge into platform',
  cancel: 'Cancel',
};

export const STATUS_LABELS: Record<Initiative['status'], string> = {
  active: 'Active',
  piloting: 'Piloting',
  queued: 'Queued',
  postponed: 'Postponed',
  merged: 'Merged',
  stopped: 'Stopped',
};

export const TEAM_CAPACITIES: TeamCapacity[] = [
  { team: 'data', label: 'Data', capacity: 16 },
  { team: 'engineering', label: 'Engineering', capacity: 14 },
  { team: 'crm', label: 'CRM', capacity: 13 },
  { team: 'marketing', label: 'Marketing', capacity: 10 },
  { team: 'legal', label: 'Legal & privacy', capacity: 4 },
  { team: 'brand', label: 'Brand & content', capacity: 6 },
];

export const TEAM_LABELS: Record<DeliveryTeam, string> = {
  data: 'Data',
  engineering: 'Engineering',
  crm: 'CRM',
  marketing: 'Marketing',
  legal: 'Legal & privacy',
  brand: 'Brand & content',
};

/** Reasons offered when a portfolio decision is recorded. */
export const PORTFOLIO_DECISION_REASONS = [
  'Delivery capacity became available',
  'Dependency resolved',
  'Evidence no longer supports the original scoring',
  'Ethical or regulatory concern raised',
  'Scope duplicated by another initiative',
  'Business priority changed',
] as const;
