import { describe, expect, it } from 'vitest';
import {
  buildComplianceChecks,
  classifySentence,
  detectCustomProhibitedClaims,
  detectProhibitedClaims,
  PROHIBITED_CLAIM_RULES,
  splitSentences,
  traceClaims,
} from '@/lib/ai/guardrails';
import { generateTemplateDraft, standingStatementsAsFacts } from '@/lib/ai/templates';
import { canApprove, draftOverallStatus, evaluateDraft } from '@/lib/ai/evaluate';
import {
  APPROVED_PRODUCT_FACTS,
  APPROVED_SUSTAINABILITY_FACTS,
  factsByIds,
} from '@/data/approved-facts';
import type { GenAiRequest } from '@/types';

const facts = factsByIds(['fact-oak-range', 'fact-delivery-service']);
const sustainability = factsByIds(['sfact-fsc-timber']);

describe('prohibited-claim detection', () => {
  it('blocks an invented price', () => {
    const hits = detectProhibitedClaims('The Duero table is now €499 for a limited period.');
    expect(hits.some((hit) => hit.category === 'invented-price')).toBe(true);
    expect(hits.find((hit) => hit.category === 'invented-price')!.severity).toBe('fail');
  });

  it('blocks an invented discount', () => {
    expect(
      detectProhibitedClaims('Enjoy 30% off across the range.').some(
        (hit) => hit.category === 'invented-price',
      ),
    ).toBe(true);
  });

  it('blocks an invented stock claim', () => {
    expect(
      detectProhibitedClaims('Only 3 left in stock, so order soon.').some(
        (hit) => hit.category === 'invented-stock',
      ),
    ).toBe(true);
  });

  it('blocks an unsupported environmental claim', () => {
    const hits = detectProhibitedClaims('Our furniture is 100% eco-friendly and carbon neutral.');
    expect(hits.some((hit) => hit.category === 'unsupported-environmental')).toBe(true);
  });

  it('permits an environmental claim that quotes an approved sustainability fact', () => {
    const approved = APPROVED_SUSTAINABILITY_FACTS.find((f) => f.id === 'sfact-fsc-timber')!;
    const hits = detectProhibitedClaims(approved.claim, [approved]);
    expect(hits.some((hit) => hit.category === 'unsupported-environmental')).toBe(false);
  });

  it('blocks false scarcity and urgency', () => {
    expect(
      detectProhibitedClaims('Hurry — while stocks last!').some(
        (hit) => hit.category === 'false-scarcity',
      ),
    ).toBe(true);
  });

  it('blocks sensitive-trait targeting', () => {
    expect(
      detectProhibitedClaims('Because you are an expat, this range suits you.').some(
        (hit) => hit.category === 'sensitive-trait-targeting',
      ),
    ).toBe(true);
  });

  it('blocks manipulative and shaming language', () => {
    expect(
      detectProhibitedClaims('Your living room looks outdated and you will regret waiting.').some(
        (hit) => hit.category === 'manipulative-pressure',
      ),
    ).toBe(true);
  });

  it('warns on an unverified product specification', () => {
    const hits = detectProhibitedClaims('The shelf is 180 cm wide with a lifetime guarantee.');
    const hit = hits.find((h) => h.category === 'unverified-specification');
    expect(hit).toBeDefined();
    expect(hit!.severity).toBe('warning');
  });

  it('blocks autonomous-publishing language', () => {
    expect(
      detectProhibitedClaims('This campaign will publish automatically, no approval needed.').some(
        (hit) => hit.category === 'autonomous-publishing',
      ),
    ).toBe(true);
  });

  it('blocks individual eligibility and personal-pricing language', () => {
    expect(
      detectProhibitedClaims('You have been selected for your personal price.').some(
        (hit) => hit.category === 'individual-eligibility-or-pricing',
      ),
    ).toBe(true);
  });

  it('passes clean, evidence-led copy', () => {
    expect(detectProhibitedClaims('Explore the collection whenever it suits you.')).toEqual([]);
  });

  it('reports each category at most once per matched phrase', () => {
    const hits = detectProhibitedClaims('Hurry! Last chance. Hurry!');
    const scarcity = hits.filter((hit) => hit.category === 'false-scarcity');
    expect(scarcity.length).toBe(new Set(scarcity.map((h) => h.match)).size);
  });

  it('covers all nine prohibited categories', () => {
    expect(new Set(PROHIBITED_CLAIM_RULES.map((rule) => rule.category)).size).toBe(9);
  });

  it('detects campaign-specific prohibited phrases case-insensitively', () => {
    expect(
      detectCustomProhibitedClaims('We are the Best In The Market for oak.', [
        'best in the market',
      ]),
    ).toEqual(['best in the market']);
    expect(detectCustomProhibitedClaims('Plain copy.', ['best in the market'])).toEqual([]);
    expect(detectCustomProhibitedClaims('Plain copy.', ['  ', ''])).toEqual([]);
  });
});

describe('factual grounding', () => {
  it('splits body copy into sentences', () => {
    expect(splitSentences('One. Two! Three?')).toHaveLength(3);
    expect(splitSentences('   ')).toHaveLength(0);
  });

  it('traces a quoted approved fact back to its evidence', () => {
    const fact = APPROVED_PRODUCT_FACTS.find((f) => f.id === 'fact-oak-range')!;
    const trace = traceClaims(fact.claim, [fact]);
    expect(trace[0]!.supported).toBe(true);
    expect(trace[0]!.evidenceId).toBe('fact-oak-range');
  });

  it('flags a factual sentence with no supporting evidence', () => {
    const trace = traceClaims(
      'Every CasaVida sofa is handwoven by artisans in the Pyrenees using heritage techniques.',
      facts,
    );
    expect(trace[0]!.supported).toBe(false);
    expect(trace[0]!.evidenceId).toBeNull();
  });

  it('does not demand evidence for greetings and calls to action', () => {
    const trace = traceClaims('Explore the collection whenever it suits you.', facts);
    expect(trace[0]!.supported).toBe(true);
    expect(trace[0]!.evidenceId).toBeNull();
  });
});

describe('claim classification', () => {
  it('treats brand-voice sentences as carrying no verifiable claim', () => {
    // A live model writes connective prose like this constantly. Demanding a
    // citation for it would flag every draft and bury the real problems.
    const voice = [
      'At CasaVida, we believe that your home should reflect your unique style and warmth.',
      'We take pride in our commitment to doing things properly.',
      'We are here to help you create a space that feels like home.',
      'Take your time — there is no rush.',
    ];
    for (const sentence of voice) {
      expect(classifySentence(sentence).claimBearing, sentence).toBe(false);
    }
  });

  it('treats every category of verifiable claim as claim-bearing', () => {
    const claims: Array<[string, string]> = [
      ['a ten-year structural guarantee applies', 'quantity'],
      ['returns are accepted within sixty days', 'quantity'],
      ['the range is FSC-certified throughout', 'certification'],
      ['made from solid European oak', 'material'],
      ['standard delivery includes room-of-choice placement', 'commitment'],
      ['the Duero range is available to order', 'product-range'],
      ['every sofa is handwoven by artisans in the Pyrenees', 'provenance'],
      ['these pieces are in stock now', 'availability'],
    ];
    for (const [sentence, expectedSignal] of claims) {
      const result = classifySentence(sentence);
      expect(result.claimBearing, sentence).toBe(true);
      expect(result.signals, sentence).toContain(expectedSignal);
    }
  });

  it('still flags an invented provenance claim as unsupported', () => {
    // The regression that matters: plausible, checkable, entirely fabricated.
    const trace = traceClaims(
      'Every CasaVida sofa is handwoven by artisans in the Pyrenees using heritage techniques.',
      facts,
    );
    expect(trace[0]!.supported).toBe(false);
  });

  it('accepts a paraphrase of an approved fact rather than demanding a quote', () => {
    // Models reword facts instead of quoting them; a grounding check that only
    // recognises verbatim text is useless against a real model.
    const trace = traceClaims(
      'Our Duero oak dining range is crafted from solid European oak and carries a ten-year structural guarantee.',
      facts,
    );
    expect(trace[0]!.supported).toBe(true);
    expect(trace[0]!.evidenceId).toBe('fact-oak-range');
  });
});

describe('end-to-end draft checks', () => {
  const request: GenAiRequest = {
    country: 'ES',
    language: 'en',
    segmentId: 'core-value-loyalists',
    objective: 'retention',
    channel: 'email',
    productCategory: 'Furniture',
    approvedFactIds: ['fact-oak-range', 'fact-delivery-service'],
    sustainabilityFactIds: ['sfact-fsc-timber'],
    toneOfVoice: 'Warm, plain-spoken and unhurried',
    prohibitedClaims: ['best in the market'],
    callToAction: 'Explore the collection whenever it suits you.',
  };

  const evaluate = (overrides: Partial<GenAiRequest> = {}) => {
    const merged = { ...request, ...overrides };
    const copy = generateTemplateDraft(merged, facts, sustainability);
    return evaluateDraft({
      request: merged,
      facts,
      sustainabilityFacts: sustainability,
      subject: copy.subject,
      body: copy.body,
      callToAction: copy.callToAction,
      engine: 'template',
      standingStatements: copy.standingStatements,
      id: 'draft-test',
      version: 1,
      createdAt: '2026-06-30T09:00:00Z',
    });
  };

  it('produces a draft that passes every check', () => {
    const draft = evaluate();

    expect(draftOverallStatus(draft)).not.toBe('fail');
    expect(draft.unsupportedClaims).toHaveLength(0);
    expect(draft.checks.find((c) => c.id === 'factual-grounding')!.status).toBe('pass');
    expect(draft.checks.find((c) => c.id === 'privacy')!.status).toBe('pass');
    expect(draft.checks.find((c) => c.id === 'fairness-manipulation')!.status).toBe('pass');
    expect(canApprove(draft).allowed).toBe(true);
  });

  it('traces every brand-voice line back to the standing copy library', () => {
    const copy = generateTemplateDraft(request, facts, sustainability);
    expect(copy.standingStatements.length).toBeGreaterThan(0);

    const standing = standingStatementsAsFacts(copy.standingStatements);
    expect(standing.every((fact) => fact.source.includes('Brand standing copy library'))).toBe(
      true,
    );
  });

  it('blocks approval of a draft carrying a failed check', () => {
    const draft = evaluateDraft({
      request,
      facts,
      sustainabilityFacts: sustainability,
      subject: null,
      body: 'Hurry — only 2 left in stock at €399.',
      callToAction: 'Buy now',
      engine: 'template',
      id: 'draft-bad',
      version: 1,
      createdAt: '2026-06-30T09:00:00Z',
    });

    expect(draftOverallStatus(draft)).toBe('fail');
    const approval = canApprove(draft);
    expect(approval.allowed).toBe(false);
    expect(approval.reason).toContain('failed');
  });

  it('lets a reviewer approve through a warning, but records that they did', () => {
    const draft = evaluate({ language: 'es' });
    expect(draftOverallStatus(draft)).toBe('warning');
    const approval = canApprove(draft);
    expect(approval.allowed).toBe(true);
    expect(approval.reason).toContain('reviewed and accepted');
  });

  it('is deterministic — the same brief always yields the same draft', () => {
    const a = generateTemplateDraft(request, facts, sustainability);
    const b = generateTemplateDraft(request, facts, sustainability);
    expect(a).toEqual(b);
  });

  it('fails a draft that invents a price', () => {
    const result = buildComplianceChecks({
      body: 'The Duero oak table is available for €499 this week.',
      subject: null,
      facts,
      sustainabilityFacts: [],
      customProhibited: [],
      language: 'en',
      toneOfVoice: 'Warm, plain-spoken and unhurried',
      segmentLabel: 'Core Value Loyalists',
    });
    expect(result.overallStatus).toBe('fail');
    expect(result.checks.find((c) => c.id === 'factual-grounding')!.status).toBe('fail');
  });

  it('fails a draft that greenwashes', () => {
    const result = buildComplianceChecks({
      body: 'Our whole range is completely eco-friendly and plastic-free.',
      subject: null,
      facts: [],
      sustainabilityFacts: [],
      customProhibited: [],
      language: 'en',
      toneOfVoice: 'Warm, plain-spoken and unhurried',
      segmentLabel: 'Core Value Loyalists',
    });
    expect(result.checks.find((c) => c.id === 'sustainability-evidence')!.status).toBe('fail');
  });

  it('always requires human approval and never reports an autonomous publish path', () => {
    const approval = evaluate().checks.find((c) => c.id === 'human-approval')!;
    expect(approval.status).toBe('warning');
    expect(approval.detail).toContain('cannot be published');
  });

  it('flags non-English drafts for native-speaker localisation review', () => {
    for (const language of ['es', 'ar'] as const) {
      expect(evaluate({ language }).checks.find((c) => c.id === 'localisation')!.status).toBe(
        'warning',
      );
    }
  });

  it('never reports a clean grounding result on a language it cannot trace', () => {
    // The tracer is English-only. On Arabic no English claim signal fires, so a
    // naive implementation reports "all clear" while having checked nothing —
    // a silent false negative, and the most dangerous failure mode here.
    for (const language of ['es', 'ar'] as const) {
      const grounding = evaluate({ language }).checks.find((c) => c.id === 'factual-grounding')!;
      expect(grounding.status, language).not.toBe('pass');
      expect(grounding.detail, language).toMatch(/cannot verify|native-speaker reviewer/i);
    }

    // English is traced properly and can pass.
    expect(evaluate().checks.find((c) => c.id === 'factual-grounding')!.status).toBe('pass');
  });

  it('warns when a brief supplies no approved facts at all', () => {
    const copy = generateTemplateDraft(request, [], []);
    const result = buildComplianceChecks({
      body: copy.body,
      subject: copy.subject,
      facts: standingStatementsAsFacts(copy.standingStatements),
      sustainabilityFacts: [],
      customProhibited: [],
      language: 'en',
      toneOfVoice: request.toneOfVoice,
      segmentLabel: 'Core Value Loyalists',
    });
    expect(result.checks.find((c) => c.id === 'sustainability-evidence')!.status).toBe(
      'not-applicable',
    );
    expect(copy.body).toContain('No approved product facts');
  });

  it('never names the internal segment in customer-facing copy', () => {
    const draft = generateTemplateDraft(request, facts, sustainability);
    const text = `${draft.subject ?? ''} ${draft.body}`;
    expect(text).not.toContain('Core Value Loyalists');
  });

  it('respects the per-channel word budget', () => {
    const social = generateTemplateDraft({ ...request, channel: 'social' }, facts, sustainability);
    const email = generateTemplateDraft(request, facts, sustainability);
    expect(social.body.split(/\s+/).length).toBeLessThan(email.body.split(/\s+/).length);
    expect(social.subject).toBeNull();
    expect(email.subject).not.toBeNull();
  });
});
