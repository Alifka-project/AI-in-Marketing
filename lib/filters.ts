import type { CountryFilter, PeriodId, SegmentId } from '@/types';
import { SEGMENT_IDS } from '@/data/segments';
import { DEFAULT_PERIOD, PERIODS } from '@/data/markets';

/**
 * Global filter state lives in the URL, not in React state.
 *
 * That keeps every page a server component — the data is filtered on the
 * server and shipped as HTML — and it makes any view shareable: a manager can
 * send a colleague a link to "UAE, Premium Design Advocates, last 12 months"
 * and they see exactly the same screen.
 */

export interface GlobalFilters {
  country: CountryFilter;
  segment: SegmentId | 'ALL';
  period: PeriodId;
}

export const DEFAULT_FILTERS: GlobalFilters = {
  country: 'ALL',
  segment: 'ALL',
  period: DEFAULT_PERIOD,
};

/** Next 15 delivers `searchParams` as a promise of possibly-repeated values. */
export type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Parse permissively — an unknown or malformed value falls back to the default. */
export function parseFilters(params: SearchParams | undefined): GlobalFilters {
  const country = first(params?.country);
  const segment = first(params?.segment);
  const period = first(params?.period);

  return {
    country: country === 'ES' || country === 'AE' ? country : 'ALL',
    segment: SEGMENT_IDS.includes(segment as SegmentId) ? (segment as SegmentId) : 'ALL',
    period: PERIODS.some((p) => p.id === period) ? (period as PeriodId) : DEFAULT_PERIOD,
  };
}

/** Serialise filters back to a query string, omitting defaults to keep URLs short. */
export function filtersToQuery(filters: GlobalFilters): string {
  const params = new URLSearchParams();
  if (filters.country !== DEFAULT_FILTERS.country) params.set('country', filters.country);
  if (filters.segment !== DEFAULT_FILTERS.segment) params.set('segment', filters.segment);
  if (filters.period !== DEFAULT_FILTERS.period) params.set('period', filters.period);
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function periodLabel(period: PeriodId): string {
  return PERIODS.find((p) => p.id === period)?.label ?? 'Last 90 days';
}

export function periodComparisonLabel(period: PeriodId): string {
  return PERIODS.find((p) => p.id === period)?.comparisonLabel ?? 'prior 90 days';
}

export const COUNTRY_OPTIONS: Array<{ value: CountryFilter; label: string }> = [
  { value: 'ALL', label: 'All markets' },
  { value: 'ES', label: 'Spain' },
  { value: 'AE', label: 'UAE' },
];
