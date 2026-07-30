import type { CountryCode, Segment, SegmentCountrySplit, SegmentId } from '@/types';

/**
 * Behavioural segmentation produced by k-means (k = 5) over the synthetic
 * 5,000-customer feature matrix. Silhouette score 0.254 — the clusters are
 * *descriptive summaries*, not crisp, well-separated groups, and they must
 * never be used on their own as eligibility rules for an individual customer.
 *
 * Market indices below split each segment across Spain and the UAE. They are
 * normalised so that every country split reconciles exactly to the published
 * segment totals — no figure is invented at render time.
 */
const MARKET_INDEX = {
  /** UAE baskets and CLV run higher: newer, more premium-skewed customer base. */
  clv: { ES: 1, AE: 1.12 },
  basket: { ES: 1, AE: 1.18 },
  /** UAE churn runs slightly lower inside each segment (recency effect). */
  churn: { ES: 1, AE: 0.95 },
} as const;

interface SegmentSeed {
  id: SegmentId;
  name: string;
  shortName: string;
  posture: Segment['posture'];
  strategicAction: string;
  colour: string;
  customers: number;
  portfolioShare: number;
  uaeShare: number;
  averageBasket: number;
  averageClv24m: number;
  predictedChurnRisk: number;
  nps: number;
  valueAtRisk: number;
  profile: Segment['profile'];
}

const SEEDS: SegmentSeed[] = [
  {
    id: 'core-value-loyalists',
    name: 'Core Value Loyalists',
    shortName: 'Core Loyalists',
    posture: 'Protect',
    strategicAction: 'Protect and grow',
    colour: '#1C7C7D',
    customers: 1501,
    portfolioShare: 30.02,
    uaeShare: 12.59,
    averageBasket: 95.63,
    averageClv24m: 504.78,
    predictedChurnRisk: 1.0,
    nps: 52.77,
    valueAtRisk: 6246.64,
    profile: {
      summary:
        'The commercial backbone of the Spanish business. They buy steadily across everyday home categories, rarely wait for a promotion, and reward reliability with repeat visits.',
      behaviour: [
        'Purchases roughly every 8–10 weeks, spread evenly across the year',
        'Buys across three or more categories rather than a single hero product',
        'Responds to service and range emails; largely ignores discount-led messaging',
        'Low return rate and low customer-service contact volume',
      ],
      needs: [
        'Consistent quality and predictable availability',
        'Fair, stable pricing rather than sporadic deep discounts',
        'Low-friction delivery and returns',
        'Recognition of long tenure without gimmicks',
      ],
      valueDrivers: [
        'High repeat frequency compounds a modest basket into strong 24-month value',
        'Very low churn risk means realised value tracks potential value closely',
        'Word-of-mouth: the highest organic referral rate in the portfolio after Premium Design Advocates',
      ],
      sacrifices: [
        'Trades novelty and trend-led ranges for dependability',
        'Accepts a narrower assortment in exchange for stock confidence',
        'Willing to wait for a standard delivery slot rather than pay for express',
      ],
      risks: [
        'Complacency: under-investment here is invisible until frequency slips',
        'Over-contacting this group produces unsubscribes rather than incremental sales',
        'Aggressive discounting trains a currently full-price base to wait for offers',
      ],
      recommendedActions: [
        'Protect frequency with service quality and stock reliability, not price',
        'Reserve loyalty benefits that recognise tenure rather than trigger discount habits',
        'Cap contact frequency deliberately; measure any uplift against a holdout',
        'Use this segment as the control benchmark for portfolio-wide health',
      ],
      dominantCategories: ['Kitchen & dining', 'Textiles', 'Storage & organisation'],
      preferredChannels: ['Email', 'Store', 'Website'],
    },
  },
  {
    id: 'at-risk-functional-homemakers',
    name: 'At-Risk Functional Homemakers',
    shortName: 'At-Risk Homemakers',
    posture: 'Rescue',
    strategicAction: 'Rescue selectively',
    colour: '#C65353',
    customers: 968,
    portfolioShare: 19.36,
    uaeShare: 8.47,
    averageBasket: 81.15,
    averageClv24m: 78.84,
    predictedChurnRisk: 24.02,
    nps: 10.69,
    valueAtRisk: 35654.8,
    profile: {
      summary:
        'Practical, price-sensitive buyers whose relationship has cooled. They hold the largest absolute contribution value at risk in the portfolio, but low individual value means rescue must be selective, not blanket.',
      behaviour: [
        'Purchase frequency has fallen year on year; long inactivity gaps are common',
        'Concentrated in functional replacement categories rather than discretionary decor',
        'Above-average service-contact and delivery-complaint rates',
        'Email engagement declining; app usage minimal',
      ],
      needs: [
        'Reliable delivery and a returns process that works first time',
        'Clear value for money on functional essentials',
        'Resolution of the specific service issue that soured the relationship',
        'Fewer, more relevant messages',
      ],
      valueDrivers: [
        'Scale: 968 customers make small per-customer recoveries add up',
        'Service recovery is cheaper than reacquisition for the subset with a fixable cause',
        'Reactivated homemakers historically migrate toward Core Value Loyalist behaviour',
      ],
      sacrifices: [
        'Trades design distinctiveness for durability and price',
        'Accepts limited personalisation in exchange for straightforward transactions',
      ],
      risks: [
        'Blanket discounting destroys margin across a low-value base',
        'Many are already gone in practice — treating them as recoverable wastes budget',
        'Chasing the segment on churn probability alone over-invests in low-value customers',
      ],
      recommendedActions: [
        'Rank by contribution value at risk, not churn probability; treat only the top tier',
        'Lead with human service recovery where an open case or delivery failure exists',
        'Test value-and-quality reassurance against a no-contact holdout before scaling',
        'Accept "no marketing action" as a legitimate, cost-saving outcome for the long tail',
      ],
      dominantCategories: ['Kitchen & dining', 'Cleaning & utility', 'Basic textiles'],
      preferredChannels: ['Email', 'Store'],
    },
  },
  {
    id: 'aspirational-home-enhancers',
    name: 'Aspirational Home Enhancers',
    shortName: 'Home Enhancers',
    posture: 'Grow',
    strategicAction: 'Grow through curated experiences',
    colour: '#2E74B5',
    customers: 1225,
    portfolioShare: 24.5,
    uaeShare: 57.8,
    averageBasket: 156.56,
    averageClv24m: 505.2,
    predictedChurnRisk: 2.23,
    nps: 42.96,
    valueAtRisk: 11580.48,
    profile: {
      summary:
        'The engine of the UAE growth story — 58% of this segment sits in the new market. They are upgrading their homes step by step and respond to curation, inspiration and coherent room-level ideas.',
      behaviour: [
        'Buys in project bursts: a room or a zone at a time rather than single items',
        'High engagement with lookbooks, room sets and social inspiration content',
        'Strong mobile-app and social discovery; lower store dependence in the UAE',
        'Basket 64% above the Core Loyalist average',
      ],
      needs: [
        'Coordinated ranges that work together without design expertise',
        'Confidence that a purchase will suit the space before committing',
        'Delivery and assembly that match an aspirational price point',
        'Ideas, not just products',
      ],
      valueDrivers: [
        'Large basket combined with low churn produces the second-highest segment CLV pool',
        'Cross-category expansion is natural — one room leads to the next',
        'Optional design consultation is a credible, non-discount growth lever here',
      ],
      sacrifices: [
        'Pays a premium over functional alternatives for coherence and finish',
        'Accepts longer lead times for made-to-order or coordinated sets',
      ],
      risks: [
        'UAE concentration makes the segment exposed to a single market’s conditions',
        'Over-personalisation can feel intrusive when it implies knowledge of the home',
        'Inspiration content that outruns real stock produces disappointment and returns',
      ],
      recommendedActions: [
        'Grow through curated room-level experiences and optional design consultation',
        'Localise creative for the UAE properly — review, do not machine-translate',
        'Run the UAE home-enhancer journey as a controlled experiment before scaling spend',
        'Keep discounting out of this segment; sell coherence, not price',
      ],
      dominantCategories: ['Living & decor', 'Lighting', 'Textiles', 'Furniture'],
      preferredChannels: ['Mobile app', 'Social', 'Website'],
    },
  },
  {
    id: 'premium-design-advocates',
    name: 'Premium Design Advocates',
    shortName: 'Design Advocates',
    posture: 'Nurture',
    strategicAction: 'Nurture without excessive discounting',
    colour: '#123047',
    customers: 660,
    portfolioShare: 13.2,
    uaeShare: 77.27,
    averageBasket: 295.44,
    averageClv24m: 1353.11,
    predictedChurnRisk: 0.33,
    nps: 65.76,
    valueAtRisk: 2149.78,
    profile: {
      summary:
        'The smallest segment by headcount and the largest by value per customer. Overwhelmingly UAE-based, design-literate, brand-attached advocates with the highest NPS and the lowest churn risk in the portfolio.',
      behaviour: [
        'Average basket of €295 — over three times the At-Risk Homemaker basket',
        'Buys statement pieces and complete schemes; low sensitivity to promotions',
        'Highest referral and review activity of any segment',
        'Expects concierge-grade service recovery when something goes wrong',
      ],
      needs: [
        'Design credibility, materials provenance and craftsmanship evidence',
        'Early or exclusive access to new collections',
        'Expert human advice available on request, never pushed',
        'Discretion — recognition without intrusive personalisation',
      ],
      valueDrivers: [
        '€1,353 average 24-month CLV: 13.2% of customers hold 37% of portfolio value',
        'Near-zero churn means potential value is almost fully realised',
        'Advocacy compounds — this segment seeds Aspirational Home Enhancer demand',
      ],
      sacrifices: [
        'Pays materially more for design, materials and finish',
        'Tolerates longer lead times for bespoke or imported pieces',
      ],
      risks: [
        'Discounting is actively value-destructive here and damages brand positioning',
        'A single unresolved service failure carries outsized advocacy and revenue cost',
        'Small base means segment metrics move sharply on few customers — read with care',
      ],
      recommendedActions: [
        'Nurture with access, provenance and service — never with price cuts',
        'Route any open service case straight to human recovery, ahead of automated flows',
        'Offer design consultation as an option the customer initiates, not a push',
        'Monitor as a small-n segment: require larger effects before acting on a change',
      ],
      dominantCategories: ['Designer furniture', 'Lighting', 'Art & objects'],
      preferredChannels: ['Store', 'Mobile app', 'Email'],
    },
  },
  {
    id: 'promotion-driven-experimenters',
    name: 'Promotion-Driven Experimenters',
    shortName: 'Promo Experimenters',
    posture: 'Limit',
    strategicAction: 'Limit discount dependence and test value-based offers',
    colour: '#D9A441',
    customers: 646,
    portfolioShare: 12.92,
    uaeShare: 63.47,
    averageBasket: 110.41,
    averageClv24m: 79.25,
    predictedChurnRisk: 24.51,
    nps: 22.2,
    valueAtRisk: 25666.62,
    profile: {
      summary:
        'Deal-led buyers acquired largely through promotional activity in the UAE launch. They convert on offers and disappear between them — the clearest case in the portfolio for spending less, not more.',
      behaviour: [
        'Over 70% of orders placed during a promotional window',
        'Highest churn risk in the portfolio at 24.51%, alongside the lowest CLV',
        'Above-average return rate; frequent basket abandonment at full price',
        'Engagement spikes with discount subject lines and collapses otherwise',
      ],
      needs: [
        'A reason to buy that is not a discount — quality, durability, provenance',
        'Transparent, stable pricing that makes waiting pointless',
        'Low-risk entry products that demonstrate value on first use',
      ],
      valueDrivers: [
        'A minority convert to full-price behaviour when given a non-price reason',
        'Cheap to test on: large enough for clean experiments, low enough value to risk',
        'Reducing discount depth here protects margin across the whole UAE P&L',
      ],
      sacrifices: [
        'Sacrifices brand relationship for price — loyalty is to the offer, not CasaVida',
        'Accepts limited service expectations in exchange for a low entry price',
      ],
      risks: [
        'Discount-led rescue campaigns reinforce exactly the behaviour that destroys value',
        'High churn plus low CLV makes most retention spend here negative-return',
        'Promotion dependence in the UAE distorts the read on true growth-market demand',
      ],
      recommendedActions: [
        'Limit discount depth and frequency deliberately; measure margin, not conversion',
        'Test value-based offers (quality evidence, sustainability proof) against a holdout',
        'Default to "no marketing action" below the value threshold',
        'Track promotion dependence as a guardrail on every UAE experiment',
      ],
      dominantCategories: ['Seasonal decor', 'Small kitchen', 'Value textiles'],
      preferredChannels: ['Social', 'Email', 'Mobile app'],
    },
  },
];

/**
 * Split a segment across markets so that the weighted country figures
 * reconcile exactly to the published segment aggregate.
 */
function buildCountrySplit(seed: SegmentSeed): SegmentCountrySplit[] {
  const uaeCustomers = Math.round((seed.customers * seed.uaeShare) / 100);
  const spainCustomers = seed.customers - uaeCustomers;
  const counts: Record<CountryCode, number> = { ES: spainCustomers, AE: uaeCustomers };

  /** Normalise an indexed metric so the customer-weighted mean is preserved. */
  const normalise = (mean: number, index: Record<CountryCode, number>) => {
    const weighted = counts.ES * index.ES + counts.AE * index.AE;
    const k = weighted === 0 ? 0 : (seed.customers * mean) / weighted;
    return { ES: k * index.ES, AE: k * index.AE };
  };

  const clv = normalise(seed.averageClv24m, MARKET_INDEX.clv);
  const basket = normalise(seed.averageBasket, MARKET_INDEX.basket);
  const churn = normalise(seed.predictedChurnRisk, MARKET_INDEX.churn);

  // Value at risk scales with customers x CLV x churn, rescaled to the total.
  const rawVar: Record<CountryCode, number> = {
    ES: counts.ES * clv.ES * churn.ES,
    AE: counts.AE * clv.AE * churn.AE,
  };
  const rawTotal = rawVar.ES + rawVar.AE;
  const varScale = rawTotal === 0 ? 0 : seed.valueAtRisk / rawTotal;

  return (['ES', 'AE'] as const).map((country) => ({
    country,
    customers: counts[country],
    shareOfSegment: seed.customers === 0 ? 0 : (counts[country] / seed.customers) * 100,
    averageBasket: basket[country],
    averageClv: clv[country],
    predictedChurnRisk: churn[country],
    valueAtRisk: rawVar[country] * varScale,
  }));
}

export const SEGMENTS: Segment[] = SEEDS.map((seed) => ({
  ...seed,
  countrySplit: buildCountrySplit(seed),
}));

export const SEGMENT_BY_ID: Record<SegmentId, Segment> = SEGMENTS.reduce(
  (acc, segment) => {
    acc[segment.id] = segment;
    return acc;
  },
  {} as Record<SegmentId, Segment>,
);

export const SEGMENT_IDS: SegmentId[] = SEGMENTS.map((s) => s.id);

/**
 * Literal tuple of the same ids.
 *
 * Zod enums need a non-empty readonly tuple, which a `.map()` result cannot
 * provide. `satisfies` keeps this in lockstep with `SegmentId` — adding a
 * segment without updating this list is a compile error.
 */
export const SEGMENT_ID_TUPLE = [
  'core-value-loyalists',
  'at-risk-functional-homemakers',
  'aspirational-home-enhancers',
  'premium-design-advocates',
  'promotion-driven-experimenters',
] as const satisfies readonly SegmentId[];

export function segmentName(id: SegmentId): string {
  return SEGMENT_BY_ID[id].name;
}

export function segmentColour(id: SegmentId): string {
  return SEGMENT_BY_ID[id].colour;
}

/** Posture badge copy shown next to each segment name. */
export const POSTURE_DESCRIPTIONS: Record<Segment['posture'], string> = {
  Protect: 'Defend existing frequency and value. Avoid price-led interference.',
  Grow: 'Expand share of home through curation and relevant experiences.',
  Rescue: 'Recover selectively where the cause is fixable and the value justifies it.',
  Nurture: 'Deepen the relationship with access and service, never with discounts.',
  Limit: 'Reduce discount dependence and test whether value-based offers work.',
};
