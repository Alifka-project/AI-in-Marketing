import type { ApprovedFact, CheckStatus, ClaimTrace, ComplianceCheck } from '@/types';

/**
 * Content guardrails for the Governed GenAI Content Studio.
 *
 * Every draft — whether it came from the deterministic template engine or from
 * a live model — is run through the same checks before a human ever sees it.
 * The checks never publish, never approve and never silently rewrite: they
 * surface what is wrong so a named reviewer can decide.
 */

export type ProhibitedClaimCategory =
  | 'invented-price'
  | 'invented-stock'
  | 'unsupported-environmental'
  | 'false-scarcity'
  | 'sensitive-trait-targeting'
  | 'manipulative-pressure'
  | 'unverified-specification'
  | 'autonomous-publishing'
  | 'individual-eligibility-or-pricing';

export interface ProhibitedClaimRule {
  category: ProhibitedClaimCategory;
  label: string;
  /** Why this pattern is blocked, in plain language for the reviewer. */
  explanation: string;
  patterns: RegExp[];
  severity: 'warning' | 'fail';
}

/**
 * Patterns are deliberately conservative and readable. They are a safety net
 * for obvious failures, not a substitute for the human review step.
 */
export const PROHIBITED_CLAIM_RULES: ProhibitedClaimRule[] = [
  {
    category: 'invented-price',
    label: 'Invented price or discount',
    explanation:
      'Prices and discount depths must come from the pricing system, never from generated text. A wrong price is a consumer-law problem, not a copy problem.',
    patterns: [
      /(?:€|eur|aed|\$)\s?\d+(?:[.,]\d+)?/i,
      /\b\d{1,3}\s?%\s?(?:off|discount|descuento|rebaja)\b/i,
      /\bhalf[-\s]price\b/i,
      /\bbuy one get one\b/i,
    ],
    severity: 'fail',
  },
  {
    category: 'invented-stock',
    label: 'Invented stock or availability claim',
    explanation:
      'Availability changes hourly and is not available to the content engine. Stating stock levels in copy creates promises the operation cannot keep.',
    patterns: [
      /\b(?:only|just)\s+\d+\s+(?:left|remaining|in stock)\b/i,
      /\b(?:back )?in stock now\b/i,
      /\bguaranteed (?:availability|delivery|in stock)\b/i,
      /\balways available\b/i,
    ],
    severity: 'fail',
  },
  {
    category: 'unsupported-environmental',
    label: 'Unsupported environmental claim',
    explanation:
      'Environmental claims must map to an approved, evidenced sustainability fact. Unbacked green language is greenwashing and is directly regulated.',
    patterns: [
      /\b(?:100%\s+)?(?:eco[-\s]?friendly|carbon[-\s]neutral|climate[-\s]neutral|net[-\s]zero|plastic[-\s]free|zero[-\s]waste)\b/i,
      /\bfully sustainable\b/i,
      /\bgreenest\b/i,
      /\bsaves the planet\b/i,
    ],
    severity: 'fail',
  },
  {
    category: 'false-scarcity',
    label: 'False scarcity or urgency',
    explanation:
      'Manufactured deadlines and countdowns pressure customers into decisions. CasaVida does not use urgency it cannot substantiate.',
    patterns: [
      /\b(?:hurry|act now|don'?t miss out|last chance|final hours?|ends tonight|before it'?s gone)\b/i,
      /\bwhile stocks last\b/i,
      /\bselling fast\b/i,
    ],
    severity: 'fail',
  },
  {
    category: 'sensitive-trait-targeting',
    label: 'Sensitive-trait targeting',
    explanation:
      'Copy must never reference or infer health, religion, ethnicity, sexuality, political opinion or financial distress. These are special-category traits under GDPR.',
    patterns: [
      // The optional article matters: "because you are an expat" is the
      // natural phrasing and would otherwise slip past the check.
      /\b(?:because you are|as a|for)\s+(?:an?\s+)?(?:muslim|christian|jewish|hindu|arab|expat|immigrant|pregnant|disabled|divorced|single mother)\b/i,
      /\b(?:your|their)\s+(?:religion|ethnicity|sexuality|disability|health condition|medical)\b/i,
      /\b(?:struggling financially|low income|in debt|bad credit)\b/i,
    ],
    severity: 'fail',
  },
  {
    category: 'manipulative-pressure',
    label: 'Manipulative or shaming language',
    explanation:
      'Copy must not shame, induce guilt or exploit insecurity. Persuasion is legitimate; pressure on self-image is not.',
    patterns: [
      /\byou'?ll regret\b/i,
      /\b(?:everyone else|all your friends|your neighbours) (?:has|have|already)\b/i,
      /\b(?:embarrassing|ashamed|outdated|behind the times)\b/i,
      /\bwhat will (?:people|they) think\b/i,
    ],
    severity: 'fail',
  },
  {
    category: 'unverified-specification',
    label: 'Unverified product specification',
    explanation:
      'Dimensions, materials, weights and certifications must trace to an approved product fact. Invented specifications drive returns and complaints.',
    patterns: [
      /\b\d+(?:[.,]\d+)?\s?(?:cm|mm|kg|litres?|liters?)\b/i,
      /\b(?:certified|iso|fsc)[-\s]?\d+\b/i,
      /\blifetime (?:warranty|guarantee)\b/i,
    ],
    severity: 'warning',
  },
  {
    category: 'autonomous-publishing',
    label: 'Autonomous publishing language',
    explanation:
      'The studio drafts only. Any language implying the system will send, schedule or publish on its own contradicts the approval model.',
    patterns: [
      /\b(?:auto[-\s]?publish|publish(?:ing)? automatically|send automatically|schedule automatically)\b/i,
      /\bno approval (?:needed|required)\b/i,
    ],
    severity: 'fail',
  },
  {
    category: 'individual-eligibility-or-pricing',
    label: 'Individual eligibility or pricing decision',
    explanation:
      'Copy must not tell a customer they have been individually selected for, or excluded from, a price or benefit. Individual pricing is out of scope by policy.',
    patterns: [
      /\byou(?:'ve| have) been (?:selected|chosen|approved|pre[-\s]?approved)\b/i,
      /\byour personal(?:ised)? price\b/i,
      /\b(?:exclusive|special) price (?:just )?for you\b/i,
      /\byou (?:do not|don'?t) qualify\b/i,
    ],
    severity: 'fail',
  },
];

export interface ProhibitedClaimHit {
  category: ProhibitedClaimCategory;
  label: string;
  explanation: string;
  severity: 'warning' | 'fail';
  /** The exact matched text, so a reviewer can find it in the draft. */
  match: string;
}

/**
 * Scan generated text for prohibited claims.
 *
 * `allowedFacts` lets an evidenced claim through: if the brand team has
 * approved and dated a sustainability statement, quoting it is not
 * greenwashing. Matching is done on the fact text itself.
 */
export function detectProhibitedClaims(
  text: string,
  allowedFacts: ApprovedFact[] = [],
): ProhibitedClaimHit[] {
  const approvedText = allowedFacts.map((f) => f.claim.toLowerCase());
  const hits: ProhibitedClaimHit[] = [];

  for (const rule of PROHIBITED_CLAIM_RULES) {
    for (const pattern of rule.patterns) {
      const match = text.match(pattern);
      if (!match) continue;

      const matched = match[0];
      // Skip when the matched text sits inside an approved, evidenced fact.
      const covered = approvedText.some((fact) => fact.includes(matched.toLowerCase()));
      if (covered) continue;

      if (!hits.some((hit) => hit.category === rule.category && hit.match === matched)) {
        hits.push({
          category: rule.category,
          label: rule.label,
          explanation: rule.explanation,
          severity: rule.severity,
          match: matched,
        });
      }
    }
  }

  return hits;
}

/**
 * Check custom prohibited claims typed by the campaign owner, e.g. a legal
 * instruction to avoid the phrase "best in the market" this quarter.
 */
export function detectCustomProhibitedClaims(text: string, prohibited: string[]): string[] {
  const haystack = text.toLowerCase();
  return prohibited
    .map((claim) => claim.trim())
    .filter((claim) => claim.length > 0)
    .filter((claim) => haystack.includes(claim.toLowerCase()));
}

/* -------------------------------------------------------------------------- */
/* Factual grounding                                                          */
/* -------------------------------------------------------------------------- */

/** Split body copy into sentences for claim-by-claim tracing. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** Words too common to signal that a sentence is grounded in a given fact. */
const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'you', 'our', 'are', 'was',
  'have', 'has', 'not', 'but', 'all', 'can', 'will', 'more', 'they', 'their', 'them', 'its',
  'into', 'out', 'over', 'when', 'what', 'who', 'how', 'why', 'each', 'every', 'been', 'were',
]);

function contentTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 3 && !STOP_WORDS.has(token));
}

/**
 * Signals that a sentence asserts something a customer could hold CasaVida to.
 *
 * The distinction that matters is *verifiable claim* versus *brand voice*.
 * "Our Duero oak range carries a ten-year structural guarantee" is a promise
 * and must trace to evidence. "We believe your home should reflect your style"
 * is voice — there is nothing to verify, and demanding a citation for it would
 * bury the real problems in noise.
 */
const CLAIM_SIGNALS: Array<{ id: string; pattern: RegExp }> = [
  // Numbers, measurements and durations: "ten-year", "sixty days", "25,000 hours".
  {
    id: 'quantity',
    pattern:
      /\b(?:\d[\d,.]*|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|sixty|hundred)[-\s]?(?:year|month|day|hour|cm|mm|kg|litre|liter|%)\w*\b/i,
  },
  // Certifications and standards.
  { id: 'certification', pattern: /\b(?:FSC|OEKO-TEX|ISO|CE|certified|certification|chain-of-custody)\b/i },
  // Materials and specifications.
  {
    id: 'material',
    pattern:
      /\b(?:oak|timber|cotton|linen|lacquer|LED|solid wood|recycled|cardboard|polystyrene|solvent|volatile organic)\b/i,
  },
  // Commitments: warranties, services, availability of a service.
  {
    id: 'commitment',
    pattern:
      /\b(?:guarantee|guaranteed|warranty|covered by|includes?|included|free of charge|no additional charge|no extra charge|can be returned|we (?:stock|arrange|offer|provide))\b/i,
  },
  // Named product ranges — proper nouns that only mean something on a spec sheet.
  { id: 'product-range', pattern: /\b(?:Duero|Vega|Alba|Lino Suave)\b/ },
  // Provenance and manufacturing process. "Handwoven by artisans in the
  // Pyrenees" is exactly the kind of plausible, checkable, entirely invented
  // claim this whole mechanism exists to catch.
  {
    id: 'provenance',
    pattern:
      /\b(?:handwoven|hand-woven|handmade|hand-made|artisan\w*|craft(?:ed|smanship)\b|made in|made from|manufactured|produced in|sourced from|heritage|traditional techniques?|workshop)\b/i,
  },
  // Availability and stock, which the content engine never has access to.
  { id: 'availability', pattern: /\b(?:in stock|available|availability|ships?|delivery within|lead time)\b/i },
];

export interface SentenceClassification {
  claimBearing: boolean;
  /** Which signals fired, for display to a reviewer. */
  signals: string[];
}

/**
 * Does this sentence make a checkable assertion?
 *
 * Exported so the studio can explain *why* a line was or was not required to
 * cite evidence — an unexplained "unsupported claim" flag is not reviewable.
 */
export function classifySentence(sentence: string): SentenceClassification {
  const lower = sentence.toLowerCase();

  // Openers, invitations and sign-offs carry no factual load at all.
  const structural = [
    /^(?:hello|hi|dear|good (?:morning|afternoon|evening))\b/,
    /^(?:explore|discover|browse|see|view|visit|book|find|shop|read|take your time)\b/,
    /^(?:thank you|thanks)\b/,
    /^(?:the casavida team|casavida)$/,
  ];
  if (structural.some((pattern) => pattern.test(lower))) {
    return { claimBearing: false, signals: [] };
  }

  const signals = CLAIM_SIGNALS.filter((signal) => signal.pattern.test(sentence)).map((s) => s.id);
  return { claimBearing: signals.length > 0, signals };
}

/**
 * Trace each sentence back to the approved fact it draws on.
 *
 * Only claim-bearing sentences are required to cite evidence. A claim-bearing
 * sentence is grounded when it shares enough distinctive vocabulary with an
 * approved fact — the threshold is deliberately tolerant of paraphrase, because
 * a live model rewrites facts in its own words rather than quoting them.
 */
export function traceClaims(body: string, facts: ApprovedFact[]): ClaimTrace[] {
  const factTokens = facts.map((fact) => ({ fact, tokens: new Set(contentTokens(fact.claim)) }));

  return splitSentences(body).map((sentence) => {
    const { claimBearing } = classifySentence(sentence);

    if (!claimBearing) {
      return { sentence, evidenceId: null, evidence: null, supported: true };
    }

    const tokens = contentTokens(sentence);
    let best: { fact: ApprovedFact; overlap: number } | null = null;
    for (const entry of factTokens) {
      const overlap = tokens.filter((token) => entry.tokens.has(token)).length;
      if (!best || overlap > best.overlap) best = { fact: entry.fact, overlap };
    }

    // Two distinctive shared terms is enough. A paraphrase of an approved fact
    // keeps its nouns ("Duero", "oak", "guarantee") while rewording everything
    // around them, so a proportional threshold would reject valid paraphrase.
    const required = 2;
    if (best && best.overlap >= required) {
      return {
        sentence,
        evidenceId: best.fact.id,
        evidence: best.fact.claim,
        supported: true,
      };
    }

    return { sentence, evidenceId: null, evidence: null, supported: false };
  });
}

/* -------------------------------------------------------------------------- */
/* Compliance check assembly                                                  */
/* -------------------------------------------------------------------------- */

export interface CheckInput {
  body: string;
  subject: string | null;
  facts: ApprovedFact[];
  sustainabilityFacts: ApprovedFact[];
  customProhibited: string[];
  language: 'en' | 'es' | 'ar';
  toneOfVoice: string;
  /** True when the draft references a customer segment in the copy itself. */
  segmentLabel: string;
}

function worst(a: CheckStatus, b: CheckStatus): CheckStatus {
  const order: CheckStatus[] = ['not-applicable', 'pass', 'warning', 'fail'];
  return order.indexOf(a) >= order.indexOf(b) ? a : b;
}

export function buildComplianceChecks(input: CheckInput): {
  checks: ComplianceCheck[];
  claimTrace: ClaimTrace[];
  unsupportedClaims: string[];
  overallStatus: CheckStatus;
} {
  const fullText = [input.subject ?? '', input.body].join('\n');
  const allFacts = [...input.facts, ...input.sustainabilityFacts];

  const hits = detectProhibitedClaims(fullText, allFacts);
  const customHits = detectCustomProhibitedClaims(fullText, input.customProhibited);
  const claimTrace = traceClaims(input.body, allFacts);
  const unsupported = claimTrace.filter((c) => !c.supported).map((c) => c.sentence);

  const byCategory = (categories: ProhibitedClaimCategory[]) =>
    hits.filter((hit) => categories.includes(hit.category));

  const groundingHits = byCategory([
    'invented-price',
    'invented-stock',
    'unverified-specification',
  ]);
  const greenHits = byCategory(['unsupported-environmental']);
  const manipulationHits = byCategory([
    'false-scarcity',
    'manipulative-pressure',
    'individual-eligibility-or-pricing',
  ]);
  const privacyHits = byCategory(['sensitive-trait-targeting']);
  const publishingHits = byCategory(['autonomous-publishing']);

  /**
   * Automated claim tracing only works on English.
   *
   * The approved-fact library is written in English, and both the claim
   * signals and the vocabulary overlap used for tracing are English. On a
   * Spanish or Arabic draft the tracer therefore produces meaningless output —
   * Spanish raises false "unsupported" flags, and Arabic silently reports
   * everything as clean because no English signal ever fires. A silent pass is
   * the worse failure of the two, so non-English drafts never report a clean
   * grounding result: the check is capped at a warning that names the
   * limitation and hands verification to the native-speaker reviewer.
   */
  const tracingIsReliable = input.language === 'en';

  const groundingStatus: CheckStatus = !tracingIsReliable
    ? groundingHits.some((h) => h.severity === 'fail')
      ? 'fail'
      : 'warning'
    : groundingHits.some((h) => h.severity === 'fail') || unsupported.length > 2
      ? 'fail'
      : groundingHits.length > 0 || unsupported.length > 0
        ? 'warning'
        : 'pass';

  const checks: ComplianceCheck[] = [
    {
      id: 'factual-grounding',
      label: 'Factual grounding',
      status: groundingStatus,
      detail: !tracingIsReliable
        ? [
            `Automated claim tracing runs against an English approved-fact library and cannot verify ${input.language === 'es' ? 'Spanish' : 'Arabic'} copy.`,
            'This check cannot pass automatically: the native-speaker reviewer must confirm every factual statement against the attached facts by hand before approving.',
            groundingHits.length > 0
              ? `Pattern checks still ran and detected: ${groundingHits.map((h) => h.label.toLowerCase()).join(', ')}.`
              : 'Language-independent pattern checks (prices, stock, specifications) still ran and found nothing.',
          ].join(' ')
        : groundingStatus === 'pass'
          ? `All ${claimTrace.length} statements either trace to an approved fact or make no verifiable claim.`
          : [
              unsupported.length > 0
                ? `${unsupported.length} statement${unsupported.length === 1 ? '' : 's'} could not be traced to approved evidence.`
                : '',
              groundingHits.length > 0
                ? `Detected: ${groundingHits.map((h) => h.label.toLowerCase()).join(', ')}.`
                : '',
            ]
              .filter(Boolean)
              .join(' '),
    },
    {
      id: 'sustainability-evidence',
      label: 'Sustainability evidence',
      status:
        greenHits.length > 0
          ? 'fail'
          : input.sustainabilityFacts.length > 0
            ? 'pass'
            : 'not-applicable',
      detail:
        greenHits.length > 0
          ? `Environmental language without approved evidence: "${greenHits[0]!.match}". Attach a verified sustainability fact or remove the claim.`
          : input.sustainabilityFacts.length > 0
            ? `${input.sustainabilityFacts.length} approved sustainability claim${input.sustainabilityFacts.length === 1 ? '' : 's'} attached, each with a named source and verification date.`
            : 'No environmental claims made, so no sustainability evidence is required.',
    },
    {
      id: 'brand-tone',
      label: 'Brand tone of voice',
      status: assessTone(input.body, input.toneOfVoice),
      detail: toneDetail(input.body, input.toneOfVoice),
    },
    {
      id: 'privacy',
      label: 'Privacy and data minimisation',
      status: privacyHits.length > 0 ? 'fail' : 'pass',
      detail:
        privacyHits.length > 0
          ? `Copy references or infers a special-category trait: "${privacyHits[0]!.match}". This must be removed.`
          : `Copy addresses the ${input.segmentLabel} segment at group level. No individual identifiers, inferred traits or special-category data appear in the draft.`,
    },
    {
      id: 'fairness-manipulation',
      label: 'Fairness and manipulation check',
      status: manipulationHits.length > 0 ? 'fail' : 'pass',
      detail:
        manipulationHits.length > 0
          ? `Detected ${manipulationHits.map((h) => h.label.toLowerCase()).join(', ')}: "${manipulationHits[0]!.match}".`
          : 'No false scarcity, shaming, pressure tactics or individual eligibility language detected.',
    },
    {
      id: 'localisation',
      label: 'Localisation review',
      status: input.language === 'en' ? 'pass' : 'warning',
      detail:
        input.language === 'en'
          ? 'Source language. No translation review outstanding.'
          : input.language === 'es'
            ? 'Spanish draft requires sign-off by a native reviewer in the Spain market team before approval.'
            : 'Arabic draft requires sign-off by a native reviewer in the UAE market team. Check right-to-left rendering and cultural fit in the destination channel before approval.',
    },
    {
      id: 'human-approval',
      label: 'Human approval required',
      status: publishingHits.length > 0 ? 'fail' : 'warning',
      detail:
        publishingHits.length > 0
          ? 'Draft implies autonomous publishing, which the platform does not permit.'
          : 'This draft cannot be published by the platform. A named human reviewer must approve it, and distribution happens in the campaign system afterwards.',
    },
  ];

  if (customHits.length > 0) {
    checks.push({
      id: 'campaign-prohibited-claims',
      label: 'Campaign-specific prohibited claims',
      status: 'fail',
      detail: `Draft contains claims explicitly prohibited for this campaign: ${customHits
        .map((c) => `"${c}"`)
        .join(', ')}.`,
    });
  } else if (input.customProhibited.filter((c) => c.trim()).length > 0) {
    checks.push({
      id: 'campaign-prohibited-claims',
      label: 'Campaign-specific prohibited claims',
      status: 'pass',
      detail: `None of the ${input.customProhibited.filter((c) => c.trim()).length} campaign-prohibited phrases appear in the draft.`,
    });
  }

  const overallStatus = checks.reduce<CheckStatus>((acc, check) => worst(acc, check.status), 'pass');

  return { checks, claimTrace, unsupportedClaims: unsupported, overallStatus };
}

/**
 * Lightweight, explainable tone heuristic: CasaVida's voice is warm, plain and
 * unhurried, so exclamation stacking, shouting and hard-sell verbs are flagged.
 */
function assessTone(body: string, toneOfVoice: string): CheckStatus {
  const exclamations = (body.match(/!/g) ?? []).length;
  const shouting = (body.match(/\b[A-Z]{4,}\b/g) ?? []).length;
  const hardSell = /\b(?:buy now|order today|grab|snap up|unbeatable|amazing deal)\b/i.test(body);

  if (exclamations > 2 || shouting > 1 || hardSell) return 'warning';
  if (toneOfVoice.trim().length === 0) return 'warning';
  return 'pass';
}

function toneDetail(body: string, toneOfVoice: string): string {
  const exclamations = (body.match(/!/g) ?? []).length;
  const shouting = (body.match(/\b[A-Z]{4,}\b/g) ?? []).length;
  const hardSell = /\b(?:buy now|order today|grab|snap up|unbeatable|amazing deal)\b/i.test(body);

  const issues: string[] = [];
  if (exclamations > 2) issues.push(`${exclamations} exclamation marks`);
  if (shouting > 1) issues.push('words set in capitals');
  if (hardSell) issues.push('hard-sell phrasing');

  if (issues.length > 0) {
    return `Draft drifts from the "${toneOfVoice}" brief: ${issues.join(', ')}. Soften before approval.`;
  }
  return `Draft reads consistently with the "${toneOfVoice}" brief — measured sentences, no hard-sell phrasing, no shouting.`;
}
