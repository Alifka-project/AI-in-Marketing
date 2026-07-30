import type { Experiment } from '@/types';
import { incrementalRomi, relativeLift } from '@/lib/analytics/experiments';

/**
 * The experiment programme.
 *
 * Every result below is fictional and generated for demonstration. They are
 * written to show the decision logic doing real work — including two cases
 * where a healthy-looking headline number does NOT justify scaling:
 *
 *   • Optional design consultation — good ROMI, but the confidence interval
 *     spans zero, so the effect is unproven.
 *   • GenAI-assisted content — a safety guardrail breached, which overrides
 *     the primary KPI outright.
 */

function buildResult(params: {
  controlValue: number;
  treatmentValue: number;
  ciLow: number;
  ciHigh: number;
  incrementalGrossMargin: number;
  campaignAndServiceCost: number;
  pValue: number;
}) {
  const incrementalAbsolute = params.treatmentValue - params.controlValue;
  return {
    controlValue: params.controlValue,
    treatmentValue: params.treatmentValue,
    incrementalAbsolute: Math.round(incrementalAbsolute * 1000) / 1000,
    incrementalRelative: relativeLift(params.controlValue, params.treatmentValue),
    confidenceIntervalLow: params.ciLow,
    confidenceIntervalHigh: params.ciHigh,
    incrementalGrossMargin: params.incrementalGrossMargin,
    campaignAndServiceCost: params.campaignAndServiceCost,
    incrementalRomi:
      Math.round(
        incrementalRomi(params.incrementalGrossMargin, params.campaignAndServiceCost) * 10000,
      ) / 10000,
    pValue: params.pValue,
    statisticallyMeaningful: (params.ciLow > 0 && params.ciHigh > 0) || (params.ciLow < 0 && params.ciHigh < 0),
  };
}

export const EXPERIMENTS: Experiment[] = [
  {
    id: 'exp-core-rescue',
    name: 'Core-value customer rescue',
    hypothesis:
      'For At-Risk Functional Homemakers in the top quartile of contribution value at risk, leading with human service recovery instead of a promotional offer will raise 90-day retention without increasing discount cost.',
    segmentId: 'at-risk-functional-homemakers',
    country: 'ES',
    treatment:
      'Outbound service call resolving the open issue, followed by a value-and-quality reassurance email. No discount of any kind.',
    control: 'No proactive contact. Standard always-on lifecycle messaging only.',
    primaryKpi: '90-day retention rate',
    guardrails: [
      {
        name: 'Discount cost per retained customer',
        threshold: '≤ €0.00 (no discount permitted in treatment)',
        observed: '€0.00',
        status: 'pass',
      },
      {
        name: 'Unsubscribe rate',
        threshold: '≤ 0.80%',
        observed: '0.41%',
        status: 'pass',
      },
      {
        name: 'Inbound complaint rate',
        threshold: '≤ 1.20%',
        observed: '0.66%',
        status: 'pass',
      },
      {
        name: 'Contacts per customer, 30 days',
        threshold: '≤ 4',
        observed: '2.1',
        status: 'pass',
      },
    ],
    startDate: '2026-03-02',
    endDate: '2026-06-01',
    sampleSize: 640,
    controlSampleSize: 320,
    owner: 'CRM & Retention Lead',
    status: 'complete',
    result: buildResult({
      controlValue: 71.4,
      treatmentValue: 76.8,
      ciLow: 1.9,
      ciHigh: 8.9,
      incrementalGrossMargin: 14_820,
      campaignAndServiceCost: 9_180,
      pValue: 0.0031,
    }),
    recommendation: 'scale',
    timeline: [
      { week: 'W1', control: 96.2, treatment: 96.9 },
      { week: 'W3', control: 90.8, treatment: 92.6 },
      { week: 'W5', control: 85.1, treatment: 88.4 },
      { week: 'W7', control: 80.6, treatment: 84.9 },
      { week: 'W9', control: 76.9, treatment: 81.3 },
      { week: 'W11', control: 73.5, treatment: 78.6 },
      { week: 'W13', control: 71.4, treatment: 76.8 },
    ],
  },
  {
    id: 'exp-uae-enhancer',
    name: 'UAE home-enhancer journey',
    hypothesis:
      'For Aspirational Home Enhancers in the UAE, a curated room-level journey will increase cross-category purchase rate more than single-product recommendations, without raising contact frequency.',
    segmentId: 'aspirational-home-enhancers',
    country: 'AE',
    treatment:
      'Three-step curated room journey in the mobile app and email, each step showing coordinated pieces from the customer’s existing categories, with an optional design consultation offered at step three.',
    control: 'Existing single-product recommendation stream at the same contact frequency.',
    primaryKpi: '90-day cross-category purchase rate',
    guardrails: [
      {
        name: 'Contacts per customer, 30 days',
        threshold: '≤ 4',
        observed: '3.7',
        status: 'watch',
      },
      { name: 'Return rate', threshold: '≤ 11.0%', observed: '9.4%', status: 'pass' },
      { name: 'Unsubscribe rate', threshold: '≤ 0.80%', observed: '0.58%', status: 'pass' },
      {
        name: 'Discount depth',
        threshold: '≤ 0% (no discount permitted)',
        observed: '0%',
        status: 'pass',
      },
    ],
    startDate: '2026-04-06',
    endDate: '2026-07-06',
    sampleSize: 470,
    controlSampleSize: 235,
    owner: 'UAE Market Lead',
    status: 'analysis',
    result: buildResult({
      controlValue: 18.2,
      treatmentValue: 23.6,
      ciLow: 0.4,
      ciHigh: 10.4,
      incrementalGrossMargin: 21_640,
      campaignAndServiceCost: 16_900,
      pValue: 0.0384,
    }),
    recommendation: 'scale',
    timeline: [
      { week: 'W1', control: 2.1, treatment: 2.4 },
      { week: 'W3', control: 5.8, treatment: 7.1 },
      { week: 'W5', control: 9.4, treatment: 12.2 },
      { week: 'W7', control: 12.7, treatment: 16.8 },
      { week: 'W9', control: 15.3, treatment: 20.1 },
      { week: 'W11', control: 17.1, treatment: 22.4 },
      { week: 'W13', control: 18.2, treatment: 23.6 },
    ],
  },
  {
    id: 'exp-design-consultation',
    name: 'Optional design consultation',
    hypothesis:
      'Offering Premium Design Advocates an optional, no-obligation design consultation after a period of inactivity will raise 180-day repeat purchase rate without any discount.',
    segmentId: 'premium-design-advocates',
    country: 'ALL',
    treatment:
      'A single invitation to book a design consultation, in store or by video call, that the customer initiates and can ignore with no follow-up chase.',
    control: 'No consultation offer. Standard lifecycle contact only.',
    primaryKpi: '180-day repeat purchase rate',
    guardrails: [
      { name: 'Unsubscribe rate', threshold: '≤ 0.50%', observed: '0.19%', status: 'pass' },
      {
        name: 'Consultation no-show rate',
        threshold: '≤ 25%',
        observed: '17.8%',
        status: 'pass',
      },
      {
        name: 'Service-team hours consumed',
        threshold: '≤ 120 hours',
        observed: '104 hours',
        status: 'pass',
      },
      { name: 'NPS movement', threshold: '≥ −2 points', observed: '+1.4 points', status: 'pass' },
    ],
    startDate: '2026-01-12',
    endDate: '2026-06-15',
    sampleSize: 420,
    controlSampleSize: 210,
    owner: 'Retail Experience Lead',
    status: 'complete',
    result: buildResult({
      controlValue: 62.1,
      treatmentValue: 65.0,
      ciLow: -1.6,
      ciHigh: 7.4,
      incrementalGrossMargin: 18_300,
      campaignAndServiceCost: 13_600,
      pValue: 0.2071,
    }),
    recommendation: 'revise',
    timeline: [
      { week: 'W2', control: 12.4, treatment: 13.1 },
      { week: 'W6', control: 26.8, treatment: 28.9 },
      { week: 'W10', control: 39.2, treatment: 41.6 },
      { week: 'W14', control: 49.7, treatment: 52.3 },
      { week: 'W18', control: 56.9, treatment: 59.8 },
      { week: 'W22', control: 60.8, treatment: 63.7 },
      { week: 'W26', control: 62.1, treatment: 65.0 },
    ],
  },
  {
    id: 'exp-genai-content',
    name: 'GenAI-assisted content',
    hypothesis:
      'GenAI-drafted campaign copy reviewed by a single approver will match the click-through performance of the standard two-stage human process while reducing production time.',
    segmentId: 'multi-segment',
    country: 'ALL',
    treatment:
      'Copy drafted in the governed content studio and approved by one reviewer on an expedited path.',
    control: 'Standard process: human-written copy, brand review, then legal review.',
    primaryKpi: 'Email click-through rate',
    guardrails: [
      {
        name: 'Unsupported-claim rate in approved copy',
        threshold: '≤ 1.50%',
        observed: '3.40%',
        status: 'breach',
      },
      {
        name: 'Brand-tone rejection rate',
        threshold: '≤ 10.0%',
        observed: '8.2%',
        status: 'pass',
      },
      {
        name: 'Localisation defect rate (ES/AR)',
        threshold: '≤ 2.0%',
        observed: '1.9%',
        status: 'watch',
      },
      {
        name: 'Complaints referencing message content',
        threshold: '≤ 0.30%',
        observed: '0.12%',
        status: 'pass',
      },
    ],
    startDate: '2026-05-04',
    endDate: '2026-06-22',
    sampleSize: 1_850,
    controlSampleSize: 1_850,
    owner: 'Brand & Content Director',
    status: 'stopped',
    result: buildResult({
      controlValue: 3.41,
      treatmentValue: 3.68,
      ciLow: -0.11,
      ciHigh: 0.65,
      incrementalGrossMargin: 4_120,
      campaignAndServiceCost: 5_400,
      pValue: 0.1642,
    }),
    recommendation: 'stop',
    timeline: [
      { week: 'W1', control: 3.28, treatment: 3.51 },
      { week: 'W2', control: 3.44, treatment: 3.72 },
      { week: 'W3', control: 3.36, treatment: 3.61 },
      { week: 'W4', control: 3.52, treatment: 3.79 },
      { week: 'W5', control: 3.39, treatment: 3.66 },
      { week: 'W6', control: 3.47, treatment: 3.74 },
      { week: 'W7', control: 3.41, treatment: 3.68 },
    ],
  },
  {
    id: 'exp-listening-alerts',
    name: 'Social and competitor intelligence alerts',
    hypothesis:
      'Routing brand and competitor listening alerts to the retention team within 24 hours will shorten time-to-response on emerging service issues and reduce downstream churn among affected customers.',
    segmentId: 'multi-segment',
    country: 'ALL',
    treatment:
      'Daily triaged alert digest routed to a named owner in the retention team, with a 24-hour response commitment.',
    control: 'Existing weekly brand report with no routing or response commitment.',
    primaryKpi: 'Median hours to first response on an emerging issue',
    guardrails: [
      {
        name: 'Alert precision (share of alerts that are actionable)',
        threshold: '≥ 60%',
        observed: 'Not yet measured',
        status: 'watch',
      },
      {
        name: 'Team hours consumed per week',
        threshold: '≤ 8 hours',
        observed: 'Not yet measured',
        status: 'watch',
      },
      {
        name: 'Licensed-source compliance',
        threshold: '100% of sources under licence',
        observed: 'Sourcing contract under legal review',
        status: 'watch',
      },
    ],
    startDate: '2026-09-07',
    endDate: '2026-11-30',
    sampleSize: 0,
    controlSampleSize: 0,
    owner: 'Brand & Content Director',
    status: 'design',
    result: null,
    recommendation: null,
    timeline: [],
  },
];

export function experimentById(id: string): Experiment | undefined {
  return EXPERIMENTS.find((experiment) => experiment.id === id);
}

/** Owners offered in the create-experiment form. */
export const EXPERIMENT_OWNERS = [
  'CRM & Retention Lead',
  'UAE Market Lead',
  'Retail Experience Lead',
  'Brand & Content Director',
  'Marketing Effectiveness Lead',
] as const;

export const PRIMARY_KPI_OPTIONS = [
  '90-day retention rate',
  '180-day repeat purchase rate',
  '90-day cross-category purchase rate',
  'Email click-through rate',
  'Average order value',
  'Contribution margin per customer',
  'Median hours to first response on an emerging issue',
] as const;

export const STANDARD_GUARDRAILS = [
  { name: 'Unsubscribe rate', threshold: '≤ 0.80%' },
  { name: 'Contacts per customer, 30 days', threshold: '≤ 4' },
  { name: 'Discount depth', threshold: '≤ 0% (no discount permitted)' },
  { name: 'Return rate', threshold: '≤ 11.0%' },
  { name: 'Inbound complaint rate', threshold: '≤ 1.20%' },
  { name: 'NPS movement', threshold: '≥ −2 points' },
] as const;
