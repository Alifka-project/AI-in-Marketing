'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';

import type { SegmentChartRow } from '@/lib/analytics/cockpit';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatNumber,
  formatPercent,
} from '@/lib/format';
import { AXIS_STYLE, CHART_COLOURS, ChartFrame, TooltipShell } from './chart-frame';
import type { ChartTooltipProps } from './types';

/* -------------------------------------------------------------------------- */
/* Customer distribution by segment                                           */
/* -------------------------------------------------------------------------- */

export function SegmentDistributionChart({ rows }: { rows: SegmentChartRow[] }) {
  const total = rows.reduce((sum, row) => sum + row.customers, 0);
  const largest = [...rows].sort((a, b) => b.customers - a.customers)[0];

  return (
    <ChartFrame
      title="Customer distribution by segment"
      description="Share of the active base held by each behavioural segment."
      summary={
        largest
          ? `${formatNumber(total)} customers across five segments. ${largest.name} is the largest at ${formatNumber(largest.customers)} customers (${((largest.customers / total) * 100).toFixed(1)}%).`
          : 'No customers match the current filters.'
      }
      height={280}
    >
      <PieChart>
        <Pie
          data={rows}
          dataKey="customers"
          nameKey="shortName"
          innerRadius="52%"
          outerRadius="80%"
          paddingAngle={2}
          strokeWidth={2}
          stroke="#FFFFFF"
          isAnimationActive={false}
        >
          {rows.map((row) => (
            <Cell key={row.segmentId} fill={row.colour} />
          ))}
        </Pie>
        <Tooltip
          content={({ active, payload }: ChartTooltipProps<SegmentChartRow>) => {
            if (!active || !payload?.length) return null;
            const row = payload[0]?.payload;
            if (!row) return null;
            return (
              <TooltipShell
                label={row.name}
                rows={[
                  { name: 'Customers', value: formatNumber(row.customers), colour: row.colour },
                  {
                    name: 'Share of base',
                    value: `${((row.customers / total) * 100).toFixed(2)}%`,
                  },
                  { name: 'Risk-adjusted CLV', value: formatCurrency(row.clv) },
                ]}
              />
            );
          }}
        />
        <Legend
          verticalAlign="bottom"
          height={48}
          iconType="circle"
          iconSize={8}
          formatter={(value) => <span className="text-xs text-muted-foreground">{value}</span>}
        />
      </PieChart>
    </ChartFrame>
  );
}

/* -------------------------------------------------------------------------- */
/* CLV by segment                                                             */
/* -------------------------------------------------------------------------- */

export function ClvBySegmentChart({ rows }: { rows: SegmentChartRow[] }) {
  const top = [...rows].sort((a, b) => b.clv - a.clv)[0];
  const totalClv = rows.reduce((sum, row) => sum + row.clv, 0);

  return (
    <ChartFrame
      title="Risk-adjusted CLV by segment"
      description="Total 24-month customer value held by each segment, after churn adjustment."
      summary={
        top
          ? `${top.name} holds the largest value pool at ${formatCurrency(top.clv)} — ${((top.clv / totalClv) * 100).toFixed(0)}% of portfolio value from ${((top.customers / rows.reduce((s, r) => s + r.customers, 0)) * 100).toFixed(0)}% of customers.`
          : 'No value to display for the current filters.'
      }
      height={280}
    >
      <BarChart data={rows} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLOURS.grid} vertical={false} />
        <XAxis dataKey="shortName" {...AXIS_STYLE} interval={0} angle={-18} textAnchor="end" height={58} />
        <YAxis {...AXIS_STYLE} tickFormatter={(value: number) => formatCurrencyCompact(value)} width={56} />
        <Tooltip
          cursor={{ fill: 'rgba(46,116,181,0.06)' }}
          content={({ active, payload }: ChartTooltipProps<SegmentChartRow>) => {
            if (!active || !payload?.length) return null;
            const row = payload[0]?.payload;
            if (!row) return null;
            return (
              <TooltipShell
                label={row.name}
                rows={[
                  { name: 'Total CLV', value: formatCurrency(row.clv), colour: row.colour },
                  { name: 'Average per customer', value: formatCurrency(row.averageClv) },
                  { name: 'Customers', value: formatNumber(row.customers) },
                ]}
              />
            );
          }}
        />
        <Bar dataKey="clv" radius={[4, 4, 0, 0]} isAnimationActive={false} name="Risk-adjusted CLV">
          {rows.map((row) => (
            <Cell key={row.segmentId} fill={row.colour} />
          ))}
        </Bar>
      </BarChart>
    </ChartFrame>
  );
}

/* -------------------------------------------------------------------------- */
/* Churn risk versus CLV                                                      */
/* -------------------------------------------------------------------------- */

export function RiskValueBubbleChart({
  rows,
  title = 'Churn risk versus customer value',
  description = 'Each bubble is a segment. Bubble size is contribution value at risk.',
}: {
  rows: SegmentChartRow[];
  title?: string;
  description?: string;
}) {
  const data = rows.map((row) => ({
    ...row,
    x: row.churnRisk,
    y: row.averageClv,
    z: Math.max(row.valueAtRisk, 1),
  }));

  const worst = [...rows].sort((a, b) => b.valueAtRisk - a.valueAtRisk)[0];

  return (
    <ChartFrame
      title={title}
      description={description}
      summary={
        worst
          ? `The segments that matter sit top-left (high value, low risk) and bottom-right (low value, high risk). ${worst.name} carries the largest exposure at ${formatCurrency(worst.valueAtRisk)} despite an average value of only ${formatCurrency(worst.averageClv)} per customer.`
          : 'No segments match the current filters.'
      }
      height={320}
    >
      <ScatterChart margin={{ top: 12, right: 16, left: 4, bottom: 24 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLOURS.grid} />
        <XAxis
          type="number"
          dataKey="x"
          name="Predicted churn risk"
          {...AXIS_STYLE}
          tickFormatter={(value: number) => `${value.toFixed(0)}%`}
          label={{
            value: 'Predicted churn risk',
            position: 'insideBottom',
            offset: -14,
            style: { fill: CHART_COLOURS.axis, fontSize: 11 },
          }}
        />
        <YAxis
          type="number"
          dataKey="y"
          name="Average 24-month CLV"
          {...AXIS_STYLE}
          width={60}
          tickFormatter={(value: number) => formatCurrencyCompact(value)}
        />
        <ZAxis type="number" dataKey="z" range={[220, 1600]} name="Value at risk" />
        <Tooltip
          cursor={{ strokeDasharray: '3 3' }}
          content={({ active, payload }: ChartTooltipProps<(typeof data)[number]>) => {
            if (!active || !payload?.length) return null;
            const row = payload[0]?.payload;
            if (!row) return null;
            return (
              <TooltipShell
                label={row.name}
                rows={[
                  { name: 'Churn risk', value: formatPercent(row.churnRisk), colour: row.colour },
                  { name: 'Average CLV', value: formatCurrency(row.averageClv) },
                  { name: 'Value at risk', value: formatCurrency(row.valueAtRisk) },
                  { name: 'Customers', value: formatNumber(row.customers) },
                ]}
              />
            );
          }}
        />
        <Scatter data={data} isAnimationActive={false} name="Segments">
          {data.map((row) => (
            <Cell key={row.segmentId} fill={row.colour} fillOpacity={0.72} stroke={row.colour} />
          ))}
        </Scatter>
      </ScatterChart>
    </ChartFrame>
  );
}

/* -------------------------------------------------------------------------- */
/* Spain versus UAE composition                                               */
/* -------------------------------------------------------------------------- */

export function MarketCompositionChart({ rows }: { rows: SegmentChartRow[] }) {
  const spain = rows.reduce((sum, row) => sum + row.spainCustomers, 0);
  const uae = rows.reduce((sum, row) => sum + row.uaeCustomers, 0);
  const mostUae = [...rows].sort(
    (a, b) =>
      b.uaeCustomers / Math.max(b.uaeCustomers + b.spainCustomers, 1) -
      a.uaeCustomers / Math.max(a.uaeCustomers + a.spainCustomers, 1),
  )[0];

  return (
    <ChartFrame
      title="Spain versus UAE segment composition"
      description="How each segment splits between the established and growth markets."
      summary={
        mostUae
          ? `Spain holds ${formatNumber(spain)} customers and the UAE ${formatNumber(uae)}. The mix is not uniform: ${mostUae.name} is ${((mostUae.uaeCustomers / (mostUae.uaeCustomers + mostUae.spainCustomers)) * 100).toFixed(0)}% UAE-based, so a market-level average would hide two very different businesses.`
          : 'No composition data for the current filters.'
      }
      height={300}
    >
      <BarChart
        data={rows}
        layout="vertical"
        margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
        barCategoryGap="24%"
      >
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLOURS.grid} horizontal={false} />
        <XAxis type="number" {...AXIS_STYLE} tickFormatter={(value: number) => formatNumber(value)} />
        <YAxis
          type="category"
          dataKey="shortName"
          {...AXIS_STYLE}
          width={118}
          tick={{ fill: CHART_COLOURS.axis, fontSize: 11 }}
        />
        <Tooltip
          cursor={{ fill: 'rgba(46,116,181,0.06)' }}
          content={({ active, payload }: ChartTooltipProps<SegmentChartRow>) => {
            if (!active || !payload?.length) return null;
            const row = payload[0]?.payload;
            if (!row) return null;
            const total = row.spainCustomers + row.uaeCustomers;
            return (
              <TooltipShell
                label={row.name}
                rows={[
                  {
                    name: 'Spain',
                    value: `${formatNumber(row.spainCustomers)} (${((row.spainCustomers / total) * 100).toFixed(1)}%)`,
                    colour: CHART_COLOURS.darkblue,
                  },
                  {
                    name: 'UAE',
                    value: `${formatNumber(row.uaeCustomers)} (${((row.uaeCustomers / total) * 100).toFixed(1)}%)`,
                    colour: CHART_COLOURS.gold,
                  },
                ]}
              />
            );
          }}
        />
        <Legend
          verticalAlign="top"
          height={28}
          iconType="circle"
          iconSize={8}
          formatter={(value) => <span className="text-xs text-muted-foreground">{value}</span>}
        />
        <Bar
          dataKey="spainCustomers"
          name="Spain"
          stackId="market"
          fill={CHART_COLOURS.darkblue}
          isAnimationActive={false}
        />
        <Bar
          dataKey="uaeCustomers"
          name="UAE"
          stackId="market"
          fill={CHART_COLOURS.gold}
          radius={[0, 4, 4, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </ChartFrame>
  );
}

/* -------------------------------------------------------------------------- */
/* Contribution value at risk by segment                                      */
/* -------------------------------------------------------------------------- */

export function ValueAtRiskChart({ rows }: { rows: SegmentChartRow[] }) {
  const sorted = [...rows].sort((a, b) => b.valueAtRisk - a.valueAtRisk);
  const total = rows.reduce((sum, row) => sum + row.valueAtRisk, 0);
  const topTwo = sorted.slice(0, 2);
  const topTwoShare = total > 0 ? (topTwo.reduce((s, r) => s + r.valueAtRisk, 0) / total) * 100 : 0;
  const topTwoCustomerShare =
    (topTwo.reduce((s, r) => s + r.customers, 0) /
      Math.max(rows.reduce((s, r) => s + r.customers, 0), 1)) *
    100;

  return (
    <ChartFrame
      title="Contribution value at risk by segment"
      description="Margin — not revenue — expected to be lost to churn, ranked by exposure."
      summary={
        topTwo.length === 2
          ? `${topTwo[0]!.name} and ${topTwo[1]!.name} together hold ${topTwoShare.toFixed(0)}% of the ${formatCurrency(total)} total exposure from ${topTwoCustomerShare.toFixed(0)}% of customers. Exposure is concentrated, so portfolio-wide retention spend would be poor value.`
          : `Total contribution value at risk is ${formatCurrency(total)}.`
      }
      height={280}
    >
      <BarChart data={sorted} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLOURS.grid} vertical={false} />
        <XAxis dataKey="shortName" {...AXIS_STYLE} interval={0} angle={-18} textAnchor="end" height={58} />
        <YAxis {...AXIS_STYLE} width={56} tickFormatter={(value: number) => formatCurrencyCompact(value)} />
        <Tooltip
          cursor={{ fill: 'rgba(198,83,83,0.06)' }}
          content={({ active, payload }: ChartTooltipProps<SegmentChartRow>) => {
            if (!active || !payload?.length) return null;
            const row = payload[0]?.payload;
            if (!row) return null;
            return (
              <TooltipShell
                label={row.name}
                rows={[
                  {
                    name: 'Value at risk',
                    value: formatCurrency(row.valueAtRisk),
                    colour: CHART_COLOURS.risk,
                  },
                  { name: 'Share of exposure', value: `${((row.valueAtRisk / total) * 100).toFixed(1)}%` },
                  { name: 'Churn risk', value: formatPercent(row.churnRisk) },
                  { name: 'Customers', value: formatNumber(row.customers) },
                ]}
              />
            );
          }}
        />
        <Bar
          dataKey="valueAtRisk"
          name="Contribution value at risk"
          radius={[4, 4, 0, 0]}
          isAnimationActive={false}
        >
          {sorted.map((row, index) => (
            <Cell
              key={row.segmentId}
              fill={CHART_COLOURS.risk}
              fillOpacity={1 - index * 0.14}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartFrame>
  );
}
