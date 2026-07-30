import type {
  ChurnReasonCode,
  ConsentStatus,
  ContactFrequencyStatus,
  ModelConfidence,
  NextBestActionId,
  NextBestActionRecommendation,
  SegmentId,
} from '@/types';

/* -------------------------------------------------------------------------- */
/* Reference tables                                                           */
/* -------------------------------------------------------------------------- */

export const CHURN_REASON_LABELS: Record<ChurnReasonCode, string> = {
  'long-purchase-inactivity': 'Long purchase inactivity',
  'high-return-rate': 'High return rate',
  'reduced-engagement': 'Reduced engagement',
  'repeated-service-issue': 'Repeated service issue',
  'promotion-dependence': 'Promotion dependence',
  'delivery-failure': 'Delivery failure',
  'low-nps': 'Low NPS',
  'reduced-purchase-frequency': 'Reduced purchase frequency',
};

export const NEXT_BEST_ACTION_LABELS: Record<NextBestActionId, string> = {
  'human-service-recovery': 'Human service recovery',
  'personalised-product-bundle': 'Personalised product bundle',
  'optional-design-consultation': 'Optional design consultation',
  'value-quality-reassurance': 'Value and quality reassurance',
  'delivery-issue-resolution': 'Delivery issue resolution',
  'loyalty-benefit-reminder': 'Loyalty benefit reminder',
  'sustainability-evidence-content': 'Sustainability evidence content',
  'no-marketing-action': 'No marketing action',
  'suppressed-consent-or-cap': 'Suppress because of consent or contact cap',
};

export const CONSENT_LABELS: Record<ConsentStatus, string> = {
  'granted-all': 'Granted — all channels',
  'granted-service-only': 'Granted — service only',
  'granted-email-only': 'Granted — email only',
  withdrawn: 'Withdrawn',
  'not-collected': 'Not collected',
};

export const CONTACT_STATUS_LABELS: Record<ContactFrequencyStatus, string> = {
  'within-cap': 'Within cap',
  'approaching-cap': 'Approaching cap',
  'at-cap': 'At cap',
  'over-cap': 'Over cap',
};

/**
 * Expected uplift per action, expressed as the share of a customer's
 * contribution value at risk that the action is assumed to recover.
 *
 * These are *planning assumptions* seeded from the experiment programme, not
 * measured causal effects. Every one of them must be validated against a
 * holdout before it is trusted — that is exactly what the Experiment Centre is
 * for.
 */
export const ACTION_UPLIFT: Record<NextBestActionId, number> = {
  'human-service-recovery': 0.42,
  'delivery-issue-resolution': 0.38,
  'personalised-product-bundle': 0.26,
  'optional-design-consultation': 0.31,
  'value-quality-reassurance': 0.19,
  'loyalty-benefit-reminder': 0.14,
  'sustainability-evidence-content': 0.11,
  'no-marketing-action': 0,
  'suppressed-consent-or-cap': 0,
};

/** Estimated cost to deliver each action to one customer, in euros. */
export const ACTION_COST: Record<NextBestActionId, number> = {
  'human-service-recovery': 18,
  'delivery-issue-resolution': 14,
  'optional-design-consultation': 22,
  'personalised-product-bundle': 4.5,
  'value-quality-reassurance': 1.2,
  'loyalty-benefit-reminder': 0.8,
  'sustainability-evidence-content': 0.9,
  'no-marketing-action': 0,
  'suppressed-consent-or-cap': 0,
};

/**
 * Minimum expected net value, in euros, before a paid action is worth taking.
 * Below this the correct recommendation is "no marketing action" — a saving,
 * not a failure.
 */
export const MIN_EXPECTED_VALUE = 3;

/** Marketing contacts permitted in a rolling 30-day window. */
export const CONTACT_CAP_30_DAYS = 4;

/* -------------------------------------------------------------------------- */
/* Consent & contact-frequency policy                                         */
/* -------------------------------------------------------------------------- */

/**
 * Consent gate.
 *
 * `granted-service-only` permits operational service recovery but never
 * marketing. `granted-email-only` permits marketing on email alone.
 */
export function consentPermitsMarketing(consent: ConsentStatus): boolean {
  return consent === 'granted-all' || consent === 'granted-email-only';
}

export function consentPermitsServiceContact(consent: ConsentStatus): boolean {
  return consent !== 'withdrawn' && consent !== 'not-collected';
}

/** Contact-frequency gate — marketing only, service recovery is exempt. */
export function contactCapPermitsMarketing(status: ContactFrequencyStatus): boolean {
  return status === 'within-cap' || status === 'approaching-cap';
}

export function deriveContactStatus(contactsLast30Days: number): ContactFrequencyStatus {
  if (contactsLast30Days > CONTACT_CAP_30_DAYS) return 'over-cap';
  if (contactsLast30Days === CONTACT_CAP_30_DAYS) return 'at-cap';
  if (contactsLast30Days >= CONTACT_CAP_30_DAYS - 1) return 'approaching-cap';
  return 'within-cap';
}

/** Actions that are service-operational rather than marketing. */
const SERVICE_ACTIONS: ReadonlySet<NextBestActionId> = new Set<NextBestActionId>([
  'human-service-recovery',
  'delivery-issue-resolution',
]);

export function isServiceAction(action: NextBestActionId): boolean {
  return SERVICE_ACTIONS.has(action);
}

/* -------------------------------------------------------------------------- */
/* Eligibility                                                                */
/* -------------------------------------------------------------------------- */

export interface EligibilityInput {
  action: NextBestActionId;
  consentStatus: ConsentStatus;
  contactFrequencyStatus: ContactFrequencyStatus;
  holdout: boolean;
}

export interface EligibilityResult {
  eligible: boolean;
  /** Populated when `eligible` is false. */
  reason?: string;
  guardrail?: string;
}

/**
 * Can this action be delivered to this customer at all?
 *
 * Order matters: holdout integrity first (an experiment is invalidated the
 * moment a control customer is treated), then consent, then contact cap.
 */
export function checkEligibility(input: EligibilityInput): EligibilityResult {
  const { action, consentStatus, contactFrequencyStatus, holdout } = input;

  if (action === 'no-marketing-action' || action === 'suppressed-consent-or-cap') {
    return { eligible: true };
  }

  if (holdout) {
    return {
      eligible: false,
      reason: 'Customer is reserved as an untreated control for a running experiment.',
      guardrail: 'Holdout integrity',
    };
  }

  const service = isServiceAction(action);

  if (service) {
    if (!consentPermitsServiceContact(consentStatus)) {
      return {
        eligible: false,
        reason: 'No contactable basis on record — consent withdrawn or never collected.',
        guardrail: 'Consent',
      };
    }
    // Service recovery is exempt from the marketing contact cap.
    return { eligible: true };
  }

  if (!consentPermitsMarketing(consentStatus)) {
    return {
      eligible: false,
      reason: `Marketing consent not in place (${CONSENT_LABELS[consentStatus]}).`,
      guardrail: 'Consent',
    };
  }

  if (!contactCapPermitsMarketing(contactFrequencyStatus)) {
    return {
      eligible: false,
      reason: `Contact-frequency cap reached (${CONTACT_STATUS_LABELS[contactFrequencyStatus]}).`,
      guardrail: 'Contact frequency cap',
    };
  }

  return { eligible: true };
}

/* -------------------------------------------------------------------------- */
/* Recommendation engine                                                      */
/* -------------------------------------------------------------------------- */

export interface RecommendationInput {
  segmentId: SegmentId;
  churnProbability: number;
  valueAtRisk: number;
  primaryChurnReason: ChurnReasonCode;
  consentStatus: ConsentStatus;
  contactFrequencyStatus: ContactFrequencyStatus;
  openServiceCase: boolean;
  holdout: boolean;
  nps: number;
  modelConfidence: ModelConfidence;
}

const CONFIDENCE_FACTOR: Record<ModelConfidence, number> = {
  high: 1,
  medium: 0.8,
  low: 0.55,
};

/**
 * Map a churn reason (plus segment context) to a candidate treatment.
 *
 * The mapping is intentionally rule-based and legible. A manager must be able
 * to read why a customer received a recommendation without inspecting a model.
 */
function candidateAction(input: RecommendationInput): {
  action: NextBestActionId;
  rationale: string;
} {
  const { primaryChurnReason, segmentId, openServiceCase } = input;

  if (openServiceCase) {
    return {
      action: 'human-service-recovery',
      rationale:
        'An unresolved service case is open. No marketing treatment should run ahead of a human resolving it.',
    };
  }

  switch (primaryChurnReason) {
    case 'delivery-failure':
      return {
        action: 'delivery-issue-resolution',
        rationale:
          'Churn risk is driven by a failed delivery. Fixing the operational cause outperforms any marketing message.',
      };

    case 'repeated-service-issue':
      return {
        action: 'human-service-recovery',
        rationale:
          'Repeated service issues need a person, not a campaign. Route to the service team for direct recovery.',
      };

    case 'low-nps':
      return {
        action: 'human-service-recovery',
        rationale:
          'A detractor score signals an unaddressed grievance. Listening first is more effective than promoting.',
      };

    case 'high-return-rate':
      return {
        action: 'value-quality-reassurance',
        rationale:
          'Repeat returns suggest an expectation gap. Lead with materials, dimensions and care evidence rather than an offer.',
      };

    case 'promotion-dependence':
      return segmentId === 'promotion-driven-experimenters'
        ? {
            action: 'sustainability-evidence-content',
            rationale:
              'Discount dependence is the problem, so a discount is not the answer. Test a durability and sustainability proof point instead.',
          }
        : {
            action: 'value-quality-reassurance',
            rationale:
              'Purchases cluster around promotions. Reinforce full-price value before the habit hardens.',
          };

    case 'long-purchase-inactivity':
      return segmentId === 'premium-design-advocates'
        ? {
            action: 'optional-design-consultation',
            rationale:
              'A high-value advocate has gone quiet. Offer expert design input the customer can decline without friction.',
          }
        : {
            action: 'personalised-product-bundle',
            rationale:
              'A long gap since the last order. A relevant, coherent bundle gives a concrete reason to return.',
          };

    case 'reduced-purchase-frequency':
      return segmentId === 'premium-design-advocates' ||
        segmentId === 'aspirational-home-enhancers'
        ? {
            action: 'optional-design-consultation',
            rationale:
              'Frequency is slipping in a design-led segment. An optional consultation restarts the room-by-room journey.',
          }
        : {
            action: 'personalised-product-bundle',
            rationale:
              'Order frequency has fallen. A bundle matched to previous categories is the lowest-friction re-entry point.',
          };

    case 'reduced-engagement':
    default:
      return {
        action: 'loyalty-benefit-reminder',
        rationale:
          'Engagement has softened without a service cause. A low-cost reminder of existing benefits is proportionate.',
      };
  }
}

/**
 * Expected incremental contribution value from taking the action, net of
 * delivery cost, discounted by model confidence.
 */
export function expectedIncrementalValue(
  action: NextBestActionId,
  valueAtRisk: number,
  confidence: ModelConfidence,
): number {
  const gross = valueAtRisk * ACTION_UPLIFT[action] * CONFIDENCE_FACTOR[confidence];
  return gross - ACTION_COST[action];
}

/**
 * Produce the governed next-best-action recommendation for one customer.
 *
 * Precedence, highest first:
 *   1. Holdout / consent / contact-cap suppression (policy, not model)
 *   2. Reason-code treatment mapping
 *   3. Value threshold — below it, recommend doing nothing
 */
export function recommendNextBestAction(
  input: RecommendationInput,
): NextBestActionRecommendation {
  const candidate = candidateAction(input);

  const eligibility = checkEligibility({
    action: candidate.action,
    consentStatus: input.consentStatus,
    contactFrequencyStatus: input.contactFrequencyStatus,
    holdout: input.holdout,
  });

  if (!eligibility.eligible) {
    const suppressedAction: NextBestActionId = 'suppressed-consent-or-cap';
    return {
      action: suppressedAction,
      label: NEXT_BEST_ACTION_LABELS[suppressedAction],
      rationale: `${eligibility.reason} Intended treatment was "${NEXT_BEST_ACTION_LABELS[candidate.action]}".`,
      expectedIncrementalValue: 0,
      confidence: input.modelConfidence,
      policyDriven: true,
      guardrail: eligibility.guardrail,
      requiresHumanApproval: false,
    };
  }

  const expected = expectedIncrementalValue(
    candidate.action,
    input.valueAtRisk,
    input.modelConfidence,
  );

  if (expected < MIN_EXPECTED_VALUE) {
    return {
      action: 'no-marketing-action',
      label: NEXT_BEST_ACTION_LABELS['no-marketing-action'],
      rationale: `Expected incremental contribution of ${expected.toFixed(2)} EUR falls below the ${MIN_EXPECTED_VALUE} EUR action threshold. Contacting this customer would cost more than it returns.`,
      expectedIncrementalValue: Math.max(0, expected),
      confidence: input.modelConfidence,
      policyDriven: true,
      guardrail: 'Minimum expected value',
      requiresHumanApproval: false,
    };
  }

  return {
    action: candidate.action,
    label: NEXT_BEST_ACTION_LABELS[candidate.action],
    rationale: candidate.rationale,
    expectedIncrementalValue: expected,
    confidence: input.modelConfidence,
    policyDriven: false,
    requiresHumanApproval: true,
  };
}

/**
 * Queue ordering.
 *
 * Deliberately ranked by contribution value at risk, NOT by churn probability.
 * Ranking on probability alone floods the queue with low-value customers who
 * are very likely to leave but whose departure barely moves the P&L.
 */
export function rankByValueAtRisk<
  T extends { valueAtRisk: number; churnProbability: number; id: string },
>(customers: T[]): T[] {
  return [...customers].sort((a, b) => {
    if (b.valueAtRisk !== a.valueAtRisk) return b.valueAtRisk - a.valueAtRisk;
    if (b.churnProbability !== a.churnProbability) return b.churnProbability - a.churnProbability;
    return a.id.localeCompare(b.id);
  });
}
