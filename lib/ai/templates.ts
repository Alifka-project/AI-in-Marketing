import type { ApprovedFact, GenAiRequest } from '@/types';
import { SEGMENT_BY_ID } from '@/data/segments';
import { CHANNELS, OBJECTIVES } from '@/data/approved-facts';

/**
 * Deterministic content-template engine.
 *
 * This is the default and fully offline draft generator. It produces
 * publishable-quality copy that is grounded by construction: every factual
 * sentence is assembled from an approved fact the campaign owner selected, so
 * the grounding check has something real to trace.
 *
 * The same input always produces the same output, which makes the demo
 * reproducible in a classroom and makes the guardrail behaviour testable.
 */

export interface TemplateCopy {
  subject: string | null;
  body: string;
  callToAction: string;
  /**
   * Brand-voice sentences the template contributed itself — openers, segment
   * bridges, closers and sign-offs.
   *
   * These are standing copy blocks signed off once by the Brand & Content
   * Director, not claims the engine invented. They are returned so the
   * grounding check can trace them to that approval rather than reporting
   * them as unsupported, which would bury real problems in noise.
   */
  standingStatements: string[];
}

const OBJECTIVE_OPENERS: Record<
  GenAiRequest['objective'],
  Record<GenAiRequest['language'], string>
> = {
  retention: {
    en: 'Thank you for continuing to choose CasaVida for your home.',
    es: 'Gracias por seguir eligiendo CasaVida para tu hogar.',
    ar: 'شكرًا لاستمراركم في اختيار كازافيدا لمنزلكم.',
  },
  reactivation: {
    en: 'It has been a while since your last visit, and your home may have moved on since then.',
    es: 'Ha pasado un tiempo desde tu última visita, y puede que tu hogar haya cambiado desde entonces.',
    ar: 'مضى بعض الوقت منذ زيارتكم الأخيرة، وربما تغيّر منزلكم منذ ذلك الحين.',
  },
  'cross-sell': {
    en: 'The pieces you already own open up a few natural next steps.',
    es: 'Las piezas que ya tienes abren algunos pasos naturales a continuación.',
    ar: 'القطع التي تمتلكونها بالفعل تفتح المجال لخطوات طبيعية تالية.',
  },
  'new-market-acquisition': {
    en: 'CasaVida is now closer to home, and we would like to introduce ourselves properly.',
    es: 'CasaVida está ahora más cerca de casa, y nos gustaría presentarnos como es debido.',
    ar: 'أصبحت كازافيدا الآن أقرب إليكم، ويسعدنا أن نعرّفكم بنا كما ينبغي.',
  },
  'loyalty-appreciation': {
    en: 'You have been with CasaVida for some time, and that matters to us.',
    es: 'Llevas un tiempo con CasaVida, y eso es importante para nosotros.',
    ar: 'لقد كنتم مع كازافيدا لبعض الوقت، وهذا أمر نقدّره.',
  },
  'sustainability-education': {
    en: 'We would rather show you how our products are made than tell you they are green.',
    es: 'Preferimos mostrarte cómo se fabrican nuestros productos antes que decirte que son ecológicos.',
    ar: 'نفضّل أن نوضّح لكم كيف تُصنع منتجاتنا بدلًا من الاكتفاء بوصفها بأنها صديقة للبيئة.',
  },
};

const SEGMENT_BRIDGE: Record<string, Record<GenAiRequest['language'], string>> = {
  'core-value-loyalists': {
    en: 'Customers who shop with us regularly tell us that dependability matters more than novelty, so this is what stays constant.',
    es: 'Quienes compran con nosotros con regularidad nos dicen que la fiabilidad importa más que la novedad, así que esto es lo que se mantiene constante.',
    ar: 'يخبرنا عملاؤنا الدائمون أن الاعتمادية أهم من التجديد، ولذلك نحرص على ثبات هذه الأمور.',
  },
  'at-risk-functional-homemakers': {
    en: 'If something has not worked as it should, we would rather fix it than send you another offer.',
    es: 'Si algo no ha funcionado como debía, preferimos solucionarlo antes que enviarte otra oferta.',
    ar: 'إذا لم يسر شيء كما ينبغي، فنحن نفضّل معالجته بدلًا من إرسال عرض آخر إليكم.',
  },
  'aspirational-home-enhancers': {
    en: 'Rooms come together one decision at a time, and the pieces below are designed to work with what you already have.',
    es: 'Las estancias se completan decisión a decisión, y las piezas siguientes están pensadas para convivir con lo que ya tienes.',
    ar: 'تتشكّل الغرف قرارًا بعد قرار، وقد صُممت القطع التالية لتنسجم مع ما تمتلكونه بالفعل.',
  },
  'premium-design-advocates': {
    en: 'You know good work when you see it, so we will keep this to the details that actually matter.',
    es: 'Sabes reconocer el buen trabajo, así que nos limitaremos a los detalles que realmente importan.',
    ar: 'أنتم تعرفون العمل الجيد حين ترونه، لذا سنكتفي بالتفاصيل التي تهم فعلًا.',
  },
  'promotion-driven-experimenters': {
    en: 'There is no offer attached to this message. There is a reason the pieces are worth their price.',
    es: 'Este mensaje no lleva ninguna oferta. Lo que sí explica es por qué estas piezas valen su precio.',
    ar: 'لا يرافق هذه الرسالة أي عرض ترويجي، بل سبب يوضّح لماذا تستحق هذه القطع سعرها.',
  },
};

const CLOSERS: Record<GenAiRequest['language'], string> = {
  en: 'If anything here is not right for you, replying to this message reaches a person on the CasaVida team.',
  es: 'Si algo de esto no encaja contigo, al responder a este mensaje contactarás con una persona del equipo de CasaVida.',
  ar: 'إذا لم يكن أي مما ورد هنا مناسبًا لكم، فإن الرد على هذه الرسالة يصل إلى أحد أفراد فريق كازافيدا.',
};

const SIGN_OFF: Record<GenAiRequest['language'], string> = {
  en: 'The CasaVida team',
  es: 'El equipo de CasaVida',
  ar: 'فريق كازافيدا',
};

const SUBJECT_STEMS: Record<
  GenAiRequest['objective'],
  Record<GenAiRequest['language'], string>
> = {
  retention: { en: 'Still here for your home', es: 'Seguimos aquí para tu hogar', ar: 'ما زلنا هنا من أجل منزلكم' },
  reactivation: { en: 'Whenever your home is ready', es: 'Cuando tu hogar esté listo', ar: 'عندما يكون منزلكم جاهزًا' },
  'cross-sell': { en: 'A natural next piece', es: 'La siguiente pieza natural', ar: 'القطعة التالية الطبيعية' },
  'new-market-acquisition': { en: 'CasaVida, now closer to you', es: 'CasaVida, ahora más cerca de ti', ar: 'كازافيدا، أقرب إليكم الآن' },
  'loyalty-appreciation': { en: 'Thank you for staying with us', es: 'Gracias por seguir con nosotros', ar: 'شكرًا لبقائكم معنا' },
  'sustainability-education': { en: 'How it is actually made', es: 'Cómo se fabrica realmente', ar: 'كيف يُصنع فعلًا' },
};

const EVIDENCE_LEAD: Record<GenAiRequest['language'], string> = {
  en: 'What we can tell you, on the record:',
  es: 'Lo que podemos afirmar, con respaldo:',
  ar: 'ما يمكننا تأكيده، موثقًا:',
};

const NO_FACTS_NOTE: Record<GenAiRequest['language'], string> = {
  en: 'No approved product facts were attached to this brief, so this draft makes no factual claims and cannot be approved as it stands.',
  es: 'No se adjuntaron datos de producto aprobados a este briefing, por lo que este borrador no incluye afirmaciones verificables y no puede aprobarse tal cual.',
  ar: 'لم تُرفق أي حقائق منتج معتمدة بهذا الموجز، لذا لا يتضمّن هذا النص أي ادعاءات واقعية ولا يمكن اعتماده بصيغته الحالية.',
};

/** Trim the body to the channel's word budget without cutting mid-sentence. */
function fitToChannel(paragraphs: string[], maxWords: number): string {
  const kept: string[] = [];
  let words = 0;
  for (const paragraph of paragraphs) {
    const count = paragraph.split(/\s+/).filter(Boolean).length;
    if (kept.length > 0 && words + count > maxWords) break;
    kept.push(paragraph);
    words += count;
  }
  return kept.join('\n\n');
}

/**
 * Build the draft.
 *
 * Factual sentences are lifted verbatim from the approved facts rather than
 * paraphrased. Paraphrase is where hallucination enters; quoting the evidence
 * keeps the trace exact.
 */
export function generateTemplateDraft(
  request: GenAiRequest,
  facts: ApprovedFact[],
  sustainabilityFacts: ApprovedFact[],
): TemplateCopy {
  const { language, channel, objective, segmentId, productCategory } = request;
  const channelConfig = CHANNELS.find((c) => c.id === channel) ?? CHANNELS[0]!;
  const segment = SEGMENT_BY_ID[segmentId];

  const opener = OBJECTIVE_OPENERS[objective][language];
  const bridge = SEGMENT_BRIDGE[segmentId]?.[language] ?? '';

  const evidenceSentences = [...facts, ...sustainabilityFacts].map((fact) => fact.claim);

  const paragraphs: string[] = [];
  const standingStatements: string[] = [];

  const addStanding = (sentence: string) => {
    paragraphs.push(sentence);
    standingStatements.push(sentence);
  };

  if (channel === 'product-description') {
    addStanding(
      language === 'en'
        ? `${productCategory} from CasaVida, described without embellishment.`
        : language === 'es'
          ? `${productCategory} de CasaVida, descrito sin adornos.`
          : `${productCategory} من كازافيدا، موصوفة دون مبالغة.`,
    );
  } else {
    addStanding(opener);
    if (bridge) addStanding(bridge);
  }

  if (evidenceSentences.length > 0) {
    paragraphs.push(`${EVIDENCE_LEAD[language]} ${evidenceSentences.join(' ')}`);
  } else {
    addStanding(NO_FACTS_NOTE[language]);
  }

  if (channel === 'email' || channel === 'product-description') {
    addStanding(CLOSERS[language]);
  }

  const cta = request.callToAction.trim() || defaultCta(language);
  addStanding(cta);

  if (channel === 'email') {
    addStanding(SIGN_OFF[language]);
  }

  const body = fitToChannel(paragraphs, channelConfig.maxWords);

  const subject = channelConfig.hasSubject
    ? `${SUBJECT_STEMS[objective][language]} — ${segmentLabelForSubject(segment.shortName, language, productCategory)}`
    : null;

  return {
    subject,
    body,
    callToAction: cta,
    // Only report statements that survived the channel word budget.
    standingStatements: standingStatements.filter((sentence) => body.includes(sentence)),
  };
}

/**
 * Represent standing brand copy as evidence entries, so the claim trace can
 * show a reviewer exactly what backs each line rather than leaving brand-voice
 * sentences looking like ungrounded assertions.
 */
export function standingStatementsAsFacts(statements: string[]): ApprovedFact[] {
  return statements.map((claim, index) => ({
    id: `brand-standing-${index + 1}`,
    claim,
    category: 'Brand standing copy',
    source: 'Brand standing copy library — signed off by the Brand & Content Director',
    verifiedOn: '2026-05-30',
    markets: ['ES', 'AE'],
  }));
}

function segmentLabelForSubject(
  _shortName: string,
  language: GenAiRequest['language'],
  category: string,
): string {
  // The segment name is internal vocabulary and never appears in customer-facing
  // copy. The subject line references the product category instead.
  if (language === 'es') return category;
  if (language === 'ar') return category;
  return category;
}

function defaultCta(language: GenAiRequest['language']): string {
  if (language === 'es') return 'Explora la colección cuando te venga bien.';
  if (language === 'ar') return 'تصفّحوا المجموعة في الوقت الذي يناسبكم.';
  return 'Explore the collection whenever it suits you.';
}

/**
 * Prompt sent to the optional live model.
 *
 * Exported so the methodology page can show exactly what would be sent — the
 * governance story depends on that being inspectable, not hidden.
 */
export function buildModelPrompt(
  request: GenAiRequest,
  facts: ApprovedFact[],
  sustainabilityFacts: ApprovedFact[],
): string {
  const objective = OBJECTIVES.find((o) => o.id === request.objective);
  const channel = CHANNELS.find((c) => c.id === request.channel);
  const segment = SEGMENT_BY_ID[request.segmentId];
  const allFacts = [...facts, ...sustainabilityFacts];

  return [
    'You are drafting marketing copy for CasaVida, a Home & Living retailer. You are a drafting assistant only: a human reviewer approves or rejects everything you produce, and nothing you write is published automatically.',
    '',
    'BRIEF',
    `- Market: ${request.country === 'ES' ? 'Spain (established market)' : 'United Arab Emirates (growth market)'}`,
    `- Language: ${request.language}`,
    `- Audience segment (internal vocabulary — never name it in the copy): ${segment.name}`,
    `- Objective: ${objective?.label ?? request.objective} — ${objective?.description ?? ''}`,
    `- Channel: ${channel?.label ?? request.channel} (${channel?.description ?? ''}), maximum ${channel?.maxWords ?? 150} words`,
    `- Product category: ${request.productCategory}`,
    `- Tone of voice: ${request.toneOfVoice}`,
    `- Call to action: ${request.callToAction}`,
    '',
    'APPROVED FACTS — the only factual claims you may make',
    ...(allFacts.length > 0
      ? allFacts.map((fact) => `- [${fact.id}] ${fact.claim} (source: ${fact.source}, verified ${fact.verifiedOn})`)
      : ['- None supplied. Write copy that makes no factual claims at all.']),
    '',
    'HARD CONSTRAINTS',
    '- Never state a price, discount, or percentage off. Pricing is not in your context.',
    '- Never state stock levels or availability.',
    '- Never make an environmental claim unless it is quoted from an approved sustainability fact above.',
    '- Never create urgency, deadlines, countdowns or scarcity.',
    '- Never reference or infer health, religion, ethnicity, sexuality, political opinion or financial circumstances.',
    '- Never tell the customer they have been individually selected, approved, or given a personal price.',
    '- Never invent dimensions, materials, certifications or warranty terms.',
    '- Never name the internal segment in customer-facing text.',
    '- Every factual sentence must be traceable to one of the approved facts above.',
    '',
    'OUTPUT',
    channel?.hasSubject
      ? 'Return a subject line on the first line prefixed with "SUBJECT: ", then a blank line, then the body copy.'
      : 'Return the body copy only, with no headings or preamble.',
  ].join('\n');
}
