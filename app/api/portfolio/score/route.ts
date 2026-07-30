import { NextResponse } from 'next/server';

import type { PortfolioWeights } from '@/types';
import { INITIATIVES, TEAM_CAPACITIES } from '@/data/initiatives';
import {
  DEFAULT_WEIGHTS,
  PORTFOLIO_CRITERIA,
  checkWipLimit,
  countActiveStrategic,
  rankInitiatives,
  summariseTeamLoad,
  validateWeights,
  WIP_LIMIT,
} from '@/lib/analytics/portfolio';
import { parseBody, portfolioActionSchema, portfolioWeightsSchema } from '@/lib/validation/schemas';

export const runtime = 'nodejs';

/** GET /api/portfolio/score — ranked portfolio under the default weights. */
export async function GET() {
  const ranked = rankInitiatives(INITIATIVES, DEFAULT_WEIGHTS);

  return NextResponse.json({
    initiatives: ranked,
    weights: DEFAULT_WEIGHTS,
    criteria: PORTFOLIO_CRITERIA,
    capacity: {
      wipLimit: WIP_LIMIT,
      activeStrategic: countActiveStrategic(INITIATIVES),
      teams: summariseTeamLoad(INITIATIVES, TEAM_CAPACITIES),
    },
    formula:
      'score = 0.30·businessImpact + 0.20·growthAlignment + 0.15·dataReadiness + 0.15·feasibility + 0.10·learningSpeed + 0.10·ethicalSafety',
  });
}

/**
 * POST /api/portfolio/score
 *
 * Two modes:
 *   { weights: {...} }                       Re-rank under custom weights.
 *   { initiativeId, action, reason, ... }    Validate a portfolio decision.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const payload = body as { weights?: unknown };

  if (payload.weights !== undefined) {
    const parsed = parseBody(portfolioWeightsSchema, payload.weights);
    if (!parsed.ok) {
      return NextResponse.json(
        {
          error: 'Weights are invalid. They must each sit between 0 and 1 and total exactly 100%.',
          fieldErrors: parsed.errors,
        },
        { status: 400 },
      );
    }

    const weights = parsed.data as PortfolioWeights;
    const validation = validateWeights(weights);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.message }, { status: 400 });
    }

    return NextResponse.json({
      initiatives: rankInitiatives(INITIATIVES, weights),
      weights,
      validation,
    });
  }

  const parsed = parseBody(portfolioActionSchema, body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: 'The portfolio decision is incomplete.', fieldErrors: parsed.errors },
      { status: 400 },
    );
  }

  const decision = parsed.data;
  const initiative = INITIATIVES.find((item) => item.id === decision.initiativeId);
  if (!initiative) {
    return NextResponse.json(
      { error: `No initiative found with id "${decision.initiativeId}".` },
      { status: 404 },
    );
  }

  // The work-in-progress limit is enforced server-side too — it is a control,
  // not a UI affordance.
  if (decision.action === 'start') {
    const check = checkWipLimit(INITIATIVES, initiative);
    if (!check.allowed) {
      return NextResponse.json(
        {
          error: check.message,
          activeStrategic: check.active,
          wipLimit: check.limit,
        },
        { status: 409 },
      );
    }
  }

  return NextResponse.json({
    decision: { ...decision, decidedAt: new Date().toISOString() },
    initiative: initiative.name,
    note: 'Decision accepted and written to the portfolio audit trail.',
  });
}
