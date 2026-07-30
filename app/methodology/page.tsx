import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Binary,
  Calculator,
  Database,
  FlaskConical,
  Layers,
  TriangleAlert,
} from 'lucide-react';

import { PageBody, PageHeader, SectionHeading } from '@/components/layout/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { GainsChart } from '@/components/charts/gains-chart';
import { SyntheticNotice } from '@/components/shared/synthetic-badge';
import { MODEL_DIAGNOSTICS, impliedConfusionMatrix } from '@/lib/analytics/model';
import { PORTFOLIO_CRITERIA } from '@/lib/analytics/portfolio';
import { CLV_HORIZON_MONTHS, MONTHLY_DISCOUNT_RATE } from '@/lib/analytics/clv';
import { BLENDED_CONTRIBUTION_MARGIN, MARKETS } from '@/data/markets';
import { PORTFOLIO_FACTS } from '@/lib/analytics/cockpit';
import { formatCurrencyPrecise, formatFraction, formatNumber, formatPercent } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Models, Formulas & Limitations',
  description:
    'How the synthetic dataset, segmentation, churn model, CLV and prioritisation formulas work — and what they cannot tell you.',
};

const METRIC_GLOSSARY = [
  {
    term: 'ROC-AUC',
    value: MODEL_DIAGNOSTICS.auc.toFixed(3),
    plain:
      'The probability that the model gives a randomly chosen customer who will churn a higher score than a randomly chosen customer who will not. 0.5 is a coin flip, 1.0 is perfect. 0.874 means the model ranks customers well.',
    caution:
      'AUC says nothing about whether the scores are well-calibrated, or whether acting on them is worthwhile.',
  },
  {
    term: 'Precision',
    value: formatFraction(MODEL_DIAGNOSTICS.precision),
    plain:
      'Of the customers the model flags as likely to churn, the share who actually do. At 30.31%, roughly two in three flagged customers would not have left.',
    caution:
      'Low precision is acceptable here because the cost of an unnecessary contact is small — but it is exactly why "high risk" is not, on its own, a reason to act.',
  },
  {
    term: 'Recall',
    value: formatFraction(MODEL_DIAGNOSTICS.recall),
    plain:
      'Of all the customers who will churn, the share the model successfully flags. At 71.30%, the model catches about seven in ten.',
    caution:
      'Precision and recall trade off against each other. Raising the decision threshold catches fewer churners but wastes less contact.',
  },
  {
    term: 'F1 score',
    value: formatFraction(MODEL_DIAGNOSTICS.f1),
    plain:
      'The harmonic mean of precision and recall — a single number balancing the two. F1 = 2 × (precision × recall) ÷ (precision + recall).',
    caution:
      'F1 weights precision and recall equally, which is rarely what a business wants. Here recall matters more, so F1 understates usefulness.',
  },
  {
    term: 'Decision threshold',
    value: formatFraction(MODEL_DIAGNOSTICS.decisionThreshold),
    plain:
      'The score above which a customer is treated as high risk. Set at 17.38% to produce the precision/recall balance above, not at an arbitrary 50%.',
    caution:
      'The threshold is a business choice, not a statistical one, and it must be revisited whenever the model is retrained.',
  },
  {
    term: 'Top-20% lift',
    value: `${MODEL_DIAGNOSTICS.topDecileLift.toFixed(2)}×`,
    plain:
      'How much better the top-scored 20% of customers is at finding churners than a random 20%. 3.56× means that slice contains 3.56 times as many churners as chance would give.',
    caution:
      'Lift is the most decision-useful metric here: it translates directly into how much contact budget is not wasted.',
  },
  {
    term: 'Silhouette score',
    value: MODEL_DIAGNOSTICS.silhouette.toFixed(3),
    plain:
      'How cleanly separated the five clusters are, from −1 to 1. Above roughly 0.5 means well-separated groups; 0.254 means substantial overlap.',
    caution:
      'This is the single most important caveat on the segmentation page. The segments are descriptive summaries, not crisp groups, and must never be used as individual eligibility rules.',
  },
];

export default function MethodologyPage() {
  const matrix = impliedConfusionMatrix();

  return (
    <>
      <PageHeader
        title="Models, Formulas & Limitations"
        description="Every number in this platform, explained in plain language — how it was produced, what it means, and what it cannot tell you."
        showFilters={false}
      />

      <PageBody className="space-y-8">
        {/* Headline limitation */}
        <Alert variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>Synthetic data cannot estimate CasaVida’s real performance</AlertTitle>
          <AlertDescription className="space-y-2">
            <p>
              Every customer, transaction, score and result in this platform was generated by an
              algorithm from a fixed random seed. The dataset was designed to have realistic
              structure — value concentrates in a few segments, churn clusters in others, the UAE
              skews premium — because that structure is what makes the decision logic worth
              demonstrating.
            </p>
            <p>
              But the structure was <em>chosen</em>, not observed. A model that scores 0.874 AUC on
              data built to be predictable tells you nothing about how it would perform on real
              customers. Read every figure here as a demonstration of method, never as an estimate
              of CasaVida’s actual business.
            </p>
          </AlertDescription>
        </Alert>

        {/* Dataset design */}
        <section aria-labelledby="dataset-heading">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle id="dataset-heading" className="flex items-center gap-2">
                <Database className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
                Synthetic dataset design
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                The base holds {formatNumber(PORTFOLIO_FACTS.customers)} customers —{' '}
                {formatNumber(PORTFOLIO_FACTS.spainCustomers)} in Spain and{' '}
                {formatNumber(PORTFOLIO_FACTS.uaeCustomers)} in the UAE. Each carries purchase
                history, basket value, engagement, service contacts, returns, NPS, consent state and
                contact frequency. Generation uses a fixed seed and a deterministic generator, never{' '}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">Math.random</code>,
                so the dataset is byte-identical on every machine and in every CI run.
              </p>

              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: 'Customers', value: formatNumber(PORTFOLIO_FACTS.customers) },
                  {
                    label: 'Risk-adjusted 24m CLV',
                    value: formatCurrencyPrecise(PORTFOLIO_FACTS.riskAdjustedClv24m),
                  },
                  {
                    label: 'Potential 24m CLV',
                    value: formatCurrencyPrecise(PORTFOLIO_FACTS.potentialClv24m),
                  },
                  {
                    label: 'Contribution value at risk',
                    value: formatCurrencyPrecise(PORTFOLIO_FACTS.contributionValueAtRisk),
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-lg border border-border bg-muted/40 p-3">
                    <p className="text-[11px] leading-tight text-muted-foreground">{item.label}</p>
                    <p className="tabular mt-1 text-sm font-semibold text-brand-navy">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-brand-navy">Margin assumptions</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground text-pretty">
                  Value at risk is always contribution value, never revenue. Margin differs by
                  market because the growth market absorbs higher fulfilment and market-entry cost.
                </p>
                <ul className="mt-2 space-y-1 text-sm">
                  {MARKETS.map((market) => (
                    <li key={market.code} className="flex items-center justify-between gap-2">
                      <span className="text-muted-foreground">
                        {market.flag} {market.name} — {market.role.toLowerCase()}
                      </span>
                      <span className="tabular font-medium">
                        {formatFraction(market.contributionMargin, 0)}
                      </span>
                    </li>
                  ))}
                  <li className="flex items-center justify-between gap-2 border-t border-border pt-1">
                    <span className="text-muted-foreground">
                      Blended effective rate across the portfolio mix
                    </span>
                    <span className="tabular font-semibold text-brand-navy">
                      {formatFraction(BLENDED_CONTRIBUTION_MARGIN, 2)}
                    </span>
                  </li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Segmentation + churn */}
        <section aria-labelledby="models-heading" className="grid gap-4 lg:grid-cols-2">
          <h2 id="models-heading" className="sr-only">
            Models
          </h2>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Layers className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
                K-means customer segmentation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p className="text-pretty">
                K-means groups customers by finding five centre points in a space of behavioural
                features — purchase frequency, basket value, category spread, engagement, returns,
                promotional dependence — and assigning each customer to the nearest one. It repeats
                until the assignments stop moving.
              </p>
              <p className="text-pretty">
                It is unsupervised: nobody told it what a segment should look like, so the groups it
                finds are patterns in the data, not categories a marketer defined. The names
                (&ldquo;Premium Design Advocates&rdquo;) are human labels applied afterwards to
                describe what each cluster turned out to contain.
              </p>
              <p className="text-pretty">
                <span className="font-medium text-foreground">
                  Silhouette score: {MODEL_DIAGNOSTICS.silhouette.toFixed(3)}.
                </span>{' '}
                This measures how much closer each customer is to their own cluster than to the next
                nearest. At 0.254 the clusters overlap substantially — a great many customers sit
                near a boundary and could reasonably belong to either side.
              </p>
              <p className="rounded-lg bg-brand-gold/10 p-3 text-xs text-[#7A570F] text-pretty">
                That is why the segmentation page carries a warning: these are descriptive summaries
                of groups, not eligibility rules for individuals. Using a fuzzy group average as a
                hard individual rule is both commercially wrong and a fairness risk.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Binary className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
                Logistic-regression churn prediction
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
              <p className="text-pretty">
                Logistic regression estimates the probability of a yes/no outcome — here, whether a
                customer lapses within 90 days. Each input feature gets a coefficient, and the
                weighted sum is squashed into a probability between 0 and 1.
              </p>
              <p className="text-pretty">
                It was chosen over a more powerful model deliberately. The coefficients are directly
                readable, which is what makes the “why this score” panel in the Retention Workbench
                possible: a manager can see that 43 days of inactivity pushed risk up by a specific
                amount, and argue with it.
              </p>
              <p className="text-pretty">
                <span className="font-medium text-foreground">
                  Base churn rate: {formatFraction(MODEL_DIAGNOSTICS.baseChurnRate)}.
                </span>{' '}
                Roughly {formatNumber(matrix.actualPositives)} of{' '}
                {formatNumber(MODEL_DIAGNOSTICS.populationSize)} customers lapse in a 90-day window.
                That imbalance is why accuracy is a misleading headline metric — a model predicting
                &ldquo;nobody churns&rdquo; would score{' '}
                {formatFraction(1 - MODEL_DIAGNOSTICS.baseChurnRate, 1)} accuracy and be useless.
              </p>
            </CardContent>
          </Card>
        </section>

        {/* Metrics */}
        <section aria-labelledby="metrics-heading">
          <SectionHeading
            id="metrics-heading"
            title="Model results and what each metric means"
            description="Every diagnostic reported in the platform, in plain language, with what it does not tell you."
          />

          <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
            <Card>
              <CardContent className="p-0">
                <Table aria-label="Model metrics glossary">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Metric</TableHead>
                      <TableHead className="text-right">Value</TableHead>
                      <TableHead>What it means</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {METRIC_GLOSSARY.map((metric) => (
                      <TableRow key={metric.term}>
                        <TableCell className="align-top font-medium text-brand-navy">
                          {metric.term}
                        </TableCell>
                        <TableCell className="tabular align-top text-right font-semibold">
                          {metric.value}
                        </TableCell>
                        <TableCell className="max-w-[420px] align-top">
                          <p className="text-xs leading-relaxed text-foreground/85 text-pretty">
                            {metric.plain}
                          </p>
                          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground text-pretty">
                            <span className="font-medium">Caution: </span>
                            {metric.caution}
                          </p>
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell className="align-top font-medium text-brand-navy">
                        Accuracy
                      </TableCell>
                      <TableCell className="tabular align-top text-right font-semibold">
                        {formatFraction(MODEL_DIAGNOSTICS.accuracy)}
                      </TableCell>
                      <TableCell className="max-w-[420px] align-top">
                        <p className="text-xs leading-relaxed text-foreground/85 text-pretty">
                          The share of all predictions that were correct, in either direction.
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground text-pretty">
                          <span className="font-medium">Caution: </span>
                          The least useful metric on this page. With only{' '}
                          {formatFraction(MODEL_DIAGNOSTICS.baseChurnRate)} of customers churning, a
                          model that predicted &ldquo;nobody churns&rdquo; would score{' '}
                          {formatFraction(1 - MODEL_DIAGNOSTICS.baseChurnRate, 1)}. It is reported
                          for completeness, not for decisions.
                        </p>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <GainsChart />

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle>Implied confusion matrix</CardTitle>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Reconstructed from the reported precision, recall and base rate across{' '}
                    {formatNumber(MODEL_DIAGNOSTICS.populationSize)} customers.
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      {
                        label: 'True positives',
                        value: matrix.truePositives,
                        note: 'Flagged and did churn',
                        tone: 'success',
                      },
                      {
                        label: 'False positives',
                        value: matrix.falsePositives,
                        note: 'Flagged but stayed',
                        tone: 'warning',
                      },
                      {
                        label: 'False negatives',
                        value: matrix.falseNegatives,
                        note: 'Missed churners',
                        tone: 'risk',
                      },
                      {
                        label: 'True negatives',
                        value: matrix.trueNegatives,
                        note: 'Correctly left alone',
                        tone: 'default',
                      },
                    ].map((cell) => (
                      <div key={cell.label} className="rounded-lg border border-border p-3">
                        <p className="text-[11px] text-muted-foreground">{cell.label}</p>
                        <p
                          className={`tabular mt-1 text-lg font-semibold leading-none ${
                            cell.tone === 'success'
                              ? 'text-brand-success'
                              : cell.tone === 'risk'
                                ? 'text-brand-risk'
                                : cell.tone === 'warning'
                                  ? 'text-brand-gold'
                                  : 'text-brand-navy'
                          }`}
                        >
                          {formatNumber(cell.value)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">{cell.note}</p>
                      </div>
                    ))}
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-muted-foreground text-pretty">
                    Cell counts are whole customers, so accuracy recomputed from them (
                    {formatFraction(matrix.impliedAccuracy)}) differs from the reported{' '}
                    {formatFraction(MODEL_DIAGNOSTICS.accuracy)} by a few hundredths of a percentage
                    point. That gap is rounding, and it is shown rather than hidden.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Formulas */}
        <section aria-labelledby="formulas-heading">
          <SectionHeading
            id="formulas-heading"
            title="Formulas"
            description="Every calculation used across the platform, stated explicitly."
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
                  Customer lifetime value and value at risk
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="scroll-x">
                  <pre className="inline-block rounded-md bg-brand-navy px-4 py-3 font-mono text-xs leading-relaxed text-white">
                    {`potentialClv     = Σ (basket × frequency ÷ 12) ÷ (1 + r)^m
                   for m = 1…${CLV_HORIZON_MONTHS},  r = ${MONTHLY_DISCOUNT_RATE}

riskAdjustedClv  = potentialClv × (1 − churnProbability)

valueAtRisk      = (potentialClv − riskAdjustedClv) × margin`}
                  </pre>
                </div>
                <ul className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                  <li className="text-pretty">
                    <span className="font-medium text-foreground">Potential CLV</span> is what a
                    customer is worth if retained for the full {CLV_HORIZON_MONTHS} months, with
                    future contribution discounted at {formatFraction(MONTHLY_DISCOUNT_RATE, 1)} a
                    month (~6% a year) because money later is worth less than money now.
                  </li>
                  <li className="text-pretty">
                    <span className="font-medium text-foreground">Risk-adjusted CLV</span> applies
                    the churn probability. This is the figure reported as “24-month CLV” everywhere
                    in the platform — the expectation, not the ceiling.
                  </li>
                  <li className="text-pretty">
                    <span className="font-medium text-foreground">Value at risk</span> converts the
                    gap between them into contribution margin. It answers “how much profit walks out
                    of the door if this customer leaves?” — which is the only version of the
                    question a budget can be set against.
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
                  Experiments and prioritisation
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="scroll-x">
                  <pre className="inline-block rounded-md bg-brand-navy px-4 py-3 font-mono text-xs leading-relaxed text-white">
                    {`incrementalRomi = (incrementalGrossMargin − cost) ÷ cost

priorityScore   = 0.30 × businessImpact
                + 0.20 × growthAlignment
                + 0.15 × dataReadiness
                + 0.15 × feasibility
                + 0.10 × learningSpeed
                + 0.10 × ethicalSafety`}
                  </pre>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-brand-navy">Experiment holdouts</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground text-pretty">
                    A holdout is a group of customers deliberately left untreated so their outcome
                    can be compared with the treated group. Without one, a retention campaign always
                    looks successful — the customers who received it were selected for being worth
                    keeping, and many would have stayed regardless. The holdout is what separates
                    the effect of the campaign from what would have happened anyway.
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
                    Roughly one in ten customers in the retention queue is reserved as a control, and
                    the decision engine blocks any attempt to treat them.
                  </p>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-brand-navy">Initiative priority</h3>
                  <ul className="mt-1 space-y-1 text-sm">
                    {PORTFOLIO_CRITERIA.map((criterion) => (
                      <li key={criterion.id} className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">{criterion.label}</span>
                        <Badge variant="secondary" className="tabular shrink-0">
                          {formatPercent(criterion.defaultWeight * 100, 0)}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Limitations */}
        <section aria-labelledby="limitations-heading">
          <SectionHeading
            id="limitations-heading"
            title="Limitations"
            description="The six things that most often go wrong when a platform like this is taken at face value."
          />

          <div className="grid gap-3 lg:grid-cols-2">
            {[
              {
                title: 'Synthetic data cannot estimate real business performance',
                body: 'Every figure here comes from a generated dataset with structure that was chosen rather than observed. A strong result on synthetic data is evidence that the method works, not that the business would see those numbers.',
              },
              {
                title: 'Prediction does not prove causality',
                body: 'The churn model finds patterns that precede lapsing. It does not establish that any of them cause it. Long inactivity predicts churn, but sending a customer an email does not address whatever made them inactive. Only a controlled experiment can establish that an action changes an outcome.',
              },
              {
                title: 'Churn risk does not automatically justify intervention',
                body: 'A customer at 90% risk who is worth €12 in contribution is a worse use of budget than one at 25% risk worth €480. This is why the retention queue ranks on contribution value at risk, and why “no marketing action” is treated as a legitimate outcome rather than a failure.',
              },
              {
                title: 'CLV is highly sensitive to its assumptions',
                body: `A 24-month horizon, a ${formatFraction(MONTHLY_DISCOUNT_RATE, 1)} monthly discount rate and market margins of ${MARKETS.map((m) => formatFraction(m.contributionMargin, 0)).join(' and ')} are all judgement calls. Shift the margin assumption by five percentage points and every value-at-risk figure in the platform moves materially. Treat CLV as a ranking device, not a precise valuation.`,
              },
              {
                title: 'Customer treatment must be validated with controlled experiments',
                body: 'Every uplift assumption behind the “expected incremental value” column is a planning estimate seeded from the experiment programme, not a measured effect. Until a holdout test confirms it, it is a hypothesis with a number attached.',
              },
              {
                title: 'Models must be monitored for drift, fairness and behaviour change',
                body: 'Customer behaviour shifts — particularly in a young growth market like the UAE — and a model degrades quietly while continuing to produce confident-looking scores. Scheduled retraining, per-market performance tracking, population stability monitoring and fairness slice analysis are all needed, and several of them are still open items on the release gates.',
              },
            ].map((item) => (
              <Card key={item.title}>
                <CardContent className="p-4">
                  <h3 className="flex items-start gap-2 text-sm font-semibold text-brand-navy">
                    <TriangleAlert
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold"
                      aria-hidden="true"
                    />
                    <span className="text-pretty">{item.title}</span>
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
                    {item.body}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <p className="text-sm text-muted-foreground">
          The controls that address these limitations are tracked in the{' '}
          <Link
            href="/governance"
            className="font-medium text-brand-blue underline-offset-2 hover:underline"
          >
            risk register and release gates
          </Link>
          .
        </p>

        <SyntheticNotice />
      </PageBody>
    </>
  );
}
