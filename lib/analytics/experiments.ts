import type {
  Experiment,
  ExperimentGuardrail,
  ExperimentRecommendation,
  ExperimentResult,
} from '@/types';

/**
 * Experiment measurement and decision logic.
 *
 *   Incremental ROMI = (incremental gross margin − campaign and service cost)
 *                      / campaign and service cost
 *
 * A ROMI of 0 means the programme exactly paid for itself. Negative means the
 * treatment destroyed contribution value.
 */
export function incrementalRomi(
  incrementalGrossMargin: number,
  campaignAndServiceCost: number,
): number {
  if (campaignAndServiceCost <= 0) return 0;
  return (incrementalGrossMargin - campaignAndServiceCost) / campaignAndServiceCost;
}

/** Relative lift of treatment over control. */
export function relativeLift(controlValue: number, treatmentValue: number): number {
  if (controlValue === 0) return 0;
  return (treatmentValue - controlValue) / controlValue;
}

/** True when the 95% confidence interval excludes zero. */
export function intervalExcludesZero(low: number, high: number): boolean {
  return (low > 0 && high > 0) || (low < 0 && high < 0);
}

export function worstGuardrailStatus(
  guardrails: ExperimentGuardrail[],
): ExperimentGuardrail['status'] {
  if (guardrails.some((g) => g.status === 'breach')) return 'breach';
  if (guardrails.some((g) => g.status === 'watch')) return 'watch';
  return 'pass';
}

/* -------------------------------------------------------------------------- */
/* Scale / revise / stop                                                      */
/* -------------------------------------------------------------------------- */

/** Minimum ROMI required before an experiment is worth scaling. */
export const SCALE_ROMI_THRESHOLD = 0.2;

/** Minimum treated sample before any decision is considered reliable. */
export const MIN_DECISION_SAMPLE = 400;

export interface DecisionInput {
  result: ExperimentResult | null;
  guardrails: ExperimentGuardrail[];
  sampleSize: number;
}

export interface DecisionOutcome {
  recommendation: ExperimentRecommendation;
  reason: string;
  /** True when the recommendation is forced by policy rather than the numbers. */
  policyDriven: boolean;
}

/**
 * Recommend scale, revise or stop.
 *
 * Precedence, highest first:
 *   1. A breached guardrail always stops the experiment, however good the KPI.
 *   2. No result, or an underpowered sample, means revise — never scale.
 *   3. A confidence interval spanning zero means the effect is unproven.
 *   4. Negative measured effect stops it; weak-but-positive gets revised.
 *   5. Only a clean, significant, sufficiently profitable result scales.
 */
export function recommendExperimentDecision(input: DecisionInput): DecisionOutcome {
  const { result, guardrails, sampleSize } = input;

  const guardrailStatus = worstGuardrailStatus(guardrails);
  if (guardrailStatus === 'breach') {
    const breached = guardrails.filter((g) => g.status === 'breach').map((g) => g.name);
    return {
      recommendation: 'stop',
      reason: `Guardrail breached (${breached.join(', ')}). A guardrail breach overrides the primary KPI — stop the treatment regardless of measured lift.`,
      policyDriven: true,
    };
  }

  if (!result) {
    return {
      recommendation: 'revise',
      reason: 'No measured result yet. Keep the design under review until the read-out window closes.',
      policyDriven: true,
    };
  }

  if (sampleSize < MIN_DECISION_SAMPLE) {
    return {
      recommendation: 'revise',
      reason: `Sample of ${sampleSize} is below the ${MIN_DECISION_SAMPLE} minimum for a reliable read. Extend the run or widen the audience before deciding.`,
      policyDriven: true,
    };
  }

  const significant = intervalExcludesZero(
    result.confidenceIntervalLow,
    result.confidenceIntervalHigh,
  );

  if (!significant) {
    return {
      recommendation: 'revise',
      reason:
        'The 95% confidence interval spans zero, so the effect is not distinguishable from no effect. Revise the treatment or extend the run rather than scaling on a hopeful point estimate.',
      policyDriven: false,
    };
  }

  if (result.incrementalAbsolute < 0 || result.incrementalRomi < 0) {
    return {
      recommendation: 'stop',
      reason: `The treatment measured worse than control (ROMI ${result.incrementalRomi.toFixed(2)}). Stop it and retain the learning.`,
      policyDriven: false,
    };
  }

  if (result.incrementalRomi < SCALE_ROMI_THRESHOLD) {
    return {
      recommendation: 'revise',
      reason: `Effect is real but ROMI of ${result.incrementalRomi.toFixed(2)} is below the ${SCALE_ROMI_THRESHOLD.toFixed(2)} scaling threshold. Reduce cost or sharpen targeting, then re-test.`,
      policyDriven: false,
    };
  }

  const watch = guardrailStatus === 'watch';
  return {
    recommendation: 'scale',
    reason: `Statistically meaningful lift with ROMI of ${result.incrementalRomi.toFixed(2)}.${watch ? ' One guardrail is on watch — scale in stages and keep monitoring it.' : ' All guardrails pass.'}`,
    policyDriven: false,
  };
}

/** Total customers across both arms. */
export function totalSample(experiment: Pick<Experiment, 'sampleSize' | 'controlSampleSize'>) {
  return experiment.sampleSize + experiment.controlSampleSize;
}

export const RECOMMENDATION_LABELS: Record<ExperimentRecommendation, string> = {
  scale: 'Scale',
  revise: 'Revise',
  stop: 'Stop',
};

export const STATUS_LABELS: Record<Experiment['status'], string> = {
  design: 'In design',
  running: 'Running',
  analysis: 'In analysis',
  complete: 'Complete',
  stopped: 'Stopped',
};
