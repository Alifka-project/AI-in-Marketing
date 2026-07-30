'use client';

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';

import type { CountryFilter, Segment } from '@/types';
import type { SegmentChartRow } from '@/lib/analytics/cockpit';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SectionHeading } from '@/components/layout/page-header';
import { PostureBadge } from '@/components/shared/posture-badge';
import { SegmentTable } from '@/components/tables/segment-table';
import { SegmentProfileDrawer } from '@/components/dashboard/segment-profile-drawer';
import {
  MarketCompositionChart,
  RiskValueBubbleChart,
  SegmentDistributionChart,
} from '@/components/charts/segment-charts';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/format';

/**
 * Interactive part of the segmentation page.
 *
 * Data arrives fully computed from the server component; this layer only owns
 * selection, search and sort state.
 */
export function SegmentsClient({
  segments,
  rows,
  scope,
}: {
  segments: Segment[];
  rows: SegmentChartRow[];
  scope: CountryFilter;
}) {
  const [selected, setSelected] = useState<Segment | null>(null);
  const [open, setOpen] = useState(false);

  const select = (segment: Segment) => {
    setSelected(segment);
    setOpen(true);
  };

  return (
    <>
      {/* Segment cards */}
      <section aria-labelledby="cards-heading">
        <SectionHeading
          id="cards-heading"
          title="The five behavioural segments"
          description="Each card carries the strategic posture the segment was assigned: Protect, Grow, Rescue, Nurture or Limit."
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
          {segments.map((segment) => (
            <Card key={segment.id} className="flex flex-col">
              <div
                className="h-1 w-full rounded-t-xl"
                style={{ backgroundColor: segment.colour }}
                aria-hidden="true"
              />
              <CardContent className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold leading-tight text-brand-navy text-pretty">
                    {segment.name}
                  </h3>
                  <PostureBadge posture={segment.posture} className="shrink-0" />
                </div>

                <p className="tabular mt-3 text-2xl font-semibold leading-none text-brand-navy">
                  {formatNumber(segment.customers)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  customers · {formatPercent(segment.portfolioShare)} of base
                </p>

                <dl className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs">
                  {[
                    { label: 'Avg 24m CLV', value: formatCurrency(segment.averageClv24m) },
                    { label: 'Avg basket', value: formatCurrency(segment.averageBasket) },
                    { label: 'Churn risk', value: formatPercent(segment.predictedChurnRisk) },
                    { label: 'NPS', value: segment.nps.toFixed(1) },
                    { label: 'UAE share', value: formatPercent(segment.uaeShare) },
                  ].map((item) => (
                    <div key={item.label} className="flex justify-between gap-2">
                      <dt className="text-muted-foreground">{item.label}</dt>
                      <dd className="tabular font-medium text-foreground">{item.value}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-2 border-t border-border pt-1.5">
                    <dt className="text-muted-foreground">Value at risk</dt>
                    <dd className="tabular font-semibold text-brand-risk">
                      {formatCurrency(segment.valueAtRisk)}
                    </dd>
                  </div>
                </dl>

                <p className="mt-3 text-xs leading-relaxed text-muted-foreground text-pretty">
                  {segment.strategicAction}
                </p>

                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => select(segment)}
                >
                  Full profile
                  <ArrowRight aria-hidden="true" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Charts */}
      <section aria-labelledby="charts-heading">
        <SectionHeading
          id="charts-heading"
          title="How the segments compare"
          description="Segment size, market split, and the trade-off between value per customer and churn risk."
        />
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          <SegmentDistributionChart rows={rows} />
          <RiskValueBubbleChart
            rows={rows}
            title="Value against risk"
            description="Bubble size is contribution value at risk. The two matter independently."
          />
          <MarketCompositionChart rows={rows} />
        </div>
      </section>

      {/* Table */}
      <section aria-labelledby="table-heading">
        <SectionHeading
          id="table-heading"
          title="Segment detail"
          description="Search, sort and export. Figures follow the market filter at the top of the page."
        />
        <SegmentTable segments={segments} scope={scope} onSelect={select} />
      </section>

      <SegmentProfileDrawer segment={selected} open={open} onOpenChange={setOpen} />
    </>
  );
}
