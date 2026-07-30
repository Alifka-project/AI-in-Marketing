import { describe, expect, it } from 'vitest';
import {
  calculatePriorityScore,
  checkWipLimit,
  countActiveStrategic,
  DEFAULT_WEIGHTS,
  isConsumingSlot,
  rankInitiatives,
  rebalanceWeights,
  summariseTeamLoad,
  validateWeights,
  WIP_LIMIT,
} from '@/lib/analytics/portfolio';
import { INITIATIVES, TEAM_CAPACITIES } from '@/data/initiatives';
import type { Initiative, PortfolioScores, PortfolioWeights } from '@/types';

const flatScores = (value: number): PortfolioScores => ({
  businessImpact: value,
  growthAlignment: value,
  dataReadiness: value,
  feasibility: value,
  learningSpeed: value,
  ethicalSafety: value,
});

describe('weighted priority score', () => {
  it('applies the documented 30/20/15/15/10/10 weighting', () => {
    const score = calculatePriorityScore(
      {
        businessImpact: 5,
        growthAlignment: 4,
        dataReadiness: 3,
        feasibility: 2,
        learningSpeed: 1,
        ethicalSafety: 5,
      },
      DEFAULT_WEIGHTS,
    );
    // 1.5 + 0.8 + 0.45 + 0.3 + 0.1 + 0.5
    expect(score).toBe(3.65);
  });

  it('returns the input value when every criterion scores the same', () => {
    expect(calculatePriorityScore(flatScores(4), DEFAULT_WEIGHTS)).toBe(4);
    expect(calculatePriorityScore(flatScores(1), DEFAULT_WEIGHTS)).toBe(1);
  });

  it('reproduces every published initiative score exactly', () => {
    const expected: Record<string, number> = {
      'customer-360': 4.75,
      'nba-retention': 4.5,
      'segment-experiment-engine': 4.3,
      'genai-content-studio': 3.7,
      'social-listening': 3.7,
      'ai-style-consultant': 3.4,
      'loyalty-app-redesign': 3.1,
      'dynamic-individual-pricing': 2.3,
    };

    for (const initiative of INITIATIVES) {
      expect(calculatePriorityScore(initiative.scores, DEFAULT_WEIGHTS)).toBe(
        expected[initiative.id],
      );
      expect(initiative.baselineScore).toBe(expected[initiative.id]);
    }
  });

  it('reorders initiatives when ethical safety is weighted heavily', () => {
    const ethicsFirst: PortfolioWeights = {
      businessImpact: 0.1,
      growthAlignment: 0.1,
      dataReadiness: 0.1,
      feasibility: 0.1,
      learningSpeed: 0.1,
      ethicalSafety: 0.5,
    };

    const ranked = rankInitiatives(INITIATIVES, ethicsFirst);
    const pricing = ranked.find((i) => i.id === 'dynamic-individual-pricing')!;

    // Ethical safety of 1/5 sinks it to last place under an ethics-first policy.
    expect(pricing.rank).toBe(ranked.length);
    expect(pricing.rankDelta).toBeLessThanOrEqual(0);
  });

  it('ranks by the default weights when none are supplied', () => {
    const ranked = rankInitiatives(INITIATIVES);
    expect(ranked[0]!.id).toBe('customer-360');
    expect(ranked[0]!.score).toBe(4.75);
    expect(ranked[ranked.length - 1]!.id).toBe('dynamic-individual-pricing');
  });
});

describe('weight-total validation', () => {
  it('accepts weights totalling exactly 100%', () => {
    const result = validateWeights(DEFAULT_WEIGHTS);
    expect(result.valid).toBe(true);
    expect(result.totalPercent).toBe(100);
  });

  it('rejects weights that total more than 100%', () => {
    const result = validateWeights({ ...DEFAULT_WEIGHTS, businessImpact: 0.5 });
    expect(result.valid).toBe(false);
    expect(result.totalPercent).toBe(120);
    expect(result.message).toContain('Reduce');
  });

  it('rejects weights that total less than 100%', () => {
    const result = validateWeights({ ...DEFAULT_WEIGHTS, businessImpact: 0.1 });
    expect(result.valid).toBe(false);
    expect(result.totalPercent).toBe(80);
    expect(result.message).toContain('Add');
  });

  it('rejects negative weights', () => {
    const result = validateWeights({ ...DEFAULT_WEIGHTS, ethicalSafety: -0.1, feasibility: 0.25 });
    expect(result.valid).toBe(false);
    expect(result.message).toContain('negative');
  });

  it('rebalances the remaining weights back to exactly 100%', () => {
    const next = rebalanceWeights(DEFAULT_WEIGHTS, 'businessImpact', 0.5);
    expect(next.businessImpact).toBe(0.5);
    expect(validateWeights(next).valid).toBe(true);
  });

  it('keeps the total at 100% when a weight is driven to zero', () => {
    const next = rebalanceWeights(DEFAULT_WEIGHTS, 'ethicalSafety', 0);
    expect(next.ethicalSafety).toBe(0);
    expect(validateWeights(next).valid).toBe(true);
  });

  it('clamps out-of-range input rather than producing an invalid total', () => {
    const high = rebalanceWeights(DEFAULT_WEIGHTS, 'feasibility', 1.8);
    expect(high.feasibility).toBe(1);
    expect(validateWeights(high).valid).toBe(true);

    const low = rebalanceWeights(DEFAULT_WEIGHTS, 'feasibility', -0.4);
    expect(low.feasibility).toBe(0);
    expect(validateWeights(low).valid).toBe(true);
  });
});

describe('work-in-progress limit', () => {
  const strategic = (status: Initiative['status']) => ({ status, strategic: true });

  it('counts only active and piloting strategic initiatives', () => {
    expect(countActiveStrategic(INITIATIVES)).toBe(3);
    expect(isConsumingSlot({ status: 'active', strategic: true })).toBe(true);
    expect(isConsumingSlot({ status: 'piloting', strategic: false })).toBe(false);
    expect(isConsumingSlot({ status: 'queued', strategic: true })).toBe(false);
  });

  it('blocks a fourth strategic initiative at the limit', () => {
    const check = checkWipLimit(INITIATIVES, strategic('queued'));
    expect(check.allowed).toBe(false);
    expect(check.active).toBe(WIP_LIMIT);
    expect(check.message).toContain('Complete or stop');
  });

  it('allows a start once an active initiative is stopped', () => {
    const freed = INITIATIVES.map((initiative) =>
      initiative.id === 'segment-experiment-engine'
        ? { ...initiative, status: 'stopped' as const }
        : initiative,
    );
    const check = checkWipLimit(freed, strategic('queued'));
    expect(check.allowed).toBe(true);
    expect(check.active).toBe(2);
  });

  it('never blocks non-strategic work', () => {
    const check = checkWipLimit(INITIATIVES, { status: 'queued', strategic: false });
    expect(check.allowed).toBe(true);
    expect(check.message).toContain('does not consume');
  });

  it('blocks starting any real queued strategic initiative', () => {
    // The gate has to be reachable from the UI: every initiative a user can
    // press "Start" on must actually be evaluated against the limit.
    const startable = INITIATIVES.filter((initiative) => !isConsumingSlot(initiative));
    expect(startable.length).toBeGreaterThan(0);

    const blocked = startable.filter(
      (initiative) => !checkWipLimit(INITIATIVES, initiative).allowed,
    );
    expect(blocked.length).toBeGreaterThan(0);

    for (const initiative of blocked) {
      expect(initiative.strategic).toBe(true);
    }
  });

  it('keeps the contained GenAI pilot outside the slot count', () => {
    const pilot = INITIATIVES.find((initiative) => initiative.id === 'genai-content-studio')!;
    expect(pilot.status).toBe('piloting');
    expect(pilot.strategic).toBe(false);
    expect(isConsumingSlot(pilot)).toBe(false);
    // Containment is the whole justification for running it alongside three
    // full programmes, so it must not silently start consuming a slot.
    expect(countActiveStrategic(INITIATIVES)).toBe(WIP_LIMIT);
  });

  it('does not double-count an initiative that already holds a slot', () => {
    const check = checkWipLimit(INITIATIVES, strategic('active'));
    expect(check.allowed).toBe(true);
    expect(check.message).toContain('already active');
  });
});

describe('team capacity', () => {
  it('sums load across active initiatives only', () => {
    const summary = summariseTeamLoad(INITIATIVES, TEAM_CAPACITIES);
    const legal = summary.find((team) => team.team === 'legal')!;

    // Legal load comes from the three active strategic initiatives: 1.5 + 2 + 1.
    expect(legal.allocated).toBe(4.5);
    expect(legal.capacity).toBe(4);
    expect(legal.overloaded).toBe(true);
  });

  it('reports at least one overloaded team, which is what raises the capacity alert', () => {
    const summary = summariseTeamLoad(INITIATIVES, TEAM_CAPACITIES);
    expect(summary.some((team) => team.overloaded)).toBe(true);
  });
});
