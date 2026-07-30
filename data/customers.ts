import type {
  ChurnReasonCode,
  ConsentStatus,
  CountryCode,
  Customer,
  ModelConfidence,
  ScoreContribution,
  SegmentId,
} from '@/types';
import { createRandom, DEMO_SEED, clamp, round } from '@/lib/analytics/rng';
import {
  assignRiskBand,
  customerValueAtRisk,
  potentialFromRiskAdjusted,
} from '@/lib/analytics/clv';
import {
  deriveContactStatus,
  recommendNextBestAction,
  rankByValueAtRisk,
} from '@/lib/analytics/next-best-action';
import { addDays, formatDate } from '@/lib/format';
import { SEGMENTS, SEGMENT_BY_ID } from './segments';
import { DEMO_TODAY } from './markets';

/**
 * The High-Value Retention Workbench working set.
 *
 * This is a 48-customer *review queue* drawn from the 5,000-customer synthetic
 * population — the records a retention manager would actually work through in a
 * period, not the whole base. It is generated from a fixed seed so the queue is
 * identical on every machine, build and CI run.
 *
 * The queue over-samples high value at risk on purpose: that is what a
 * value-ranked queue looks like. Portfolio-level statistics must be read from
 * the segment aggregates, never from this working set.
 */

const QUEUE_SIZE = 48;

/**
 * Segment sampling weights for the queue. Weighted toward the segments that
 * actually generate contribution value at risk, so the queue is realistic
 * rather than a proportional sample of the base.
 */
const QUEUE_MIX: Array<{ value: SegmentId; weight: number }> = [
  { value: 'at-risk-functional-homemakers', weight: 34 },
  { value: 'promotion-driven-experimenters', weight: 24 },
  { value: 'core-value-loyalists', weight: 18 },
  { value: 'aspirational-home-enhancers', weight: 15 },
  { value: 'premium-design-advocates', weight: 9 },
];

/** Reason codes that are plausible for each segment's behaviour. */
const SEGMENT_REASONS: Record<SegmentId, Array<{ value: ChurnReasonCode; weight: number }>> = {
  'core-value-loyalists': [
    { value: 'reduced-purchase-frequency', weight: 30 },
    { value: 'delivery-failure', weight: 22 },
    { value: 'reduced-engagement', weight: 20 },
    { value: 'repeated-service-issue', weight: 16 },
    { value: 'long-purchase-inactivity', weight: 12 },
  ],
  'at-risk-functional-homemakers': [
    { value: 'long-purchase-inactivity', weight: 28 },
    { value: 'delivery-failure', weight: 20 },
    { value: 'repeated-service-issue', weight: 17 },
    { value: 'reduced-engagement', weight: 15 },
    { value: 'low-nps', weight: 12 },
    { value: 'high-return-rate', weight: 8 },
  ],
  'aspirational-home-enhancers': [
    { value: 'reduced-purchase-frequency', weight: 30 },
    { value: 'reduced-engagement', weight: 25 },
    { value: 'high-return-rate', weight: 18 },
    { value: 'long-purchase-inactivity', weight: 15 },
    { value: 'delivery-failure', weight: 12 },
  ],
  'premium-design-advocates': [
    { value: 'repeated-service-issue', weight: 30 },
    { value: 'long-purchase-inactivity', weight: 26 },
    { value: 'reduced-purchase-frequency', weight: 22 },
    { value: 'delivery-failure', weight: 12 },
    { value: 'low-nps', weight: 10 },
  ],
  'promotion-driven-experimenters': [
    { value: 'promotion-dependence', weight: 42 },
    { value: 'high-return-rate', weight: 20 },
    { value: 'reduced-engagement', weight: 16 },
    { value: 'low-nps', weight: 12 },
    { value: 'long-purchase-inactivity', weight: 10 },
  ],
};

const CONSENT_MIX: Array<{ value: ConsentStatus; weight: number }> = [
  { value: 'granted-all', weight: 58 },
  { value: 'granted-email-only', weight: 18 },
  { value: 'granted-service-only', weight: 12 },
  { value: 'withdrawn', weight: 8 },
  { value: 'not-collected', weight: 4 },
];

/**
 * Log-odds contributions for the churn score explanation.
 *
 * These mirror the coefficients of the synthetic logistic-regression model.
 * Showing them is what makes a score contestable rather than authoritative.
 */
const REASON_DRIVERS: Record<ChurnReasonCode, { feature: string; weight: number }> = {
  'long-purchase-inactivity': { feature: 'Days since last purchase', weight: 1.42 },
  'high-return-rate': { feature: 'Return rate (12 months)', weight: 1.05 },
  'reduced-engagement': { feature: 'Email and app engagement trend', weight: 0.86 },
  'repeated-service-issue': { feature: 'Service contacts in 90 days', weight: 1.24 },
  'promotion-dependence': { feature: 'Share of orders on promotion', weight: 1.18 },
  'delivery-failure': { feature: 'Failed or late deliveries', weight: 1.33 },
  'low-nps': { feature: 'Latest NPS response', weight: 0.94 },
  'reduced-purchase-frequency': { feature: 'Order frequency trend', weight: 1.11 },
};

function buildScoreContributions(
  reason: ChurnReasonCode,
  customer: {
    daysSinceLastPurchase: number;
    purchaseFrequency: number;
    nps: number;
    returnRate: number;
    tenureMonths: number;
    averageBasket: number;
  },
): ScoreContribution[] {
  const primary = REASON_DRIVERS[reason];

  const contributions: ScoreContribution[] = [
    {
      feature: primary.feature,
      contribution: primary.weight,
      observed: describeDriver(reason, customer),
      direction: 'increases-risk',
    },
    {
      feature: 'Days since last purchase',
      contribution: round(clamp(customer.daysSinceLastPurchase / 180, 0.05, 1.2), 2),
      observed: `${customer.daysSinceLastPurchase} days`,
      direction: 'increases-risk',
    },
    {
      feature: 'Orders in trailing 12 months',
      contribution: round(-clamp(customer.purchaseFrequency * 0.22, 0.05, 1.1), 2),
      observed: `${customer.purchaseFrequency} orders`,
      direction: 'reduces-risk',
    },
    {
      feature: 'Tenure with CasaVida',
      contribution: round(-clamp(customer.tenureMonths / 96, 0.02, 0.6), 2),
      observed: `${customer.tenureMonths} months`,
      direction: 'reduces-risk',
    },
    {
      feature: 'Latest NPS response',
      contribution: round((50 - customer.nps) / 100, 2),
      observed: `${customer.nps}`,
      direction: customer.nps < 50 ? 'increases-risk' : 'reduces-risk',
    },
    {
      feature: 'Average basket value',
      contribution: round(-clamp(customer.averageBasket / 900, 0.02, 0.5), 2),
      observed: `EUR ${customer.averageBasket.toFixed(2)}`,
      direction: 'reduces-risk',
    },
  ];

  // Strongest absolute influence first — that is the order a reviewer needs.
  return contributions
    .filter((c, index, all) => all.findIndex((x) => x.feature === c.feature) === index)
    .sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution))
    .slice(0, 5);
}

function describeDriver(
  reason: ChurnReasonCode,
  customer: { daysSinceLastPurchase: number; returnRate: number; nps: number; purchaseFrequency: number },
): string {
  switch (reason) {
    case 'long-purchase-inactivity':
      return `${customer.daysSinceLastPurchase} days, against a ${'≈'}70-day segment norm`;
    case 'high-return-rate':
      return `${(customer.returnRate * 100).toFixed(1)}% of items returned`;
    case 'reduced-engagement':
      return 'Opens and app sessions down across three consecutive months';
    case 'repeated-service-issue':
      return 'Two or more service contacts on the same order';
    case 'promotion-dependence':
      return 'Over 70% of orders placed inside a promotional window';
    case 'delivery-failure':
      return 'One failed delivery attempt and one late delivery';
    case 'low-nps':
      return `NPS response of ${customer.nps} (detractor)`;
    case 'reduced-purchase-frequency':
    default:
      return `${customer.purchaseFrequency} orders, down from the prior year`;
  }
}

function confidenceFor(tenureMonths: number, purchaseFrequency: number): ModelConfidence {
  // Confidence tracks how much history the model actually has for the customer.
  const evidence = tenureMonths / 12 + purchaseFrequency;
  if (evidence >= 8) return 'high';
  if (evidence >= 4) return 'medium';
  return 'low';
}

function buildCustomers(): Customer[] {
  const random = createRandom(DEMO_SEED);
  const customers: Customer[] = [];

  for (let index = 0; index < QUEUE_SIZE; index += 1) {
    const segmentId = random.weighted(QUEUE_MIX);
    const segment = SEGMENT_BY_ID[segmentId];

    // Country drawn from the segment's real Spain/UAE split.
    const country: CountryCode = random.chance(segment.uaeShare / 100) ? 'AE' : 'ES';
    const split = segment.countrySplit.find((s) => s.country === country)!;

    const averageBasket = round(
      clamp(random.normal(split.averageBasket, split.averageBasket * 0.28), 24, 1400),
      2,
    );

    const purchaseFrequency = clamp(Math.round(random.normal(4.2, 2.1)), 1, 14);
    const tenureMonths = random.int(4, 96);

    // Queue members sit above their segment's mean risk — that is why they are
    // in a review queue at all.
    const churnProbability = round(
      clamp(
        random.normal((split.predictedChurnRisk / 100) * 2.4 + 0.06, 0.075),
        0.012,
        0.87,
      ),
      4,
    );

    const clv24m = round(
      clamp(random.normal(split.averageClv * 1.9, split.averageClv * 0.7), 42, 6400),
      2,
    );

    const daysSinceLastPurchase = clamp(
      Math.round(random.normal(96 + churnProbability * 180, 42)),
      6,
      420,
    );

    const nps = clamp(Math.round(random.normal(segment.nps, 26)), -100, 100);
    const returnRate = round(clamp(random.normal(0.08, 0.07), 0, 0.46), 3);

    const primaryChurnReason = random.weighted(SEGMENT_REASONS[segmentId]);

    const consentStatus = random.weighted(CONSENT_MIX);
    const contactsLast30Days = random.int(0, 6);
    const contactFrequencyStatus = deriveContactStatus(contactsLast30Days);

    const openServiceCase =
      primaryChurnReason === 'repeated-service-issue' || primaryChurnReason === 'delivery-failure'
        ? random.chance(0.55)
        : random.chance(0.08);

    // A tenth of the queue is reserved as an untreated control.
    const holdout = random.chance(0.1);

    const valueAtRisk = round(customerValueAtRisk(clv24m, churnProbability, country), 2);
    const modelConfidence = confidenceFor(tenureMonths, purchaseFrequency);

    const recommendation = recommendNextBestAction({
      segmentId,
      churnProbability,
      valueAtRisk,
      primaryChurnReason,
      consentStatus,
      contactFrequencyStatus,
      openServiceCase,
      holdout,
      nps,
      modelConfidence,
    });

    customers.push({
      id: `CV-${country}-${String(4200 + index * 7).padStart(5, '0')}`,
      country,
      segmentId,
      clv24m,
      churnProbability,
      riskBand: assignRiskBand(churnProbability),
      valueAtRisk,
      lastPurchaseDate: addDays(DEMO_TODAY, -daysSinceLastPurchase),
      purchaseFrequency,
      averageBasket,
      nps,
      returnRate,
      primaryChurnReason,
      consentStatus,
      contactFrequencyStatus,
      contactsLast30Days,
      openServiceCase,
      holdout,
      tenureMonths,
      scoreContributions: buildScoreContributions(primaryChurnReason, {
        daysSinceLastPurchase,
        purchaseFrequency,
        nps,
        returnRate,
        tenureMonths,
        averageBasket,
      }),
      recommendation,
      reviewStatus: holdout ? 'holdout' : 'pending-review',
    });
  }

  // The queue is ranked by contribution value at risk, never by probability.
  return rankByValueAtRisk(customers);
}

export const RETENTION_QUEUE: Customer[] = buildCustomers();

export function customerById(id: string): Customer | undefined {
  return RETENTION_QUEUE.find((customer) => customer.id === id);
}

/** Derived helpers used by the workbench summary strip. */
export const QUEUE_SUMMARY = {
  total: RETENTION_QUEUE.length,
  totalValueAtRisk: round(
    RETENTION_QUEUE.reduce((sum, c) => sum + c.valueAtRisk, 0),
    2,
  ),
  highRisk: RETENTION_QUEUE.filter((c) => c.riskBand === 'high').length,
  suppressed: RETENTION_QUEUE.filter(
    (c) => c.recommendation.action === 'suppressed-consent-or-cap',
  ).length,
  noAction: RETENTION_QUEUE.filter((c) => c.recommendation.action === 'no-marketing-action')
    .length,
  holdout: RETENTION_QUEUE.filter((c) => c.holdout).length,
  actionable: RETENTION_QUEUE.filter((c) => c.recommendation.requiresHumanApproval).length,
  expectedValue: round(
    RETENTION_QUEUE.reduce((sum, c) => sum + c.recommendation.expectedIncrementalValue, 0),
    2,
  ),
};

/** Human-readable "potential vs realised" for the customer detail panel. */
export function customerValueBreakdown(customer: Customer) {
  const potential = potentialFromRiskAdjusted(customer.clv24m, customer.churnProbability);
  return {
    potential: round(potential, 2),
    riskAdjusted: customer.clv24m,
    exposedRevenue: round(potential - customer.clv24m, 2),
    valueAtRisk: customer.valueAtRisk,
    lastPurchaseLabel: formatDate(customer.lastPurchaseDate),
  };
}

export const SEGMENT_OPTIONS = SEGMENTS.map((segment) => ({
  value: segment.id,
  label: segment.name,
}));
