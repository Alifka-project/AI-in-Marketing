import { NextResponse } from 'next/server';

import type { AuditDomain, AuditEvent } from '@/types';
import { SEED_AUDIT_EVENTS } from '@/data/alerts';

export const runtime = 'nodejs';

const DOMAINS: AuditDomain[] = ['retention', 'portfolio', 'genai', 'experiments', 'governance'];

/**
 * GET /api/audit
 *
 * Returns the server-side seeded audit history. Events created during a browser
 * session live in the demo store rather than here — in a real deployment both
 * would come from the same append-only table behind this route.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const domain = searchParams.get('domain');
  const entityId = searchParams.get('entityId');

  if (domain && !DOMAINS.includes(domain as AuditDomain)) {
    return NextResponse.json(
      { error: `Unknown domain "${domain}". Expected one of: ${DOMAINS.join(', ')}.` },
      { status: 400 },
    );
  }

  const events = SEED_AUDIT_EVENTS.filter((event) => {
    if (domain && event.domain !== domain) return false;
    if (entityId && event.entityId !== entityId) return false;
    return true;
  }).sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return NextResponse.json({
    events,
    meta: { returned: events.length, total: SEED_AUDIT_EVENTS.length, domains: DOMAINS },
  });
}

/**
 * POST /api/audit
 *
 * Validates and echoes an audit event. Every entry needs an actor and a
 * justification — an audit trail that records what happened but not why is not
 * an audit trail.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const payload = body as Partial<AuditEvent>;
  const missing = (['domain', 'entityId', 'action', 'actor', 'justification'] as const).filter(
    (field) => !payload[field],
  );

  if (missing.length > 0) {
    return NextResponse.json(
      { error: `Missing required field(s): ${missing.join(', ')}.` },
      { status: 400 },
    );
  }

  if (!DOMAINS.includes(payload.domain as AuditDomain)) {
    return NextResponse.json(
      { error: `Unknown domain "${payload.domain}". Expected one of: ${DOMAINS.join(', ')}.` },
      { status: 400 },
    );
  }

  const event: AuditEvent = {
    id: `audit-${Date.now().toString(36)}`,
    timestamp: new Date().toISOString(),
    domain: payload.domain as AuditDomain,
    entityId: payload.entityId as string,
    entityLabel: payload.entityLabel ?? (payload.entityId as string),
    action: payload.action as string,
    actor: payload.actor as string,
    justification: payload.justification as string,
    previousValue: payload.previousValue,
    newValue: payload.newValue,
  };

  return NextResponse.json({ event, note: 'Audit event accepted.' }, { status: 201 });
}
