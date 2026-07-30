import type { Metadata } from 'next';
import { Calculator } from 'lucide-react';

import { PageBody, PageHeader } from '@/components/layout/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SyntheticNotice } from '@/components/shared/synthetic-badge';
import { INITIATIVES } from '@/data/initiatives';
import { PORTFOLIO_CRITERIA, WIP_LIMIT } from '@/lib/analytics/portfolio';
import { PortfolioClient } from './portfolio-client';

export const metadata: Metadata = {
  title: 'Initiative Portfolio & Capacity Gate',
  description:
    'Weighted prioritisation of CasaVida’s AI initiatives, with a hard work-in-progress limit, team capacity modelling and a decision audit trail.',
};

export default function PortfolioPage() {
  return (
    <>
      <PageHeader
        title="Initiative Portfolio & Capacity Gate"
        description="Eight AI initiatives, scored against six weighted criteria and constrained by a hard limit of three concurrent strategic programmes. The scarce resource is delivery capacity, not ideas."
        showFilters={false}
      />

      <PageBody className="space-y-8">
        {/* Formula */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Calculator className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
              How initiatives are scored
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="scroll-x">
              <code className="inline-block whitespace-nowrap rounded-md bg-brand-navy px-4 py-2.5 font-mono text-xs text-white sm:text-sm">
                Priority score = 0.30 × Business Impact + 0.20 × Growth Alignment + 0.15 × Data
                Readiness + 0.15 × Feasibility + 0.10 × Learning Speed + 0.10 × Ethical Safety
              </code>
            </div>

            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {PORTFOLIO_CRITERIA.map((criterion) => (
                <div key={criterion.id} className="rounded-lg border border-border bg-muted/40 p-3">
                  <dt className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-medium text-brand-navy">{criterion.label}</span>
                    <span className="tabular shrink-0 text-xs font-semibold text-brand-teal">
                      {(criterion.defaultWeight * 100).toFixed(0)}%
                    </span>
                  </dt>
                  <dd className="mt-1 text-xs leading-relaxed text-muted-foreground text-pretty">
                    {criterion.description}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
              Every criterion is scored 1–5 in a prioritisation workshop, and the weighting is
              adjustable below. Ethical safety carries only 10% of the weight, but it is the reason
              dynamic individual pricing was cancelled rather than deferred: a score of 1 out of 5
              there is not a scheduling problem, and no amount of business impact compensates for
              it.
            </p>

            <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
              The work-in-progress limit of {WIP_LIMIT} is separate from the scoring, and it is the
              constraint that actually decides what happens. A well-scored initiative with no free
              slot does not start — it waits.
            </p>
          </CardContent>
        </Card>

        <PortfolioClient initiatives={INITIATIVES} />

        <SyntheticNotice>
          Initiative scores, effort estimates, owners and team capacities are illustrative and
          created for this demonstration. Decisions recorded here are stored in your browser only.
        </SyntheticNotice>
      </PageBody>
    </>
  );
}
