import { describe, expect, it } from 'vitest';
import {
  aggregateValueAtRisk,
  assignRiskBand,
  contributionMargin,
  customerValueAtRisk,
  potentialFromRiskAdjusted,
  projectPotentialClv,
  riskAdjustedClv,
  RISK_BAND_THRESHOLDS,
} from '@/lib/analytics/clv';
import { getCockpitMetrics, PORTFOLIO_FACTS } from '@/lib/analytics/cockpit';
import { SEGMENTS } from '@/data/segments';
import { f1Score, impliedConfusionMatrix, lift, MODEL_DIAGNOSTICS } from '@/lib/analytics/model';

describe('value-at-risk calculation', () => {
  it('is zero when there is no churn risk', () => {
    expect(customerValueAtRisk(1000, 0, 'ES')).toBe(0);
  });

  it('is zero when the customer has no value', () => {
    expect(customerValueAtRisk(0, 0.5, 'ES')).toBe(0);
  });

  it('applies contribution margin, not revenue', () => {
    // Risk-adjusted 900 at 10% churn implies potential 1000, so 100 of revenue
    // is exposed. At Spain's 32% margin that is 32 of contribution.
    expect(customerValueAtRisk(900, 0.1, 'ES')).toBeCloseTo(32, 6);
  });

  it('uses the market-specific margin', () => {
    const spain = customerValueAtRisk(900, 0.1, 'ES');
    const uae = customerValueAtRisk(900, 0.1, 'AE');
    expect(spain).toBeGreaterThan(uae);
    expect(uae).toBeCloseTo(30, 6);
    expect(contributionMargin('ES')).toBe(0.32);
    expect(contributionMargin('AE')).toBe(0.3);
  });

  it('rises monotonically with churn probability', () => {
    const low = customerValueAtRisk(1000, 0.05, 'ES');
    const mid = customerValueAtRisk(1000, 0.25, 'ES');
    const high = customerValueAtRisk(1000, 0.6, 'ES');
    expect(mid).toBeGreaterThan(low);
    expect(high).toBeGreaterThan(mid);
  });

  it('handles non-finite input without producing NaN', () => {
    expect(customerValueAtRisk(1000, Number.NaN, 'ES')).toBe(0);
    expect(Number.isFinite(customerValueAtRisk(1000, Number.POSITIVE_INFINITY, 'ES'))).toBe(true);
  });

  it('aggregates across a mixed-market portfolio', () => {
    const total = aggregateValueAtRisk([
      { clv24m: 900, churnProbability: 0.1, country: 'ES' },
      { clv24m: 900, churnProbability: 0.1, country: 'AE' },
    ]);
    expect(total).toBeCloseTo(62, 6);
  });

  it('round-trips risk-adjusted and potential value', () => {
    const potential = projectPotentialClv(120, 5);
    const adjusted = riskAdjustedClv(potential, 0.18);
    expect(potentialFromRiskAdjusted(adjusted, 0.18)).toBeCloseTo(potential, 6);
  });

  it('discounts future contribution, so CLV is below the undiscounted total', () => {
    const undiscounted = 120 * 5 * 2; // 2 years at 5 orders of 120
    expect(projectPotentialClv(120, 5)).toBeLessThan(undiscounted);
    expect(projectPotentialClv(120, 5)).toBeGreaterThan(undiscounted * 0.9);
  });

  it('returns zero for impossible inputs', () => {
    expect(projectPotentialClv(0, 5)).toBe(0);
    expect(projectPotentialClv(120, 0)).toBe(0);
    expect(projectPotentialClv(-10, 5)).toBe(0);
  });
});

describe('churn-risk band assignment', () => {
  it('assigns bands at the documented thresholds', () => {
    expect(assignRiskBand(0.0)).toBe('low');
    expect(assignRiskBand(0.049)).toBe('low');
    expect(assignRiskBand(RISK_BAND_THRESHOLDS.moderate)).toBe('moderate');
    expect(assignRiskBand(0.099)).toBe('moderate');
    expect(assignRiskBand(RISK_BAND_THRESHOLDS.elevated)).toBe('elevated');
    expect(assignRiskBand(0.1737)).toBe('elevated');
    expect(assignRiskBand(RISK_BAND_THRESHOLDS.high)).toBe('high');
    expect(assignRiskBand(0.95)).toBe('high');
  });

  it('cuts the high band at the model decision threshold', () => {
    expect(RISK_BAND_THRESHOLDS.high).toBe(MODEL_DIAGNOSTICS.decisionThreshold);
  });

  it('treats invalid input as low risk rather than throwing', () => {
    expect(assignRiskBand(Number.NaN)).toBe('low');
    expect(assignRiskBand(-1)).toBe('low');
  });
});

describe('published portfolio figures reconcile', () => {
  it('segment customer counts total 5,000', () => {
    const total = SEGMENTS.reduce((sum, segment) => sum + segment.customers, 0);
    expect(total).toBe(PORTFOLIO_FACTS.customers);
  });

  it('segment portfolio shares total 100%', () => {
    const total = SEGMENTS.reduce((sum, segment) => sum + segment.portfolioShare, 0);
    expect(total).toBeCloseTo(100, 2);
  });

  it('segment value at risk totals the published €81,298.32', () => {
    const total = SEGMENTS.reduce((sum, segment) => sum + segment.valueAtRisk, 0);
    expect(total).toBeCloseTo(PORTFOLIO_FACTS.contributionValueAtRisk, 2);
  });

  it('UAE shares reconcile to the published 1,899 UAE customers', () => {
    const uae = SEGMENTS.reduce(
      (sum, segment) => sum + Math.round((segment.customers * segment.uaeShare) / 100),
      0,
    );
    expect(uae).toBe(PORTFOLIO_FACTS.uaeCustomers);
  });

  it('country splits reconcile to the segment totals they were derived from', () => {
    for (const segment of SEGMENTS) {
      const customers = segment.countrySplit.reduce((sum, split) => sum + split.customers, 0);
      expect(customers).toBe(segment.customers);

      const weightedClv =
        segment.countrySplit.reduce(
          (sum, split) => sum + split.customers * split.averageClv,
          0,
        ) / segment.customers;
      expect(weightedClv).toBeCloseTo(segment.averageClv24m, 6);

      const varTotal = segment.countrySplit.reduce((sum, split) => sum + split.valueAtRisk, 0);
      expect(varTotal).toBeCloseTo(segment.valueAtRisk, 6);
    }
  });

  it('cockpit roll-ups match the published portfolio totals', () => {
    const all = getCockpitMetrics('ALL');
    expect(all.customers).toBe(PORTFOLIO_FACTS.customers);
    expect(all.riskAdjustedClv).toBeCloseTo(PORTFOLIO_FACTS.riskAdjustedClv24m, 2);
    expect(all.potentialClv).toBeCloseTo(PORTFOLIO_FACTS.potentialClv24m, 2);
    expect(all.valueAtRisk).toBeCloseTo(PORTFOLIO_FACTS.contributionValueAtRisk, 2);
    expect(all.highRiskCustomers).toBe(PORTFOLIO_FACTS.highRiskCustomers);
    expect(all.highRiskValueAtRisk).toBeCloseTo(PORTFOLIO_FACTS.highRiskValueAtRisk, 2);
    expect(all.churnRate).toBeCloseTo(PORTFOLIO_FACTS.baseChurnRate90d, 6);
  });

  it('market views sum back to the portfolio view', () => {
    const all = getCockpitMetrics('ALL');
    const spain = getCockpitMetrics('ES');
    const uae = getCockpitMetrics('AE');

    expect(spain.customers).toBe(PORTFOLIO_FACTS.spainCustomers);
    expect(uae.customers).toBe(PORTFOLIO_FACTS.uaeCustomers);
    expect(spain.customers + uae.customers).toBe(all.customers);
    expect(spain.riskAdjustedClv + uae.riskAdjustedClv).toBeCloseTo(all.riskAdjustedClv, 2);
    expect(spain.valueAtRisk + uae.valueAtRisk).toBeCloseTo(all.valueAtRisk, 2);
  });
});

describe('model diagnostics', () => {
  it('reproduces the published F1 from precision and recall', () => {
    expect(f1Score(MODEL_DIAGNOSTICS.precision, MODEL_DIAGNOSTICS.recall)).toBeCloseTo(
      MODEL_DIAGNOSTICS.f1,
      4,
    );
  });

  it('returns zero F1 when precision and recall are both zero', () => {
    expect(f1Score(0, 0)).toBe(0);
  });

  it('implies a confusion matrix consistent with the published accuracy', () => {
    const matrix = impliedConfusionMatrix();
    expect(
      matrix.truePositives + matrix.falsePositives + matrix.trueNegatives + matrix.falseNegatives,
    ).toBe(MODEL_DIAGNOSTICS.populationSize);
    // Whole-customer rounding means the implied accuracy sits within 0.1pp.
    expect(Math.abs(matrix.impliedAccuracy - MODEL_DIAGNOSTICS.accuracy)).toBeLessThan(0.001);
  });

  it('reproduces the published top-20% lift from the implied matrix', () => {
    const matrix = impliedConfusionMatrix();
    const sliceSize = MODEL_DIAGNOSTICS.populationSize * 0.2;
    expect(lift(matrix.truePositives, sliceSize, MODEL_DIAGNOSTICS.baseChurnRate)).toBeCloseTo(
      MODEL_DIAGNOSTICS.topDecileLift,
      1,
    );
  });

  it('guards against divide-by-zero in the lift calculation', () => {
    expect(lift(10, 0, 0.1)).toBe(0);
    expect(lift(10, 100, 0)).toBe(0);
  });
});
