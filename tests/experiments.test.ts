import { describe, expect, it } from 'vitest';
import {
  incrementalRomi,
  intervalExcludesZero,
  MIN_DECISION_SAMPLE,
  recommendExperimentDecision,
  relativeLift,
  SCALE_ROMI_THRESHOLD,
  worstGuardrailStatus,
} from '@/lib/analytics/experiments';
import { EXPERIMENTS } from '@/data/experiments';
import type { ExperimentGuardrail, ExperimentResult } from '@/types';

const passingGuardrails: ExperimentGuardrail[] = [
  { name: 'Unsubscribe rate', threshold: '≤ 0.80%', observed: '0.41%', status: 'pass' },
];

const result = (overrides: Partial<ExperimentResult> = {}): ExperimentResult => ({
  controlValue: 70,
  treatmentValue: 76,
  incrementalAbsolute: 6,
  incrementalRelative: 0.0857,
  confidenceIntervalLow: 2,
  confidenceIntervalHigh: 10,
  incrementalGrossMargin: 15_000,
  campaignAndServiceCost: 9_000,
  incrementalRomi: incrementalRomi(15_000, 9_000),
  pValue: 0.004,
  statisticallyMeaningful: true,
  ...overrides,
});

describe('incremental ROMI', () => {
  it('applies the documented formula', () => {
    // (14,820 - 9,180) / 9,180
    expect(incrementalRomi(14_820, 9_180)).toBeCloseTo(0.6144, 4);
  });

  it('is zero when the programme exactly breaks even', () => {
    expect(incrementalRomi(9_000, 9_000)).toBe(0);
  });

  it('is negative when the treatment destroys value', () => {
    expect(incrementalRomi(4_120, 5_400)).toBeCloseTo(-0.237, 3);
  });

  it('guards against divide-by-zero on a zero-cost programme', () => {
    expect(incrementalRomi(5_000, 0)).toBe(0);
    expect(incrementalRomi(5_000, -100)).toBe(0);
  });

  it('computes relative lift and guards a zero baseline', () => {
    expect(relativeLift(18.2, 23.6)).toBeCloseTo(0.2967, 4);
    expect(relativeLift(0, 5)).toBe(0);
  });

  it('detects whether a confidence interval excludes zero', () => {
    expect(intervalExcludesZero(1.9, 8.9)).toBe(true);
    expect(intervalExcludesZero(-8.9, -1.9)).toBe(true);
    expect(intervalExcludesZero(-1.6, 7.4)).toBe(false);
    expect(intervalExcludesZero(0, 7.4)).toBe(false);
  });

  it('reports the worst guardrail status across the set', () => {
    expect(worstGuardrailStatus(passingGuardrails)).toBe('pass');
    expect(
      worstGuardrailStatus([
        ...passingGuardrails,
        { name: 'Contacts', threshold: '≤ 4', observed: '3.7', status: 'watch' },
      ]),
    ).toBe('watch');
    expect(
      worstGuardrailStatus([
        ...passingGuardrails,
        { name: 'Contacts', threshold: '≤ 4', observed: '3.7', status: 'watch' },
        { name: 'Claims', threshold: '≤ 1.5%', observed: '3.4%', status: 'breach' },
      ]),
    ).toBe('breach');
  });
});

describe('scale / revise / stop logic', () => {
  it('scales a significant, sufficiently profitable result with clean guardrails', () => {
    const outcome = recommendExperimentDecision({
      result: result(),
      guardrails: passingGuardrails,
      sampleSize: 640,
    });
    expect(outcome.recommendation).toBe('scale');
    expect(outcome.reason).toContain('All guardrails pass');
  });

  it('stops on a guardrail breach even when the primary KPI looks excellent', () => {
    const outcome = recommendExperimentDecision({
      result: result({ incrementalGrossMargin: 500_000, incrementalRomi: 12 }),
      guardrails: [
        { name: 'Unsupported-claim rate', threshold: '≤ 1.50%', observed: '3.40%', status: 'breach' },
      ],
      sampleSize: 5_000,
    });
    expect(outcome.recommendation).toBe('stop');
    expect(outcome.policyDriven).toBe(true);
    expect(outcome.reason).toContain('overrides the primary KPI');
  });

  it('revises when there is no measured result yet', () => {
    const outcome = recommendExperimentDecision({
      result: null,
      guardrails: passingGuardrails,
      sampleSize: 1_000,
    });
    expect(outcome.recommendation).toBe('revise');
    expect(outcome.policyDriven).toBe(true);
  });

  it('revises rather than scaling on an underpowered sample', () => {
    const outcome = recommendExperimentDecision({
      result: result(),
      guardrails: passingGuardrails,
      sampleSize: MIN_DECISION_SAMPLE - 1,
    });
    expect(outcome.recommendation).toBe('revise');
    expect(outcome.reason).toContain('below the 400 minimum');
  });

  it('revises when the confidence interval spans zero, however good the ROMI', () => {
    const outcome = recommendExperimentDecision({
      result: result({
        confidenceIntervalLow: -1.6,
        confidenceIntervalHigh: 7.4,
        statisticallyMeaningful: false,
        incrementalGrossMargin: 18_300,
        campaignAndServiceCost: 13_600,
        incrementalRomi: incrementalRomi(18_300, 13_600),
      }),
      guardrails: passingGuardrails,
      sampleSize: 420,
    });
    expect(outcome.recommendation).toBe('revise');
    expect(outcome.reason).toContain('spans zero');
  });

  it('stops a significant but value-destroying treatment', () => {
    const outcome = recommendExperimentDecision({
      result: result({
        incrementalAbsolute: -3,
        confidenceIntervalLow: -6,
        confidenceIntervalHigh: -1,
        incrementalGrossMargin: 2_000,
        campaignAndServiceCost: 9_000,
        incrementalRomi: incrementalRomi(2_000, 9_000),
      }),
      guardrails: passingGuardrails,
      sampleSize: 900,
    });
    expect(outcome.recommendation).toBe('stop');
  });

  it('revises a real but marginally profitable effect', () => {
    const outcome = recommendExperimentDecision({
      result: result({
        incrementalGrossMargin: 9_900,
        campaignAndServiceCost: 9_000,
        incrementalRomi: incrementalRomi(9_900, 9_000),
      }),
      guardrails: passingGuardrails,
      sampleSize: 900,
    });
    expect(outcome.recommendation).toBe('revise');
    expect(outcome.reason).toContain('below the 0.20 scaling threshold');
  });

  it('scales with a staging caveat when a guardrail is on watch', () => {
    const outcome = recommendExperimentDecision({
      result: result(),
      guardrails: [
        ...passingGuardrails,
        { name: 'Contacts per customer', threshold: '≤ 4', observed: '3.7', status: 'watch' },
      ],
      sampleSize: 640,
    });
    expect(outcome.recommendation).toBe('scale');
    expect(outcome.reason).toContain('scale in stages');
  });

  it('treats the scaling threshold as an inclusive floor', () => {
    const atThreshold = recommendExperimentDecision({
      result: result({
        incrementalGrossMargin: 10_800,
        campaignAndServiceCost: 9_000,
        incrementalRomi: SCALE_ROMI_THRESHOLD,
      }),
      guardrails: passingGuardrails,
      sampleSize: 900,
    });
    expect(atThreshold.recommendation).toBe('scale');
  });
});

describe('published experiment records', () => {
  it('stores a ROMI consistent with its own margin and cost figures', () => {
    for (const experiment of EXPERIMENTS) {
      if (!experiment.result) continue;
      expect(experiment.result.incrementalRomi).toBeCloseTo(
        incrementalRomi(
          experiment.result.incrementalGrossMargin,
          experiment.result.campaignAndServiceCost,
        ),
        4,
      );
    }
  });

  it('matches the recorded recommendation to what the decision logic derives', () => {
    for (const experiment of EXPERIMENTS) {
      const outcome = recommendExperimentDecision({
        result: experiment.result,
        guardrails: experiment.guardrails,
        sampleSize: experiment.sampleSize,
      });
      if (experiment.recommendation) {
        expect(outcome.recommendation, experiment.name).toBe(experiment.recommendation);
      }
    }
  });

  it('covers all three outcomes, so the workflow is demonstrable end to end', () => {
    const recommendations = new Set(
      EXPERIMENTS.map((experiment) => experiment.recommendation).filter(Boolean),
    );
    expect(recommendations).toContain('scale');
    expect(recommendations).toContain('revise');
    expect(recommendations).toContain('stop');
  });

  it('gives every experiment a hypothesis, control arm and guardrails', () => {
    for (const experiment of EXPERIMENTS) {
      expect(experiment.hypothesis.length).toBeGreaterThan(40);
      expect(experiment.control.length).toBeGreaterThan(10);
      expect(experiment.guardrails.length).toBeGreaterThanOrEqual(3);
      expect(experiment.owner.length).toBeGreaterThan(0);
    }
  });
});
