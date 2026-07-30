import type { Market, Period } from '@/types';

/**
 * Contribution-margin assumptions.
 *
 * Value at risk is always contribution value, never revenue. Spain carries a
 * slightly higher margin because logistics and store-network costs are already
 * amortised in the established market; the UAE growth market absorbs higher
 * fulfilment and market-entry costs. The blended effective rate across the
 * synthetic 5,000-customer portfolio is ~31.5%.
 */
export const MARKETS: Market[] = [
  {
    code: 'ES',
    name: 'Spain',
    shortName: 'ES',
    currency: 'EUR',
    contributionMargin: 0.32,
    role: 'Established market',
    flag: '🇪🇸',
  },
  {
    code: 'AE',
    name: 'United Arab Emirates',
    shortName: 'UAE',
    currency: 'EUR',
    contributionMargin: 0.3,
    role: 'Growth market',
    flag: '🇦🇪',
  },
];

export const MARKET_BY_CODE: Record<Market['code'], Market> = {
  ES: MARKETS[0],
  AE: MARKETS[1],
};

/** Blended contribution margin implied by the synthetic portfolio mix. */
export const BLENDED_CONTRIBUTION_MARGIN = 0.3155;

export function marketName(code: Market['code']): string {
  return code === 'ES' ? 'Spain' : 'UAE';
}

export const PERIODS: Period[] = [
  { id: 'last-30', label: 'Last 30 days', days: 30, comparisonLabel: 'prior 30 days' },
  { id: 'last-90', label: 'Last 90 days', days: 90, comparisonLabel: 'prior 90 days' },
  { id: 'last-180', label: 'Last 180 days', days: 180, comparisonLabel: 'prior 180 days' },
  { id: 'last-365', label: 'Last 12 months', days: 365, comparisonLabel: 'prior 12 months' },
];

export const DEFAULT_PERIOD = 'last-90' as const;

/**
 * Fixed "today" for the demo so that every derived date, trend window and
 * relative label is reproducible across machines, builds and CI runs.
 */
export const DEMO_TODAY = '2026-06-30';
