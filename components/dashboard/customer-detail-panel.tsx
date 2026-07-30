'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  Ban,
  Clock,
  History,
  PencilLine,
  PhoneCall,
  ShieldQuestion,
} from 'lucide-react';

import type { AuditEvent, Customer, CustomerDecision, NextBestActionId } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { InfoTip } from '@/components/shared/info-tip';
import { SEGMENT_BY_ID } from '@/data/segments';
import { customerValueBreakdown } from '@/data/customers';
import {
  CHURN_REASON_LABELS,
  CONSENT_LABELS,
  CONTACT_STATUS_LABELS,
  NEXT_BEST_ACTION_LABELS,
} from '@/lib/analytics/next-best-action';
import { RISK_BAND_LABELS } from '@/lib/analytics/clv';
import { formatCurrency, formatDate, formatDateTime, formatFraction } from '@/lib/format';
import { customerDecisionSchema, type CustomerDecisionInput } from '@/lib/validation/schemas';
import { cn } from '@/lib/utils';

const REVIEWER = 'Elena Marí';

const DECISION_COPY: Record<
  CustomerDecisionInput['decisionType'],
  { title: string; verb: string; description: string; destructive: boolean }
> = {
  approve: {
    title: 'Approve recommendation',
    verb: 'Approve',
    description:
      'The action is queued for the campaign system. Nothing is sent from this platform — approval records your decision and hands the action to CRM.',
    destructive: false,
  },
  edit: {
    title: 'Edit recommendation',
    verb: 'Save override',
    description:
      'You are replacing the engine’s recommendation with your own. The override and your reasoning are written to the permanent audit record.',
    destructive: false,
  },
  suppress: {
    title: 'Suppress action',
    verb: 'Suppress',
    description:
      'No action will be taken for this customer in this cycle. Suppression is a legitimate outcome, not a failure.',
    destructive: true,
  },
  escalate: {
    title: 'Escalate to service',
    verb: 'Escalate',
    description:
      'The case is handed to the customer service team for human handling. No marketing action runs while an escalation is open.',
    destructive: false,
  },
};

function ScoreBar({ contribution }: { contribution: number }) {
  const magnitude = Math.min(Math.abs(contribution) / 1.5, 1) * 100;
  const increases = contribution > 0;
  return (
    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
      <div className="flex w-1/2 justify-end">
        {!increases && (
          <div className="h-full rounded-l-full bg-brand-success" style={{ width: `${magnitude}%` }} />
        )}
      </div>
      <div className="flex w-1/2">
        {increases && (
          <div className="h-full rounded-r-full bg-brand-risk" style={{ width: `${magnitude}%` }} />
        )}
      </div>
    </div>
  );
}

interface CustomerDetailPanelProps {
  customer: Customer | null;
  decision: CustomerDecision | undefined;
  auditEvents: AuditEvent[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecision: (decision: CustomerDecision, type: CustomerDecisionInput['decisionType']) => void;
}

export function CustomerDetailPanel({
  customer,
  decision,
  auditEvents,
  open,
  onOpenChange,
  onDecision,
}: CustomerDetailPanelProps) {
  const [pendingType, setPendingType] = useState<CustomerDecisionInput['decisionType'] | null>(
    null,
  );

  const form = useForm<CustomerDecisionInput>({
    resolver: zodResolver(customerDecisionSchema),
    defaultValues: {
      customerId: '',
      decisionType: 'approve',
      action: 'no-marketing-action',
      justification: '',
      decidedBy: REVIEWER,
    },
  });

  const breakdown = useMemo(
    () => (customer ? customerValueBreakdown(customer) : null),
    [customer],
  );

  if (!customer || !breakdown) return null;

  const segment = SEGMENT_BY_ID[customer.segmentId];
  const currentAction = decision?.action ?? customer.recommendation.action;
  const history = auditEvents.filter((event) => event.entityId === customer.id);

  const startDecision = (type: CustomerDecisionInput['decisionType']) => {
    setPendingType(type);
    form.reset({
      customerId: customer.id,
      decisionType: type,
      action:
        type === 'suppress'
          ? 'suppressed-consent-or-cap'
          : type === 'escalate'
            ? 'human-service-recovery'
            : currentAction,
      justification: '',
      decidedBy: REVIEWER,
    });
  };

  const submit = form.handleSubmit((values) => {
    onDecision(
      {
        customerId: values.customerId,
        status:
          values.decisionType === 'approve'
            ? 'approved'
            : values.decisionType === 'edit'
              ? 'edited'
              : values.decisionType === 'suppress'
                ? 'suppressed'
                : 'escalated',
        action: values.action,
        justification: values.justification,
        decidedBy: values.decidedBy,
        decidedAt: new Date().toISOString(),
      },
      values.decisionType,
    );
    setPendingType(null);
  });

  const copy = pendingType ? DECISION_COPY[pendingType] : null;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="font-mono">{customer.id}</SheetTitle>
            <SheetDescription>
              {segment.name} · {customer.country === 'ES' ? 'Spain' : 'UAE'} · customer for{' '}
              {customer.tenureMonths} months
            </SheetDescription>
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Badge
                variant={
                  customer.riskBand === 'high'
                    ? 'risk'
                    : customer.riskBand === 'elevated'
                      ? 'warning'
                      : 'success'
                }
              >
                {RISK_BAND_LABELS[customer.riskBand]} risk ·{' '}
                {formatFraction(customer.churnProbability)}
              </Badge>
              {customer.holdout && (
                <Badge variant="info">
                  <ShieldQuestion className="h-3 w-3" aria-hidden="true" />
                  Holdout control
                </Badge>
              )}
              {customer.openServiceCase && (
                <Badge variant="warning">
                  <PhoneCall className="h-3 w-3" aria-hidden="true" />
                  Open service case
                </Badge>
              )}
              {decision && (
                <Badge variant="teal">
                  <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                  {decision.status}
                </Badge>
              )}
            </div>
          </SheetHeader>

          <div className="space-y-6 px-5 pb-6 sm:px-6">
            {/* Value breakdown */}
            <section>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Value at risk
                <InfoTip
                  label="value at risk"
                  content="Potential value is what this customer is worth if retained for the full 24 months. Risk-adjusted value applies their churn probability. The gap between them, multiplied by contribution margin, is the value at risk."
                />
              </h3>
              <dl className="mt-2 grid grid-cols-2 gap-2">
                {[
                  { label: 'Potential 24m CLV', value: formatCurrency(breakdown.potential) },
                  { label: 'Risk-adjusted CLV', value: formatCurrency(breakdown.riskAdjusted) },
                  { label: 'Exposed revenue', value: formatCurrency(breakdown.exposedRevenue) },
                  {
                    label: 'Contribution at risk',
                    value: formatCurrency(breakdown.valueAtRisk),
                    highlight: true,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={cn(
                      'rounded-lg border p-2.5',
                      item.highlight
                        ? 'border-brand-risk/25 bg-brand-risk/5'
                        : 'border-border bg-muted/40',
                    )}
                  >
                    <dt className="text-[11px] leading-tight text-muted-foreground">
                      {item.label}
                    </dt>
                    <dd
                      className={cn(
                        'tabular mt-1 text-sm font-semibold',
                        item.highlight ? 'text-brand-risk' : 'text-brand-navy',
                      )}
                    >
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            {/* Customer facts */}
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Customer record
              </h3>
              <dl className="mt-2 space-y-1.5 text-sm">
                {[
                  { label: 'Last purchase', value: formatDate(customer.lastPurchaseDate) },
                  { label: 'Orders (12 months)', value: `${customer.purchaseFrequency}` },
                  { label: 'Average basket', value: formatCurrency(customer.averageBasket) },
                  { label: 'Return rate', value: formatFraction(customer.returnRate, 1) },
                  { label: 'NPS', value: `${customer.nps}` },
                  {
                    label: 'Primary churn reason',
                    value: CHURN_REASON_LABELS[customer.primaryChurnReason],
                  },
                  { label: 'Consent', value: CONSENT_LABELS[customer.consentStatus] },
                  {
                    label: 'Contact frequency',
                    value: `${CONTACT_STATUS_LABELS[customer.contactFrequencyStatus]} (${customer.contactsLast30Days} in 30 days)`,
                  },
                  {
                    label: 'Open service case',
                    value: customer.openServiceCase ? 'Yes' : 'No',
                  },
                ].map((row) => (
                  <div key={row.label} className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">{row.label}</dt>
                    <dd className="text-right font-medium text-foreground">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <Separator />

            {/* Score explanation */}
            <section>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Why this score
                <InfoTip
                  label="score contributions"
                  content="The strongest drivers of this customer's churn score, as log-odds contributions from the logistic-regression model. Red pushes risk up, green pulls it down."
                />
              </h3>
              <ul className="mt-2 space-y-2.5">
                {customer.scoreContributions.map((contribution) => (
                  <li key={contribution.feature}>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-foreground">
                        {contribution.direction === 'increases-risk' ? (
                          <ArrowUp className="h-3 w-3 text-brand-risk" aria-hidden="true" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-brand-success" aria-hidden="true" />
                        )}
                        {contribution.feature}
                      </span>
                      <span
                        className={cn(
                          'tabular font-medium',
                          contribution.direction === 'increases-risk'
                            ? 'text-brand-risk'
                            : 'text-brand-success',
                        )}
                      >
                        {contribution.contribution > 0 ? '+' : ''}
                        {contribution.contribution.toFixed(2)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {contribution.observed}
                    </p>
                    <div className="mt-1">
                      <ScoreBar contribution={contribution.contribution} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                Model confidence:{' '}
                <span className="font-medium capitalize text-foreground">
                  {customer.recommendation.confidence}
                </span>
                . Confidence reflects how much purchase history the model has for this customer, not
                how certain the outcome is.
              </p>
            </section>

            <Separator />

            {/* Recommendation */}
            <section>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Recommended next-best action
              </h3>
              <div className="mt-2 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-brand-navy">
                    {NEXT_BEST_ACTION_LABELS[currentAction]}
                  </p>
                  {customer.recommendation.policyDriven && (
                    <Badge variant="outline">Policy decision</Badge>
                  )}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground text-pretty">
                  {customer.recommendation.rationale}
                </p>
                {customer.recommendation.guardrail && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#7A570F]">
                    <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Guardrail applied: {customer.recommendation.guardrail}
                  </p>
                )}
                {customer.recommendation.expectedIncrementalValue > 0 && (
                  <p className="tabular mt-2 text-xs text-muted-foreground">
                    Expected incremental contribution:{' '}
                    <span className="font-semibold text-brand-success">
                      {formatCurrency(customer.recommendation.expectedIncrementalValue)}
                    </span>{' '}
                    — a planning estimate, not a measured effect.
                  </p>
                )}
              </div>

              {customer.holdout ? (
                <p className="mt-3 rounded-lg border border-brand-blue/25 bg-brand-blue/5 p-3 text-xs leading-relaxed text-brand-darkblue">
                  <span className="font-semibold">Holdout control. </span>
                  This customer is reserved as an untreated control for a running experiment.
                  Treating them would invalidate the read-out, so all actions are blocked. That
                  block is deliberate and cannot be overridden here.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button size="sm" onClick={() => startDecision('approve')}>
                    <BadgeCheck aria-hidden="true" />
                    Approve
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => startDecision('edit')}>
                    <PencilLine aria-hidden="true" />
                    Edit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => startDecision('escalate')}>
                    <PhoneCall aria-hidden="true" />
                    Escalate
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => startDecision('suppress')}>
                    <Ban aria-hidden="true" />
                    Suppress
                  </Button>
                </div>
              )}
            </section>

            {/* Audit history */}
            <section>
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Decision history
              </h3>

              {history.length === 0 ? (
                <p className="mt-2 rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                  No decisions recorded for this customer yet. Approving, editing, escalating or
                  suppressing writes a permanent entry here.
                </p>
              ) : (
                <ol className="mt-2 space-y-3 border-l border-border pl-4">
                  {history.map((event) => (
                    <li key={event.id} className="relative">
                      <span
                        className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-brand-teal ring-2 ring-card"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-semibold text-brand-navy">{event.action}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {formatDateTime(event.timestamp)} · {event.actor}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-foreground/80 text-pretty">
                        {event.justification}
                      </p>
                      {event.previousValue && event.newValue && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {NEXT_BEST_ACTION_LABELS[event.previousValue as NextBestActionId] ??
                            event.previousValue}{' '}
                          →{' '}
                          {NEXT_BEST_ACTION_LABELS[event.newValue as NextBestActionId] ??
                            event.newValue}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </SheetContent>
      </Sheet>

      {/* Confirmation dialog */}
      <Dialog open={pendingType !== null} onOpenChange={(next) => !next && setPendingType(null)}>
        <DialogContent>
          <form onSubmit={submit} noValidate>
            <DialogHeader>
              <DialogTitle>{copy?.title}</DialogTitle>
              <DialogDescription>{copy?.description}</DialogDescription>
            </DialogHeader>

            <div className="mt-4 space-y-4">
              <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
                <p className="font-mono text-xs text-muted-foreground">{customer.id}</p>
                <p className="mt-1 font-medium text-brand-navy">{segment.name}</p>
                <p className="tabular mt-1 text-xs text-muted-foreground">
                  {formatCurrency(customer.valueAtRisk)} contribution at risk ·{' '}
                  {formatFraction(customer.churnProbability)} churn probability
                </p>
              </div>

              {pendingType === 'edit' && (
                <div className="space-y-1.5">
                  <Label htmlFor="override-action">Replacement action</Label>
                  <Select
                    value={form.watch('action')}
                    onValueChange={(value) =>
                      form.setValue('action', value as NextBestActionId, { shouldValidate: true })
                    }
                  >
                    <SelectTrigger id="override-action">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(NEXT_BEST_ACTION_LABELS) as NextBestActionId[])
                        .filter((action) => action !== 'suppressed-consent-or-cap')
                        .map((action) => (
                          <SelectItem key={action} value={action}>
                            {NEXT_BEST_ACTION_LABELS[action]}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="justification">
                  Justification <span className="text-brand-risk">*</span>
                </Label>
                <Textarea
                  id="justification"
                  rows={3}
                  placeholder={
                    pendingType === 'approve'
                      ? 'e.g. Value at risk justifies the cost and the reason code matches the treatment.'
                      : 'Explain your reasoning. This becomes the permanent audit record.'
                  }
                  aria-invalid={Boolean(form.formState.errors.justification)}
                  aria-describedby={
                    form.formState.errors.justification ? 'justification-error' : undefined
                  }
                  {...form.register('justification')}
                />
                {form.formState.errors.justification && (
                  <p id="justification-error" role="alert" className="text-xs text-brand-risk">
                    {form.formState.errors.justification.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="decided-by">Decision recorded by</Label>
                <Input
                  id="decided-by"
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
              <Button type="button" variant="outline" onClick={() => setPendingType(null)}>
                Cancel
              </Button>
              <Button type="submit" variant={copy?.destructive ? 'destructive' : 'default'}>
                {copy?.verb}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
