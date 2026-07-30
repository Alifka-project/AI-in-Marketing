import { NextResponse } from 'next/server';

import type { GenAiRequest } from '@/types';
import { generateDraft, getProviderStatus } from '@/lib/ai/provider';
import { evaluateDraft } from '@/lib/ai/evaluate';
import { factsByIds } from '@/data/approved-facts';
import { genAiRequestSchema, parseBody } from '@/lib/validation/schemas';

export const runtime = 'nodejs';
/** Draft generation is inherently per-request; never cache it. */
export const dynamic = 'force-dynamic';

/**
 * POST /api/genai/draft
 *
 * Generates a marketing draft and returns it *with its guardrail verdict
 * already attached*. There is deliberately no route that returns ungoverned
 * text, and no route that publishes anything: approval is a separate, explicit
 * action recorded against a named reviewer.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Request body must be valid JSON.' },
      { status: 400 },
    );
  }

  const parsed = parseBody(genAiRequestSchema, body);
  if (!parsed.ok) {
    return NextResponse.json(
      { error: 'The content brief is incomplete.', fieldErrors: parsed.errors },
      { status: 400 },
    );
  }

  const genAiRequest = parsed.data as GenAiRequest;

  const facts = factsByIds(genAiRequest.approvedFactIds);
  const sustainabilityFacts = factsByIds(genAiRequest.sustainabilityFactIds);

  if (facts.length === 0) {
    return NextResponse.json(
      {
        error:
          'No approved product facts resolved from the supplied ids. Copy with no evidence cannot be generated.',
      },
      { status: 422 },
    );
  }

  // Facts are scoped by market: a claim verified for Spain is not automatically
  // usable in the UAE, and silently reusing one would be a real compliance gap.
  const outOfMarket = [...facts, ...sustainabilityFacts].filter(
    (fact) => !fact.markets.includes(genAiRequest.country),
  );
  if (outOfMarket.length > 0) {
    return NextResponse.json(
      {
        error: `${outOfMarket.length} selected fact${outOfMarket.length === 1 ? ' is' : 's are'} not approved for this market: ${outOfMarket
          .map((fact) => fact.claim.slice(0, 60))
          .join('; ')}…`,
      },
      { status: 422 },
    );
  }

  try {
    const generated = await generateDraft(genAiRequest, facts, sustainabilityFacts);
    const now = new Date();

    const draft = evaluateDraft({
      request: genAiRequest,
      facts,
      sustainabilityFacts,
      subject: generated.subject,
      body: generated.body,
      callToAction: generated.callToAction,
      engine: generated.engine,
      standingStatements: generated.standingStatements,
      id: `draft-${now.getTime().toString(36)}`,
      version: 1,
      createdAt: now.toISOString(),
    });

    return NextResponse.json({
      draft,
      provider: getProviderStatus().description,
      fallbackReason: generated.fallbackReason ?? null,
    });
  } catch (error) {
    console.error('Draft generation failed:', error);
    return NextResponse.json(
      {
        error:
          'Draft generation failed. The deterministic template engine is always available — try again, and check the server logs if this persists.',
      },
      { status: 500 },
    );
  }
}

/** GET reports which engine is configured, without ever exposing the key. */
export async function GET() {
  const status = getProviderStatus();
  return NextResponse.json({
    configured: status.configured,
    forcedTemplate: status.forcedTemplate,
    engine: status.forcedTemplate || !status.configured ? 'template' : status.model,
    description: status.description,
  });
}
