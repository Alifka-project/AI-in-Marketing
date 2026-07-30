import { NextResponse } from 'next/server';

import { RETENTION_QUEUE, customerById } from '@/data/customers';
import { rankByValueAtRisk } from '@/lib/analytics/next-best-action';
import { customerValueAtRisk, assignRiskBand } from '@/lib/analytics/clv';

export const runtime = 'nodejs';

/**
 * GET /api/customers/score
 *
 * Returns the value-ranked retention queue, or a single customer's score and
 * explanation when `?id=` is supplied.
 *
 * Query parameters:
 *   id        Return one customer with full score attribution.
 *   country   ES | AE
 *   segment   Segment id
 *   band      low | moderate | elevated | high
 *   limit     Maximum records (default 50)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (id) {
    const customer = customerById(id);
    if (!customer) {
      return NextResponse.json(
        { error: `No customer found with id "${id}".` },
        { status: 404 },
      );
    }
    return NextResponse.json({
      customer,
      explanation: {
        topFactors: customer.scoreContributions,
        riskBand: customer.riskBand,
        recommendation: customer.recommendation,
        note: 'Contributions are log-odds from the synthetic logistic-regression model. A high score is a reason to look, not a reason to act.',
      },
    });
  }

  const country = searchParams.get('country');
  const segment = searchParams.get('segment');
  const band = searchParams.get('band');
  const limitParam = Number(searchParams.get('limit') ?? 50);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 200) : 50;

  const filtered = RETENTION_QUEUE.filter((customer) => {
    if (country && customer.country !== country) return false;
    if (segment && customer.segmentId !== segment) return false;
    if (band && customer.riskBand !== band) return false;
    return true;
  });

  const ranked = rankByValueAtRisk(filtered).slice(0, limit);

  return NextResponse.json({
    customers: ranked,
    meta: {
      returned: ranked.length,
      matched: filtered.length,
      total: RETENTION_QUEUE.length,
      rankedBy: 'contribution value at risk, descending',
      note: 'Synthetic demonstration data. Ranking deliberately uses contribution value at risk rather than churn probability alone.',
    },
  });
}

/**
 * POST /api/customers/score
 *
 * Re-scores an ad-hoc customer payload. Useful for showing how the value-at-risk
 * calculation responds to different inputs without touching the fixed dataset.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const payload = body as { clv24m?: number; churnProbability?: number; country?: string };

  const clv = Number(payload.clv24m);
  const churn = Number(payload.churnProbability);
  const country = payload.country === 'AE' ? 'AE' : 'ES';

  if (!Number.isFinite(clv) || clv < 0) {
    return NextResponse.json(
      { error: '`clv24m` must be a non-negative number.' },
      { status: 400 },
    );
  }
  if (!Number.isFinite(churn) || churn < 0 || churn > 1) {
    return NextResponse.json(
      { error: '`churnProbability` must be a number between 0 and 1.' },
      { status: 400 },
    );
  }

  return NextResponse.json({
    clv24m: clv,
    churnProbability: churn,
    country,
    riskBand: assignRiskBand(churn),
    valueAtRisk: Number(customerValueAtRisk(clv, churn, country).toFixed(2)),
    formula:
      'valueAtRisk = (potentialClv − riskAdjustedClv) × contributionMargin, where potentialClv = riskAdjustedClv ÷ (1 − churnProbability)',
    contributionMargin: country === 'ES' ? 0.32 : 0.3,
  });
}
