import type { KpiFormat } from '@/types';

/**
 * All formatters are pinned to `en-GB` so server-rendered and client-rendered
 * output match exactly. Locale drift between the two is the most common source
 * of hydration mismatches in a dashboard like this one.
 */
const LOCALE = 'en-GB';

const currency0 = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});

const currency2 = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

const decimal = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const decimal3 = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

/** €2,397,110 — headline figures where cents would be noise. */
export function formatCurrency(value: number): string {
  return currency0.format(value);
}

/** €2,397,109.74 — reconciliation figures where cents matter. */
export function formatCurrencyPrecise(value: number): string {
  return currency2.format(value);
}

/** Compact form for chart axes: €2.4M, €81.3k. */
export function formatCurrencyCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `€${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `€${(value / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  return `€${value.toFixed(0)}`;
}

export function formatNumber(value: number): string {
  return integer.format(value);
}

export function formatDecimal(value: number): string {
  return decimal.format(value);
}

export function formatDecimal3(value: number): string {
  return decimal3.format(value);
}

/** Input is already a percentage: 8.62 -> "8.62%". */
export function formatPercent(value: number, digits = 2): string {
  return `${value.toFixed(digits)}%`;
}

/** Input is a fraction: 0.0862 -> "8.62%". */
export function formatFraction(value: number, digits = 2): string {
  return `${(value * 100).toFixed(digits)}%`;
}

export function formatMultiple(value: number, digits = 2): string {
  return `${value.toFixed(digits)}×`;
}

/** Signed delta with an explicit + for positive movements. */
export function formatDelta(value: number, format: KpiFormat): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  const magnitude = Math.abs(value);
  switch (format) {
    case 'currency':
      return `${sign}${formatCurrency(magnitude)}`;
    case 'percent':
      return `${sign}${magnitude.toFixed(2)} pp`;
    case 'multiple':
      return `${sign}${magnitude.toFixed(2)}×`;
    case 'decimal':
      return `${sign}${magnitude.toFixed(3)}`;
    case 'number':
    default:
      return `${sign}${formatNumber(magnitude)}`;
  }
}

export function formatKpiValue(value: number, format: KpiFormat): string {
  switch (format) {
    case 'currency':
      return formatCurrencyPrecise(value);
    case 'percent':
      return formatPercent(value);
    case 'multiple':
      return formatMultiple(value);
    case 'decimal':
      return formatDecimal3(value);
    case 'number':
    default:
      return formatNumber(value);
  }
}

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
  hour12: false,
});

/** "2026-06-30" -> "30 Jun 2026". Invalid input is returned untouched. */
export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return dateFormatter.format(date);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${dateTimeFormatter.format(date)} UTC`;
}

/** Whole days between two ISO dates, floor'd. */
export function daysBetween(fromIso: string, toIso: string): number {
  const from = new Date(fromIso).getTime();
  const to = new Date(toIso).getTime();
  if (Number.isNaN(from) || Number.isNaN(to)) return 0;
  return Math.floor((to - from) / 86_400_000);
}

/** Add (or subtract) whole days from an ISO date, returning `YYYY-MM-DD`. */
export function addDays(iso: string, days: number): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function titleCase(value: string): string {
  return value
    .split(/[-\s_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * RFC 4180 CSV escaping. Values containing a comma, quote or newline are
 * wrapped in quotes with internal quotes doubled.
 */
export function toCsvValue(value: string | number | boolean): string {
  const raw = String(value);
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function toCsv(headers: string[], rows: Array<Array<string | number | boolean>>): string {
  const lines = [headers.map(toCsvValue).join(',')];
  for (const row of rows) {
    lines.push(row.map(toCsvValue).join(','));
  }
  return lines.join('\r\n');
}
