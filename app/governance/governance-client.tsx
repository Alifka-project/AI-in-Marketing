'use client';

import { useMemo, useState } from 'react';
import {
  CircleCheck,
  CircleDot,
  CircleX,
  Eye,
  Search,
  Shield,
  TriangleAlert,
  X,
} from 'lucide-react';

import type { GateStatus, GovernanceRisk, ReleaseGate, RiskRating } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { SectionHeading } from '@/components/layout/page-header';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

const RATING_VARIANT: Record<RiskRating, 'risk' | 'warning' | 'info' | 'success'> = {
  critical: 'risk',
  high: 'risk',
  moderate: 'warning',
  low: 'success',
};

const STATUS_VARIANT: Record<GovernanceRisk['status'], 'risk' | 'warning' | 'info' | 'muted'> = {
  open: 'risk',
  mitigating: 'warning',
  monitored: 'info',
  accepted: 'muted',
};

const GATE_CONFIG: Record<
  GateStatus,
  { label: string; variant: 'success' | 'warning' | 'risk'; icon: typeof CircleCheck; colour: string }
> = {
  met: { label: 'Met', variant: 'success', icon: CircleCheck, colour: 'text-brand-success' },
  'partially-met': {
    label: 'Partially met',
    variant: 'warning',
    icon: CircleDot,
    colour: 'text-brand-gold',
  },
  'not-met': { label: 'Not met', variant: 'risk', icon: CircleX, colour: 'text-brand-risk' },
};

export function GovernanceClient({
  risks,
  gates,
}: {
  risks: GovernanceRisk[];
  gates: ReleaseGate[];
}) {
  const [query, setQuery] = useState('');
  const [rating, setRating] = useState<'ALL' | RiskRating>('ALL');
  const [status, setStatus] = useState<'ALL' | GovernanceRisk['status']>('ALL');
  const [selected, setSelected] = useState<GovernanceRisk | null>(null);
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return risks.filter((risk) => {
      if (rating !== 'ALL' && risk.rating !== rating) return false;
      if (status !== 'ALL' && risk.status !== status) return false;
      if (needle) {
        const haystack = [
          risk.name,
          risk.category,
          risk.failureMode,
          risk.owner,
          ...risk.preventiveControls,
          ...risk.detectiveControls,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [risks, query, rating, status]);

  const openRisk = (risk: GovernanceRisk) => {
    setSelected(risk);
    setOpen(true);
  };

  const isFiltered = query !== '' || rating !== 'ALL' || status !== 'ALL';

  return (
    <div className="space-y-8">
      {/* Risk register */}
      <section aria-labelledby="register-heading">
        <SectionHeading
          id="register-heading"
          title="Risk register"
          description="Twelve risks, each with a stated failure mode, preventive and detective controls, a named owner and a review date."
        />

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <label htmlFor="risk-search" className="sr-only">
              Search risks
            </label>
            <Input
              id="risk-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search risks, controls or owners…"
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

          <label htmlFor="risk-rating" className="sr-only">
            Filter by risk rating
          </label>
          <Select value={rating} onValueChange={(value) => setRating(value as 'ALL' | RiskRating)}>
            <SelectTrigger id="risk-rating" className="h-9 w-[140px] text-xs">
              <SelectValue placeholder="All ratings" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL" className="text-xs">
                All ratings
              </SelectItem>
              {(['critical', 'high', 'moderate', 'low'] as RiskRating[]).map((item) => (
                <SelectItem key={item} value={item} className="text-xs capitalize">
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <label htmlFor="risk-status" className="sr-only">
            Filter by status
          </label>
          <Select
            value={status}
            onValueChange={(value) => setStatus(value as 'ALL' | GovernanceRisk['status'])}
          >
            <SelectTrigger id="risk-status" className="h-9 w-[150px] text-xs">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL" className="text-xs">
                All statuses
              </SelectItem>
              {(['open', 'mitigating', 'monitored', 'accepted'] as const).map((item) => (
                <SelectItem key={item} value={item} className="text-xs capitalize">
                  {item}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {isFiltered && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={() => {
                setQuery('');
                setRating('ALL');
                setStatus('ALL');
              }}
            >
              Clear
            </Button>
          )}
        </div>

        {filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <Shield className="mx-auto h-7 w-7 text-muted-foreground/60" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-brand-navy">No risks match these filters</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setQuery('');
                  setRating('ALL');
                  setStatus('ALL');
                }}
              >
                Clear filters
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden lg:block">
              <Table aria-label="Responsible AI risk register">
                <TableHeader>
                  <TableRow>
                    <TableHead>Risk</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Likelihood</TableHead>
                    <TableHead>Impact</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead>Owner</TableHead>
                    <TableHead>Review</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">
                      <span className="sr-only">Detail</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((risk) => (
                    <TableRow key={risk.id}>
                      <TableCell className="max-w-[220px]">
                        <span className="block font-medium text-brand-navy">{risk.name}</span>
                        <span className="mt-0.5 line-clamp-1 block text-[11px] text-muted-foreground">
                          {risk.failureMode}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {risk.category}
                      </TableCell>
                      <TableCell className="text-xs capitalize">{risk.likelihood}</TableCell>
                      <TableCell className="text-xs capitalize">{risk.impact}</TableCell>
                      <TableCell>
                        <Badge variant={RATING_VARIANT[risk.rating]} className="capitalize">
                          {risk.rating}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{risk.owner}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDate(risk.reviewDate)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS_VARIANT[risk.status]} className="capitalize">
                          {risk.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => openRisk(risk)}>
                          Controls
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile cards */}
            <ul className="space-y-3 lg:hidden">
              {filtered.map((risk) => (
                <li key={risk.id}>
                  <Card>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-brand-navy text-pretty">
                          {risk.name}
                        </h3>
                        <Badge variant={RATING_VARIANT[risk.rating]} className="shrink-0 capitalize">
                          {risk.rating}
                        </Badge>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground text-pretty">
                        {risk.failureMode}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <Badge variant={STATUS_VARIANT[risk.status]} className="capitalize">
                          {risk.status}
                        </Badge>
                        <span className="text-muted-foreground">
                          {risk.owner} · review {formatDate(risk.reviewDate)}
                        </span>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3 w-full"
                        onClick={() => openRisk(risk)}
                      >
                        View controls
                      </Button>
                    </CardContent>
                  </Card>
                </li>
              ))}
            </ul>

            <p className="mt-3 text-xs text-muted-foreground">
              Showing {filtered.length} of {risks.length} risks.
            </p>
          </>
        )}
      </section>

      {/* Release gates */}
      <section aria-labelledby="gates-heading">
        <SectionHeading
          id="gates-heading"
          title="Release gates"
          description="Six gates stand between a model and production. A gate that is only partially met is not passed — it is a list of what is still missing."
        />

        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {gates.map((gate) => {
            const config = GATE_CONFIG[gate.status];
            const GateIcon = config.icon;
            const metCount = gate.criteria.filter((c) => c.status === 'met').length;

            return (
              <Card key={gate.id} className="flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <CardTitle className="flex items-center gap-2">
                      <GateIcon className={cn('h-4 w-4 shrink-0', config.colour)} aria-hidden="true" />
                      {gate.name}
                    </CardTitle>
                    <Badge variant={config.variant} className="shrink-0">
                      {config.label}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">
                    {gate.purpose}
                  </p>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col gap-3">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>Criteria met</span>
                      <span className="tabular font-medium">
                        {metCount} / {gate.criteria.length}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          gate.status === 'met'
                            ? 'bg-brand-success'
                            : gate.status === 'partially-met'
                              ? 'bg-brand-gold'
                              : 'bg-brand-risk',
                        )}
                        style={{ width: `${(metCount / gate.criteria.length) * 100}%` }}
                      />
                    </div>
                  </div>

                  <ul className="space-y-2">
                    {gate.criteria.map((criterion) => {
                      const criterionConfig = GATE_CONFIG[criterion.status];
                      const Icon = criterionConfig.icon;
                      return (
                        <li key={criterion.label} className="flex gap-2">
                          <Icon
                            className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', criterionConfig.colour)}
                            aria-hidden="true"
                          />
                          <span className="min-w-0">
                            <span className="block text-xs font-medium text-foreground text-pretty">
                              {criterion.label}
                            </span>
                            <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground text-pretty">
                              {criterion.note}
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-auto border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                    <p>
                      <span className="font-medium text-foreground/70">Owner:</span> {gate.owner}
                    </p>
                    <p className="mt-0.5 text-pretty">
                      <span className="font-medium text-foreground/70">Decision right:</span>{' '}
                      {gate.decisionRight}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Risk detail drawer */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="overflow-y-auto">
          {selected && (
            <>
              <SheetHeader>
                <SheetTitle>{selected.name}</SheetTitle>
                <SheetDescription className="text-pretty">{selected.failureMode}</SheetDescription>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Badge variant={RATING_VARIANT[selected.rating]} className="capitalize">
                    {selected.rating} risk
                  </Badge>
                  <Badge variant="outline" className="capitalize">
                    Likelihood: {selected.likelihood}
                  </Badge>
                  <Badge variant="outline" className="capitalize">
                    Impact: {selected.impact}
                  </Badge>
                  <Badge variant={STATUS_VARIANT[selected.status]} className="capitalize">
                    {selected.status}
                  </Badge>
                </div>
              </SheetHeader>

              <div className="space-y-6 px-5 pb-6 sm:px-6">
                <section>
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Shield className="h-3.5 w-3.5 shrink-0 text-brand-teal" aria-hidden="true" />
                    Preventive controls
                  </h3>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Stop the failure happening in the first place.
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {selected.preventiveControls.map((control) => (
                      <li key={control} className="flex gap-2 text-sm leading-relaxed">
                        <CircleCheck
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-teal"
                          aria-hidden="true"
                        />
                        <span className="text-pretty text-foreground/90">{control}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section>
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <Eye className="h-3.5 w-3.5 shrink-0 text-brand-blue" aria-hidden="true" />
                    Detective controls
                  </h3>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Catch it if it happens anyway. Preventive controls without detective controls are
                    an assumption, not a system.
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {selected.detectiveControls.map((control) => (
                      <li key={control} className="flex gap-2 text-sm leading-relaxed">
                        <TriangleAlert
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-blue"
                          aria-hidden="true"
                        />
                        <span className="text-pretty text-foreground/90">{control}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <Separator />

                <dl className="space-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Category</dt>
                    <dd className="mt-0.5 font-medium">{selected.category}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Owner</dt>
                    <dd className="mt-0.5 font-medium">{selected.owner}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Next review</dt>
                    <dd className="mt-0.5 font-medium">{formatDate(selected.reviewDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Framework alignment</dt>
                    <dd className="mt-1 flex flex-wrap gap-1">
                      {selected.frameworkReferences.map((reference) => (
                        <Badge key={reference} variant="secondary" className="text-[10px]">
                          {reference}
                        </Badge>
                      ))}
                    </dd>
                  </div>
                </dl>

                <p className="rounded-lg border border-brand-gold/40 bg-brand-gold/10 p-3 text-xs leading-relaxed text-[#7A570F]">
                  Framework references record which external principle a control is modelled on. They
                  are a design-alignment statement, not a certification, and do not establish legal
                  compliance.
                </p>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
