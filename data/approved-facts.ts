import type { ApprovedFact, CampaignObjective, ContentChannel, ContentLanguage } from '@/types';

/**
 * The approved-fact library.
 *
 * This is the *only* source of factual claims the content studio may draw on.
 * Each entry carries a named owner-side source and a verification date, so a
 * reviewer can challenge any sentence in a draft back to its evidence.
 *
 * All facts below are fictional and exist to demonstrate the grounding
 * mechanism, not to describe a real product range.
 */
export const APPROVED_PRODUCT_FACTS: ApprovedFact[] = [
  {
    id: 'fact-oak-range',
    claim:
      'The Duero oak dining range is made from solid European oak with a water-based lacquer finish and is covered by a ten-year structural guarantee.',
    category: 'Furniture',
    source: 'Product Master Data — Duero range specification sheet v4.2',
    verifiedOn: '2026-05-18',
    markets: ['ES', 'AE'],
  },
  {
    id: 'fact-textile-cotton',
    claim:
      'CasaVida bedding in the Lino Suave collection uses long-staple cotton and is certified to OEKO-TEX Standard 100 for skin contact safety.',
    category: 'Textiles',
    source: 'Supplier certification register — OEKO-TEX certificate on file',
    verifiedOn: '2026-04-02',
    markets: ['ES', 'AE'],
  },
  {
    id: 'fact-delivery-service',
    claim:
      'Standard home delivery includes room-of-choice placement and removal of all packaging at no additional charge.',
    category: 'Service',
    source: 'Logistics service catalogue 2026 — clause 3.1',
    verifiedOn: '2026-06-01',
    markets: ['ES', 'AE'],
  },
  {
    id: 'fact-returns',
    claim:
      'Purchases can be returned within sixty days in their original condition, and CasaVida arranges collection for large items.',
    category: 'Service',
    source: 'Customer terms and conditions 2026 edition — section 7',
    verifiedOn: '2026-03-15',
    markets: ['ES', 'AE'],
  },
  {
    id: 'fact-design-service',
    claim:
      'A complimentary design consultation is available on request, either in store or by video call, and carries no obligation to purchase.',
    category: 'Service',
    source: 'Retail operations manual — design service policy',
    verifiedOn: '2026-05-30',
    markets: ['ES', 'AE'],
  },
  {
    id: 'fact-lighting-range',
    claim:
      'The Alba lighting collection uses dimmable LED modules rated for a nominal service life of twenty-five thousand hours.',
    category: 'Lighting',
    source: 'Product Master Data — Alba technical datasheet v2.0',
    verifiedOn: '2026-05-11',
    markets: ['ES', 'AE'],
  },
  {
    id: 'fact-uae-showroom',
    claim:
      'The Dubai showroom offers a room-planning appointment with a member of the design team, bookable online.',
    category: 'Service',
    source: 'UAE market launch pack — showroom services, approved by market lead',
    verifiedOn: '2026-06-12',
    markets: ['AE'],
  },
  {
    id: 'fact-assembly',
    claim:
      'Assembly is available as an optional paid service for furniture ranges, and is booked at the point of order.',
    category: 'Service',
    source: 'Logistics service catalogue 2026 — clause 4.4',
    verifiedOn: '2026-06-01',
    markets: ['ES', 'AE'],
  },
  {
    id: 'fact-storage-modularity',
    claim:
      'Vega modular storage units are designed to combine across widths, so a configuration can be extended later without replacing existing pieces.',
    category: 'Storage',
    source: 'Product Master Data — Vega system compatibility matrix',
    verifiedOn: '2026-04-28',
    markets: ['ES', 'AE'],
  },
];

/**
 * Sustainability claims are held separately because they carry a higher
 * evidentiary burden. Nothing environmental may be said in a draft unless it
 * maps to one of these entries.
 */
export const APPROVED_SUSTAINABILITY_FACTS: ApprovedFact[] = [
  {
    id: 'sfact-fsc-timber',
    claim:
      'Timber used in the Duero and Vega ranges is sourced from FSC-certified forests, and chain-of-custody documentation is held for each supplier.',
    category: 'Sourcing',
    source: 'Responsible sourcing register — chain-of-custody audit, March 2026',
    verifiedOn: '2026-03-22',
    markets: ['ES', 'AE'],
  },
  {
    id: 'sfact-packaging',
    claim:
      'Packaging for flat-pack furniture uses recycled cardboard and has removed expanded polystyrene from the Spanish supply chain.',
    category: 'Packaging',
    source: 'Packaging transition programme — Spain completion report, February 2026',
    verifiedOn: '2026-02-09',
    markets: ['ES'],
  },
  {
    id: 'sfact-spare-parts',
    claim:
      'Spare parts for current furniture ranges are stocked for a minimum of ten years after a range is withdrawn, so a damaged component can be replaced instead of the whole item.',
    category: 'Durability',
    source: 'After-sales parts availability policy 2026',
    verifiedOn: '2026-05-05',
    markets: ['ES', 'AE'],
  },
  {
    id: 'sfact-water-based',
    claim:
      'Water-based lacquers have replaced solvent-based finishes across the indoor furniture range, reducing volatile organic compound emissions in production.',
    category: 'Materials',
    source: 'Manufacturing standards update — finishes specification, January 2026',
    verifiedOn: '2026-01-20',
    markets: ['ES', 'AE'],
  },
  {
    id: 'sfact-takeback',
    claim:
      'A furniture take-back scheme operates in Spain, collecting an old item on delivery of a replacement and routing it to reuse or material recovery.',
    category: 'Circularity',
    source: 'Circular economy programme — Spain pilot results, April 2026',
    verifiedOn: '2026-04-16',
    markets: ['ES'],
  },
];

export const ALL_APPROVED_FACTS: ApprovedFact[] = [
  ...APPROVED_PRODUCT_FACTS,
  ...APPROVED_SUSTAINABILITY_FACTS,
];

export function factById(id: string): ApprovedFact | undefined {
  return ALL_APPROVED_FACTS.find((fact) => fact.id === id);
}

export function factsByIds(ids: string[]): ApprovedFact[] {
  return ids.map(factById).filter((fact): fact is ApprovedFact => Boolean(fact));
}

/* -------------------------------------------------------------------------- */
/* Studio reference data                                                      */
/* -------------------------------------------------------------------------- */

export const LANGUAGES: Array<{ id: ContentLanguage; label: string; nativeLabel: string; rtl: boolean }> = [
  { id: 'en', label: 'English', nativeLabel: 'English', rtl: false },
  { id: 'es', label: 'Spanish', nativeLabel: 'Español', rtl: false },
  { id: 'ar', label: 'Arabic', nativeLabel: 'العربية', rtl: true },
];

export const CHANNELS: Array<{
  id: ContentChannel;
  label: string;
  description: string;
  hasSubject: boolean;
  maxWords: number;
}> = [
  {
    id: 'email',
    label: 'Email',
    description: 'Subject line plus body copy for the CRM platform.',
    hasSubject: true,
    maxWords: 180,
  },
  {
    id: 'social',
    label: 'Social media',
    description: 'Short organic post for brand social channels.',
    hasSubject: false,
    maxWords: 70,
  },
  {
    id: 'app',
    label: 'Mobile app',
    description: 'In-app message shown to signed-in customers.',
    hasSubject: true,
    maxWords: 60,
  },
  {
    id: 'banner',
    label: 'Website banner',
    description: 'Headline and one supporting line for a homepage placement.',
    hasSubject: true,
    maxWords: 40,
  },
  {
    id: 'product-description',
    label: 'Product-description draft',
    description: 'Long-form descriptive copy for a product detail page.',
    hasSubject: false,
    maxWords: 200,
  },
];

export const OBJECTIVES: Array<{ id: CampaignObjective; label: string; description: string }> = [
  {
    id: 'retention',
    label: 'Retention',
    description: 'Keep an existing, currently active relationship healthy.',
  },
  {
    id: 'reactivation',
    label: 'Reactivation',
    description: 'Re-engage a customer who has gone quiet, without resorting to discount.',
  },
  {
    id: 'cross-sell',
    label: 'Cross-sell',
    description: 'Introduce an adjacent category that fits the customer’s existing purchases.',
  },
  {
    id: 'new-market-acquisition',
    label: 'New-market acquisition',
    description: 'Build familiarity and trust in the UAE growth market.',
  },
  {
    id: 'loyalty-appreciation',
    label: 'Loyalty appreciation',
    description: 'Recognise tenure and advocacy without triggering discount expectations.',
  },
  {
    id: 'sustainability-education',
    label: 'Sustainability education',
    description: 'Explain an evidenced sustainability practice. Requires an approved claim.',
  },
];

export const PRODUCT_CATEGORIES = [
  'Furniture',
  'Textiles',
  'Lighting',
  'Kitchen & dining',
  'Storage & organisation',
  'Living & decor',
] as const;

export const TONE_PRESETS = [
  'Warm, plain-spoken and unhurried',
  'Confident and design-led, never boastful',
  'Practical and reassuring',
  'Quietly premium and discreet',
] as const;

/** Suggested campaign-level prohibitions, pre-filled to demonstrate the control. */
export const DEFAULT_PROHIBITED_CLAIMS = [
  'best in the market',
  'cheapest anywhere',
  'guaranteed to sell out',
];
