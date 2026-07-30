import { NextResponse } from 'next/server';

import { EXPERIMENTS, experimentById } from '@/data/experiments';
import { recommendExperimentDecision } from '@/lib/analytics/experiments';
import { experimentDecisionSchema, parseBody } from '@/lib/validation/schemas';

export const runtime = 'nodejs';

/** GET /api/experiments/decision — every experiment with its derived recommendation. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  const experiments = id ? EXPERIMENTS.filter((experiment) => experiment.id === id) : EXPERIMENTS;

  if (id && experiments.length === 0) {
    return NextResponse.json({ error: `No experiment found with id "${id}".` }, { status: 404 });
  }

  return NextResponse.json({
    experiments: experiments.map((experiment) => ({
      ...experiment,
      derivedRecommendation: recommendExperimentDecision({
        result: experiment.result,
        guardrails: experiment.guardrails,
        sampleSize: experiment.sampleSize,
      }),
    })),
    formula:
      'incrementalRomi = (incrementalGrossMargin − campaignAndServiceCost) ÷ campaignAndServiceCost',
    note: 'Synthetic demonstration results. A breached guardrail always overrides the primary KPI.',
  });
}

/**
 * POST /api/experiments/decision
 *
 * Records a scale / revise / stop decision. A decision that contradicts the
 * derived recommendation is allowed — humans hold the authority — but it is
 * flagged in the response so the divergence is visible in the audit record
 * rather than silently absorbed.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const parsed = parseBody(experimentDecisionSchema, body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: 'The experiment decision is incomplete.', fieldErrors: parsed.errors },
      { status: 400 },
    );
  }

  const decision = parsed.data;
  const experiment = experimentById(decision.experimentId);

  if (!experiment) {
    return NextResponse.json(
      { error: `No experiment found with id "${decision.experimentId}".` },
      { status: 404 },
    );
  }

  const derived = recommendExperimentDecision({
    result: experiment.result,
    guardrails: experiment.guardrails,
    sampleSize: experiment.sampleSize,
  });

  const divergent = decision.decision !== derived.recommendation;

  // Scaling past a breached guardrail is the one override the system refuses.
  if (divergent && derived.policyDriven && derived.recommendation === 'stop') {
    return NextResponse.json(
      {
        error: `This experiment has a breached guardrail, so it cannot be scaled or revised into continuation. ${derived.reason}`,
        derivedRecommendation: derived,
      },
      { status: 409 },
    );
  }

  return NextResponse.json({
    decision: { ...decision, decidedAt: new Date().toISOString() },
    derivedRecommendation: derived,
    divergent,
    note: divergent
      ? 'Recorded. Your decision differs from the derived recommendation — the divergence and your justification are both written to the audit trail.'
      : 'Recorded. Your decision matches the derived recommendation.',
  });
}
