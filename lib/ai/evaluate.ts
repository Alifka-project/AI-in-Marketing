import type { ApprovedFact, GenAiDraft, GenAiRequest } from '@/types';
import { SEGMENT_BY_ID } from '@/data/segments';
import { buildComplianceChecks } from './guardrails';
import { standingStatementsAsFacts } from './templates';

/**
 * Single evaluation path for every draft.
 *
 * Whether the copy came from the deterministic template engine or from a live
 * model, it is assembled into a draft record the same way and run through the
 * same guardrails. Having exactly one code path here is what makes the safety
 * story credible: there is no route to approval that skips the checks.
 */
export interface EvaluateInput {
  request: GenAiRequest;
  facts: ApprovedFact[];
  sustainabilityFacts: ApprovedFact[];
  subject: string | null;
  body: string;
  callToAction: string;
  engine: string;
  /** Pre-approved brand-voice sentences contributed by the template engine. */
  standingStatements?: string[];
  /** Deterministic identity supplied by the caller — never generated here. */
  id: string;
  version: number;
  createdAt: string;
}

export function evaluateDraft(input: EvaluateInput): GenAiDraft {
  const standingFacts = standingStatementsAsFacts(input.standingStatements ?? []);
  const segment = SEGMENT_BY_ID[input.request.segmentId];

  const { checks, claimTrace, unsupportedClaims } = buildComplianceChecks({
    body: input.body,
    subject: input.subject,
    facts: [...input.facts, ...standingFacts],
    sustainabilityFacts: input.sustainabilityFacts,
    customProhibited: input.request.prohibitedClaims,
    language: input.request.language,
    toneOfVoice: input.request.toneOfVoice,
    segmentLabel: segment.name,
  });

  return {
    id: input.id,
    version: input.version,
    createdAt: input.createdAt,
    status: 'draft',
    request: input.request,
    subject: input.subject,
    body: input.body,
    callToAction: input.callToAction,
    engine: input.engine,
    claimTrace,
    unsupportedClaims,
    checks,
    reviewer: null,
    reviewedAt: null,
    reviewNote: null,
  };
}

/** Worst check status across a draft — drives the summary badge. */
export function draftOverallStatus(draft: GenAiDraft): 'pass' | 'warning' | 'fail' {
  if (draft.checks.some((check) => check.status === 'fail')) return 'fail';
  if (draft.checks.some((check) => check.status === 'warning')) return 'warning';
  return 'pass';
}

/**
 * A draft carrying a failed check cannot be approved. Warnings can — a
 * reviewer is allowed to accept a translation-review warning and sign off,
 * because that is a judgement call. A fabricated price is not.
 */
export function canApprove(draft: GenAiDraft): { allowed: boolean; reason: string } {
  const failures = draft.checks.filter((check) => check.status === 'fail');
  if (failures.length > 0) {
    return {
      allowed: false,
      reason: `${failures.length} check${failures.length === 1 ? '' : 's'} failed: ${failures
        .map((check) => check.label.toLowerCase())
        .join(', ')}. Edit the draft or regenerate it before approving.`,
    };
  }
  const warnings = draft.checks.filter((check) => check.status === 'warning');
  if (warnings.length > 0) {
    return {
      allowed: true,
      reason: `${warnings.length} check${warnings.length === 1 ? '' : 's'} raised a warning. Approving records that you have reviewed and accepted ${warnings.length === 1 ? 'it' : 'them'}.`,
    };
  }
  return { allowed: true, reason: 'All checks passed. Approval is recorded against your name.' };
}
