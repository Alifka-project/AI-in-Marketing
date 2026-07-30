'use client';

import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  BadgeCheck,
  Ban,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  ShieldQuestion,
  UserX,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import type { Customer, CustomerDecision, RiskBand } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { InfoTip } from '@/components/shared/info-tip';
import { CustomerDetailPanel } from '@/components/dashboard/customer-detail-panel';
import { SEGMENT_BY_ID } from '@/data/segments';
import {
  CHURN_REASON_LABELS,
  CONSENT_LABELS,
  CONTACT_STATUS_LABELS,
  NEXT_BEST_ACTION_LABELS,
} from '@/lib/analytics/next-best-action';
import { RISK_BAND_LABELS, RISK_BAND_ORDER } from '@/lib/analytics/clv';
import { useDemoStore } from '@/lib/store/use-demo-store';
import { formatCurrency, formatDate, formatFraction, toCsv } from '@/lib/format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;

type SortKey = 'valueAtRisk' | 'churnProbability' | 'clv24m' | 'lastPurchaseDate' | 'expectedValue';

const RISK_VARIANT: Record<RiskBand, 'risk' | 'warning' | 'info' | 'success'> = {
  high: 'risk',
  elevated: 'warning',
  moderate: 'info',
  low: 'success',
};

const STATUS_VARIANT = {
  'pending-review': 'muted',
  approved: 'success',
  edited: 'info',
  suppressed: 'risk',
  escalated: 'warning',
  holdout: 'teal',
} as const;

const STATUS_LABELS = {
  'pending-review': 'Pending review',
  approved: 'Approved',
  edited: 'Edited',
  suppressed: 'Suppressed',
  escalated: 'Escalated',
  holdout: 'Holdout',
} as const;

export function RetentionClient({ customers }: { customers: Customer[] }) {
  const { state, auditTrail, saveCustomerDecision } = useDemoStore();

  const [query, setQuery] = useState('');
  const [risk, setRisk] = useState<'ALL' | RiskBand>('ALL');
  const [consent, setConsent] = useState<'ALL' | 'permitted' | 'restricted'>('ALL');
  const [action, setAction] = useState<'ALL' | 'actionable' | 'suppressed' | 'no-action'>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('valueAtRisk');
  const [ascending, setAscending] = useState(false);
  const [page, setPage] = useState(0);

  const [selected, setSelected] = useState<Customer | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);

  /** Session decisions override the engine's default for display purposes. */
  const effective = useMemo(
    () =>
      customers.map((customer) => {
        const decision = state.customerDecisions[customer.id];
        return {
          customer,
          decision,
          currentAction: decision?.action ?? customer.recommendation.action,
          reviewStatus: decision?.status ?? customer.reviewStatus,
        };
      }),
    [customers, state.customerDecisions],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    const matched = effective.filter(({ customer, currentAction }) => {
      if (needle) {
        const haystack = [
          customer.id,
          SEGMENT_BY_ID[customer.segmentId].name,
          CHURN_REASON_LABELS[customer.primaryChurnReason],
          NEXT_BEST_ACTION_LABELS[currentAction],
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }

      if (risk !== 'ALL' && customer.riskBand !== risk) return false;

      if (consent === 'permitted' && !['granted-all', 'granted-email-only'].includes(customer.consentStatus)) {
        return false;
      }
      if (consent === 'restricted' && ['granted-all', 'granted-email-only'].includes(customer.consentStatus)) {
        return false;
      }

      if (action === 'actionable' && !customer.recommendation.requiresHumanApproval) return false;
      if (action === 'suppressed' && currentAction !== 'suppressed-consent-or-cap') return false;
      if (action === 'no-action' && currentAction !== 'no-marketing-action') return false;

      return true;
    });

    return [...matched].sort((a, b) => {
      const value = (item: (typeof matched)[number]) => {
        switch (sortKey) {
          case 'churnProbability':
            return item.customer.churnProbability;
          case 'clv24m':
            return item.customer.clv24m;
          case 'expectedValue':
            return item.customer.recommendation.expectedIncrementalValue;
          case 'lastPurchaseDate':
            return new Date(item.customer.lastPurchaseDate).getTime();
          case 'valueAtRisk':
          default:
            return item.customer.valueAtRisk;
        }
      };
      const comparison = value(a) - value(b);
      return ascending ? comparison : -comparison;
    });
  }, [effective, query, risk, consent, action, sortKey, ascending]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) {
      setAscending((previous) => !previous);
    } else {
      setSortKey(key);
      setAscending(false);
    }
    setPage(0);
  };

  const resetFilters = () => {
    setQuery('');
    setRisk('ALL');
    setConsent('ALL');
    setAction('ALL');
    setPage(0);
  };

  const isFiltered = query !== '' || risk !== 'ALL' || consent !== 'ALL' || action !== 'ALL';

  const openCustomer = (customer: Customer) => {
    setSelected(customer);
    setPanelOpen(true);
  };

  const handleDecision = (
    decision: CustomerDecision,
    type: 'approve' | 'edit' | 'suppress' | 'escalate',
  ) => {
    const customer = customers.find((item) => item.id === decision.customerId);
    const auditAction = {
      approve: 'Recommendation approved',
      edit: 'Recommendation overridden',
      suppress: 'Action suppressed',
      escalate: 'Escalated to customer service',
    }[type];

    saveCustomerDecision(decision, auditAction, customer?.recommendation.action);
    setPanelOpen(false);

    toast.success(auditAction, {
      description: `${decision.customerId} · ${NEXT_BEST_ACTION_LABELS[decision.action]}. Written to the audit trail. Nothing has been sent — approved actions are handed to the campaign system.`,
    });
  };

  const exportCsv = () => {
    const csv = toCsv(
      [
        'Customer ID',
        'Country',
        'Segment',
        '24-month CLV EUR',
        'Churn probability',
        'Risk band',
        'Contribution value at risk EUR',
        'Last purchase',
        'Orders 12m',
        'Average basket EUR',
        'NPS',
        'Primary churn reason',
        'Consent status',
        'Contact frequency',
        'Open service case',
        'Holdout',
        'Recommended action',
        'Expected incremental value EUR',
        'Model confidence',
        'Review status',
      ],
      filtered.map(({ customer, currentAction, reviewStatus }) => [
        customer.id,
        customer.country === 'ES' ? 'Spain' : 'UAE',
        SEGMENT_BY_ID[customer.segmentId].name,
        customer.clv24m.toFixed(2),
        (customer.churnProbability * 100).toFixed(2),
        RISK_BAND_LABELS[customer.riskBand],
        customer.valueAtRisk.toFixed(2),
        customer.lastPurchaseDate,
        customer.purchaseFrequency,
        customer.averageBasket.toFixed(2),
        customer.nps,
        CHURN_REASON_LABELS[customer.primaryChurnReason],
        CONSENT_LABELS[customer.consentStatus],
        CONTACT_STATUS_LABELS[customer.contactFrequencyStatus],
        customer.openServiceCase ? 'Yes' : 'No',
        customer.holdout ? 'Yes' : 'No',
        NEXT_BEST_ACTION_LABELS[currentAction],
        customer.recommendation.expectedIncrementalValue.toFixed(2),
        customer.recommendation.confidence,
        STATUS_LABELS[reviewStatus],
      ]),
    );

    try {
      const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'casavida-retention-queue.csv';
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Retention queue exported', {
        description: `${filtered.length} customer record${filtered.length === 1 ? '' : 's'} written to CSV. Synthetic demonstration data.`,
      });
    } catch {
      toast.error('Export failed', {
        description: 'The browser blocked the download. Check your download settings and try again.',
      });
    }
  };

  // No `hydrated` gate here on purpose: the store starts empty on both server
  // and client, so the first render matches and the table is server-rendered.
  // Stored decisions are layered in by an effect immediately afterwards.
  const reviewed = Object.keys(state.customerDecisions).length;

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <label htmlFor="customer-search" className="sr-only">
            Search customers
          </label>
          <Input
            id="customer-search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
            placeholder="Search by ID, segment, reason or action…"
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

        <label htmlFor="filter-risk" className="sr-only">
          Filter by risk band
        </label>
        <Select
          value={risk}
          onValueChange={(value) => {
            setRisk(value as 'ALL' | RiskBand);
            setPage(0);
          }}
        >
          <SelectTrigger id="filter-risk" className="h-9 w-[140px] text-xs">
            <SelectValue placeholder="All risk bands" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL" className="text-xs">
              All risk bands
            </SelectItem>
            {RISK_BAND_ORDER.map((band) => (
              <SelectItem key={band} value={band} className="text-xs">
                {RISK_BAND_LABELS[band]} risk
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <label htmlFor="filter-consent" className="sr-only">
          Filter by consent
        </label>
        <Select
          value={consent}
          onValueChange={(value) => {
            setConsent(value as 'ALL' | 'permitted' | 'restricted');
            setPage(0);
          }}
        >
          <SelectTrigger id="filter-consent" className="h-9 w-[168px] text-xs">
            <SelectValue placeholder="All consent states" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL" className="text-xs">
              All consent states
            </SelectItem>
            <SelectItem value="permitted" className="text-xs">
              Marketing permitted
            </SelectItem>
            <SelectItem value="restricted" className="text-xs">
              Marketing restricted
            </SelectItem>
          </SelectContent>
        </Select>

        <label htmlFor="filter-action" className="sr-only">
          Filter by recommended action
        </label>
        <Select
          value={action}
          onValueChange={(value) => {
            setAction(value as 'ALL' | 'actionable' | 'suppressed' | 'no-action');
            setPage(0);
          }}
        >
          <SelectTrigger id="filter-action" className="h-9 w-[168px] text-xs">
            <SelectValue placeholder="All recommendations" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL" className="text-xs">
              All recommendations
            </SelectItem>
            <SelectItem value="actionable" className="text-xs">
              Awaiting approval
            </SelectItem>
            <SelectItem value="suppressed" className="text-xs">
              Suppressed
            </SelectItem>
            <SelectItem value="no-action" className="text-xs">
              No marketing action
            </SelectItem>
          </SelectContent>
        </Select>

        {isFiltered && (
          <Button variant="ghost" size="sm" onClick={resetFilters} className="text-xs">
            Clear filters
          </Button>
        )}

        <Button variant="outline" size="sm" onClick={exportCsv} disabled={filtered.length === 0}>
          <Download aria-hidden="true" />
          Export
        </Button>
      </div>

      {reviewed > 0 && (
        <p className="text-xs text-muted-foreground">
          <BadgeCheck className="mr-1 inline h-3.5 w-3.5 text-brand-success" aria-hidden="true" />
          {reviewed} decision{reviewed === 1 ? '' : 's'} recorded this session. Decisions persist in
          this browser only and are cleared with the demo reset.
        </p>
      )}

      {/* Empty state */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <UserX className="mx-auto h-7 w-7 text-muted-foreground/60" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-brand-navy">
              No customers match these filters
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              An empty queue is a legitimate result — it can mean consent and contact-cap rules have
              correctly suppressed everyone in scope. Widen the filters to confirm.
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={resetFilters}>
              Clear all filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden lg:block">
            <Table aria-label="Retention queue, ranked by contribution value at risk">
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Segment</TableHead>
                  <TableHead className="text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('valueAtRisk')}
                      className="inline-flex items-center gap-1 rounded hover:text-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Sort by value at risk"
                    >
                      <ArrowUpDown
                        className={cn('h-3 w-3', sortKey === 'valueAtRisk' ? 'opacity-100' : 'opacity-30')}
                        aria-hidden="true"
                      />
                      Value at risk
                    </button>
                    <InfoTip
                      className="ml-1 align-middle"
                      label="value at risk"
                      content="Contribution margin expected to be lost if this customer churns. The queue is ranked on this, not on churn probability — probability alone would put the cheapest customers to lose at the top."
                    />
                  </TableHead>
                  <TableHead className="text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('churnProbability')}
                      className="inline-flex items-center gap-1 rounded hover:text-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Sort by churn probability"
                    >
                      <ArrowUpDown
                        className={cn(
                          'h-3 w-3',
                          sortKey === 'churnProbability' ? 'opacity-100' : 'opacity-30',
                        )}
                        aria-hidden="true"
                      />
                      Churn
                    </button>
                  </TableHead>
                  <TableHead className="text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('clv24m')}
                      className="inline-flex items-center gap-1 rounded hover:text-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Sort by 24-month CLV"
                    >
                      <ArrowUpDown
                        className={cn('h-3 w-3', sortKey === 'clv24m' ? 'opacity-100' : 'opacity-30')}
                        aria-hidden="true"
                      />
                      24m CLV
                    </button>
                  </TableHead>
                  <TableHead>Churn reason</TableHead>
                  <TableHead>Recommended action</TableHead>
                  <TableHead className="text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('expectedValue')}
                      className="inline-flex items-center gap-1 rounded hover:text-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label="Sort by expected incremental value"
                    >
                      <ArrowUpDown
                        className={cn(
                          'h-3 w-3',
                          sortKey === 'expectedValue' ? 'opacity-100' : 'opacity-30',
                        )}
                        aria-hidden="true"
                      />
                      Exp. value
                    </button>
                  </TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Open</span>
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {visible.map(({ customer, currentAction, reviewStatus }) => (
                  <TableRow key={customer.id}>
                    <TableCell>
                      <span className="flex flex-col">
                        <span className="font-mono text-xs font-medium text-brand-navy">
                          {customer.id}
                        </span>
                        <span className="mt-0.5 text-[11px] text-muted-foreground">
                          {customer.country === 'ES' ? '🇪🇸 Spain' : '🇦🇪 UAE'} · last order{' '}
                          {formatDate(customer.lastPurchaseDate)}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[160px]">
                      <span className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: SEGMENT_BY_ID[customer.segmentId].colour }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs">
                          {SEGMENT_BY_ID[customer.segmentId].shortName}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="tabular text-right font-semibold text-brand-risk">
                      {formatCurrency(customer.valueAtRisk)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={RISK_VARIANT[customer.riskBand]}>
                        {formatFraction(customer.churnProbability, 1)}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular text-right">
                      {formatCurrency(customer.clv24m)}
                    </TableCell>
                    <TableCell className="max-w-[150px]">
                      <span className="truncate text-xs text-muted-foreground">
                        {CHURN_REASON_LABELS[customer.primaryChurnReason]}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[190px]">
                      <span className="flex items-center gap-1.5">
                        {currentAction === 'suppressed-consent-or-cap' && (
                          <Ban className="h-3.5 w-3.5 shrink-0 text-brand-risk" aria-hidden="true" />
                        )}
                        {customer.holdout && (
                          <ShieldQuestion
                            className="h-3.5 w-3.5 shrink-0 text-brand-blue"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate text-xs">
                          {NEXT_BEST_ACTION_LABELS[currentAction]}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="tabular text-right text-xs">
                      {customer.recommendation.expectedIncrementalValue > 0 ? (
                        <span className="font-medium text-brand-success">
                          {formatCurrency(customer.recommendation.expectedIncrementalValue)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[reviewStatus]}>
                        {STATUS_LABELS[reviewStatus]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" onClick={() => openCustomer(customer)}>
                        Review
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile / tablet cards */}
          <ul className="space-y-3 lg:hidden">
            {visible.map(({ customer, currentAction, reviewStatus }) => (
              <li key={customer.id}>
                <article className="rounded-lg border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium text-brand-navy">{customer.id}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {customer.country === 'ES' ? '🇪🇸 Spain' : '🇦🇪 UAE'} ·{' '}
                        {SEGMENT_BY_ID[customer.segmentId].shortName}
                      </p>
                    </div>
                    <Badge variant={STATUS_VARIANT[reviewStatus]} className="shrink-0">
                      {STATUS_LABELS[reviewStatus]}
                    </Badge>
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Contribution at risk</p>
                      <p className="tabular text-lg font-semibold leading-none text-brand-risk">
                        {formatCurrency(customer.valueAtRisk)}
                      </p>
                    </div>
                    <Badge variant={RISK_VARIANT[customer.riskBand]}>
                      {formatFraction(customer.churnProbability, 1)} churn
                    </Badge>
                  </div>

                  <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">24m CLV</dt>
                      <dd className="tabular font-medium">{formatCurrency(customer.clv24m)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Churn reason</dt>
                      <dd className="text-right font-medium">
                        {CHURN_REASON_LABELS[customer.primaryChurnReason]}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">Recommended</dt>
                      <dd className="text-right font-medium">
                        {NEXT_BEST_ACTION_LABELS[currentAction]}
                      </dd>
                    </div>
                  </dl>

                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 w-full"
                    onClick={() => openCustomer(customer)}
                  >
                    Review recommendation
                  </Button>
                </article>
              </li>
            ))}
          </ul>

          {/* Pagination */}
          <nav
            className="flex flex-wrap items-center justify-between gap-3"
            aria-label="Retention queue pagination"
          >
            <p className="text-xs text-muted-foreground" aria-live="polite">
              Showing {safePage * PAGE_SIZE + 1}–
              {Math.min((safePage + 1) * PAGE_SIZE, filtered.length)} of {filtered.length} customers
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((previous) => Math.max(0, previous - 1))}
                disabled={safePage === 0}
              >
                <ChevronLeft aria-hidden="true" />
                Previous
              </Button>
              <span className="tabular text-xs text-muted-foreground">
                Page {safePage + 1} of {pageCount}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((previous) => Math.min(pageCount - 1, previous + 1))}
                disabled={safePage >= pageCount - 1}
              >
                Next
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </nav>
        </>
      )}

      <CustomerDetailPanel
        customer={selected}
        decision={selected ? state.customerDecisions[selected.id] : undefined}
        auditEvents={auditTrail}
        open={panelOpen}
        onOpenChange={setPanelOpen}
        onDecision={handleDecision}
      />
    </div>
  );
}
