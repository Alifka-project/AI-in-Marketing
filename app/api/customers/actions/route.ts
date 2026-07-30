import { NextResponse } from 'next/server';

import { customerById } from '@/data/customers';
import { checkEligibility, NEXT_BEST_ACTION_LABELS } from '@/lib/analytics/next-best-action';
import { customerDecisionSchema, parseBody } from '@/lib/validation/schemas';

export const runtime = 'nodejs';

/**
 * POST /api/customers/actions
 *
 * Records a human decision on a customer recommendation.
 *
 * The eligibility check runs again here rather than trusting the client. A
 * suppression rule that only exists in the browser is not a control — anything
 * that can be bypassed by editing a request was never enforcing anything.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const parsed = parseBody(customerDecisionSchema, body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: 'The decision is incomplete.', fieldErrors: parsed.errors },
      { status: 400 },
    );
  }

  const decision = parsed.data;
  const customer = customerById(decision.customerId);

  if (!customer) {
    return NextResponse.json(
      { error: `No customer found with id "${decision.customerId}".` },
      { status: 404 },
    );
  }

  // Server-side re-check of holdout, consent and contact-cap policy.
  if (decision.decisionType !== 'suppress') {
    const eligibility = checkEligibility({
      action: decision.action,
      consentStatus: customer.consentStatus,
      contactFrequencyStatus: customer.contactFrequencyStatus,
      holdout: customer.holdout,
    });

    if (!eligibility.eligible) {
      return NextResponse.json(
        {
          error: `Rejected by policy: ${eligibility.reason}`,
          guardrail: eligibility.guardrail,
          allowedOutcome: 'suppress',
        },
        { status: 409 },
      );
    }
  }

  const recorded = {
    ...decision,
    actionLabel: NEXT_BEST_ACTION_LABELS[decision.action],
    decidedAt: new Date().toISOString(),
  };

  return NextResponse.json({
    decision: recorded,
    audit: {
      domain: 'retention',
      entityId: customer.id,
      action: `Recommendation ${decision.decisionType}d`,
      actor: decision.decidedBy,
      justification: decision.justification,
      previousValue: customer.recommendation.action,
      newValue: decision.action,
    },
    note: 'Decision recorded. This platform does not contact customers — approved actions are handed to the campaign system for delivery.',
  });
}
