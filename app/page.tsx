import type { Metadata } from 'next';

import { PageBody, PageHeader, SectionHeading } from '@/components/layout/page-header';
import { KpiGrid } from '@/components/dashboard/kpi-card';
import { ManagementBriefPanel } from '@/components/dashboard/management-brief';
import { AlertPanel } from '@/components/dashboard/alert-panel';
import { CapacityIndicator } from '@/components/dashboard/capacity-indicator';
import {
  ClvBySegmentChart,
  MarketCompositionChart,
  RiskValueBubbleChart,
  SegmentDistributionChart,
  ValueAtRiskChart,
} from '@/components/charts/segment-charts';
import { ClvChurnTrendChart, JourneyFunnel } from '@/components/charts/trend-charts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SyntheticNotice } from '@/components/shared/synthetic-badge';
import { InfoTip } from '@/components/shared/info-tip';
import {
  buildFunnel,
  buildKpis,
  buildSegmentRows,
  buildTrend,
  getCockpitMetrics,
} from '@/lib/analytics/cockpit';
import { buildManagementBrief, DASHBOARD_ALERTS } from '@/data/alerts';
import { parseFilters, periodLabel, type SearchParams } from '@/lib/filters';
import { SEGMENT_BY_ID } from '@/data/segments';

export const metadata: Metadata = {
  title: 'Executive Growth & Value Cockpit',
  description:
    'Portfolio customer value, churn exposure, market comparison and the AI management brief for CasaVida.',
};

export default async function CockpitPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const filters = parseFilters(await searchParams);

  const metrics = getCockpitMetrics(filters.country);
  const kpis = buildKpis(metrics);
  const allRows = buildSegmentRows(filters.country);
  const rows =
    filters.segment === 'ALL'
      ? allRows
      : allRows.filter((row) => row.segmentId === filters.segment);
  const trend = buildTrend(metrics);
  const funnel = buildFunnel(filters.country);
  const brief = buildManagementBrief(filters.country);

  const segmentName =
    filters.segment === 'ALL' ? null : SEGMENT_BY_ID[filters.segment].name;

  return (
    <>
      <PageHeader
        title="Executive Growth & Value Cockpit"
        description="Where customer value sits, where it is exposed, and what needs a decision this cycle. AI recommends and explains here; every action it proposes is approved by a named person."
      />

      <PageBody className="space-y-8">
        {/* Scope summary */}
        <p className="text-sm text-muted-foreground">
          Showing <span className="font-medium text-brand-navy">{metrics.scopeLabel}</span>
          {segmentName && (
            <>
              {' · '}
              <span className="font-medium text-brand-navy">{segmentName}</span>
            </>
          )}
          {' · '}
          <span className="font-medium text-brand-navy">{periodLabel(filters.period)}</span> to 30
          June 2026.
          {filters.segment !== 'ALL' && (
            <span className="ml-1">
              KPI cards report the whole market; charts below are filtered to the selected segment.
            </span>
          )}
        </p>

        {/* KPIs */}
        <section aria-labelledby="kpi-heading">
          <SectionHeading
            id="kpi-heading"
            title="Portfolio indicators"
            description="Scale, value, risk and model health. Model diagnostics are marked — they describe how well the model works, not how well the business is doing."
          />
          <KpiGrid kpis={kpis} />
        </section>

        {/* Brief + alerts */}
        <section aria-labelledby="brief-heading" className="grid gap-4 xl:grid-cols-[1.15fr_1fr]">
          <h2 id="brief-heading" className="sr-only">
            Management brief and operational alerts
          </h2>
          <ManagementBriefPanel brief={brief} />
          <div className="space-y-4">
            <AlertPanel alerts={DASHBOARD_ALERTS} />
            <CapacityIndicator />
          </div>
        </section>

        {/* Value and risk distribution */}
        <section aria-labelledby="distribution-heading">
          <SectionHeading
            id="distribution-heading"
            title="Where value and risk sit"
            description="Customers, value and exposure are each concentrated in different segments. Reading only one of these charts leads to the wrong decision."
          />
          <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            <SegmentDistributionChart rows={rows} />
            <ClvBySegmentChart rows={rows} />
            <ValueAtRiskChart rows={rows} />
          </div>
        </section>

        {/* Risk vs value + market */}
        <section aria-labelledby="market-heading">
          <SectionHeading
            id="market-heading"
            title="Risk against value, and market composition"
            description="Spain is the established market and the UAE the growth market. Segment behaviour differs sharply between them."
          />
          <div className="grid gap-4 lg:grid-cols-2">
            <RiskValueBubbleChart rows={rows} />
            <MarketCompositionChart rows={rows} />
          </div>
        </section>

        {/* Trend + funnel */}
        <section aria-labelledby="trend-heading">
          <SectionHeading
            id="trend-heading"
            title="Trend and customer journey"
            description="Twelve months of value and churn, and where customers are lost between stages."
          />
          <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <ClvChurnTrendChart data={trend} />

            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-1.5">
                  <CardTitle>Customer journey funnel</CardTitle>
                  <InfoTip
                    label="the journey funnel"
                    content="Stage-to-stage conversion across the customer lifecycle. The first-purchase stage is the active customer base every other figure on this page is calculated on."
                  />
                </div>
              </CardHeader>
              <CardContent>
                <JourneyFunnel stages={funnel} />
              </CardContent>
            </Card>
          </div>
        </section>

        <SyntheticNotice />
      </PageBody>
    </>
  );
}
