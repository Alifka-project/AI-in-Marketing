import { describe, expect, it } from 'vitest';
import {
  CONTACT_CAP_30_DAYS,
  checkEligibility,
  consentPermitsMarketing,
  consentPermitsServiceContact,
  contactCapPermitsMarketing,
  deriveContactStatus,
  expectedIncrementalValue,
  isServiceAction,
  MIN_EXPECTED_VALUE,
  rankByValueAtRisk,
  recommendNextBestAction,
} from '@/lib/analytics/next-best-action';
import { RETENTION_QUEUE } from '@/data/customers';
import type {
  ChurnReasonCode,
  ConsentStatus,
  ContactFrequencyStatus,
  NextBestActionId,
} from '@/types';

const baseInput = {
  segmentId: 'at-risk-functional-homemakers' as const,
  churnProbability: 0.31,
  valueAtRisk: 240,
  primaryChurnReason: 'long-purchase-inactivity' as const,
  consentStatus: 'granted-all' as ConsentStatus,
  contactFrequencyStatus: 'within-cap' as ContactFrequencyStatus,
  openServiceCase: false,
  holdout: false,
  nps: 12,
  modelConfidence: 'high' as const,
};

describe('next-best-action eligibility', () => {
  it('permits a marketing action for a consented customer within the cap', () => {
    const result = checkEligibility({
      action: 'personalised-product-bundle',
      consentStatus: 'granted-all',
      contactFrequencyStatus: 'within-cap',
      holdout: false,
    });
    expect(result.eligible).toBe(true);
  });

  it('blocks any treatment for a holdout customer, ahead of every other check', () => {
    const result = checkEligibility({
      action: 'human-service-recovery',
      consentStatus: 'granted-all',
      contactFrequencyStatus: 'within-cap',
      holdout: true,
    });
    expect(result.eligible).toBe(false);
    expect(result.guardrail).toBe('Holdout integrity');
  });

  it('always permits the two non-actions', () => {
    for (const action of ['no-marketing-action', 'suppressed-consent-or-cap'] as NextBestActionId[]) {
      expect(
        checkEligibility({
          action,
          consentStatus: 'withdrawn',
          contactFrequencyStatus: 'over-cap',
          holdout: true,
        }).eligible,
      ).toBe(true);
    }
  });

  it('classifies service actions separately from marketing actions', () => {
    expect(isServiceAction('human-service-recovery')).toBe(true);
    expect(isServiceAction('delivery-issue-resolution')).toBe(true);
    expect(isServiceAction('personalised-product-bundle')).toBe(false);
    expect(isServiceAction('loyalty-benefit-reminder')).toBe(false);
  });
});

describe('consent suppression', () => {
  it('permits marketing only on a marketing consent basis', () => {
    expect(consentPermitsMarketing('granted-all')).toBe(true);
    expect(consentPermitsMarketing('granted-email-only')).toBe(true);
    expect(consentPermitsMarketing('granted-service-only')).toBe(false);
    expect(consentPermitsMarketing('withdrawn')).toBe(false);
    expect(consentPermitsMarketing('not-collected')).toBe(false);
  });

  it('permits service contact on any basis short of withdrawal', () => {
    expect(consentPermitsServiceContact('granted-service-only')).toBe(true);
    expect(consentPermitsServiceContact('granted-all')).toBe(true);
    expect(consentPermitsServiceContact('withdrawn')).toBe(false);
    expect(consentPermitsServiceContact('not-collected')).toBe(false);
  });

  it('suppresses a marketing recommendation when consent is withdrawn', () => {
    const result = recommendNextBestAction({ ...baseInput, consentStatus: 'withdrawn' });
    expect(result.action).toBe('suppressed-consent-or-cap');
    expect(result.guardrail).toBe('Consent');
    expect(result.policyDriven).toBe(true);
    expect(result.expectedIncrementalValue).toBe(0);
    expect(result.requiresHumanApproval).toBe(false);
  });

  it('names the intended treatment in the suppression rationale so the reviewer can see what was blocked', () => {
    const result = recommendNextBestAction({ ...baseInput, consentStatus: 'not-collected' });
    expect(result.rationale).toContain('Personalised product bundle');
  });

  it('still allows service recovery on a service-only consent basis', () => {
    const result = recommendNextBestAction({
      ...baseInput,
      consentStatus: 'granted-service-only',
      primaryChurnReason: 'repeated-service-issue',
      openServiceCase: true,
    });
    expect(result.action).toBe('human-service-recovery');
  });

  it('suppresses even service recovery when consent is withdrawn', () => {
    const result = recommendNextBestAction({
      ...baseInput,
      consentStatus: 'withdrawn',
      openServiceCase: true,
    });
    expect(result.action).toBe('suppressed-consent-or-cap');
  });
});

describe('contact-frequency suppression', () => {
  it('derives status from contacts in the trailing 30 days', () => {
    expect(deriveContactStatus(0)).toBe('within-cap');
    expect(deriveContactStatus(2)).toBe('within-cap');
    expect(deriveContactStatus(CONTACT_CAP_30_DAYS - 1)).toBe('approaching-cap');
    expect(deriveContactStatus(CONTACT_CAP_30_DAYS)).toBe('at-cap');
    expect(deriveContactStatus(CONTACT_CAP_30_DAYS + 3)).toBe('over-cap');
  });

  it('permits marketing below the cap and blocks it at or above', () => {
    expect(contactCapPermitsMarketing('within-cap')).toBe(true);
    expect(contactCapPermitsMarketing('approaching-cap')).toBe(true);
    expect(contactCapPermitsMarketing('at-cap')).toBe(false);
    expect(contactCapPermitsMarketing('over-cap')).toBe(false);
  });

  it('suppresses a marketing recommendation at the cap', () => {
    const result = recommendNextBestAction({ ...baseInput, contactFrequencyStatus: 'at-cap' });
    expect(result.action).toBe('suppressed-consent-or-cap');
    expect(result.guardrail).toBe('Contact frequency cap');
  });

  it('exempts service recovery from the marketing contact cap', () => {
    const result = recommendNextBestAction({
      ...baseInput,
      contactFrequencyStatus: 'over-cap',
      primaryChurnReason: 'delivery-failure',
      openServiceCase: false,
    });
    expect(result.action).toBe('delivery-issue-resolution');
  });
});

describe('recommendation engine', () => {
  it('routes an open service case to a human before any marketing', () => {
    const result = recommendNextBestAction({
      ...baseInput,
      openServiceCase: true,
      primaryChurnReason: 'long-purchase-inactivity',
    });
    expect(result.action).toBe('human-service-recovery');
  });

  it('maps each churn reason to a proportionate treatment', () => {
    const cases: Array<[ChurnReasonCode, NextBestActionId]> = [
      ['delivery-failure', 'delivery-issue-resolution'],
      ['repeated-service-issue', 'human-service-recovery'],
      ['low-nps', 'human-service-recovery'],
      ['high-return-rate', 'value-quality-reassurance'],
      ['long-purchase-inactivity', 'personalised-product-bundle'],
      ['reduced-engagement', 'loyalty-benefit-reminder'],
      ['reduced-purchase-frequency', 'personalised-product-bundle'],
    ];

    for (const [reason, expected] of cases) {
      const result = recommendNextBestAction({ ...baseInput, primaryChurnReason: reason });
      expect(result.action, `reason ${reason}`).toBe(expected);
    }
  });

  it('answers promotion dependence with evidence rather than another discount', () => {
    const result = recommendNextBestAction({
      ...baseInput,
      segmentId: 'promotion-driven-experimenters',
      primaryChurnReason: 'promotion-dependence',
    });
    expect(result.action).toBe('sustainability-evidence-content');
  });

  it('offers a design consultation to high-value design-led segments', () => {
    const result = recommendNextBestAction({
      ...baseInput,
      segmentId: 'premium-design-advocates',
      primaryChurnReason: 'long-purchase-inactivity',
      valueAtRisk: 900,
    });
    expect(result.action).toBe('optional-design-consultation');
  });

  it('recommends no marketing action below the value threshold', () => {
    const result = recommendNextBestAction({ ...baseInput, valueAtRisk: 4 });
    expect(result.action).toBe('no-marketing-action');
    expect(result.guardrail).toBe('Minimum expected value');
    expect(result.policyDriven).toBe(true);
  });

  it('nets delivery cost off the expected value', () => {
    // 240 x 0.26 uplift x 1.0 confidence, less the 4.50 bundle cost.
    expect(expectedIncrementalValue('personalised-product-bundle', 240, 'high')).toBeCloseTo(
      57.9,
      6,
    );
  });

  it('discounts expected value by model confidence', () => {
    const high = expectedIncrementalValue('personalised-product-bundle', 240, 'high');
    const medium = expectedIncrementalValue('personalised-product-bundle', 240, 'medium');
    const low = expectedIncrementalValue('personalised-product-bundle', 240, 'low');
    expect(high).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(low);
  });

  it('only asks for human approval on real treatments', () => {
    expect(recommendNextBestAction(baseInput).requiresHumanApproval).toBe(true);
    expect(
      recommendNextBestAction({ ...baseInput, valueAtRisk: 1 }).requiresHumanApproval,
    ).toBe(false);
    expect(
      recommendNextBestAction({ ...baseInput, consentStatus: 'withdrawn' }).requiresHumanApproval,
    ).toBe(false);
  });
});

describe('queue ranking', () => {
  it('ranks by contribution value at risk, not churn probability', () => {
    const ranked = rankByValueAtRisk([
      { id: 'a', valueAtRisk: 12, churnProbability: 0.91 },
      { id: 'b', valueAtRisk: 480, churnProbability: 0.22 },
      { id: 'c', valueAtRisk: 96, churnProbability: 0.64 },
    ]);
    expect(ranked.map((c) => c.id)).toEqual(['b', 'c', 'a']);
  });

  it('breaks ties on churn probability, then deterministically on id', () => {
    const ranked = rankByValueAtRisk([
      { id: 'z', valueAtRisk: 100, churnProbability: 0.5 },
      { id: 'a', valueAtRisk: 100, churnProbability: 0.5 },
      { id: 'm', valueAtRisk: 100, churnProbability: 0.9 },
    ]);
    expect(ranked.map((c) => c.id)).toEqual(['m', 'a', 'z']);
  });

  it('does not mutate the input array', () => {
    const input = [
      { id: 'a', valueAtRisk: 1, churnProbability: 0.1 },
      { id: 'b', valueAtRisk: 2, churnProbability: 0.1 },
    ];
    rankByValueAtRisk(input);
    expect(input.map((c) => c.id)).toEqual(['a', 'b']);
  });
});

describe('generated retention queue', () => {
  it('produces a stable, non-trivial working set', () => {
    expect(RETENTION_QUEUE.length).toBeGreaterThanOrEqual(30);
    expect(new Set(RETENTION_QUEUE.map((c) => c.id)).size).toBe(RETENTION_QUEUE.length);
  });

  it('arrives already ranked by value at risk', () => {
    for (let i = 1; i < RETENTION_QUEUE.length; i += 1) {
      expect(RETENTION_QUEUE[i - 1]!.valueAtRisk).toBeGreaterThanOrEqual(
        RETENTION_QUEUE[i]!.valueAtRisk,
      );
    }
  });

  it('never proposes a treatment for a holdout customer', () => {
    for (const customer of RETENTION_QUEUE.filter((c) => c.holdout)) {
      expect(customer.recommendation.action).toBe('suppressed-consent-or-cap');
      expect(customer.reviewStatus).toBe('holdout');
    }
  });

  it('never proposes marketing without a marketing consent basis', () => {
    const marketing = RETENTION_QUEUE.filter(
      (c) =>
        !isServiceAction(c.recommendation.action) &&
        c.recommendation.action !== 'no-marketing-action' &&
        c.recommendation.action !== 'suppressed-consent-or-cap',
    );
    for (const customer of marketing) {
      expect(consentPermitsMarketing(customer.consentStatus)).toBe(true);
      expect(contactCapPermitsMarketing(customer.contactFrequencyStatus)).toBe(true);
    }
  });

  it('exercises every guardrail path, so the demo shows all of them', () => {
    const actions = new Set(RETENTION_QUEUE.map((c) => c.recommendation.action));
    expect(actions.has('suppressed-consent-or-cap')).toBe(true);
    expect(actions.has('no-marketing-action')).toBe(true);
    expect(actions.size).toBeGreaterThanOrEqual(5);
  });

  it('keeps every actionable recommendation above the value threshold', () => {
    for (const customer of RETENTION_QUEUE.filter((c) => c.recommendation.requiresHumanApproval)) {
      expect(customer.recommendation.expectedIncrementalValue).toBeGreaterThanOrEqual(
        MIN_EXPECTED_VALUE,
      );
    }
  });

  it('gives every customer an explainable score', () => {
    for (const customer of RETENTION_QUEUE) {
      expect(customer.scoreContributions.length).toBeGreaterThanOrEqual(3);
      expect(customer.valueAtRisk).toBeGreaterThanOrEqual(0);
      expect(customer.churnProbability).toBeGreaterThan(0);
      expect(customer.churnProbability).toBeLessThan(1);
    }
  });
});
