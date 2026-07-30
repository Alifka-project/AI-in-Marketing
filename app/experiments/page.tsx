import type { Metadata } from 'next';
import { Calculator, Split } from 'lucide-react';

import { PageBody, PageHeader } from '@/components/layout/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SyntheticNotice } from '@/components/shared/synthetic-badge';
import { EXPERIMENTS } from '@/data/experiments';
import {
  MIN_DECISION_SAMPLE,
  SCALE_ROMI_THRESHOLD,
} from '@/lib/analytics/experiments';
import { parseFilters, type SearchParams } from '@/lib/filters';
import { ExperimentsClient } from './experiments-client';

export const metadata: Metadata = {
  title: 'Experiment & Outcome Centre',
  description:
    'Controlled experiments with untreated holdouts, guardrail monitoring, incremental ROMI and a scale / revise / stop decision workflow.',
};

export default async function ExperimentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const filters = parseFilters(await searchParams);

  const experiments = EXPERIMENTS.filter((experiment) => {
    if (filters.country !== 'ALL' && experiment.country !== 'ALL' && experiment.country !== filters.country) {
      return false;
    }
    if (
      filters.segment !== 'ALL' &&
      experiment.segmentId !== 'multi-segment' &&
      experiment.segmentId !== filters.segment
    ) {
      return false;
    }
    return true;
  });

  return (
    <>
      <PageHeader
        title="Experiment & Outcome Centre"
        description="Every treatment assumption in this platform is a hypothesis until a controlled test settles it. This is where uplift estimates become measured effects — or get discarded."
      />

      <PageBody className="space-y-8">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
                How results are judged
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="scroll-x">
                <code className="inline-block whitespace-nowrap rounded-md bg-brand-navy px-4 py-2.5 font-mono text-xs text-white sm:text-sm">
                  Incremental ROMI = (incremental gross margin − campaign and service cost) ÷
                  campaign and service cost
                </code>
              </div>

              <ol className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                <li className="flex gap-2">
                  <span className="font-semibold text-brand-navy">1.</span>
                  <span>
                    A breached guardrail stops the experiment outright, however good the primary KPI
                    looks. Safety overrides performance, not the other way round.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-brand-navy">2.</span>
                  <span>
                    Fewer than {MIN_DECISION_SAMPLE} treated customers means revise, never scale —
                    the read is not reliable enough to act on.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-brand-navy">3.</span>
                  <span>
                    A confidence interval spanning zero means the effect is unproven, regardless of
                    how attractive the point estimate is.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-brand-navy">4.</span>
                  <span>
                    A real effect below {SCALE_ROMI_THRESHOLD.toFixed(2)} ROMI gets revised: reduce
                    cost or sharpen targeting, then re-test.
                  </span>
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-brand-navy">5.</span>
                  <span>
                    Only a clean, significant, sufficiently profitable result scales — and even then
                    a guardrail on watch means scaling in stages.
                  </span>
                </li>
              </ol>
            </CardContent>
          </Card>

          <Alert variant="info">
            <Split aria-hidden="true" />
            <AlertTitle>Why the control group is the whole point</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                Retention campaigns almost always look successful, because the customers who receive
                them were selected for being worth keeping and many would have stayed anyway. Without
                an untreated control there is no way to separate the effect of the campaign from
                what would have happened regardless.
              </p>
              <p>
                Roughly one in ten customers in the retention queue is held back as an untreated
                control, and the engine blocks any attempt to treat them. That deliberate cost — some
                genuinely recoverable customers are left alone — is what buys the ability to know
                whether any of this works.
              </p>
              <p>
                Two of the experiments below demonstrate the discipline: one has a good ROMI but a
                confidence interval crossing zero, and one had positive performance yet was stopped
                on a safety guardrail.
              </p>
            </AlertDescription>
          </Alert>
        </div>

        <ExperimentsClient experiments={experiments} />

        <SyntheticNotice>
          All experiment results, confidence intervals, costs and ROMI figures on this page are
          fictional and generated for demonstration. They illustrate the decision logic and describe
          no real CasaVida campaign or commercial outcome. Decisions recorded here are stored in
          your browser only.
        </SyntheticNotice>
      </PageBody>
    </>
  );
}
