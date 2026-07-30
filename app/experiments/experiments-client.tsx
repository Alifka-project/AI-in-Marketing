'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CircleCheck,
  CircleX,
  FlaskConical,
  History,
  Plus,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
  TriangleAlert,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';

import type {
  Experiment,
  ExperimentGuardrail,
  ExperimentRecommendation,
} from '@/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { InfoTip } from '@/components/shared/info-tip';
import { SectionHeading } from '@/components/layout/page-header';
import { ConfidenceIntervalBar, ControlTreatmentChart } from '@/components/charts/experiment-chart';
import { SEGMENTS, SEGMENT_BY_ID } from '@/data/segments';
import {
  EXPERIMENT_OWNERS,
  PRIMARY_KPI_OPTIONS,
  STANDARD_GUARDRAILS,
} from '@/data/experiments';
import {
  RECOMMENDATION_LABELS,
  STATUS_LABELS,
  recommendExperimentDecision,
  worstGuardrailStatus,
} from '@/lib/analytics/experiments';
import { useDemoStore } from '@/lib/store/use-demo-store';
import { formatCurrency, formatDate, formatDateTime, formatPercent } from '@/lib/format';
import {
  createExperimentSchema,
  experimentDecisionSchema,
  type CreateExperimentInput,
  type ExperimentDecisionInput,
} from '@/lib/validation/schemas';
import { cn } from '@/lib/utils';

const DECIDER = 'Marketing Effectiveness Lead';

const RECOMMENDATION_VARIANT: Record<ExperimentRecommendation, 'success' | 'warning' | 'risk'> = {
  scale: 'success',
  revise: 'warning',
  stop: 'risk',
};

const GUARDRAIL_VARIANT: Record<ExperimentGuardrail['status'], 'success' | 'warning' | 'risk'> = {
  pass: 'success',
  watch: 'warning',
  breach: 'risk',
};

const STATUS_VARIANT: Record<Experiment['status'], 'info' | 'teal' | 'warning' | 'success' | 'risk'> = {
  design: 'info',
  running: 'teal',
  analysis: 'warning',
  complete: 'success',
  stopped: 'risk',
};

export function ExperimentsClient({ experiments }: { experiments: Experiment[] }) {
  const { state, auditTrail, saveExperimentDecision } = useDemoStore();
  const [selected, setSelected] = useState<Experiment | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [decisionFor, setDecisionFor] = useState<Experiment | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [drafted, setDrafted] = useState<CreateExperimentInput[]>([]);

  const decisionForm = useForm<ExperimentDecisionInput>({
    resolver: zodResolver(experimentDecisionSchema),
    defaultValues: { experimentId: '', decision: 'revise', justification: '', decidedBy: DECIDER },
  });

  const createForm = useForm<CreateExperimentInput>({
    resolver: zodResolver(createExperimentSchema),
    defaultValues: {
      name: '',
      hypothesis: '',
      segmentId: 'at-risk-functional-homemakers',
      country: 'ES',
      treatment: '',
      control: 'No proactive contact. Standard always-on lifecycle messaging only.',
      primaryKpi: '90-day retention rate',
      guardrails: ['Unsubscribe rate', 'Contacts per customer, 30 days'],
      startDate: '2026-08-03',
      endDate: '2026-11-02',
      sampleSize: 600,
      controlSampleSize: 300,
      owner: 'CRM & Retention Lead',
    },
  });

  const derived = useMemo(
    () =>
      experiments.map((experiment) => ({
        experiment,
        outcome: recommendExperimentDecision({
          result: experiment.result,
          guardrails: experiment.guardrails,
          sampleSize: experiment.sampleSize,
        }),
        recorded: state.experimentDecisions[experiment.id],
      })),
    [experiments, state.experimentDecisions],
  );

  const experimentAudit = auditTrail.filter((event) => event.domain === 'experiments');

  const openDetail = (experiment: Experiment) => {
    setSelected(experiment);
    setDetailOpen(true);
  };

  const openDecision = (experiment: Experiment) => {
    const outcome = recommendExperimentDecision({
      result: experiment.result,
      guardrails: experiment.guardrails,
      sampleSize: experiment.sampleSize,
    });
    setDecisionFor(experiment);
    decisionForm.reset({
      experimentId: experiment.id,
      decision: outcome.recommendation,
      justification: '',
      decidedBy: DECIDER,
    });
  };

  const submitDecision = decisionForm.handleSubmit((values) => {
    const experiment = experiments.find((item) => item.id === values.experimentId);
    if (!experiment) return;

    const outcome = recommendExperimentDecision({
      result: experiment.result,
      guardrails: experiment.guardrails,
      sampleSize: experiment.sampleSize,
    });

    // Scaling past a breached guardrail is the one override the system refuses.
    if (
      outcome.policyDriven &&
      outcome.recommendation === 'stop' &&
      values.decision !== 'stop'
    ) {
      toast.error('Blocked by a breached guardrail', {
        description:
          'A guardrail breach overrides the primary KPI. This experiment can only be stopped.',
      });
      return;
    }

    saveExperimentDecision(
      {
        experimentId: values.experimentId,
        decision: values.decision,
        justification: values.justification,
        decidedBy: values.decidedBy,
        decidedAt: new Date().toISOString(),
      },
      experiment.name,
      experiment.recommendation ?? 'none',
    );

    const divergent = values.decision !== outcome.recommendation;
    toast.success(`Decision recorded: ${RECOMMENDATION_LABELS[values.decision]}`, {
      description: divergent
        ? `This differs from the derived recommendation (${RECOMMENDATION_LABELS[outcome.recommendation]}). The divergence and your reasoning are both in the audit trail.`
        : `${experiment.name} · written to the audit trail.`,
    });
    setDecisionFor(null);
  });

  const submitCreate = createForm.handleSubmit((values) => {
    setDrafted((previous) => [values, ...previous]);
    setCreateOpen(false);
    createForm.reset();
    toast.success('Experiment design captured', {
      description: `${values.name} recorded in design state with ${values.guardrails.length} guardrail${values.guardrails.length === 1 ? '' : 's'}. It has no results until it runs.`,
    });
  });

  return (
    <div className="space-y-8">
      {/* Experiment cards */}
      <section aria-labelledby="experiments-heading">
        <SectionHeading
          id="experiments-heading"
          title="Experiment programme"
          description="Every treatment claim in the platform is settled here, against an untreated control, before it is believed."
          actions={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" />
              New experiment
            </Button>
          }
        />

        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {derived.map(({ experiment, outcome, recorded }) => {
            const guardrailStatus = worstGuardrailStatus(experiment.guardrails);
            const decision = recorded?.decision ?? outcome.recommendation;

            return (
              <Card key={experiment.id} className="flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <CardTitle className="text-pretty">{experiment.name}</CardTitle>
                    <Badge variant={STATUS_VARIANT[experiment.status]} className="shrink-0">
                      {STATUS_LABELS[experiment.status]}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {experiment.segmentId === 'multi-segment'
                      ? 'Multiple segments'
                      : SEGMENT_BY_ID[experiment.segmentId].name}{' '}
                    ·{' '}
                    {experiment.country === 'ALL'
                      ? 'Spain and UAE'
                      : experiment.country === 'ES'
                        ? 'Spain'
                        : 'UAE'}
                  </p>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col gap-3">
                  <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                    {experiment.hypothesis}
                  </p>

                  {experiment.result ? (
                    <dl className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                      <div>
                        <dt className="text-muted-foreground">Control</dt>
                        <dd className="tabular mt-0.5 font-semibold text-brand-navy">
                          {experiment.result.controlValue.toFixed(2)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Treatment</dt>
                        <dd className="tabular mt-0.5 font-semibold text-brand-teal">
                          {experiment.result.treatmentValue.toFixed(2)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Incremental</dt>
                        <dd
                          className={cn(
                            'tabular mt-0.5 font-semibold',
                            experiment.result.incrementalAbsolute >= 0
                              ? 'text-brand-success'
                              : 'text-brand-risk',
                          )}
                        >
                          {experiment.result.incrementalAbsolute >= 0 ? '+' : ''}
                          {experiment.result.incrementalAbsolute.toFixed(2)}
                        </dd>
                      </div>
                      <div>
                        <dt className="flex items-center gap-1 text-muted-foreground">
                          ROMI
                          <InfoTip
                            label="incremental ROMI"
                            content="(Incremental gross margin − campaign and service cost) ÷ campaign and service cost. Zero means the programme exactly paid for itself."
                          />
                        </dt>
                        <dd
                          className={cn(
                            'tabular mt-0.5 font-semibold',
                            experiment.result.incrementalRomi >= 0
                              ? 'text-brand-success'
                              : 'text-brand-risk',
                          )}
                        >
                          {experiment.result.incrementalRomi >= 0 ? '+' : ''}
                          {experiment.result.incrementalRomi.toFixed(2)}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                      No results yet — this experiment is still in design. Sample size and guardrail
                      thresholds must be fixed before it starts.
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={RECOMMENDATION_VARIANT[decision]}>
                      {decision === 'scale' && <TrendingUp className="h-3 w-3" aria-hidden="true" />}
                      {decision === 'revise' && <RefreshCw className="h-3 w-3" aria-hidden="true" />}
                      {decision === 'stop' && <CircleX className="h-3 w-3" aria-hidden="true" />}
                      {RECOMMENDATION_LABELS[decision]}
                    </Badge>
                    <Badge variant={GUARDRAIL_VARIANT[guardrailStatus]}>
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                      Guardrails: {guardrailStatus}
                    </Badge>
                    {recorded && <Badge variant="teal">Decision recorded</Badge>}
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
                    {outcome.reason}
                  </p>

                  <div className="mt-auto flex gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => openDetail(experiment)}
                    >
                      Details
                    </Button>
                    <Button size="sm" className="flex-1" onClick={() => openDecision(experiment)}>
                      Record decision
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {/* Locally drafted experiments */}
          {drafted.map((item, index) => (
            <Card key={`${item.name}-${index}`} className="flex flex-col border-dashed">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <CardTitle className="text-pretty">{item.name}</CardTitle>
                  <Badge variant="info" className="shrink-0">
                    In design
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.segmentId === 'multi-segment'
                    ? 'Multiple segments'
                    : SEGMENTS.find((s) => s.id === item.segmentId)?.name}{' '}
                  ·{' '}
                  {item.country === 'ALL' ? 'Spain and UAE' : item.country === 'ES' ? 'Spain' : 'UAE'}
                </p>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3">
                <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                  {item.hypothesis}
                </p>
                <dl className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                  <div>
                    <dt className="text-muted-foreground">Treatment arm</dt>
                    <dd className="tabular mt-0.5 font-semibold">{item.sampleSize}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Control arm</dt>
                    <dd className="tabular mt-0.5 font-semibold">{item.controlSampleSize}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">Primary KPI</dt>
                    <dd className="mt-0.5 font-medium">{item.primaryKpi}</dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-1">
                  {item.guardrails.map((guardrail) => (
                    <Badge key={guardrail} variant="outline" className="text-[10px]">
                      {guardrail}
                    </Badge>
                  ))}
                </div>
                <p className="mt-auto text-xs text-muted-foreground">
                  {formatDate(item.startDate)} → {formatDate(item.endDate)} · {item.owner}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Audit */}
      <section aria-labelledby="experiment-audit-heading">
        <SectionHeading
          id="experiment-audit-heading"
          title="Experiment decision audit trail"
          description="Scale, revise and stop decisions with the reasoning recorded at the time."
        />
        <Card>
          <CardContent className="p-5 sm:p-6">
            {experimentAudit.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No experiment decisions recorded yet.
              </p>
            ) : (
              <ol className="space-y-4 border-l border-border pl-5">
                {experimentAudit.map((event) => (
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
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Detail drawer */}
      <ExperimentDetail
        experiment={selected}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onDecide={openDecision}
      />

      {/* Decision dialog */}
      <Dialog open={decisionFor !== null} onOpenChange={(next) => !next && setDecisionFor(null)}>
        <DialogContent>
          <form onSubmit={submitDecision} noValidate>
            <DialogHeader>
              <DialogTitle>Record an experiment decision</DialogTitle>
              <DialogDescription>
                Scale, revise or stop. You may record a decision that differs from the derived
                recommendation — humans hold the authority — but the divergence and your reasoning
                are both written to the audit trail.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 space-y-4">
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <p className="text-sm font-medium text-brand-navy">{decisionFor?.name}</p>
                {decisionFor?.result && (
                  <p className="tabular mt-1 text-xs text-muted-foreground">
                    Incremental {decisionFor.result.incrementalAbsolute.toFixed(2)} · ROMI{' '}
                    {decisionFor.result.incrementalRomi.toFixed(2)} · 95% CI [
                    {decisionFor.result.confidenceIntervalLow.toFixed(2)},{' '}
                    {decisionFor.result.confidenceIntervalHigh.toFixed(2)}]
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="decision-select">Decision</Label>
                <Select
                  value={decisionForm.watch('decision')}
                  onValueChange={(value) =>
                    decisionForm.setValue('decision', value as ExperimentRecommendation, {
                      shouldValidate: true,
                    })
                  }
                >
                  <SelectTrigger id="decision-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="scale">Scale — roll the treatment out</SelectItem>
                    <SelectItem value="revise">Revise — change and re-test</SelectItem>
                    <SelectItem value="stop">Stop — end the treatment</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="decision-justification">
                  Justification <span className="text-brand-risk">*</span>
                </Label>
                <Textarea
                  id="decision-justification"
                  rows={3}
                  placeholder="Explain the decision against the measured effect, the confidence interval and the guardrails."
                  aria-invalid={Boolean(decisionForm.formState.errors.justification)}
                  {...decisionForm.register('justification')}
                />
                {decisionForm.formState.errors.justification && (
                  <p role="alert" className="text-xs text-brand-risk">
                    {decisionForm.formState.errors.justification.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="decision-by">Decision recorded by</Label>
                <Input
                  id="decision-by"
                  aria-invalid={Boolean(decisionForm.formState.errors.decidedBy)}
                  {...decisionForm.register('decidedBy')}
                />
                {decisionForm.formState.errors.decidedBy && (
                  <p role="alert" className="text-xs text-brand-risk">
                    {decisionForm.formState.errors.decidedBy.message}
                  </p>
                )}
              </div>
            </div>

            <DialogFooter className="mt-5">
              <Button type="button" variant="outline" onClick={() => setDecisionFor(null)}>
                Cancel
              </Button>
              <Button type="submit">Record decision</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <form onSubmit={submitCreate} noValidate>
            <DialogHeader>
              <DialogTitle>Design a new experiment</DialogTitle>
              <DialogDescription>
                An experiment needs a falsifiable hypothesis, a real untreated control, a primary
                KPI fixed before launch, and at least one guardrail. Without a guardrail there is no
                condition under which it would be stopped early.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 max-h-[55vh] space-y-4 overflow-y-auto pr-1">
              <div className="space-y-1.5">
                <Label htmlFor="exp-name">Name</Label>
                <Input
                  id="exp-name"
                  placeholder="e.g. Spain loyalist service-quality reinforcement"
                  aria-invalid={Boolean(createForm.formState.errors.name)}
                  {...createForm.register('name')}
                />
                {createForm.formState.errors.name && (
                  <p role="alert" className="text-xs text-brand-risk">
                    {createForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exp-hypothesis">Business hypothesis</Label>
                <Textarea
                  id="exp-hypothesis"
                  rows={3}
                  placeholder="For [segment] in [market], doing [treatment] instead of [control] will change [KPI] because…"
                  aria-invalid={Boolean(createForm.formState.errors.hypothesis)}
                  {...createForm.register('hypothesis')}
                />
                {createForm.formState.errors.hypothesis && (
                  <p role="alert" className="text-xs text-brand-risk">
                    {createForm.formState.errors.hypothesis.message}
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="exp-segment">Target segment</Label>
                  <Select
                    value={createForm.watch('segmentId')}
                    onValueChange={(value) =>
                      createForm.setValue(
                        'segmentId',
                        value as CreateExperimentInput['segmentId'],
                        { shouldValidate: true },
                      )
                    }
                  >
                    <SelectTrigger id="exp-segment">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SEGMENTS.map((segment) => (
                        <SelectItem key={segment.id} value={segment.id}>
                          {segment.name}
                        </SelectItem>
                      ))}
                      <SelectItem value="multi-segment">Multiple segments</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="exp-country">Market</Label>
                  <Select
                    value={createForm.watch('country')}
                    onValueChange={(value) =>
                      createForm.setValue('country', value as CreateExperimentInput['country'], {
                        shouldValidate: true,
                      })
                    }
                  >
                    <SelectTrigger id="exp-country">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Spain and UAE</SelectItem>
                      <SelectItem value="ES">Spain</SelectItem>
                      <SelectItem value="AE">UAE</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exp-treatment">Treatment</Label>
                <Textarea
                  id="exp-treatment"
                  rows={2}
                  placeholder="What the treated group receives."
                  aria-invalid={Boolean(createForm.formState.errors.treatment)}
                  {...createForm.register('treatment')}
                />
                {createForm.formState.errors.treatment && (
                  <p role="alert" className="text-xs text-brand-risk">
                    {createForm.formState.errors.treatment.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exp-control">Control group</Label>
                <Textarea
                  id="exp-control"
                  rows={2}
                  aria-invalid={Boolean(createForm.formState.errors.control)}
                  {...createForm.register('control')}
                />
                {createForm.formState.errors.control && (
                  <p role="alert" className="text-xs text-brand-risk">
                    {createForm.formState.errors.control.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exp-kpi">Primary KPI</Label>
                <Select
                  value={createForm.watch('primaryKpi')}
                  onValueChange={(value) =>
                    createForm.setValue('primaryKpi', value, { shouldValidate: true })
                  }
                >
                  <SelectTrigger id="exp-kpi">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIMARY_KPI_OPTIONS.map((kpi) => (
                      <SelectItem key={kpi} value={kpi}>
                        {kpi}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium">Guardrails</legend>
                <div className="space-y-1.5">
                  {STANDARD_GUARDRAILS.map((guardrail) => {
                    const selectedGuardrails = createForm.watch('guardrails') ?? [];
                    const checked = selectedGuardrails.includes(guardrail.name);
                    return (
                      <label
                        key={guardrail.name}
                        className={cn(
                          'flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 transition-colors',
                          checked
                            ? 'border-brand-teal/40 bg-brand-teal/5'
                            : 'border-border hover:bg-muted/50',
                        )}
                      >
                        <Checkbox
                          checked={checked}
                          className="mt-0.5"
                          onCheckedChange={() => {
                            const next = checked
                              ? selectedGuardrails.filter((item) => item !== guardrail.name)
                              : [...selectedGuardrails, guardrail.name];
                            createForm.setValue('guardrails', next, { shouldValidate: true });
                          }}
                          aria-label={guardrail.name}
                        />
                        <span>
                          <span className="block text-xs font-medium text-foreground">
                            {guardrail.name}
                          </span>
                          <span className="mt-0.5 block text-[11px] text-muted-foreground">
                            Threshold {guardrail.threshold}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                {createForm.formState.errors.guardrails && (
                  <p role="alert" className="text-xs text-brand-risk">
                    {createForm.formState.errors.guardrails.message}
                  </p>
                )}
              </fieldset>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="exp-start">Start date</Label>
                  <Input id="exp-start" type="date" {...createForm.register('startDate')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-end">End date</Label>
                  <Input id="exp-end" type="date" {...createForm.register('endDate')} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-sample">Treatment sample</Label>
                  <Input
                    id="exp-sample"
                    type="number"
                    aria-invalid={Boolean(createForm.formState.errors.sampleSize)}
                    {...createForm.register('sampleSize', { valueAsNumber: true })}
                  />
                  {createForm.formState.errors.sampleSize && (
                    <p role="alert" className="text-xs text-brand-risk">
                      {createForm.formState.errors.sampleSize.message}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-control-sample">Control sample</Label>
                  <Input
                    id="exp-control-sample"
                    type="number"
                    aria-invalid={Boolean(createForm.formState.errors.controlSampleSize)}
                    {...createForm.register('controlSampleSize', { valueAsNumber: true })}
                  />
                  {createForm.formState.errors.controlSampleSize && (
                    <p role="alert" className="text-xs text-brand-risk">
                      {createForm.formState.errors.controlSampleSize.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="exp-owner">Owner</Label>
                <Select
                  value={createForm.watch('owner')}
                  onValueChange={(value) =>
                    createForm.setValue('owner', value, { shouldValidate: true })
                  }
                >
                  <SelectTrigger id="exp-owner">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPERIMENT_OWNERS.map((owner) => (
                      <SelectItem key={owner} value={owner}>
                        {owner}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="mt-5">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <FlaskConical aria-hidden="true" />
                Create in design state
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ExperimentDetail({
  experiment,
  open,
  onOpenChange,
  onDecide,
}: {
  experiment: Experiment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDecide: (experiment: Experiment) => void;
}) {
  if (!experiment) return null;

  const outcome = recommendExperimentDecision({
    result: experiment.result,
    guardrails: experiment.guardrails,
    sampleSize: experiment.sampleSize,
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{experiment.name}</SheetTitle>
          <SheetDescription className="text-pretty">{experiment.hypothesis}</SheetDescription>
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <Badge variant={STATUS_VARIANT[experiment.status]}>
              {STATUS_LABELS[experiment.status]}
            </Badge>
            <Badge variant={RECOMMENDATION_VARIANT[outcome.recommendation]}>
              {RECOMMENDATION_LABELS[outcome.recommendation]}
            </Badge>
          </div>
        </SheetHeader>

        <div className="space-y-6 px-5 pb-6 sm:px-6">
          {/* Design */}
          <section>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Design
            </h3>
            <dl className="mt-2 space-y-2 text-sm">
              {[
                {
                  label: 'Segment',
                  value:
                    experiment.segmentId === 'multi-segment'
                      ? 'Multiple segments'
                      : SEGMENT_BY_ID[experiment.segmentId].name,
                },
                {
                  label: 'Market',
                  value:
                    experiment.country === 'ALL'
                      ? 'Spain and UAE'
                      : experiment.country === 'ES'
                        ? 'Spain'
                        : 'UAE',
                },
                { label: 'Treatment', value: experiment.treatment },
                { label: 'Control', value: experiment.control },
                { label: 'Primary KPI', value: experiment.primaryKpi },
                {
                  label: 'Dates',
                  value: `${formatDate(experiment.startDate)} → ${formatDate(experiment.endDate)}`,
                },
                { label: 'Owner', value: experiment.owner },
              ].map((row) => (
                <div key={row.label}>
                  <dt className="text-xs text-muted-foreground">{row.label}</dt>
                  <dd className="mt-0.5 leading-relaxed text-foreground text-pretty">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Sample */}
          <section>
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Sample
            </h3>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                <p className="text-[11px] text-muted-foreground">Treatment arm</p>
                <p className="tabular mt-1 text-sm font-semibold text-brand-navy">
                  {experiment.sampleSize.toLocaleString('en-GB')}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/40 p-2.5">
                <p className="text-[11px] text-muted-foreground">Control arm (untreated)</p>
                <p className="tabular mt-1 text-sm font-semibold text-brand-navy">
                  {experiment.controlSampleSize.toLocaleString('en-GB')}
                </p>
              </div>
            </div>
          </section>

          <Separator />

          {/* Results */}
          {experiment.result ? (
            <>
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Result
                </h3>
                <dl className="mt-2 grid grid-cols-2 gap-2">
                  {[
                    { label: 'Control', value: experiment.result.controlValue.toFixed(2) },
                    { label: 'Treatment', value: experiment.result.treatmentValue.toFixed(2) },
                    {
                      label: 'Incremental (absolute)',
                      value: `${experiment.result.incrementalAbsolute >= 0 ? '+' : ''}${experiment.result.incrementalAbsolute.toFixed(2)}`,
                    },
                    {
                      label: 'Incremental (relative)',
                      value: formatPercent(experiment.result.incrementalRelative * 100, 1),
                    },
                    {
                      label: 'Incremental gross margin',
                      value: formatCurrency(experiment.result.incrementalGrossMargin),
                    },
                    {
                      label: 'Campaign & service cost',
                      value: formatCurrency(experiment.result.campaignAndServiceCost),
                    },
                    {
                      label: 'Incremental ROMI',
                      value: `${experiment.result.incrementalRomi >= 0 ? '+' : ''}${experiment.result.incrementalRomi.toFixed(2)}`,
                      highlight: true,
                    },
                    { label: 'p-value', value: experiment.result.pValue.toFixed(4) },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className={cn(
                        'rounded-lg border p-2.5',
                        item.highlight
                          ? 'border-brand-teal/30 bg-brand-teal/5'
                          : 'border-border bg-muted/40',
                      )}
                    >
                      <dt className="text-[11px] leading-tight text-muted-foreground">
                        {item.label}
                      </dt>
                      <dd
                        className={cn(
                          'tabular mt-1 text-sm font-semibold',
                          item.highlight ? 'text-brand-teal' : 'text-brand-navy',
                        )}
                      >
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-3">
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-foreground">
                    95% confidence interval
                    <InfoTip
                      label="the confidence interval"
                      content="The range the true effect plausibly sits in. If it crosses zero, the measured lift cannot be distinguished from no effect at all — however good the point estimate looks."
                    />
                  </p>
                  <ConfidenceIntervalBar
                    low={experiment.result.confidenceIntervalLow}
                    high={experiment.result.confidenceIntervalHigh}
                    point={experiment.result.incrementalAbsolute}
                  />
                </div>
              </section>

              <ControlTreatmentChart experiment={experiment} />
            </>
          ) : (
            <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              No results recorded. This experiment is in design — the sample size, guardrail
              thresholds and decision rule are fixed before launch, not after seeing the data.
            </p>
          )}

          {/* Guardrails */}
          <section>
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Guardrails
            </h3>
            <ul className="mt-2 space-y-2">
              {experiment.guardrails.map((guardrail) => (
                <li
                  key={guardrail.name}
                  className={cn(
                    'rounded-lg border p-2.5',
                    guardrail.status === 'breach'
                      ? 'border-brand-risk/30 bg-brand-risk/5'
                      : guardrail.status === 'watch'
                        ? 'border-brand-gold/40 bg-brand-gold/5'
                        : 'border-border',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-brand-navy">
                      {guardrail.status === 'pass' && (
                        <CircleCheck className="h-3.5 w-3.5 text-brand-success" aria-hidden="true" />
                      )}
                      {guardrail.status === 'watch' && (
                        <TriangleAlert className="h-3.5 w-3.5 text-brand-gold" aria-hidden="true" />
                      )}
                      {guardrail.status === 'breach' && (
                        <CircleX className="h-3.5 w-3.5 text-brand-risk" aria-hidden="true" />
                      )}
                      {guardrail.name}
                    </p>
                    <Badge variant={GUARDRAIL_VARIANT[guardrail.status]}>{guardrail.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Threshold {guardrail.threshold} · observed {guardrail.observed}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          {/* Recommendation */}
          <section className="rounded-lg border border-brand-blue/25 bg-brand-blue/5 p-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-brand-darkblue">
              Derived recommendation: {RECOMMENDATION_LABELS[outcome.recommendation]}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground/90 text-pretty">
              {outcome.reason}
            </p>
            <Button size="sm" className="mt-3" onClick={() => onDecide(experiment)}>
              Record a decision
            </Button>
          </section>

          <p className="rounded-lg border border-brand-gold/40 bg-brand-gold/10 p-3 text-xs leading-relaxed text-[#7A570F]">
            <span className="font-semibold">Fictional results. </span>
            Every figure in this experiment is synthetic and created for demonstration. They
            illustrate how the decision logic behaves — including the two cases where a healthy
            headline number does not justify scaling — and describe no real CasaVida campaign.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
