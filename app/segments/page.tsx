import type { Metadata } from 'next';
import { CircleAlert, Compass } from 'lucide-react';

import { PageBody, PageHeader } from '@/components/layout/page-header';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SyntheticNotice } from '@/components/shared/synthetic-badge';
import { SEGMENTS } from '@/data/segments';
import { buildSegmentRows } from '@/lib/analytics/cockpit';
import { MODEL_DIAGNOSTICS } from '@/lib/analytics/model';
import { parseFilters, type SearchParams } from '@/lib/filters';
import { SegmentsClient } from './segments-client';

export const metadata: Metadata = {
  title: 'Customer Segmentation',
  description:
    'Five behavioural customer segments across Spain and the UAE, with profiles, value, churn risk and recommended strategic posture.',
};

export default async function SegmentsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const filters = parseFilters(await searchParams);

  const allRows = buildSegmentRows(filters.country);
  const segments =
    filters.segment === 'ALL' ? SEGMENTS : SEGMENTS.filter((s) => s.id === filters.segment);
  const rows =
    filters.segment === 'ALL'
      ? allRows
      : allRows.filter((row) => row.segmentId === filters.segment);

  return (
    <>
      <PageHeader
        title="Customer Segmentation"
        description="Five behavioural segments produced by k-means clustering over the synthetic customer base. Each has a strategic posture, a value profile and a market split between Spain and the UAE."
      />

      <PageBody className="space-y-8">
        {/* How to read this */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Compass className="h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
                How to use this segmentation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
              <p>
                Segments are a <span className="font-medium text-foreground">planning language</span>
                . They tell you where value and risk concentrate, which strategies are plausible for
                a group, and how the Spanish and UAE businesses differ in character.
              </p>
              <p>
                They are <span className="font-medium text-foreground">not</span> a targeting
                mechanism on their own. Individual treatment decisions are made in the Retention
                Workbench, where they combine the segment with that customer’s own value at risk,
                churn reason, consent state and contact history.
              </p>
              <p>
                Use them to answer “where should we invest, and what kind of strategy fits?” — not
                “what should this specific person receive?”
              </p>
            </CardContent>
          </Card>

          <Alert variant="warning">
            <CircleAlert aria-hidden="true" />
            <AlertTitle>These clusters are descriptive, not eligibility rules</AlertTitle>
            <AlertDescription className="space-y-2">
              <p>
                The segmentation scores a silhouette of{' '}
                <span className="font-semibold tabular">
                  {MODEL_DIAGNOSTICS.silhouette.toFixed(3)}
                </span>
                . On a scale where 1.0 means perfectly separated groups and 0 means no real
                structure, that is weak: the clusters overlap substantially and many customers sit
                near a boundary.
              </p>
              <p>
                So a segment label is a useful summary of a group, and a poor description of any
                individual in it. Never use segment membership alone to grant or deny a customer an
                offer, a price, a benefit or a service level. Doing so would apply a fuzzy group
                average as a hard individual rule — which is both commercially wrong and a fairness
                risk.
              </p>
            </AlertDescription>
          </Alert>
        </div>

        <SegmentsClient segments={segments} rows={rows} scope={filters.country} />

        <SyntheticNotice>
          Segment sizes, values and churn rates come from a deterministic synthetic dataset of 5,000
          customers. They demonstrate the method, not CasaVida’s real customer base.
        </SyntheticNotice>
      </PageBody>
    </>
  );
}
