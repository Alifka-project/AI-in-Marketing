import type { Metadata } from 'next';
import { ArrowDownWideNarrow, Ban, ShieldQuestion, UserCheck } from 'lucide-react';

import { PageBody, PageHeader, SectionHeading } from '@/components/layout/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';
import { SyntheticNotice } from '@/components/shared/synthetic-badge';
import { InfoTip } from '@/components/shared/info-tip';
import { QUEUE_SUMMARY, RETENTION_QUEUE } from '@/data/customers';
import { MIN_EXPECTED_VALUE, CONTACT_CAP_30_DAYS } from '@/lib/analytics/next-best-action';
import { formatCurrency, formatNumber } from '@/lib/format';
import { parseFilters, type SearchParams } from '@/lib/filters';
import { RetentionClient } from './retention-client';

export const metadata: Metadata = {
  title: 'High-Value Retention Workbench',
  description:
    'A value-ranked retention queue with governed next-best actions, consent and contact-cap suppression, and mandatory human approval.',
};

export default async function RetentionPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const filters = parseFilters(await searchParams);

  const customers = RETENTION_QUEUE.filter((customer) => {
    if (filters.country !== 'ALL' && customer.country !== filters.country) return false;
    if (filters.segment !== 'ALL' && customer.segmentId !== filters.segment) return false;
    return true;
  });

  const scopedValueAtRisk = customers.reduce((sum, customer) => sum + customer.valueAtRisk, 0);
  const scopedExpected = customers.reduce(
    (sum, customer) => sum + customer.recommendation.expectedIncrementalValue,
    0,
  );

  const summaryCards = [
    {
      label: 'Customers in queue',
      value: formatNumber(customers.length),
      detail: `${QUEUE_SUMMARY.total} in the full working set`,
      tone: 'default' as const,
    },
    {
      label: 'Contribution at risk',
      value: formatCurrency(scopedValueAtRisk),
      detail: 'Margin exposed across the queue',
      tone: 'risk' as const,
    },
    {
      label: 'Awaiting approval',
      value: formatNumber(customers.filter((c) => c.recommendation.requiresHumanApproval).length),
      detail: 'Each needs a named human decision',
      tone: 'default' as const,
    },
    {
      label: 'Expected incremental value',
      value: formatCurrency(scopedExpected),
      detail: 'Planning estimate, not a measured effect',
      tone: 'success' as const,
    },
    {
      label: 'Suppressed by policy',
      value: formatNumber(
        customers.filter((c) => c.recommendation.action === 'suppressed-consent-or-cap').length,
      ),
      detail: 'Consent, contact cap or holdout',
      tone: 'default' as const,
    },
    {
      label: 'Held as control',
      value: formatNumber(customers.filter((c) => c.holdout).length),
      detail: 'Untreated, protecting the read-out',
      tone: 'default' as const,
    },
  ];

  return (
    <>
      <PageHeader
        title="High-Value Retention Workbench"
        description="The retention queue, ranked by contribution value at risk. Every recommendation is explainable, every override is justified and logged, and nothing reaches a customer without a named person approving it."
      />

      <PageBody className="space-y-8">
        {/* Summary strip */}
        <section aria-label="Queue summary">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
            {summaryCards.map((card) => (
              <Card key={card.label}>
                <CardContent className="p-4">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    {card.label}
                  </p>
                  <p
                    className={`tabular mt-1.5 text-xl font-semibold leading-none ${
                      card.tone === 'risk'
                        ? 'text-brand-risk'
                        : card.tone === 'success'
                          ? 'text-brand-success'
                          : 'text-brand-navy'
                    }`}
                  >
                    {card.value}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
                    {card.detail}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Policy explainer */}
        <section aria-labelledby="policy-heading" className="grid gap-4 lg:grid-cols-3">
          <h2 id="policy-heading" className="sr-only">
            Decision policy
          </h2>

          <Alert variant="info">
            <ArrowDownWideNarrow aria-hidden="true" />
            <AlertTitle>Ranked by value at risk, not churn probability</AlertTitle>
            <AlertDescription>
              A customer who is 90% likely to leave but worth €12 in contribution is a worse use of
              budget than one who is 25% likely to leave and worth €480. Sorting on probability
              alone floods the queue with the cheapest customers to lose. The ranking rule is
              enforced in code and covered by a unit test.
            </AlertDescription>
          </Alert>

          <Alert variant="warning">
            <Ban aria-hidden="true" />
            <AlertTitle>Suppression happens before recommendation</AlertTitle>
            <AlertDescription>
              Consent state and the {CONTACT_CAP_30_DAYS}-contact rolling cap are evaluated inside
              the decision engine, not filtered out afterwards. Below{' '}
              {formatCurrency(MIN_EXPECTED_VALUE)} of expected contribution the recommendation
              becomes “no marketing action” — a saving, not a failure. Service recovery is exempt
              from the marketing cap but never from consent withdrawal.
            </AlertDescription>
          </Alert>

          <Alert>
            <ShieldQuestion aria-hidden="true" />
            <AlertTitle>Holdout customers are protected</AlertTitle>
            <AlertDescription>
              Around one in ten customers is reserved as an untreated control. Treating them would
              destroy the experiment read-out and quietly create a feedback loop where the model
              only ever sees customers it already chose. Actions on holdout customers are blocked at
              the engine level and cannot be overridden from this screen.
            </AlertDescription>
          </Alert>
        </section>

        {/* Queue */}
        <section aria-labelledby="queue-heading">
          <SectionHeading
            id="queue-heading"
            title="Retention queue"
            description="Search, filter, sort and page through the queue. Open any customer to see why they were scored, what is recommended, and to record a decision."
            actions={
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Human approval required
                <InfoTip
                  label="human approval"
                  content="This platform never contacts a customer. Approving a recommendation records the decision and hands the action to the campaign system, where delivery actually happens."
                />
              </span>
            }
          />
          <RetentionClient customers={customers} />
        </section>

        <SyntheticNotice>
          This queue is a 48-customer working set drawn from the synthetic 5,000-customer base — the
          records a retention manager would work through in a period, not the whole base. It
          deliberately over-samples high value at risk, so portfolio-level statistics must be read
          from the segment aggregates rather than from this table. Decisions recorded here are
          stored in your browser only.
        </SyntheticNotice>
      </PageBody>
    </>
  );
}
