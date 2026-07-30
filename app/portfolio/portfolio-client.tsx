'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowDown,
  ArrowUp,
  CircleAlert,
  History,
  Lock,
  Minus,
  RotateCcw,
  Scale,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import type { Initiative, InitiativeStatus, PortfolioCriterionId, PortfolioWeights } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { InfoTip } from '@/components/shared/info-tip';
import { SectionHeading } from '@/components/layout/page-header';
import { PortfolioQuadrantChart } from '@/components/charts/portfolio-chart';
import {
  DECISION_LABELS,
  PORTFOLIO_DECISION_REASONS,
  STATUS_LABELS,
  TEAM_CAPACITIES,
} from '@/data/initiatives';
import {
  checkWipLimit,
  countActiveStrategic,
  DEFAULT_WEIGHTS,
  PORTFOLIO_CRITERIA,
  rankInitiatives,
  rebalanceWeights,
  summariseTeamLoad,
  validateWeights,
  WIP_LIMIT,
} from '@/lib/analytics/portfolio';
import { useDemoStore } from '@/lib/store/use-demo-store';
import { formatDate, formatDateTime } from '@/lib/format';
import { portfolioActionSchema, type PortfolioActionInput } from '@/lib/validation/schemas';
import { cn } from '@/lib/utils';

const DECIDER = 'Marketing Director';

const ACTION_TO_STATUS: Record<PortfolioActionInput['action'], InitiativeStatus> = {
  start: 'active',
  stop: 'stopped',
  postpone: 'postponed',
  merge: 'merged',
  cancel: 'stopped',
};

const ACTION_COPY: Record<
  PortfolioActionInput['action'],
  { title: string; verb: string; description: string; destructive: boolean }
> = {
  start: {
    title: 'Start initiative',
    verb: 'Start',
    description:
      'This commits a strategic delivery slot and the team capacity it consumes. It only proceeds if a slot is free.',
    destructive: false,
  },
  stop: {
    title: 'Stop initiative',
    verb: 'Stop',
    description:
      'Work halts and the delivery slot is released. Everything learned so far is retained on the record.',
    destructive: true,
  },
  postpone: {
    title: 'Postpone initiative',
    verb: 'Postpone',
    description:
      'The initiative returns to the backlog for re-scoring in a later wave. No slot is held.',
    destructive: false,
  },
  merge: {
    title: 'Merge into another initiative',
    verb: 'Merge',
    description:
      'Scope moves into an existing programme. Use this when two initiatives would duplicate the same foundational work.',
    destructive: false,
  },
  cancel: {
    title: 'Cancel initiative',
    verb: 'Cancel',
    description:
      'The initiative is stopped and will not return in the next planning round. Reserve this for work that better execution would not fix.',
    destructive: true,
  },
};

const STATUS_VARIANT: Record<InitiativeStatus, 'success' | 'teal' | 'info' | 'warning' | 'muted' | 'risk'> = {
  active: 'success',
  piloting: 'teal',
  queued: 'info',
  postponed: 'warning',
  merged: 'muted',
  stopped: 'risk',
};

export function PortfolioClient({ initiatives }: { initiatives: Initiative[] }) {
  const { state, auditTrail, savePortfolioDecision } = useDemoStore();
  const [weights, setWeights] = useState<PortfolioWeights>(DEFAULT_WEIGHTS);
  const [pending, setPending] = useState<{
    initiative: Initiative;
    action: PortfolioActionInput['action'];
  } | null>(null);

  const form = useForm<PortfolioActionInput>({
    resolver: zodResolver(portfolioActionSchema),
    defaultValues: { initiativeId: '', action: 'start', reason: '', decidedBy: DECIDER },
  });

  /** Session decisions layered over the baseline portfolio. */
  const current = useMemo(
    () =>
      initiatives.map((initiative) => {
        const decision = state.portfolioDecisions[initiative.id];
        return decision ? { ...initiative, status: decision.status } : initiative;
      }),
    [initiatives, state.portfolioDecisions],
  );

  const ranked = useMemo(() => rankInitiatives(current, weights), [current, weights]);
  const validation = validateWeights(weights);
  const activeCount = countActiveStrategic(current);
  const teams = summariseTeamLoad(current, TEAM_CAPACITIES);
  const overloaded = teams.filter((team) => team.overloaded);

  const portfolioAudit = auditTrail.filter((event) => event.domain === 'portfolio');

  const updateWeight = (id: PortfolioCriterionId, percent: number) => {
    setWeights((previous) => rebalanceWeights(previous, id, percent / 100));
  };

  const startAction = (initiative: Initiative, action: PortfolioActionInput['action']) => {
    if (action === 'start') {
      const check = checkWipLimit(current, initiative);
      if (!check.allowed) {
        toast.error('Blocked by the work-in-progress limit', { description: check.message });
        return;
      }
    }
    setPending({ initiative, action });
    form.reset({ initiativeId: initiative.id, action, reason: '', decidedBy: DECIDER });
  };

  const submit = form.handleSubmit((values) => {
    const initiative = current.find((item) => item.id === values.initiativeId);
    if (!initiative) return;

    // Re-check at submit time: the portfolio may have changed while the dialog
    // was open, and the limit is a control, not a hint.
    if (values.action === 'start') {
      const check = checkWipLimit(current, initiative);
      if (!check.allowed) {
        toast.error('Blocked by the work-in-progress limit', { description: check.message });
        setPending(null);
        return;
      }
    }

    savePortfolioDecision(
      {
        initiativeId: values.initiativeId,
        status: ACTION_TO_STATUS[values.action],
        reason: values.reason,
        decidedBy: values.decidedBy,
        decidedAt: new Date().toISOString(),
      },
      initiative.name,
      `Initiative ${values.action === 'start' ? 'started' : `${values.action}${values.action.endsWith('e') ? 'd' : 'ed'}`}`,
      initiative.status,
    );

    toast.success(`${ACTION_COPY[values.action].verb} recorded`, {
      description: `${initiative.name} · written to the portfolio audit trail with your justification.`,
    });
    setPending(null);
  });

  const copy = pending ? ACTION_COPY[pending.action] : null;

  return (
    <div className="space-y-8">
      {/* Capacity gate */}
      <section aria-labelledby="gate-heading">
        <SectionHeading
          id="gate-heading"
          title="Capacity gate"
          description="Three strategic slots, six delivery teams. The gate is enforced here, not documented elsewhere and hoped for."
        />

        <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Work in progress</CardTitle>
                <Badge variant={activeCount >= WIP_LIMIT ? 'warning' : 'success'}>
                  {activeCount} / {WIP_LIMIT}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div
                className="flex gap-1.5"
                role="img"
                aria-label={`${activeCount} of ${WIP_LIMIT} strategic slots in use`}
              >
                {Array.from({ length: WIP_LIMIT }, (_, index) => (
                  <div
                    key={index}
                    className={cn(
                      'h-2.5 flex-1 rounded-full',
                      index < activeCount ? 'bg-brand-navy' : 'bg-muted',
                    )}
                  />
                ))}
              </div>

              {activeCount >= WIP_LIMIT ? (
                <p className="flex items-start gap-2 rounded-lg border border-brand-gold/40 bg-brand-gold/10 p-3 text-xs leading-relaxed text-[#7A570F]">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    <span className="font-semibold">All slots committed. </span>
                    Starting a fourth strategic initiative is blocked. Complete or stop an active one
                    first — the Start button on queued work will refuse until then.
                  </span>
                </p>
              ) : (
                <p className="rounded-lg border border-brand-success/25 bg-brand-success/5 p-3 text-xs leading-relaxed text-brand-success">
                  {WIP_LIMIT - activeCount} slot{WIP_LIMIT - activeCount === 1 ? '' : 's'} available.
                  Check team capacity below before committing — the slot count is not the only
                  constraint.
                </p>
              )}

              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Capacity by team
                </h3>
                <ul className="mt-2 space-y-2">
                  {teams.map((team) => (
                    <li key={team.team}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="text-foreground/80">{team.label}</span>
                        <span
                          className={cn(
                            'tabular font-medium',
                            team.overloaded ? 'text-brand-risk' : 'text-muted-foreground',
                          )}
                        >
                          {team.allocated} / {team.capacity} wks
                          {team.overloaded && ' · over'}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            team.overloaded ? 'bg-brand-risk' : 'bg-brand-teal',
                          )}
                          style={{ width: `${Math.min(team.utilisation * 100, 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {overloaded.length > 0 && (
                <p className="flex items-start gap-2 rounded-lg border border-brand-risk/25 bg-brand-risk/5 p-3 text-xs leading-relaxed text-brand-risk">
                  <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    <span className="font-semibold">Initiative overload. </span>
                    {overloaded.map((team) => team.label).join(' and ')}{' '}
                    {overloaded.length === 1 ? 'is' : 'are'} allocated beyond capacity across the
                    active initiatives. A small constrained team is the real limit here — not the
                    slot count — and governance work is what gets squeezed first when it is
                    over-committed.
                  </span>
                </p>
              )}
            </CardContent>
          </Card>

          {/* Weights */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <CardTitle>Scoring weights</CardTitle>
                  <InfoTip
                    label="scoring weights"
                    content="Priority score = 0.30 × business impact + 0.20 × growth alignment + 0.15 × data readiness + 0.15 × feasibility + 0.10 × learning speed + 0.10 × ethical safety. Adjust a weight and the others rebalance so the total stays at 100%."
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={validation.valid ? 'success' : 'risk'}>
                    <Scale className="h-3 w-3" aria-hidden="true" />
                    {validation.totalPercent}%
                  </Badge>
                  <Button variant="ghost" size="sm" onClick={() => setWeights(DEFAULT_WEIGHTS)}>
                    <RotateCcw aria-hidden="true" />
                    Reset
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {PORTFOLIO_CRITERIA.map((criterion) => {
                const percent = Math.round((weights[criterion.id] ?? 0) * 100);
                return (
                  <div key={criterion.id}>
                    <div className="flex items-center justify-between gap-2">
                      <Label
                        htmlFor={`weight-${criterion.id}`}
                        className="flex items-center gap-1.5 text-xs"
                      >
                        {criterion.label}
                        <InfoTip label={criterion.label} content={criterion.description} />
                      </Label>
                      <span className="tabular text-xs font-semibold text-brand-navy">
                        {percent}%
                      </span>
                    </div>
                    <Slider
                      id={`weight-${criterion.id}`}
                      className="mt-2"
                      value={[percent]}
                      min={0}
                      max={100}
                      step={5}
                      onValueChange={([value]) => updateWeight(criterion.id, value ?? 0)}
                      aria-label={`${criterion.label} weight, currently ${percent} percent`}
                    />
                  </div>
                );
              })}

              <p
                className={cn(
                  'rounded-md p-2.5 text-xs leading-relaxed',
                  validation.valid
                    ? 'bg-muted text-muted-foreground'
                    : 'bg-brand-risk/5 text-brand-risk',
                )}
                role="status"
                aria-live="polite"
              >
                {validation.message}{' '}
                {validation.valid &&
                  'Rankings below recalculate instantly. Try raising ethical safety to 50% and watch dynamic individual pricing sink to last.'}
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Ranking table */}
      <section aria-labelledby="ranking-heading">
        <SectionHeading
          id="ranking-heading"
          title="Prioritised initiatives"
          description="Scores recalculate live from the weights above. Rank movement is measured against the default weighting."
        />

        <div className="hidden xl:block">
          <Table aria-label="Initiative portfolio, ranked by weighted priority score">
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">#</TableHead>
                <TableHead>Initiative</TableHead>
                <TableHead className="text-right">Score</TableHead>
                {PORTFOLIO_CRITERIA.map((criterion) => (
                  <TableHead key={criterion.id} className="text-right">
                    <span className="inline-flex items-center gap-1">
                      <abbr title={criterion.label} className="no-underline">
                        {criterion.label.split(' ')[0]}
                      </abbr>
                      <InfoTip label={criterion.label} content={criterion.description} />
                    </span>
                  </TableHead>
                ))}
                <TableHead className="text-right">Effort</TableHead>
                <TableHead>Decision</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ranked.map((initiative) => (
                <TableRow key={initiative.id}>
                  <TableCell className="tabular text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      {initiative.rank}
                      {initiative.rankDelta > 0 && (
                        <ArrowUp className="h-3 w-3 text-brand-success" aria-label="moved up" />
                      )}
                      {initiative.rankDelta < 0 && (
                        <ArrowDown className="h-3 w-3 text-brand-risk" aria-label="moved down" />
                      )}
                      {initiative.rankDelta === 0 && (
                        <Minus className="h-3 w-3 text-muted-foreground/40" aria-hidden="true" />
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-[230px]">
                    <span className="block truncate font-medium text-brand-navy">
                      {initiative.name}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                      {initiative.owner}
                    </span>
                  </TableCell>
                  <TableCell className="tabular text-right font-semibold text-brand-navy">
                    {initiative.score.toFixed(2)}
                  </TableCell>
                  {PORTFOLIO_CRITERIA.map((criterion) => (
                    <TableCell
                      key={criterion.id}
                      className={cn(
                        'tabular text-right text-xs',
                        criterion.id === 'ethicalSafety' &&
                          initiative.scores[criterion.id] <= 2 &&
                          'font-semibold text-brand-risk',
                      )}
                    >
                      {initiative.scores[criterion.id].toFixed(1)}
                    </TableCell>
                  ))}
                  <TableCell className="tabular text-right text-xs">
                    {initiative.effortWeeks}w
                  </TableCell>
                  <TableCell>
                    <span className="text-xs">{DECISION_LABELS[initiative.decision]}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[initiative.status]}>
                      {STATUS_LABELS[initiative.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <InitiativeActions initiative={initiative} onAction={startAction} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Card view below xl */}
        <ul className="space-y-3 xl:hidden">
          {ranked.map((initiative) => (
            <li key={initiative.id}>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-navy">
                        <span className="tabular text-xs text-muted-foreground">
                          #{initiative.rank}
                        </span>
                        <span className="text-pretty">{initiative.name}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{initiative.owner}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular text-lg font-semibold leading-none text-brand-navy">
                        {initiative.score.toFixed(2)}
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {initiative.effortWeeks} weeks
                      </p>
                    </div>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground text-pretty">
                    {initiative.summary}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <Badge variant={STATUS_VARIANT[initiative.status]}>
                      {STATUS_LABELS[initiative.status]}
                    </Badge>
                    <Badge variant="outline">{DECISION_LABELS[initiative.decision]}</Badge>
                  </div>

                  <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3 text-[11px]">
                    {PORTFOLIO_CRITERIA.map((criterion) => (
                      <div key={criterion.id}>
                        <dt className="truncate text-muted-foreground">{criterion.label}</dt>
                        <dd
                          className={cn(
                            'tabular mt-0.5 font-semibold',
                            criterion.id === 'ethicalSafety' && initiative.scores[criterion.id] <= 2
                              ? 'text-brand-risk'
                              : 'text-foreground',
                          )}
                        >
                          {initiative.scores[criterion.id].toFixed(1)}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  <div className="mt-3">
                    <InitiativeActions initiative={initiative} onAction={startAction} />
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      {/* Detail + chart */}
      <section aria-labelledby="detail-heading" className="grid gap-4 xl:grid-cols-2">
        <h2 id="detail-heading" className="sr-only">
          Initiative detail and portfolio quadrant
        </h2>

        <PortfolioQuadrantChart initiatives={ranked} />

        <Card>
          <CardHeader className="pb-1">
            <CardTitle>Evidence, dependencies and gates</CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              {ranked.map((initiative) => (
                <AccordionItem key={initiative.id} value={initiative.id}>
                  <AccordionTrigger>
                    <span className="flex min-w-0 flex-1 items-center gap-2 pr-2">
                      <span className="truncate">{initiative.name}</span>
                      <Badge variant={STATUS_VARIANT[initiative.status]} className="ml-auto shrink-0">
                        {STATUS_LABELS[initiative.status]}
                      </Badge>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground text-pretty">{initiative.summary}</p>

                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Evidence behind the scoring
                      </h4>
                      <ul className="mt-1.5 space-y-1">
                        {initiative.evidence.map((item) => (
                          <li key={item} className="flex gap-2 text-xs leading-relaxed">
                            <span
                              className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-brand-teal"
                              aria-hidden="true"
                            />
                            <span className="text-pretty">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <dl className="grid gap-2 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-muted-foreground">Owner</dt>
                        <dd className="mt-0.5 font-medium">{initiative.owner}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Effort</dt>
                        <dd className="mt-0.5 font-medium">{initiative.effortWeeks} weeks</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Dependencies</dt>
                        <dd className="mt-0.5 font-medium">
                          {initiative.dependencies.length === 0
                            ? 'None'
                            : initiative.dependencies
                                .map((id) => ranked.find((item) => item.id === id)?.name ?? id)
                                .join(', ')}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Execution confidence</dt>
                        <dd className="mt-0.5 font-medium">
                          {initiative.executionConfidence.toFixed(1)} / 5
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-muted-foreground">Next gate</dt>
                        <dd className="mt-0.5 font-medium text-pretty">
                          {initiative.nextGate} · {formatDate(initiative.nextGateDate)}
                        </dd>
                      </div>
                    </dl>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </section>

      {/* Audit trail */}
      <section aria-labelledby="audit-heading">
        <SectionHeading
          id="audit-heading"
          title="Portfolio decision audit trail"
          description="Every start, stop, postpone, merge and cancel, with the reason recorded at the time it was taken."
        />
        <Card>
          <CardContent className="p-5 sm:p-6">
            {portfolioAudit.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No portfolio decisions recorded yet.
              </p>
            ) : (
              <ol className="space-y-4 border-l border-border pl-5">
                {portfolioAudit.map((event) => (
                  <li key={event.id} className="relative">
                    <span
                      className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-teal ring-2 ring-card"
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-semibold text-brand-navy">
                        {event.action}: {event.entityLabel}
                      </p>
                      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <History className="h-3 w-3" aria-hidden="true" />
                        {formatDateTime(event.timestamp)}
                      </p>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{event.actor}</p>
                    <p className="mt-1 text-sm leading-relaxed text-foreground/85 text-pretty">
                      {event.justification}
                    </p>
                    {event.previousValue && event.newValue && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Status: {event.previousValue} → {event.newValue}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Decision dialog */}
      <Dialog open={pending !== null} onOpenChange={(next) => !next && setPending(null)}>
        <DialogContent>
          <form onSubmit={submit} noValidate>
            <DialogHeader>
              <DialogTitle>{copy?.title}</DialogTitle>
              <DialogDescription>{copy?.description}</DialogDescription>
            </DialogHeader>

            <div className="mt-4 space-y-4">
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <p className="text-sm font-medium text-brand-navy">{pending?.initiative.name}</p>
                <p className="tabular mt-1 text-xs text-muted-foreground">
                  Score {pending && rankInitiatives([pending.initiative], weights)[0]?.score.toFixed(2)}{' '}
                  · {pending?.initiative.effortWeeks} weeks · {pending?.initiative.owner}
                </p>
              </div>

              {pending?.action === 'start' && (
                <p className="rounded-md bg-brand-blue/5 p-2.5 text-xs leading-relaxed text-brand-darkblue">
                  Slots in use after this decision: {activeCount + 1} of {WIP_LIMIT}.
                </p>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="portfolio-reason-preset">Common reasons</Label>
                <Select onValueChange={(value) => form.setValue('reason', value, { shouldValidate: true })}>
                  <SelectTrigger id="portfolio-reason-preset">
                    <SelectValue placeholder="Pick a starting point (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    {PORTFOLIO_DECISION_REASONS.map((reason) => (
                      <SelectItem key={reason} value={reason}>
                        {reason}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="portfolio-reason">
                  Reason <span className="text-brand-risk">*</span>
                </Label>
                <Textarea
                  id="portfolio-reason"
                  rows={3}
                  placeholder="Explain the decision. This becomes the permanent portfolio record."
                  aria-invalid={Boolean(form.formState.errors.reason)}
                  {...form.register('reason')}
                />
                {form.formState.errors.reason && (
                  <p role="alert" className="text-xs text-brand-risk">
                    {form.formState.errors.reason.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="portfolio-decided-by">Decision recorded by</Label>
                <Input
                  id="portfolio-decided-by"
                  aria-invalid={Boolean(form.formState.errors.decidedBy)}
                  {...form.register('decidedBy')}
                />
                {form.formState.errors.decidedBy && (
                  <p role="alert" className="text-xs text-brand-risk">
                    {form.formState.errors.decidedBy.message}
                  </p>
                )}
              </div>
            </div>

            <DialogFooter className="mt-5">
              <Button type="button" variant="outline" onClick={() => setPending(null)}>
                Cancel
              </Button>
              <Button type="submit" variant={copy?.destructive ? 'destructive' : 'default'}>
                {copy?.verb}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InitiativeActions({
  initiative,
  onAction,
}: {
  initiative: Initiative;
  onAction: (initiative: Initiative, action: PortfolioActionInput['action']) => void;
}) {
  const running = initiative.status === 'active' || initiative.status === 'piloting';

  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {running ? (
        <Button variant="outline" size="sm" onClick={() => onAction(initiative, 'stop')}>
          Stop
        </Button>
      ) : (
        <Button variant="outline" size="sm" onClick={() => onAction(initiative, 'start')}>
          Start
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={() => onAction(initiative, 'postpone')}>
        Postpone
      </Button>
      <Button variant="ghost" size="sm" onClick={() => onAction(initiative, 'merge')}>
        Merge
      </Button>
      <Button variant="ghost" size="sm" onClick={() => onAction(initiative, 'cancel')}>
        Cancel
      </Button>
    </div>
  );
}
