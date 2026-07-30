import type {
  Initiative,
  InitiativeStatus,
  PortfolioCriterion,
  PortfolioCriterionId,
  PortfolioScores,
  PortfolioWeights,
} from '@/types';

/**
 * Initiative prioritisation.
 *
 *   Priority score = 0.30 x Business Impact
 *                  + 0.20 x Growth Alignment
 *                  + 0.15 x Data Readiness
 *                  + 0.15 x Feasibility
 *                  + 0.10 x Learning Speed
 *                  + 0.10 x Ethical Safety
 *
 * Every criterion is scored 1–5. The weights are adjustable in the UI but must
 * always total 100%.
 */

export const PORTFOLIO_CRITERIA: PortfolioCriterion[] = [
  {
    id: 'businessImpact',
    label: 'Business impact',
    description:
      'Expected effect on contribution value — retained margin, incremental margin or avoided cost — within 12 months of launch.',
    defaultWeight: 0.3,
  },
  {
    id: 'growthAlignment',
    label: 'Growth alignment',
    description:
      'How directly the initiative advances the UAE growth agenda while protecting the established Spanish base.',
    defaultWeight: 0.2,
  },
  {
    id: 'dataReadiness',
    label: 'Data readiness',
    description:
      'Whether the data needed already exists at sufficient quality, coverage and consent basis to build on.',
    defaultWeight: 0.15,
  },
  {
    id: 'feasibility',
    label: 'Feasibility',
    description:
      'Technical and organisational deliverability with the teams and platforms CasaVida has today.',
    defaultWeight: 0.15,
  },
  {
    id: 'learningSpeed',
    label: 'Learning speed',
    description:
      'How quickly the initiative produces a trustworthy read on whether it works — short feedback loops score higher.',
    defaultWeight: 0.1,
  },
  {
    id: 'ethicalSafety',
    label: 'Ethical safety',
    description:
      'Headroom against customer-harm, fairness, privacy and manipulation risk. Low scores signal initiatives that need containment or should not proceed.',
    defaultWeight: 0.1,
  },
];

export const CRITERION_IDS: PortfolioCriterionId[] = PORTFOLIO_CRITERIA.map((c) => c.id);

export const DEFAULT_WEIGHTS: PortfolioWeights = PORTFOLIO_CRITERIA.reduce((acc, criterion) => {
  acc[criterion.id] = criterion.defaultWeight;
  return acc;
}, {} as PortfolioWeights);

export const SCORE_MIN = 1;
export const SCORE_MAX = 5;

/** Weighted priority score, rounded to two decimals. */
export function calculatePriorityScore(
  scores: PortfolioScores,
  weights: PortfolioWeights = DEFAULT_WEIGHTS,
): number {
  const total = CRITERION_IDS.reduce(
    (sum, id) => sum + (scores[id] ?? 0) * (weights[id] ?? 0),
    0,
  );
  return Math.round(total * 100) / 100;
}

/* -------------------------------------------------------------------------- */
/* Weight validation                                                          */
/* -------------------------------------------------------------------------- */

/** Floating-point slack allowed when checking that weights total 100%. */
export const WEIGHT_TOLERANCE = 0.0001;

export interface WeightValidation {
  valid: boolean;
  total: number;
  /** Total as a percentage, rounded for display. */
  totalPercent: number;
  message: string;
}

export function validateWeights(weights: PortfolioWeights): WeightValidation {
  const total = CRITERION_IDS.reduce((sum, id) => sum + (weights[id] ?? 0), 0);
  const totalPercent = Math.round(total * 1000) / 10;

  const negative = CRITERION_IDS.filter((id) => (weights[id] ?? 0) < 0);
  if (negative.length > 0) {
    return {
      valid: false,
      total,
      totalPercent,
      message: 'Weights cannot be negative.',
    };
  }

  if (Math.abs(total - 1) <= WEIGHT_TOLERANCE) {
    return { valid: true, total, totalPercent, message: 'Weights total 100%.' };
  }

  return {
    valid: false,
    total,
    totalPercent,
    message:
      total > 1
        ? `Weights total ${totalPercent}%. Reduce by ${Math.round((total - 1) * 1000) / 10} percentage points.`
        : `Weights total ${totalPercent}%. Add ${Math.round((1 - total) * 1000) / 10} percentage points.`,
  };
}

/**
 * Rebalance the remaining weights proportionally after one is changed, so the
 * total always returns to exactly 100%.
 */
export function rebalanceWeights(
  weights: PortfolioWeights,
  changedId: PortfolioCriterionId,
  nextValue: number,
): PortfolioWeights {
  const clamped = Math.min(1, Math.max(0, nextValue));
  const others = CRITERION_IDS.filter((id) => id !== changedId);
  const remaining = 1 - clamped;
  const othersTotal = others.reduce((sum, id) => sum + (weights[id] ?? 0), 0);

  const next = { ...weights, [changedId]: clamped } as PortfolioWeights;

  if (othersTotal <= 0) {
    // Nothing to scale against — spread the remainder evenly.
    const even = others.length > 0 ? remaining / others.length : 0;
    others.forEach((id) => {
      next[id] = even;
    });
    return roundWeights(next);
  }

  others.forEach((id) => {
    next[id] = ((weights[id] ?? 0) / othersTotal) * remaining;
  });

  return roundWeights(next);
}

/**
 * Round to whole percentage points, pushing any residual onto the largest
 * untouched weight so the total stays exactly 1.
 */
function roundWeights(weights: PortfolioWeights): PortfolioWeights {
  const rounded = {} as PortfolioWeights;
  CRITERION_IDS.forEach((id) => {
    rounded[id] = Math.round((weights[id] ?? 0) * 100) / 100;
  });

  const total = CRITERION_IDS.reduce((sum, id) => sum + rounded[id], 0);
  const residual = Math.round((1 - total) * 100) / 100;

  if (residual !== 0) {
    const target = CRITERION_IDS.reduce((best, id) =>
      rounded[id] > rounded[best] ? id : best,
    );
    rounded[target] = Math.round((rounded[target] + residual) * 100) / 100;
  }

  return rounded;
}

/* -------------------------------------------------------------------------- */
/* Ranking                                                                    */
/* -------------------------------------------------------------------------- */

export interface RankedInitiative extends Initiative {
  score: number;
  rank: number;
  /** Movement against the default-weight ranking. Positive means it moved up. */
  rankDelta: number;
}

export function rankInitiatives(
  initiatives: Initiative[],
  weights: PortfolioWeights = DEFAULT_WEIGHTS,
): RankedInitiative[] {
  const baselineOrder = [...initiatives]
    .sort((a, b) => b.baselineScore - a.baselineScore || a.name.localeCompare(b.name))
    .map((i) => i.id);

  return [...initiatives]
    .map((initiative) => ({
      ...initiative,
      score: calculatePriorityScore(initiative.scores, weights),
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .map((initiative, index) => ({
      ...initiative,
      rank: index + 1,
      rankDelta: baselineOrder.indexOf(initiative.id) - index,
    }));
}

/* -------------------------------------------------------------------------- */
/* Work-in-progress limit                                                     */
/* -------------------------------------------------------------------------- */

/**
 * CasaVida runs at most three strategic initiatives at once. The constraint is
 * the point of the whole screen: initiative overload — not idea scarcity — is
 * what kills delivery.
 */
export const WIP_LIMIT = 3;

/** Statuses that consume a strategic work-in-progress slot. */
const ACTIVE_STATUSES: ReadonlySet<InitiativeStatus> = new Set<InitiativeStatus>([
  'active',
  'piloting',
]);

export function isConsumingSlot(initiative: Pick<Initiative, 'status' | 'strategic'>): boolean {
  return initiative.strategic && ACTIVE_STATUSES.has(initiative.status);
}

export function countActiveStrategic(
  initiatives: Array<Pick<Initiative, 'status' | 'strategic'>>,
): number {
  return initiatives.filter(isConsumingSlot).length;
}

export interface WipCheck {
  allowed: boolean;
  active: number;
  limit: number;
  message: string;
}

/**
 * Can another strategic initiative be started right now?
 *
 * Non-strategic work (integrations, merges) does not consume a slot.
 */
export function checkWipLimit(
  initiatives: Array<Pick<Initiative, 'status' | 'strategic'>>,
  candidate: Pick<Initiative, 'status' | 'strategic'>,
  limit: number = WIP_LIMIT,
): WipCheck {
  const active = countActiveStrategic(initiatives);

  if (isConsumingSlot(candidate)) {
    return {
      allowed: true,
      active,
      limit,
      message: 'Initiative is already active and holds a slot.',
    };
  }

  if (!candidate.strategic) {
    return {
      allowed: true,
      active,
      limit,
      message: 'Non-strategic work does not consume a delivery slot.',
    };
  }

  if (active >= limit) {
    return {
      allowed: false,
      active,
      limit,
      message: `Work-in-progress limit reached (${active}/${limit}). Complete or stop an active initiative before starting another.`,
    };
  }

  return {
    allowed: true,
    active,
    limit,
    message: `Capacity available (${active}/${limit} slots in use).`,
  };
}

/* -------------------------------------------------------------------------- */
/* Team capacity                                                              */
/* -------------------------------------------------------------------------- */

export interface TeamLoadSummary {
  team: Initiative['teamLoad'] extends Record<infer K, number> ? K : never;
  label: string;
  allocated: number;
  capacity: number;
  utilisation: number;
  overloaded: boolean;
}

export function summariseTeamLoad(
  initiatives: Initiative[],
  capacities: Array<{ team: keyof Initiative['teamLoad']; label: string; capacity: number }>,
): TeamLoadSummary[] {
  const active = initiatives.filter(isConsumingSlot);

  return capacities.map(({ team, label, capacity }) => {
    const allocated = active.reduce((sum, initiative) => sum + initiative.teamLoad[team], 0);
    return {
      team,
      label,
      allocated,
      capacity,
      utilisation: capacity > 0 ? allocated / capacity : 0,
      overloaded: allocated > capacity,
    } as TeamLoadSummary;
  });
}
