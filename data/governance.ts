import type { GovernanceRisk, Impact, Likelihood, ReleaseGate, RiskRating } from '@/types';

/**
 * Responsible-AI risk register and release gates.
 *
 * The framework references below record which external principle each control
 * is *modelled on*. They are a design-alignment statement, not a certification,
 * and this platform does not and cannot establish legal compliance.
 */

/** Standard 3x4 likelihood/impact matrix used across the register. */
export function rateRisk(likelihood: Likelihood, impact: Impact): RiskRating {
  const l = { low: 1, medium: 2, high: 3 }[likelihood];
  const i = { low: 1, medium: 2, high: 3, severe: 4 }[impact];
  const product = l * i;
  if (product >= 9) return 'critical';
  if (product >= 6) return 'high';
  if (product >= 3) return 'moderate';
  return 'low';
}

/** A register entry before its rating is derived from likelihood x impact. */
type RiskSeed = Omit<GovernanceRisk, 'rating'>;

const SEEDS: RiskSeed[] = [
  {
    id: 'risk-target-harm',
    name: 'Target-customer harm',
    category: 'Customer outcomes',
    failureMode:
      'A customer in financial difficulty, bereavement or another vulnerable circumstance is targeted with persuasive retention activity because the model reads their reduced spending as churn risk rather than as a life event.',
    likelihood: 'medium',
    impact: 'severe',
    preventiveControls: [
      'Minimum expected-value threshold means low-value, high-risk customers receive no marketing action at all',
      'No inference or storage of vulnerability, health or financial-distress signals as model features',
      'Service-recovery actions route to a human, never to an automated campaign',
      'Contact-frequency cap of four marketing contacts in any rolling 30 days',
    ],
    detectiveControls: [
      'Complaint and unsubscribe rate monitored as a guardrail on every experiment',
      'Monthly manual review of a random sample of 50 approved actions',
      'Escalation path from the service team back into the decision policy',
    ],
    owner: 'Head of Customer Experience',
    reviewDate: '2026-09-30',
    status: 'mitigating',
    frameworkReferences: ['NIST AI RMF — MEASURE 2.11', 'OECD AI Principle 1.2 (human-centred values)'],
  },
  {
    id: 'risk-privacy-consent',
    name: 'Privacy and consent',
    category: 'Data protection',
    failureMode:
      'Personal data is used for marketing without a valid lawful basis, or a withdrawn consent is not honoured because consent state is held in a system the decision engine does not read.',
    likelihood: 'medium',
    impact: 'severe',
    preventiveControls: [
      'Consent state is evaluated inside the decision engine before any action is proposed, not filtered afterwards',
      'Withdrawn and never-collected consent suppress marketing unconditionally',
      'Service-only consent permits operational recovery but never marketing',
      'Data minimisation: no special-category data is collected, inferred or stored',
    ],
    detectiveControls: [
      'Every suppression is written to the audit trail with the rule that fired',
      'Quarterly reconciliation between the consent system of record and engine decisions',
      'Data-subject request handling tested twice yearly',
    ],
    owner: 'Data Protection Officer',
    reviewDate: '2026-08-31',
    status: 'mitigating',
    frameworkReferences: [
      'EU GDPR Articles 5, 6, 7 and 21',
      'UAE Federal Decree-Law No. 45 of 2021 (Personal Data Protection Law)',
      'NIST AI RMF — GOVERN 1.1',
    ],
  },
  {
    id: 'risk-discrimination',
    name: 'Discrimination and proxy bias',
    category: 'Fairness',
    failureMode:
      'Postcode, language preference, device or basket composition act as proxies for nationality, income or religion, so a protected group systematically receives worse offers or no offers at all.',
    likelihood: 'medium',
    impact: 'high',
    preventiveControls: [
      'Dynamic individual pricing cancelled outright rather than deferred',
      'No protected or special-category attributes used as model features',
      'Treatment eligibility is driven by contribution value at risk and reason code, not by demographic segment',
      'Proxy-variable review is a mandatory item in the model validation gate',
    ],
    detectiveControls: [
      'Fairness slice analysis across market, tenure band and language at every retraining',
      'Selection-rate disparity monitored between Spain and UAE cohorts',
      'Fairness alert wired into the cockpit alert panel',
    ],
    owner: 'Head of Customer Data',
    reviewDate: '2026-09-15',
    status: 'monitored',
    frameworkReferences: [
      'NIST AI RMF — MEASURE 2.11 (harmful bias)',
      'OECD AI Principle 1.2',
      'EU GDPR Article 22 (automated decision-making)',
    ],
  },
  {
    id: 'risk-manipulation',
    name: 'Manipulation and excessive personalisation',
    category: 'Customer outcomes',
    failureMode:
      'Personalisation crosses from helpful to intrusive or coercive — copy that implies knowledge of the customer’s home or circumstances, manufactured urgency, or pressure framed as a personal benefit.',
    likelihood: 'high',
    impact: 'high',
    preventiveControls: [
      'False-scarcity, urgency and shaming language blocked by the content guardrails',
      'Internal segment names never appear in customer-facing copy',
      '"You have been selected" and personal-price framing blocked outright',
      'Optional actions (design consultation) are customer-initiated with no follow-up chase',
    ],
    detectiveControls: [
      'Fairness and manipulation check runs on every draft before human review',
      'Complaint text sampled monthly for manipulation themes',
      'Unsubscribe spikes trigger a content review',
    ],
    owner: 'Brand & Content Director',
    reviewDate: '2026-08-21',
    status: 'mitigating',
    frameworkReferences: ['OECD AI Principle 1.2', 'NIST AI RMF — MAP 1.1'],
  },
  {
    id: 'risk-hallucination',
    name: 'GenAI hallucination',
    category: 'Content integrity',
    failureMode:
      'Generated copy states a price, stock level, dimension, certification or warranty term that is plausible and wrong, and a reviewer under time pressure approves it.',
    likelihood: 'high',
    impact: 'high',
    preventiveControls: [
      'Content is assembled from an approved-fact library with named sources and verification dates',
      'Price, stock and specification patterns are blocked before a reviewer sees the draft',
      'The model prompt states explicitly that pricing and availability are not in its context',
      'Nothing publishes automatically — a named human must approve every draft',
    ],
    detectiveControls: [
      'Sentence-level claim tracing shows which approved fact backs each statement',
      'Unsupported statements are listed explicitly rather than silently passed',
      'Claim-tracing accuracy audit on 200 sampled drafts at the GenAI safety gate',
    ],
    owner: 'Brand & Content Director',
    reviewDate: '2026-09-04',
    status: 'mitigating',
    frameworkReferences: ['NIST AI RMF — MEASURE 2.8', 'OECD AI Principle 1.3 (transparency)'],
  },
  {
    id: 'risk-greenwashing',
    name: 'Greenwashing',
    category: 'Content integrity',
    failureMode:
      'Environmental language such as "eco-friendly" or "carbon neutral" is used without evidence, exposing CasaVida to regulatory action and to justified accusations of misleading customers.',
    likelihood: 'medium',
    impact: 'high',
    preventiveControls: [
      'Sustainability claims live in a separate library with a higher evidentiary burden',
      'Generic green vocabulary is blocked unless it appears inside an approved, dated claim',
      'Each sustainability fact carries a named source and verification date',
      'Market scoping: claims verified for Spain are not automatically usable in the UAE',
    ],
    detectiveControls: [
      'Sustainability evidence check runs on every draft',
      'Annual re-verification of every sustainability claim, with expiry tracked',
      'Brand alert raised when an unevidenced claim is detected',
    ],
    owner: 'Sustainability & Compliance Manager',
    reviewDate: '2026-10-12',
    status: 'monitored',
    frameworkReferences: [
      'EU Directive 2024/825 (empowering consumers for the green transition)',
      'OECD AI Principle 1.3',
    ],
  },
  {
    id: 'risk-model-drift',
    name: 'Model drift',
    category: 'Model operations',
    failureMode:
      'Customer behaviour shifts — particularly in the fast-changing UAE market — and the churn model quietly degrades while continuing to produce confident-looking scores.',
    likelihood: 'high',
    impact: 'medium',
    preventiveControls: [
      'Scheduled retraining every quarter, not only on observed failure',
      'Separate performance tracking for Spain and UAE rather than a single blended figure',
      'Decision threshold reviewed at every retraining rather than fixed permanently',
    ],
    detectiveControls: [
      'AUC and top-20% lift monitored against 0.80 and 2.50× acceptance gates',
      'Population stability index on every input feature',
      'Data-quality alert wired into the cockpit alert panel',
    ],
    owner: 'Head of Customer Data',
    reviewDate: '2026-08-14',
    status: 'monitored',
    frameworkReferences: ['NIST AI RMF — MEASURE 2.4', 'NIST AI RMF — MANAGE 4.1'],
  },
  {
    id: 'risk-feedback-loops',
    name: 'Feedback loops',
    category: 'Model operations',
    failureMode:
      'The model directs attention to customers it already scores highly, those customers are retained, and the resulting data confirms the model — while unattended groups decay unobserved and are never scored again.',
    likelihood: 'medium',
    impact: 'high',
    preventiveControls: [
      'A permanent untreated holdout is maintained in every retention campaign',
      'Roughly 10% of the review queue is reserved as control and excluded from treatment',
      'Treated status is recorded as a feature so training can adjust for it',
    ],
    detectiveControls: [
      'Holdout-versus-treated divergence reviewed at every experiment read-out',
      'Coverage analysis: which customers have never been scored or contacted',
      'Attempts to treat a holdout customer are blocked and logged',
    ],
    owner: 'Marketing Effectiveness Lead',
    reviewDate: '2026-09-08',
    status: 'mitigating',
    frameworkReferences: ['NIST AI RMF — MEASURE 2.6', 'NIST AI RMF — MANAGE 2.2'],
  },
  {
    id: 'risk-security',
    name: 'Security',
    category: 'Security',
    failureMode:
      'Customer records, model scores or API credentials are exposed through an over-broad export, a misconfigured environment variable, or a compromised integration.',
    likelihood: 'low',
    impact: 'severe',
    preventiveControls: [
      'Provider credentials are read only in server-side code and never reach the browser bundle',
      'No customer personal data in this demonstration environment — synthetic records only',
      'Role-based access to exports, with export events written to the audit trail',
      'Secrets held in the deployment platform, never committed to the repository',
    ],
    detectiveControls: [
      'Dependency and secret scanning in the CI pipeline',
      'Export volume monitoring with alerting on anomalous requests',
      'Quarterly access review',
    ],
    owner: 'Information Security Lead',
    reviewDate: '2026-08-05',
    status: 'monitored',
    frameworkReferences: ['NIST AI RMF — MANAGE 2.3', 'EU GDPR Article 32'],
  },
  {
    id: 'risk-automation-bias',
    name: 'Automation bias',
    category: 'Human oversight',
    failureMode:
      'Reviewers approve recommendations without genuine scrutiny because the interface presents them as authoritative — oversight becomes a rubber stamp and the human-in-the-loop control stops being real.',
    likelihood: 'high',
    impact: 'medium',
    preventiveControls: [
      'Top contributing factors and model confidence shown alongside every recommendation',
      'A written justification is mandatory for every override, suppression and escalation',
      'Confidence is presented as low/medium/high rather than as a false-precision percentage',
      'Reviewers are shown when a recommendation was policy-driven rather than model-driven',
    ],
    detectiveControls: [
      'Approval-rate and time-to-decision monitoring by reviewer',
      'Override rate tracked as a health signal — a rate near zero is itself a warning',
      'Audit trail sampled in the monthly governance review',
    ],
    owner: 'CRM & Retention Lead',
    reviewDate: '2026-09-22',
    status: 'open',
    frameworkReferences: ['NIST AI RMF — GOVERN 3.2', 'OECD AI Principle 1.3'],
  },
  {
    id: 'risk-scraping-ip',
    name: 'Scraping and intellectual-property rights',
    category: 'Legal',
    failureMode:
      'Competitor and social listening data is collected from sources whose terms prohibit it, or generated content reproduces third-party copyrighted material.',
    likelihood: 'medium',
    impact: 'high',
    preventiveControls: [
      'Social and competitor listening held in Wave 2 until licensed sourcing is contracted',
      'Ethical safety capped at 2.5 of 5 for that initiative, with the reason recorded',
      'Content generation is grounded only in CasaVida’s own approved facts',
    ],
    detectiveControls: [
      'Legal review of every data source before onboarding',
      'Provenance recorded for each listening feed',
      'Periodic similarity check on published creative',
    ],
    owner: 'Legal Counsel',
    reviewDate: '2026-10-02',
    status: 'open',
    frameworkReferences: ['OECD AI Principle 1.3', 'NIST AI RMF — MAP 4.1'],
  },
  {
    id: 'risk-initiative-overload',
    name: 'Initiative overload',
    category: 'Delivery',
    failureMode:
      'More initiatives are started than the data, engineering, CRM, legal and brand teams can absorb, so everything runs late, governance steps get skipped first, and nothing reaches production quality.',
    likelihood: 'high',
    impact: 'high',
    preventiveControls: [
      'Hard work-in-progress limit of three strategic initiatives, enforced in the tool rather than in a policy document',
      'A fourth start is blocked until an active initiative is completed or stopped',
      'Every start, stop, postpone, merge and cancel requires a recorded reason',
      'Per-team capacity is modelled explicitly, including the four person-week Legal constraint',
    ],
    detectiveControls: [
      'Team utilisation shown against capacity, with overload flagged',
      'Portfolio capacity alert raised in the cockpit when a team exceeds capacity',
      'Portfolio audit trail reviewed at each planning cycle',
    ],
    owner: 'Marketing Director',
    reviewDate: '2026-08-19',
    status: 'mitigating',
    frameworkReferences: ['NIST AI RMF — GOVERN 1.3', 'NIST AI RMF — MANAGE 1.1'],
  },
];

export const GOVERNANCE_RISKS: GovernanceRisk[] = SEEDS.map((seed) => ({
  ...seed,
  rating: rateRisk(seed.likelihood, seed.impact),
}));

export function riskById(id: string): GovernanceRisk | undefined {
  return GOVERNANCE_RISKS.find((risk) => risk.id === id);
}

/* -------------------------------------------------------------------------- */
/* Release gates                                                              */
/* -------------------------------------------------------------------------- */

export const RELEASE_GATES: ReleaseGate[] = [
  {
    id: 'gate-data-readiness',
    name: 'Data readiness',
    purpose:
      'Confirms the data behind a model is complete, current, lawfully obtained and understood before anything is built on it.',
    status: 'partially-met',
    owner: 'Head of Customer Data',
    decisionRight: 'Head of Customer Data, with Data Protection Officer sign-off on lawful basis',
    criteria: [
      {
        label: 'Feature completeness above 95% on all model inputs',
        status: 'met',
        note: 'Synthetic base is complete by construction. Real-data equivalence is untested.',
      },
      {
        label: 'Lawful basis documented for every feature',
        status: 'met',
        note: 'No special-category data is collected, inferred or stored.',
      },
      {
        label: 'Consent state reconciled across source systems',
        status: 'not-met',
        note: 'Consent currently lives in three systems. Reconciliation is in scope for Customer 360.',
      },
      {
        label: 'Data dictionary and lineage published',
        status: 'partially-met',
        note: 'Dictionary complete; lineage documented for Spain only, not yet for the UAE feed.',
      },
    ],
  },
  {
    id: 'gate-model-validation',
    name: 'Model validation',
    purpose:
      'Confirms a model performs well enough to act on, behaves consistently across customer groups, and is understood by the people who will rely on it.',
    status: 'partially-met',
    owner: 'Head of Customer Data',
    decisionRight: 'Model review board — data, marketing and legal jointly',
    criteria: [
      {
        label: 'AUC at or above the 0.80 acceptance gate',
        status: 'met',
        note: 'Achieved 0.874 on the synthetic holdout.',
      },
      {
        label: 'Top-20% lift at or above 2.50×',
        status: 'met',
        note: 'Achieved 3.56×.',
      },
      {
        label: 'Fairness slice analysis across market, tenure and language',
        status: 'partially-met',
        note: 'Market slices reviewed. Language and tenure slices outstanding.',
      },
      {
        label: 'Proxy-variable review completed',
        status: 'not-met',
        note: 'Scheduled for the 14 August gate. Postcode and device proxies are the priority.',
      },
      {
        label: 'Segmentation separation understood and communicated',
        status: 'met',
        note: 'Silhouette of 0.254 is disclosed on every segmentation screen, with the descriptive-not-eligibility warning.',
      },
    ],
  },
  {
    id: 'gate-decision-policy',
    name: 'Decision policy',
    purpose:
      'Confirms the rules that turn a score into an action are written down, enforced in code, and owned by a named person.',
    status: 'met',
    owner: 'CRM & Retention Lead',
    decisionRight: 'CRM & Retention Lead, with Legal sign-off on suppression rules',
    criteria: [
      {
        label: 'Consent and contact-cap suppression enforced in the engine',
        status: 'met',
        note: 'Evaluated before any recommendation is produced, not filtered afterwards.',
      },
      {
        label: 'Minimum expected-value threshold defined',
        status: 'met',
        note: '€3.00. Below it the recommendation is "no marketing action".',
      },
      {
        label: 'Queue ranked by value at risk, not churn probability',
        status: 'met',
        note: 'Ranking rule is unit-tested.',
      },
      {
        label: 'Override justification mandatory and logged',
        status: 'met',
        note: 'Enforced by form validation; every override writes an audit event.',
      },
    ],
  },
  {
    id: 'gate-experiment-design',
    name: 'Experiment design',
    purpose:
      'Confirms a treatment claim can actually be settled by the test that has been designed, before any spend is committed.',
    status: 'partially-met',
    owner: 'Marketing Effectiveness Lead',
    decisionRight: 'Marketing Effectiveness Lead',
    criteria: [
      {
        label: 'Untreated control group defined and protected',
        status: 'met',
        note: 'Holdout customers are blocked from treatment at the engine level.',
      },
      {
        label: 'Primary KPI and guardrails agreed before launch',
        status: 'met',
        note: 'Guardrails are recorded on the experiment record and cannot be added retrospectively.',
      },
      {
        label: 'Minimum sample of 400 treated customers',
        status: 'partially-met',
        note: 'Met for four experiments. The listening-alerts design has no sample defined yet.',
      },
      {
        label: 'Decision rule fixed in advance',
        status: 'met',
        note: 'Scale/revise/stop logic is deterministic and unit-tested.',
      },
    ],
  },
  {
    id: 'gate-genai-safety',
    name: 'GenAI safety',
    purpose:
      'Confirms generated content cannot make an unevidenced claim, cannot manipulate, and cannot reach a customer without a named human approving it.',
    status: 'not-met',
    owner: 'Brand & Content Director',
    decisionRight: 'Brand & Content Director, with Legal sign-off',
    criteria: [
      {
        label: 'All factual claims traceable to an approved fact',
        status: 'partially-met',
        note: 'Claim tracing is live. The GenAI content experiment measured a 3.40% unsupported-claim rate against a 1.50% threshold.',
      },
      {
        label: 'Prohibited-claim detection covers all nine categories',
        status: 'met',
        note: 'Price, stock, environmental, scarcity, sensitive traits, manipulation, specifications, autonomous publishing and individual pricing.',
      },
      {
        label: 'No autonomous publishing path exists',
        status: 'met',
        note: 'The platform has no publish capability of any kind. Distribution happens in the campaign system after approval.',
      },
      {
        label: 'Localisation reviewed by a native speaker for ES and AR',
        status: 'not-met',
        note: 'Reviewer capacity not yet contracted for Arabic. Blocking for UAE launch.',
      },
      {
        label: 'Expedited single-reviewer approval path validated',
        status: 'not-met',
        note: 'Tested and stopped on a guardrail breach. The two-stage human process remains in force.',
      },
    ],
  },
  {
    id: 'gate-operational-readiness',
    name: 'Operational readiness',
    purpose:
      'Confirms the organisation — not just the software — can run, monitor and unwind the system once it is live.',
    status: 'partially-met',
    owner: 'Marketing Director',
    decisionRight: 'Marketing Director, with Information Security Lead sign-off',
    criteria: [
      {
        label: 'Named owner for every model, policy and content library',
        status: 'met',
        note: 'Recorded in the risk register and on each gate.',
      },
      {
        label: 'Monitoring and alerting configured',
        status: 'met',
        note: 'Brand, churn, data-quality, fairness and portfolio-capacity alerts surface in the cockpit.',
      },
      {
        label: 'Rollback and kill-switch procedure documented and tested',
        status: 'partially-met',
        note: 'Documented. The tabletop test is scheduled but has not yet run.',
      },
      {
        label: 'Reviewer training on automation bias completed',
        status: 'not-met',
        note: 'Open risk. Training is being built alongside the next-best-action rollout.',
      },
      {
        label: 'Legal and privacy review completed for production use',
        status: 'not-met',
        note: 'Mandatory before any real customer data is processed. Not started — this is a demonstration environment.',
      },
    ],
  },
];

export const FRAMEWORK_ALIGNMENT = [
  {
    name: 'NIST AI Risk Management Framework 1.0',
    scope: 'Govern, Map, Measure, Manage',
    howUsed:
      'Provides the structure of the register itself: every risk carries a named owner (Govern), a stated failure mode in context (Map), preventive and detective controls with monitored thresholds (Measure), and a review date with a current status (Manage).',
  },
  {
    name: 'OECD AI Principles',
    scope: 'Human-centred values, transparency, accountability',
    howUsed:
      'Shapes the human-in-the-loop design: AI recommends and explains, a named person decides, every override is justified and logged, and the reasoning behind a score is shown rather than hidden.',
  },
  {
    name: 'EU General Data Protection Regulation',
    scope: 'Lawful basis, purpose limitation, data minimisation, automated decision-making',
    howUsed:
      'Drives consent evaluation inside the decision engine, the exclusion of special-category data, the contact-frequency cap, and the rule that no individually significant decision is taken without human involvement.',
  },
  {
    name: 'UAE Federal Decree-Law No. 45 of 2021 (Personal Data Protection Law)',
    scope: 'Consent, data-subject rights, cross-border transfer',
    howUsed:
      'Applies the same consent and minimisation standard to the growth market, with market-scoped approved facts so a claim verified for Spain is not automatically usable in the UAE.',
  },
] as const;

export const LEGAL_NOTICE =
  'This platform is an academic demonstration built on synthetic data. Alignment with the frameworks above is a design intention, not a certification: the application does not establish, verify or guarantee compliance with GDPR, the UAE Personal Data Protection Law, the EU AI Act or any other legal instrument. Qualified legal, privacy and information-security review is required before any production deployment or any processing of real personal data.';
