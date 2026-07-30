'use client';

import { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Search, SlidersHorizontal, X } from 'lucide-react';
import { toast } from 'sonner';

import type { CountryFilter, Segment } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PostureBadge } from '@/components/shared/posture-badge';
import { InfoTip } from '@/components/shared/info-tip';
import { formatCurrency, formatNumber, formatPercent, toCsv } from '@/lib/format';
import { cn } from '@/lib/utils';

type SortKey =
  | 'name'
  | 'customers'
  | 'portfolioShare'
  | 'uaeShare'
  | 'averageBasket'
  | 'averageClv24m'
  | 'predictedChurnRisk'
  | 'nps'
  | 'valueAtRisk';

const COLUMNS: Array<{
  key: SortKey;
  label: string;
  numeric: boolean;
  definition?: string;
}> = [
  { key: 'name', label: 'Segment', numeric: false },
  { key: 'customers', label: 'Customers', numeric: true },
  {
    key: 'portfolioShare',
    label: 'Portfolio share',
    numeric: true,
    definition: 'Share of the 5,000-customer active base held by this segment.',
  },
  {
    key: 'uaeShare',
    label: 'UAE share',
    numeric: true,
    definition: 'Share of this segment located in the UAE growth market, rather than Spain.',
  },
  { key: 'averageBasket', label: 'Avg basket', numeric: true },
  {
    key: 'averageClv24m',
    label: 'Avg 24m CLV',
    numeric: true,
    definition:
      'Average risk-adjusted 24-month customer lifetime value: projected value after applying predicted churn.',
  },
  {
    key: 'predictedChurnRisk',
    label: 'Churn risk',
    numeric: true,
    definition: 'Average predicted probability that a customer in this segment lapses within 90 days.',
  },
  {
    key: 'nps',
    label: 'NPS',
    numeric: true,
    definition:
      'Net Promoter Score, from −100 to +100. Above 50 is generally read as strong advocacy.',
  },
  {
    key: 'valueAtRisk',
    label: 'Value at risk',
    numeric: true,
    definition:
      'Contribution margin — not revenue — expected to be lost to churn across this segment over 24 months.',
  },
];

interface SegmentTableProps {
  segments: Segment[];
  scope: CountryFilter;
  onSelect: (segment: Segment) => void;
}

/**
 * Searchable, sortable segment table.
 *
 * Rows collapse to stacked cards below the `md` breakpoint — a nine-column
 * data grid is unreadable on a phone, and horizontal scrolling is not a fix.
 */
export function SegmentTable({ segments, scope, onSelect }: SegmentTableProps) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('valueAtRisk');
  const [ascending, setAscending] = useState(false);

  const scoped = useMemo(
    () =>
      segments.map((segment) => {
        if (scope === 'ALL') return segment;
        const split = segment.countrySplit.find((item) => item.country === scope);
        if (!split) return segment;
        return {
          ...segment,
          customers: split.customers,
          averageBasket: split.averageBasket,
          averageClv24m: split.averageClv,
          predictedChurnRisk: split.predictedChurnRisk,
          valueAtRisk: split.valueAtRisk,
        } satisfies Segment;
      }),
    [segments, scope],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched = needle
      ? scoped.filter(
          (segment) =>
            segment.name.toLowerCase().includes(needle) ||
            segment.posture.toLowerCase().includes(needle) ||
            segment.strategicAction.toLowerCase().includes(needle) ||
            segment.profile.summary.toLowerCase().includes(needle),
        )
      : scoped;

    return [...matched].sort((a, b) => {
      const left = a[sortKey];
      const right = b[sortKey];
      const comparison =
        typeof left === 'string' && typeof right === 'string'
          ? left.localeCompare(right)
          : Number(left) - Number(right);
      return ascending ? comparison : -comparison;
    });
  }, [scoped, query, sortKey, ascending]);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setAscending((previous) => !previous);
    } else {
      setSortKey(key);
      setAscending(key === 'name');
    }
  };

  const exportCsv = () => {
    const csv = toCsv(
      [
        'Segment',
        'Posture',
        'Strategic action',
        'Customers',
        'Portfolio share %',
        'UAE share %',
        'Average basket EUR',
        'Average 24-month CLV EUR',
        'Predicted churn risk %',
        'NPS',
        'Contribution value at risk EUR',
        'Market scope',
      ],
      filtered.map((segment) => [
        segment.name,
        segment.posture,
        segment.strategicAction,
        segment.customers,
        segment.portfolioShare.toFixed(2),
        segment.uaeShare.toFixed(2),
        segment.averageBasket.toFixed(2),
        segment.averageClv24m.toFixed(2),
        segment.predictedChurnRisk.toFixed(2),
        segment.nps.toFixed(2),
        segment.valueAtRisk.toFixed(2),
        scope === 'ALL' ? 'Spain and UAE' : scope === 'ES' ? 'Spain' : 'UAE',
      ]),
    );

    try {
      const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `casavida-segments-${scope.toLowerCase()}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Segment data exported', {
        description: `${filtered.length} segment${filtered.length === 1 ? '' : 's'} written to CSV. Synthetic demonstration data.`,
      });
    } catch {
      toast.error('Export failed', {
        description: 'The browser blocked the download. Check your download settings and try again.',
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <label htmlFor="segment-search" className="sr-only">
            Search segments
          </label>
          <Input
            id="segment-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name, posture or behaviour…"
            className="pl-8 pr-8"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <Button variant="outline" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
          <Download aria-hidden="true" />
          Export CSV
        </Button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-12 text-center">
          <SlidersHorizontal
            className="mx-auto h-6 w-6 text-muted-foreground/60"
            aria-hidden="true"
          />
          <p className="mt-3 text-sm font-medium text-brand-navy">No segments match “{query}”</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Try a posture (protect, grow, rescue, nurture, limit) or a behaviour keyword.
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={() => setQuery('')}>
            Clear search
          </Button>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block">
            <Table aria-label="Customer segments, sortable">
              <TableHeader>
                <TableRow>
                  {COLUMNS.map((column) => (
                    <TableHead
                      key={column.key}
                      className={cn(column.numeric && 'text-right')}
                      aria-sort={
                        sortKey === column.key
                          ? ascending
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                      }
                    >
                      <span
                        className={cn(
                          'inline-flex items-center gap-1',
                          column.numeric && 'flex-row-reverse',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort(column.key)}
                          className="inline-flex items-center gap-1 rounded transition-colors hover:text-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {column.label}
                          <ArrowUpDown
                            className={cn(
                              'h-3 w-3 transition-opacity',
                              sortKey === column.key ? 'opacity-100' : 'opacity-30',
                            )}
                            aria-hidden="true"
                          />
                        </button>
                        {column.definition && (
                          <InfoTip label={column.label} content={column.definition} />
                        )}
                      </span>
                    </TableHead>
                  ))}
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {filtered.map((segment) => (
                  <TableRow key={segment.id}>
                    <TableCell className="min-w-[210px]">
                      <span className="flex flex-col gap-1">
                        <span className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: segment.colour }}
                            aria-hidden="true"
                          />
                          <span className="font-medium text-brand-navy">{segment.name}</span>
                        </span>
                        <PostureBadge posture={segment.posture} className="w-fit" />
                      </span>
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {formatNumber(segment.customers)}
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {formatPercent(segment.portfolioShare)}
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {formatPercent(segment.uaeShare)}
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {formatCurrency(segment.averageBasket)}
                    </TableCell>
                    <TableCell className="tabular text-right font-medium">
                      {formatCurrency(segment.averageClv24m)}
                    </TableCell>
                    <TableCell className="tabular text-right">
                      <Badge
                        variant={
                          segment.predictedChurnRisk >= 15
                            ? 'risk'
                            : segment.predictedChurnRisk >= 5
                              ? 'warning'
                              : 'success'
                        }
                      >
                        {formatPercent(segment.predictedChurnRisk)}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {segment.nps.toFixed(1)}
                    </TableCell>
                    <TableCell className="tabular text-right font-medium text-brand-risk">
                      {formatCurrency(segment.valueAtRisk)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => onSelect(segment)}>
                        Profile
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-3 md:hidden">
            {filtered.map((segment) => (
              <li key={segment.id}>
                <article className="rounded-lg border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-brand-navy">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: segment.colour }}
                        aria-hidden="true"
                      />
                      {segment.name}
                    </h3>
                    <PostureBadge posture={segment.posture} className="shrink-0" />
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    {[
                      { label: 'Customers', value: formatNumber(segment.customers) },
                      { label: 'UAE share', value: formatPercent(segment.uaeShare) },
                      { label: 'Avg basket', value: formatCurrency(segment.averageBasket) },
                      { label: 'Avg 24m CLV', value: formatCurrency(segment.averageClv24m) },
                      {
                        label: 'Churn risk',
                        value: formatPercent(segment.predictedChurnRisk),
                      },
                      { label: 'NPS', value: segment.nps.toFixed(1) },
                      {
                        label: 'Value at risk',
                        value: formatCurrency(segment.valueAtRisk),
                      },
                      { label: 'Portfolio share', value: formatPercent(segment.portfolioShare) },
                    ].map((item) => (
                      <div key={item.label}>
                        <dt className="text-muted-foreground">{item.label}</dt>
                        <dd className="tabular mt-0.5 font-medium text-foreground">{item.value}</dd>
                      </div>
                    ))}
                  </dl>

                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={() => onSelect(segment)}
                  >
                    View full profile
                  </Button>
                </article>
              </li>
            ))}
          </ul>

          <p className="text-xs text-muted-foreground">
            Showing {filtered.length} of {segments.length} segments
            {scope !== 'ALL' && ` · figures scoped to ${scope === 'ES' ? 'Spain' : 'the UAE'}`}.
          </p>
        </>
      )}
    </div>
  );
}
