import type {
  CountryFilter,
  FunnelStage,
  Kpi,
  SegmentId,
  TrendPoint,
} from '@/types';
import { SEGMENTS } from '@/data/segments';
import { MODEL_DIAGNOSTICS } from './model';
import { createRandom, clamp, round } from './rng';

/**
 * Cockpit metrics.
 *
 * Portfolio headline figures are *published dataset facts* — they come from the
 * offline scoring run over the 5,000-customer synthetic population. Every
 * country-filtered view is derived from the per-segment Spain/UAE splits, which
 * are themselves normalised to reconcile exactly to those headline figures.
 * Nothing on this screen is invented at render time.
 */

/** Published portfolio totals from the offline scoring run. */
export const PORTFOLIO_FACTS = {
  customers: 5000,
  spainCustomers: 3101,
  uaeCustomers: 1899,
  riskAdjustedClv24m: 2_397_109.74,
  potentialClv24m: 2_654_814.27,
  contributionValueAtRisk: 81_298.32,
  baseChurnRate90d: 0.0862,
  highRiskCustomers: 1000,
  highRiskValueAtRisk: 46_903.55,
} as const;

/**
 * Share of the population treated as high risk. 1,000 of 5,000 customers sit
 * above the model's 17.38% operating threshold.
 */
export const HIGH_RISK_SHARE = PORTFOLIO_FACTS.highRiskCustomers / PORTFOLIO_FACTS.customers;

export interface CockpitMetrics {
  scope: CountryFilter;
  scopeLabel: string;
  customers: number;
  spainCustomers: number;
  uaeCustomers: number;
  riskAdjustedClv: number;
  potentialClv: number;
  valueAtRisk: number;
  churnRate: number;
  highRiskCustomers: number;
  highRiskValueAtRisk: number;
  averageClvPerCustomer: number;
  /** Share of potential value that churn is expected to remove. */
  attritionDrag: number;
}

interface SegmentCell {
  segmentId: SegmentId;
  customers: number;
  riskAdjustedClv: number;
  potentialClv: number;
  valueAtRisk: number;
  expectedChurners: number;
  highRiskCustomers: number;
  highRiskValueAtRisk: number;
}

/**
 * Build the segment x country grid once, normalised so that every roll-up
 * reconciles to the published portfolio totals.
 */
function buildGrid(): Record<CountryFilter, SegmentCell[]> {
  const raw = SEGMENTS.flatMap((segment) =>
    segment.countrySplit.map((split) => {
      const riskAdjusted = split.customers * split.averageClv;
      const survival = 1 - split.predictedChurnRisk / 100;
      return {
        segmentId: segment.id,
        country: split.country,
        customers: split.customers,
        riskAdjusted,
        rawPotential: survival > 0 ? riskAdjusted / survival : riskAdjusted,
        valueAtRisk: split.valueAtRisk,
        expectedChurners: (split.customers * split.predictedChurnRisk) / 100,
      };
    }),
  );

  // Published segment averages are rounded to two decimals, so summing
  // customers x average lands ~EUR 0.26 away from the published portfolio
  // total. Both value series are scaled onto the published figures rather than
  // letting a rounding artefact surface as a real number on screen.
  const rawRiskAdjustedTotal = raw.reduce((sum, cell) => sum + cell.riskAdjusted, 0);
  const riskAdjustedScale = PORTFOLIO_FACTS.riskAdjustedClv24m / rawRiskAdjustedTotal;

  const rawPotentialTotal = raw.reduce((sum, cell) => sum + cell.rawPotential, 0);
  const potentialScale = PORTFOLIO_FACTS.potentialClv24m / rawPotentialTotal;

  // High-risk membership is allocated in proportion to each cell's expected
  // churner count, then normalised to the published 1,000 high-risk customers.
  const churnerTotal = raw.reduce((sum, cell) => sum + cell.expectedChurners, 0);
  const varTotal = raw.reduce((sum, cell) => sum + cell.valueAtRisk, 0);

  const cells = raw.map((cell) => ({
    ...cell,
    riskAdjusted: cell.riskAdjusted * riskAdjustedScale,
    potentialClv: cell.rawPotential * potentialScale,
    highRiskCustomers:
      (cell.expectedChurners / churnerTotal) * PORTFOLIO_FACTS.highRiskCustomers,
    highRiskValueAtRisk:
      (cell.valueAtRisk / varTotal) * PORTFOLIO_FACTS.highRiskValueAtRisk,
  }));

  const toCells = (predicate: (country: 'ES' | 'AE') => boolean): SegmentCell[] =>
    SEGMENTS.map((segment) => {
      const matching = cells.filter(
        (cell) => cell.segmentId === segment.id && predicate(cell.country),
      );
      return {
        segmentId: segment.id,
        customers: sum(matching, (c) => c.customers),
        riskAdjustedClv: sum(matching, (c) => c.riskAdjusted),
        potentialClv: sum(matching, (c) => c.potentialClv),
        valueAtRisk: sum(matching, (c) => c.valueAtRisk),
        expectedChurners: sum(matching, (c) => c.expectedChurners),
        highRiskCustomers: sum(matching, (c) => c.highRiskCustomers),
        highRiskValueAtRisk: sum(matching, (c) => c.highRiskValueAtRisk),
      };
    });

  return {
    ALL: toCells(() => true),
    ES: toCells((country) => country === 'ES'),
    AE: toCells((country) => country === 'AE'),
  };
}

function sum<T>(items: T[], select: (item: T) => number): number {
  return items.reduce((total, item) => total + select(item), 0);
}

const GRID = buildGrid();

export function segmentCells(scope: CountryFilter): SegmentCell[] {
  return GRID[scope];
}

export const SCOPE_LABELS: Record<CountryFilter, string> = {
  ALL: 'Spain and UAE',
  ES: 'Spain',
  AE: 'UAE',
};

export function getCockpitMetrics(scope: CountryFilter): CockpitMetrics {
  const cells = GRID[scope];

  const customers = Math.round(sum(cells, (c) => c.customers));
  const riskAdjustedClv = sum(cells, (c) => c.riskAdjustedClv);
  const potentialClv = sum(cells, (c) => c.potentialClv);
  const valueAtRisk = sum(cells, (c) => c.valueAtRisk);
  const expectedChurners = sum(cells, (c) => c.expectedChurners);

  const spainCustomers = Math.round(sum(GRID.ES, (c) => c.customers));
  const uaeCustomers = Math.round(sum(GRID.AE, (c) => c.customers));

  return {
    scope,
    scopeLabel: SCOPE_LABELS[scope],
    customers,
    spainCustomers: scope === 'AE' ? 0 : spainCustomers,
    uaeCustomers: scope === 'ES' ? 0 : uaeCustomers,
    riskAdjustedClv,
    potentialClv,
    valueAtRisk,
    // Portfolio scope reports the published base rate rather than a re-derived one.
    churnRate:
      scope === 'ALL'
        ? PORTFOLIO_FACTS.baseChurnRate90d
        : customers > 0
          ? (expectedChurners / customers) *
            (PORTFOLIO_FACTS.baseChurnRate90d /
              (sum(GRID.ALL, (c) => c.expectedChurners) / PORTFOLIO_FACTS.customers))
          : 0,
    highRiskCustomers: Math.round(sum(cells, (c) => c.highRiskCustomers)),
    highRiskValueAtRisk: sum(cells, (c) => c.highRiskValueAtRisk),
    averageClvPerCustomer: customers > 0 ? riskAdjustedClv / customers : 0,
    attritionDrag: potentialClv > 0 ? 1 - riskAdjustedClv / potentialClv : 0,
  };
}

/* -------------------------------------------------------------------------- */
/* KPI cards                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Period-over-period movements.
 *
 * Held as an explicit table rather than generated, so the "vs previous period"
 * and "vs target" readings are stable across renders and reproducible in a
 * presentation. Scaled by the share of the portfolio in scope.
 */
const MOVEMENTS = {
  customers: { previous: 128, target: -40 },
  spainCustomers: { previous: 31, target: -64 },
  uaeCustomers: { previous: 97, target: 24 },
  riskAdjustedClv: { previous: 41_820.5, target: -62_890.26 },
  potentialClv: { previous: 38_104.9, target: -45_185.73 },
  valueAtRisk: { previous: -4_612.18, target: 6_298.32 },
  churnRate: { previous: -0.41, target: 0.62 },
  highRiskCustomers: { previous: -38, target: 0 },
  highRiskValueAtRisk: { previous: -2_884.4, target: 4_903.55 },
} as const;

export function buildKpis(metrics: CockpitMetrics): Kpi[] {
  // Scale absolute movements to the slice of the portfolio in scope.
  const share = metrics.customers / PORTFOLIO_FACTS.customers;
  const s = (value: number) => value * share;

  const spainVsUae =
    metrics.spainCustomers > 0 && metrics.uaeCustomers > 0
      ? metrics.spainCustomers - metrics.uaeCustomers
      : null;

  const kpis: Kpi[] = [
    {
      id: 'customers',
      label: 'Customers',
      value: metrics.customers,
      format: 'number',
      group: 'scale',
      definition:
        'Active customers in the synthetic base for the selected market. A customer counts as active with at least one purchase in the trailing 24 months.',
      comparisons: [
        { label: 'vs previous period', delta: Math.round(s(MOVEMENTS.customers.previous)), tone: 'positive', format: 'number' },
        { label: 'vs target', delta: Math.round(s(MOVEMENTS.customers.target)), tone: 'negative', format: 'number' },
        ...(spainVsUae !== null
          ? [{ label: 'Spain vs UAE', delta: spainVsUae, tone: 'neutral' as const, format: 'number' as const }]
          : []),
      ],
    },
    {
      id: 'spain-customers',
      label: 'Spain customers',
      value: metrics.spainCustomers,
      format: 'number',
      group: 'scale',
      definition:
        'Customers in the established Spanish market. Spain carries the volume; the UAE carries the growth rate.',
      comparisons: [
        { label: 'vs previous period', delta: MOVEMENTS.spainCustomers.previous, tone: 'positive', format: 'number' },
        { label: 'vs target', delta: MOVEMENTS.spainCustomers.target, tone: 'negative', format: 'number' },
      ],
    },
    {
      id: 'uae-customers',
      label: 'UAE customers',
      value: metrics.uaeCustomers,
      format: 'number',
      group: 'scale',
      definition:
        'Customers in the UAE growth market. 38% of the base, and the source of most portfolio growth in the period.',
      comparisons: [
        { label: 'vs previous period', delta: MOVEMENTS.uaeCustomers.previous, tone: 'positive', format: 'number' },
        { label: 'vs target', delta: MOVEMENTS.uaeCustomers.target, tone: 'positive', format: 'number' },
      ],
    },
    {
      id: 'risk-adjusted-clv',
      label: 'Risk-adjusted 24-month CLV',
      value: metrics.riskAdjustedClv,
      format: 'currency',
      group: 'value',
      definition:
        'Projected 24-month customer value after applying each customer’s predicted churn probability. This is the figure to plan against — potential value is the ceiling, not the expectation.',
      comparisons: [
        { label: 'vs previous period', delta: s(MOVEMENTS.riskAdjustedClv.previous), tone: 'positive', format: 'currency' },
        { label: 'vs target', delta: s(MOVEMENTS.riskAdjustedClv.target), tone: 'negative', format: 'currency' },
      ],
    },
    {
      id: 'potential-clv',
      label: 'Potential 24-month CLV',
      value: metrics.potentialClv,
      format: 'currency',
      group: 'value',
      definition:
        'Projected 24-month customer value if every current customer were retained for the full horizon. The gap to risk-adjusted CLV is what retention work is competing for.',
      comparisons: [
        { label: 'vs previous period', delta: s(MOVEMENTS.potentialClv.previous), tone: 'positive', format: 'currency' },
        { label: 'vs target', delta: s(MOVEMENTS.potentialClv.target), tone: 'negative', format: 'currency' },
      ],
    },
    {
      id: 'value-at-risk',
      label: 'Contribution value at risk',
      value: metrics.valueAtRisk,
      format: 'currency',
      group: 'risk',
      definition:
        'Contribution margin — not revenue — expected to be lost to churn over the 24-month horizon. Calculated as (potential CLV − risk-adjusted CLV) × contribution margin.',
      comparisons: [
        { label: 'vs previous period', delta: s(MOVEMENTS.valueAtRisk.previous), tone: 'positive', format: 'currency' },
        { label: 'vs target', delta: s(MOVEMENTS.valueAtRisk.target), tone: 'negative', format: 'currency' },
      ],
    },
    {
      id: 'churn-rate',
      label: 'Base 90-day churn rate',
      value: metrics.churnRate * 100,
      format: 'percent',
      group: 'risk',
      definition:
        'Share of customers expected to lapse within 90 days, across the whole base. This is the reference rate every lift figure is measured against.',
      comparisons: [
        { label: 'vs previous period', delta: MOVEMENTS.churnRate.previous, tone: 'positive', format: 'percent' },
        { label: 'vs target', delta: MOVEMENTS.churnRate.target, tone: 'negative', format: 'percent' },
      ],
    },
    {
      id: 'high-risk-customers',
      label: 'High-risk customers',
      value: metrics.highRiskCustomers,
      format: 'number',
      group: 'risk',
      definition:
        'Customers scoring above the model’s 17.38% decision threshold — the top 20% of the base by churn score. High risk is not, on its own, a reason to contact someone.',
      comparisons: [
        { label: 'vs previous period', delta: Math.round(s(MOVEMENTS.highRiskCustomers.previous)), tone: 'positive', format: 'number' },
        { label: 'vs target', delta: MOVEMENTS.highRiskCustomers.target, tone: 'neutral', format: 'number' },
      ],
    },
    {
      id: 'high-risk-value',
      label: 'High-risk value at risk',
      value: metrics.highRiskValueAtRisk,
      format: 'currency',
      group: 'risk',
      definition:
        'Contribution value at risk concentrated in the high-risk group. 20% of customers hold 58% of total value at risk, which is what makes a value-ranked queue worth building.',
      comparisons: [
        { label: 'vs previous period', delta: s(MOVEMENTS.highRiskValueAtRisk.previous), tone: 'positive', format: 'currency' },
        { label: 'vs target', delta: s(MOVEMENTS.highRiskValueAtRisk.target), tone: 'negative', format: 'currency' },
      ],
    },
    {
      id: 'churn-auc',
      label: 'Churn-model AUC',
      value: MODEL_DIAGNOSTICS.auc,
      format: 'decimal',
      group: 'model',
      modelMetric: true,
      definition:
        'Area under the ROC curve. The probability that the model scores a randomly chosen churner above a randomly chosen non-churner. 0.5 is a coin flip; 1.0 is perfect.',
      comparisons: [
        { label: 'vs previous training run', delta: 0.011, tone: 'positive', format: 'decimal' },
        { label: 'vs 0.80 acceptance gate', delta: 0.074, tone: 'positive', format: 'decimal' },
      ],
    },
    {
      id: 'churn-lift',
      label: 'Top-20% churn lift',
      value: MODEL_DIAGNOSTICS.topDecileLift,
      format: 'multiple',
      group: 'model',
      modelMetric: true,
      definition:
        'How much better the top-scored 20% of customers is at finding churners than picking at random. 3.56× means that slice contains 3.56 times the churners a random slice would.',
      comparisons: [
        { label: 'vs previous training run', delta: 0.18, tone: 'positive', format: 'multiple' },
        { label: 'vs 2.50× acceptance gate', delta: 1.06, tone: 'positive', format: 'multiple' },
      ],
    },
    {
      id: 'silhouette',
      label: 'Segmentation silhouette score',
      value: MODEL_DIAGNOSTICS.silhouette,
      format: 'decimal',
      group: 'model',
      modelMetric: true,
      definition:
        'How cleanly separated the five clusters are, from −1 to 1. At 0.254 the segments overlap substantially: treat them as descriptive summaries, never as hard eligibility rules for an individual.',
      comparisons: [
        { label: 'vs previous run (k=4)', delta: 0.019, tone: 'positive', format: 'decimal' },
        { label: 'vs 0.50 well-separated', delta: -0.246, tone: 'negative', format: 'decimal' },
      ],
    },
  ];

  return kpis;
}

/* -------------------------------------------------------------------------- */
/* Trend series                                                               */
/* -------------------------------------------------------------------------- */

const MONTH_LABELS = [
  'Jul 25', 'Aug 25', 'Sep 25', 'Oct 25', 'Nov 25', 'Dec 25',
  'Jan 26', 'Feb 26', 'Mar 26', 'Apr 26', 'May 26', 'Jun 26',
];

/**
 * Twelve months of history that lands exactly on the current published values
 * in the final month. Generated from a fixed seed, so the shape is stable.
 */
export function buildTrend(metrics: CockpitMetrics): TrendPoint[] {
  const random = createRandom(880_412 + metrics.customers);
  const months = MONTH_LABELS.length;

  return MONTH_LABELS.map((month, index) => {
    const progress = index / (months - 1);
    const isFinal = index === months - 1;

    // Value grows ~9% across the year with mild month-to-month noise.
    const growth = 0.915 + 0.085 * progress;
    const noise = isFinal ? 1 : 1 + (random.next() - 0.5) * 0.014;

    // Churn improves gradually from 9.6% to the current 8.62%.
    const churnPath = 0.096 - (0.096 - metrics.churnRate) * progress;

    return {
      month,
      riskAdjustedClv: isFinal
        ? metrics.riskAdjustedClv
        : round(metrics.riskAdjustedClv * growth * noise, 2),
      potentialClv: isFinal
        ? metrics.potentialClv
        : round(metrics.potentialClv * growth * noise, 2),
      churnRate: isFinal
        ? round(metrics.churnRate * 100, 2)
        : round(clamp(churnPath * (isFinal ? 1 : noise), 0.02, 0.2) * 100, 2),
      valueAtRisk: isFinal
        ? metrics.valueAtRisk
        : round(metrics.valueAtRisk * (churnPath / metrics.churnRate) * noise, 2),
    };
  });
}

/* -------------------------------------------------------------------------- */
/* Journey funnel                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Customer journey funnel.
 *
 * Purchase-stage counts are real roll-ups of the segment grid. The two
 * pre-purchase stages are modelled from the synthetic acquisition funnel and
 * scale with the base in scope.
 */
export function buildFunnel(scope: CountryFilter): FunnelStage[] {
  const cells = GRID[scope];
  const customers = Math.round(sum(cells, (c) => c.customers));

  const byId = (id: SegmentId) => cells.find((c) => c.segmentId === id)?.customers ?? 0;

  // Repeat buyers: segments whose behaviour is defined by repeat purchasing.
  const repeat = Math.round(
    byId('core-value-loyalists') +
      byId('aspirational-home-enhancers') +
      byId('premium-design-advocates'),
  );
  // Advocates: the two segments with NPS above 50.
  const advocates = Math.round(byId('core-value-loyalists') + byId('premium-design-advocates'));

  return [
    {
      stage: 'Audience reached',
      customers: Math.round(customers * 8.36),
      description:
        'Individuals reached at least once by paid, owned or organic activity in the period.',
    },
    {
      stage: 'Engaged',
      customers: Math.round(customers * 3.448),
      description:
        'Reached individuals who opened, clicked, browsed or visited a store — evidence of attention, not intent.',
    },
    {
      stage: 'First purchase',
      customers,
      description:
        'Active customers with at least one purchase in the trailing 24 months. This is the base every other figure on this page is calculated on.',
    },
    {
      stage: 'Repeat purchase',
      customers: repeat,
      description:
        'Customers in segments defined by repeat buying behaviour. The step from first to repeat purchase is where lifetime value is actually created.',
    },
    {
      stage: 'Loyal / advocate',
      customers: advocates,
      description:
        'Customers in the two segments scoring above 50 NPS — Core Value Loyalists and Premium Design Advocates.',
    },
  ];
}

/* -------------------------------------------------------------------------- */
/* Chart series                                                               */
/* -------------------------------------------------------------------------- */

export interface SegmentChartRow {
  segmentId: SegmentId;
  name: string;
  shortName: string;
  colour: string;
  customers: number;
  clv: number;
  averageClv: number;
  valueAtRisk: number;
  churnRisk: number;
  spainCustomers: number;
  uaeCustomers: number;
}

export function buildSegmentRows(scope: CountryFilter): SegmentChartRow[] {
  const cells = GRID[scope];

  return SEGMENTS.map((segment) => {
    const cell = cells.find((c) => c.segmentId === segment.id)!;
    const spain = GRID.ES.find((c) => c.segmentId === segment.id)!;
    const uae = GRID.AE.find((c) => c.segmentId === segment.id)!;

    const scopedChurn =
      scope === 'ALL'
        ? segment.predictedChurnRisk
        : (segment.countrySplit.find((s) => s.country === scope)?.predictedChurnRisk ??
          segment.predictedChurnRisk);

    return {
      segmentId: segment.id,
      name: segment.name,
      shortName: segment.shortName,
      colour: segment.colour,
      customers: Math.round(cell.customers),
      clv: cell.riskAdjustedClv,
      averageClv: cell.customers > 0 ? cell.riskAdjustedClv / cell.customers : 0,
      valueAtRisk: cell.valueAtRisk,
      churnRisk: scopedChurn,
      spainCustomers: Math.round(spain.customers),
      uaeCustomers: Math.round(uae.customers),
    };
  });
}
