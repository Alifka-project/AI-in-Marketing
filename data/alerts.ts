import type { AuditEvent, CountryFilter, DashboardAlert, ManagementBrief } from '@/types';
import { formatCurrency, formatPercent } from '@/lib/format';
import { getCockpitMetrics, SCOPE_LABELS } from '@/lib/analytics/cockpit';
import { MODEL_DIAGNOSTICS } from '@/lib/analytics/model';

/**
 * Cockpit alerts.
 *
 * One per required category — brand, churn, data quality, fairness and
 * portfolio capacity. Each carries a named owner and a recommended response,
 * because an alert nobody owns is decoration.
 */
export const DASHBOARD_ALERTS: DashboardAlert[] = [
  {
    id: 'alert-portfolio-capacity',
    category: 'portfolio-capacity',
    severity: 'warning',
    title: 'Delivery slots fully committed at 3 of 3',
    detail:
      'Customer 360, the next-best-action engine and the segment experiment engine hold all three strategic slots. Legal & privacy is at 4.5 of 4 person-weeks, so the constraint is a single small team rather than the portfolio as a whole.',
    recommendedResponse:
      'Do not start a fourth strategic initiative. Either complete or stop an active one, or reduce the Legal & privacy call on the running work.',
    owner: 'Marketing Director',
    raisedAt: '2026-06-28T09:15:00Z',
  },
  {
    id: 'alert-churn-concentration',
    category: 'churn',
    severity: 'warning',
    title: 'Value at risk concentrating in two segments',
    detail:
      'At-Risk Functional Homemakers and Promotion-Driven Experimenters together hold €61,321 of the €81,298 total contribution value at risk — 75% of exposure across 32% of customers.',
    recommendedResponse:
      'Work the retention queue by contribution value at risk. Ranking by churn probability alone would treat low-value customers first and spend the budget where it cannot pay back.',
    owner: 'CRM & Retention Lead',
    raisedAt: '2026-06-29T07:40:00Z',
  },
  {
    id: 'alert-genai-brand',
    category: 'brand',
    severity: 'critical',
    title: 'Unsupported-claim rate breached in the GenAI content experiment',
    detail:
      'The expedited single-reviewer approval path produced a 3.40% unsupported-claim rate against a 1.50% threshold. The arm has been stopped. The standard two-stage human review process is unaffected and remains in force.',
    recommendedResponse:
      'Keep the expedited path closed. Complete the claim-tracing accuracy audit on 200 sampled drafts before the 4 September GenAI safety gate.',
    owner: 'Brand & Content Director',
    raisedAt: '2026-06-22T16:05:00Z',
  },
  {
    id: 'alert-data-quality',
    category: 'data-quality',
    severity: 'warning',
    title: 'Consent state still split across three systems',
    detail:
      'Marketing consent is held in the CRM, the app backend and the store loyalty system. The decision engine reads a nightly merge, so a consent withdrawal can take up to 24 hours to take effect everywhere.',
    recommendedResponse:
      'Prioritise consent reconciliation inside Customer 360. Until it lands, treat the 24-hour window as a known control weakness and record it on the data readiness gate.',
    owner: 'Head of Customer Data',
    raisedAt: '2026-06-25T11:20:00Z',
  },
  {
    id: 'alert-fairness',
    category: 'fairness',
    severity: 'info',
    title: 'Fairness slice analysis incomplete ahead of the validation gate',
    detail:
      'Market slices have been reviewed and show no material selection-rate disparity between Spain and the UAE. Language and tenure slices, and the proxy-variable review, are still outstanding.',
    recommendedResponse:
      'Complete the language and tenure slices and the postcode/device proxy review before the 14 August model validation gate. The gate cannot pass on market slices alone.',
    owner: 'Head of Customer Data',
    raisedAt: '2026-06-30T08:00:00Z',
  },
];

export const ALERT_CATEGORY_LABELS: Record<DashboardAlert['category'], string> = {
  brand: 'Brand',
  churn: 'Churn',
  'data-quality': 'Data quality',
  fairness: 'Fairness',
  'portfolio-capacity': 'Portfolio capacity',
};

/* -------------------------------------------------------------------------- */
/* AI management brief                                                        */
/* -------------------------------------------------------------------------- */

/**
 * The management brief is deterministic by design.
 *
 * A summary that changes wording between two people looking at the same
 * dashboard is worse than useless in a management meeting. It is composed from
 * the same figures the KPI cards render, so it can never contradict them.
 */
export function buildManagementBrief(scope: CountryFilter): ManagementBrief {
  const metrics = getCockpitMetrics(scope);
  const scopeLabel = SCOPE_LABELS[scope];

  const shared = {
    confidence: 'medium' as const,
    confidenceRationale:
      'The churn model is strong on synthetic data (AUC 0.874, top-20% lift 3.56×) and the value ranking is sound. Confidence is held at medium — not high — because the segmentation is weakly separated (silhouette 0.254), the uplift assumptions behind expected value are planning estimates rather than measured effects, and no figure here has been validated against real customer behaviour.',
    generatedFor: `${scopeLabel} · 90 days to 30 June 2026`,
  };

  if (scope === 'ES') {
    return {
      ...shared,
      headline: 'Spain is stable and profitable; the exposure is concentrated, not general.',
      whatChanged: [
        `Risk-adjusted 24-month CLV for Spain stands at ${formatCurrency(metrics.riskAdjustedClv)} across ${metrics.customers.toLocaleString('en-GB')} customers.`,
        `Contribution value at risk is ${formatCurrency(metrics.valueAtRisk)}, of which ${formatCurrency(metrics.highRiskValueAtRisk)} sits in the high-risk group.`,
        'At-Risk Functional Homemakers remain overwhelmingly a Spanish problem: 886 of the segment’s 968 customers are here.',
        'Core Value Loyalists — 1,312 customers in Spain — continue to churn at around 1% and need protecting, not promoting.',
      ],
      whyItMatters: [
        'Spain funds the UAE expansion. Value lost here is not replaced by growth-market gains for several years.',
        'The exposure is concentrated in one low-value, high-churn segment, so blanket retention spend across Spain would be poor value.',
        'Discounting into the loyalist base is the fastest way to convert a healthy full-price segment into a promotion-dependent one.',
      ],
      recommendedAction: [
        'Work the Spanish retention queue strictly by contribution value at risk and accept "no marketing action" for the long tail.',
        'Lead with service recovery, not offers, wherever an open case or delivery failure is the recorded cause.',
        'Keep Core Value Loyalists out of discount-led activity entirely and use them as the control benchmark.',
      ],
      humanDecisionRequired:
        'Approve or reject the Spanish retention queue for the coming cycle, and confirm that Core Value Loyalists stay excluded from all discount activity this quarter.',
    };
  }

  if (scope === 'AE') {
    return {
      ...shared,
      headline: 'The UAE is growing on a premium base with a promotion-dependent tail underneath it.',
      whatChanged: [
        `The UAE now holds ${metrics.customers.toLocaleString('en-GB')} customers carrying ${formatCurrency(metrics.riskAdjustedClv)} of risk-adjusted 24-month CLV.`,
        'Premium Design Advocates are 77% UAE-based and average €1,353 of 24-month value each at 0.33% churn risk.',
        'Promotion-Driven Experimenters are 63% UAE-based, churn at 24.51% and average €79 of value.',
        `Contribution value at risk in the market is ${formatCurrency(metrics.valueAtRisk)}, most of it in that promotional tail.`,
      ],
      whyItMatters: [
        'Two very different businesses are running in one market: a high-value design business and a discount-acquired tail that does not repay retention spend.',
        'Promotion dependence distorts the read on genuine growth-market demand and makes the launch look healthier than it is.',
        'The UAE home-enhancer journey experiment shows real cross-category lift, but its contact-frequency guardrail is already on watch at 3.7 of a permitted 4.',
      ],
      recommendedAction: [
        'Scale the UAE home-enhancer journey in stages, holding contact frequency below the cap rather than spending the remaining headroom.',
        'Cut discount depth and frequency for Promotion-Driven Experimenters and test value-based offers against a holdout instead.',
        'Protect Premium Design Advocates with service and access. Route any open service case to a human ahead of any campaign.',
        'Contract Arabic localisation review capacity — it currently blocks the GenAI safety gate for this market.',
      ],
      humanDecisionRequired:
        'Decide whether to scale the UAE home-enhancer journey now in stages or hold it until the contact-frequency guardrail returns to pass, and approve the reduction in promotional depth for the experimenter segment.',
    };
  }

  return {
    ...shared,
    headline:
      'Value is concentrated, exposure is concentrated, and delivery capacity is fully committed — all three at once.',
    whatChanged: [
      `Risk-adjusted 24-month CLV is ${formatCurrency(metrics.riskAdjustedClv)} against a potential of ${formatCurrency(metrics.potentialClv)}, leaving ${formatCurrency(metrics.valueAtRisk)} of contribution value exposed to churn.`,
      `${metrics.highRiskCustomers.toLocaleString('en-GB')} customers sit above the model’s ${formatPercent(MODEL_DIAGNOSTICS.decisionThreshold * 100)} decision threshold and hold ${formatCurrency(metrics.highRiskValueAtRisk)} — 58% of total exposure across 20% of the base.`,
      'Premium Design Advocates are 13.2% of customers and 37% of portfolio value; At-Risk Homemakers and Promotion-Driven Experimenters are 32% of customers and 75% of exposure.',
      'All three strategic delivery slots are in use, and Legal & privacy is committed beyond its four person-week capacity.',
      'The GenAI expedited-approval experiment breached its unsupported-claim guardrail and has been stopped.',
    ],
    whyItMatters: [
      'Concentration cuts both ways: a small number of customers carry most of the value, and a different small number carry most of the risk. Neither is addressed by portfolio-wide activity.',
      'Ranking retention work by churn probability alone would spend the budget on the cheapest customers to lose. Ranking by contribution value at risk is what makes the queue worth running.',
      'With capacity fully committed, adding a fourth initiative would not accelerate anything — it would slow the three that are already running and squeeze the governance steps first.',
      'The guardrail breach is the system working as intended: a safety threshold overrode a positive-looking performance number.',
    ],
    recommendedAction: [
      'Hold the work-in-progress limit at three. Do not start the social and competitor listening initiative until a slot genuinely frees.',
      'Run the retention queue by contribution value at risk, and treat "no marketing action" as a legitimate outcome for low-value, high-risk customers.',
      'Keep the GenAI expedited-approval path closed until the claim-tracing audit clears the 4 September safety gate.',
      'Complete the language and tenure fairness slices and the proxy-variable review before the 14 August model validation gate.',
      'Validate every uplift assumption in the next-best-action engine against a holdout before treating it as a measured effect.',
    ],
    humanDecisionRequired:
      'Confirm the work-in-progress limit stays at three for this cycle, approve the retention queue ranking policy, and decide whether to accept the Legal & privacy overcommitment or rescope one active initiative to relieve it.',
  };
}

/* -------------------------------------------------------------------------- */
/* Seeded audit history                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Pre-existing audit history, so the trail is not empty on first load. New
 * events recorded during a session are appended to this in the demo store.
 */
export const SEED_AUDIT_EVENTS: AuditEvent[] = [
  {
    id: 'audit-seed-001',
    timestamp: '2026-06-22T16:05:00Z',
    domain: 'experiments',
    entityId: 'exp-genai-content',
    entityLabel: 'GenAI-assisted content',
    action: 'Experiment stopped',
    actor: 'Brand & Content Director',
    justification:
      'Unsupported-claim rate reached 3.40% against a 1.50% guardrail threshold. Guardrail breach overrides the primary KPI. Expedited single-reviewer approval path closed; standard two-stage review remains in force.',
    previousValue: 'running',
    newValue: 'stopped',
  },
  {
    id: 'audit-seed-002',
    timestamp: '2026-06-24T10:32:00Z',
    domain: 'portfolio',
    entityId: 'dynamic-individual-pricing',
    entityLabel: 'Dynamic individual pricing',
    action: 'Initiative cancelled',
    actor: 'Marketing Director',
    justification:
      'Ethical safety scored 1 of 5. Individually varied pricing risks proxy discrimination on protected traits and would damage customer trust beyond any margin gained. Cancelled rather than postponed so it does not return in the next planning round.',
    previousValue: 'queued',
    newValue: 'stopped',
  },
  {
    id: 'audit-seed-003',
    timestamp: '2026-06-25T11:20:00Z',
    domain: 'governance',
    entityId: 'risk-privacy-consent',
    entityLabel: 'Privacy and consent',
    action: 'Risk status updated',
    actor: 'Data Protection Officer',
    justification:
      'Consent remains split across three systems with a nightly merge, creating up to a 24-hour lag on withdrawal. Recorded as a known control weakness on the data readiness gate pending Customer 360 reconciliation.',
    previousValue: 'monitored',
    newValue: 'mitigating',
  },
  {
    id: 'audit-seed-004',
    timestamp: '2026-06-26T14:48:00Z',
    domain: 'portfolio',
    entityId: 'loyalty-app-redesign',
    entityLabel: 'Standalone loyalty-app redesign',
    action: 'Initiative merged',
    actor: 'Digital Experience Lead',
    justification:
      'Approximately 60% of scope duplicates Customer 360 identity and consent work, and a separate app would create a second consent store. Loyalty scope moved into the Customer 360 backlog.',
    previousValue: 'queued',
    newValue: 'merged',
  },
  {
    id: 'audit-seed-005',
    timestamp: '2026-06-29T07:40:00Z',
    domain: 'retention',
    entityId: 'queue-policy',
    entityLabel: 'Retention queue ranking policy',
    action: 'Decision policy confirmed',
    actor: 'CRM & Retention Lead',
    justification:
      'Queue ranked by contribution value at risk rather than churn probability. Probability-first ranking was tested and treated a materially lower-value population for the same cost.',
    previousValue: 'churn probability descending',
    newValue: 'contribution value at risk descending',
  },
];
