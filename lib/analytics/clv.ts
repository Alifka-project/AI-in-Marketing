import type { CountryCode, RiskBand } from '@/types';
import { MARKET_BY_CODE } from '@/data/markets';

/**
 * Customer lifetime value and value at risk.
 *
 * Definitions used consistently across the whole platform:
 *
 *   potentialClv     Expected 24-month revenue value if the customer is
 *                    retained for the full horizon.
 *   riskAdjustedClv  potentialClv x (1 - churnProbability). This is the figure
 *                    reported as "24-month CLV" on every screen.
 *   valueAtRisk      (potentialClv - riskAdjustedClv) x contributionMargin.
 *                    Contribution value, never revenue — the amount actually
 *                    lost from the P&L if the customer churns.
 *
 * The margin is market-specific (Spain 32%, UAE 30%) because the growth market
 * absorbs higher fulfilment and market-entry cost.
 */

export const CLV_HORIZON_MONTHS = 24;

/** Monthly discount rate applied to future contribution. ~6% annual. */
export const MONTHLY_DISCOUNT_RATE = 0.005;

export function contributionMargin(country: CountryCode): number {
  return MARKET_BY_CODE[country].contributionMargin;
}

/**
 * Bottom-up CLV: a customer buying `frequencyPerYear` times at `averageBasket`
 * over a 24-month horizon, discounted monthly and adjusted for survival.
 */
export function projectPotentialClv(averageBasket: number, frequencyPerYear: number): number {
  if (averageBasket <= 0 || frequencyPerYear <= 0) return 0;
  const monthlyRevenue = (averageBasket * frequencyPerYear) / 12;
  let total = 0;
  for (let month = 1; month <= CLV_HORIZON_MONTHS; month += 1) {
    total += monthlyRevenue / (1 + MONTHLY_DISCOUNT_RATE) ** month;
  }
  return total;
}

/** Apply churn drag to a potential value. `churnProbability` is a fraction. */
export function riskAdjustedClv(potentialClv: number, churnProbability: number): number {
  return potentialClv * (1 - clampProbability(churnProbability));
}

/** Recover the potential value from a reported risk-adjusted value. */
export function potentialFromRiskAdjusted(
  riskAdjusted: number,
  churnProbability: number,
): number {
  const survival = 1 - clampProbability(churnProbability);
  if (survival <= 0) return riskAdjusted;
  return riskAdjusted / survival;
}

/**
 * Contribution value at risk for a single customer.
 *
 * `clv24m` is the risk-adjusted value already reported on the record, so the
 * exposed contribution is derived from the churn-implied gap above it.
 */
export function customerValueAtRisk(
  clv24m: number,
  churnProbability: number,
  country: CountryCode,
): number {
  const p = clampProbability(churnProbability);
  if (clv24m <= 0 || p <= 0) return 0;
  const potential = potentialFromRiskAdjusted(clv24m, p);
  return (potential - clv24m) * contributionMargin(country);
}

/** Portfolio-level roll-up used by the cockpit KPI cards. */
export function aggregateValueAtRisk(
  customers: Array<{ clv24m: number; churnProbability: number; country: CountryCode }>,
): number {
  return customers.reduce(
    (sum, c) => sum + customerValueAtRisk(c.clv24m, c.churnProbability, c.country),
    0,
  );
}

/**
 * Risk banding.
 *
 * Bands are cut against the churn model's operating threshold (17.38%) rather
 * than at arbitrary round numbers, so "high" means "above the threshold the
 * model was actually tuned for".
 */
export const RISK_BAND_THRESHOLDS = {
  moderate: 0.05,
  elevated: 0.1,
  high: 0.1738,
} as const;

export function assignRiskBand(churnProbability: number): RiskBand {
  const p = clampProbability(churnProbability);
  if (p >= RISK_BAND_THRESHOLDS.high) return 'high';
  if (p >= RISK_BAND_THRESHOLDS.elevated) return 'elevated';
  if (p >= RISK_BAND_THRESHOLDS.moderate) return 'moderate';
  return 'low';
}

export const RISK_BAND_LABELS: Record<RiskBand, string> = {
  low: 'Low',
  moderate: 'Moderate',
  elevated: 'Elevated',
  high: 'High',
};

export const RISK_BAND_ORDER: RiskBand[] = ['high', 'elevated', 'moderate', 'low'];

function clampProbability(p: number): number {
  if (!Number.isFinite(p)) return 0;
  return Math.min(0.9999, Math.max(0, p));
}

export { clampProbability };
