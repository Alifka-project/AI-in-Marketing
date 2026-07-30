import { z } from 'zod';

import { SEGMENT_ID_TUPLE } from '@/data/segments';
import { PRODUCT_CATEGORIES } from '@/data/approved-facts';

/**
 * Validation schemas.
 *
 * Shared by the client forms (through React Hook Form) and the API routes, so a
 * request rejected in the browser is rejected identically on the server. Client
 * validation is a convenience; the server copy is the actual control.
 */

/** Every override, suppression and stop decision needs a real, readable reason. */
export const justificationSchema = z
  .string()
  .trim()
  .min(20, 'Give at least 20 characters — this becomes the permanent audit record.')
  .max(600, 'Keep the justification under 600 characters.');

const reviewerSchema = z
  .string()
  .trim()
  .min(2, 'Record who is making this decision.')
  .max(80, 'Name must be under 80 characters.');

/* -------------------------------------------------------------------------- */
/* Retention                                                                  */
/* -------------------------------------------------------------------------- */

export const nextBestActionIds = [
  'human-service-recovery',
  'personalised-product-bundle',
  'optional-design-consultation',
  'value-quality-reassurance',
  'delivery-issue-resolution',
  'loyalty-benefit-reminder',
  'sustainability-evidence-content',
  'no-marketing-action',
  'suppressed-consent-or-cap',
] as const;

export const customerDecisionSchema = z.object({
  customerId: z.string().min(1),
  decisionType: z.enum(['approve', 'edit', 'suppress', 'escalate']),
  action: z.enum(nextBestActionIds),
  justification: justificationSchema,
  decidedBy: reviewerSchema,
});

export type CustomerDecisionInput = z.infer<typeof customerDecisionSchema>;

/**
 * Approving the engine's own recommendation unchanged is the one case where a
 * long justification is bureaucratic rather than useful — a short confirmation
 * is enough, and the audit record still names the approver.
 */
export const approveDecisionSchema = customerDecisionSchema.extend({
  justification: z
    .string()
    .trim()
    .min(10, 'Give at least a short reason for the audit record.')
    .max(600, 'Keep the justification under 600 characters.'),
});

/* -------------------------------------------------------------------------- */
/* Portfolio                                                                  */
/* -------------------------------------------------------------------------- */

export const portfolioActionSchema = z.object({
  initiativeId: z.string().min(1),
  action: z.enum(['start', 'stop', 'postpone', 'merge', 'cancel']),
  reason: justificationSchema,
  decidedBy: reviewerSchema,
});

export type PortfolioActionInput = z.infer<typeof portfolioActionSchema>;

export const portfolioWeightsSchema = z
  .object({
    businessImpact: z.number().min(0).max(1),
    growthAlignment: z.number().min(0).max(1),
    dataReadiness: z.number().min(0).max(1),
    feasibility: z.number().min(0).max(1),
    learningSpeed: z.number().min(0).max(1),
    ethicalSafety: z.number().min(0).max(1),
  })
  .refine(
    (weights) => Math.abs(Object.values(weights).reduce((sum, w) => sum + w, 0) - 1) < 0.0001,
    { message: 'Weights must total exactly 100%.' },
  );

/* -------------------------------------------------------------------------- */
/* Experiments                                                                */
/* -------------------------------------------------------------------------- */

export const experimentDecisionSchema = z.object({
  experimentId: z.string().min(1),
  decision: z.enum(['scale', 'revise', 'stop']),
  justification: justificationSchema,
  decidedBy: reviewerSchema,
});

export type ExperimentDecisionInput = z.infer<typeof experimentDecisionSchema>;

export const createExperimentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(6, 'Give the experiment a recognisable name of at least 6 characters.')
    .max(90, 'Keep the name under 90 characters.'),
  hypothesis: z
    .string()
    .trim()
    .min(40, 'State a falsifiable hypothesis — at least 40 characters.')
    .max(600, 'Keep the hypothesis under 600 characters.'),
  segmentId: z.enum([...SEGMENT_ID_TUPLE, 'multi-segment']),
  country: z.enum(['ALL', 'ES', 'AE']),
  treatment: z
    .string()
    .trim()
    .min(20, 'Describe the treatment in at least 20 characters.')
    .max(600),
  control: z
    .string()
    .trim()
    .min(10, 'Describe what the control group receives — "no contact" is a valid answer.')
    .max(600),
  primaryKpi: z.string().trim().min(3, 'Select or name a primary KPI.'),
  guardrails: z
    .array(z.string())
    .min(1, 'Select at least one guardrail. An experiment with no guardrail cannot be stopped early.'),
  startDate: z.string().min(1, 'Set a start date.'),
  endDate: z.string().min(1, 'Set an end date.'),
  sampleSize: z
    .number({ invalid_type_error: 'Enter a number.' })
    .int('Enter a whole number of customers.')
    .min(400, 'A treated sample below 400 cannot produce a reliable read.')
    .max(5000, 'The synthetic base holds 5,000 customers.'),
  controlSampleSize: z
    .number({ invalid_type_error: 'Enter a number.' })
    .int('Enter a whole number of customers.')
    .min(100, 'Hold back at least 100 customers as an untreated control.')
    .max(5000, 'The synthetic base holds 5,000 customers.'),
  owner: z.string().trim().min(2, 'Name an owner.'),
});

export type CreateExperimentInput = z.infer<typeof createExperimentSchema>;

/* -------------------------------------------------------------------------- */
/* GenAI content studio                                                       */
/* -------------------------------------------------------------------------- */

export const genAiRequestSchema = z.object({
  country: z.enum(['ES', 'AE']),
  language: z.enum(['en', 'es', 'ar']),
  segmentId: z.enum(SEGMENT_ID_TUPLE),
  objective: z.enum([
    'retention',
    'reactivation',
    'cross-sell',
    'new-market-acquisition',
    'loyalty-appreciation',
    'sustainability-education',
  ]),
  channel: z.enum(['email', 'social', 'app', 'banner', 'product-description']),
  productCategory: z.enum(PRODUCT_CATEGORIES),
  approvedFactIds: z
    .array(z.string())
    .min(1, 'Attach at least one approved product fact. Copy with no evidence cannot be approved.'),
  sustainabilityFactIds: z.array(z.string()),
  toneOfVoice: z
    .string()
    .trim()
    .min(6, 'Describe the tone of voice in at least 6 characters.')
    .max(160),
  prohibitedClaims: z.array(z.string()),
  callToAction: z
    .string()
    .trim()
    .min(6, 'Give a call to action of at least 6 characters.')
    .max(160, 'Keep the call to action under 160 characters.'),
});

export type GenAiRequestInput = z.infer<typeof genAiRequestSchema>;

export const draftReviewSchema = z.object({
  draftId: z.string().min(1),
  decision: z.enum(['approve', 'reject']),
  reviewer: reviewerSchema,
  note: z
    .string()
    .trim()
    .min(10, 'Record why this draft was approved or rejected.')
    .max(600, 'Keep the review note under 600 characters.'),
});

export type DraftReviewInput = z.infer<typeof draftReviewSchema>;

/**
 * Shared helper for API routes: parse a request body and return either the
 * typed value or a 400-shaped error payload.
 */
export function parseBody<T extends z.ZodTypeAny>(
  schema: T,
  body: unknown,
): { ok: true; data: z.infer<T> } | { ok: false; errors: Record<string, string[]> } {
  const result = schema.safeParse(body);
  if (result.success) return { ok: true, data: result.data };
  return { ok: false, errors: result.error.flatten().fieldErrors as Record<string, string[]> };
}
