'use client';

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import type { FunnelStage, TrendPoint } from '@/types';
import { formatCurrency, formatCurrencyCompact, formatNumber, formatPercent } from '@/lib/format';
import { AXIS_STYLE, CHART_COLOURS, ChartFrame, TooltipShell } from './chart-frame';
import type { ChartTooltipProps } from './types';

/* -------------------------------------------------------------------------- */
/* CLV and churn trend                                                        */
/* -------------------------------------------------------------------------- */

export function ClvChurnTrendChart({ data }: { data: TrendPoint[] }) {
  const first = data[0];
  const last = data[data.length - 1];

  const valueGrowth =
    first && last && first.riskAdjustedClv > 0
      ? ((last.riskAdjustedClv - first.riskAdjustedClv) / first.riskAdjustedClv) * 100
      : 0;
  const churnChange = first && last ? last.churnRate - first.churnRate : 0;

  return (
    <ChartFrame
      title="Customer value and churn over twelve months"
      description="Risk-adjusted CLV against the potential ceiling, with the churn rate on the right axis."
      summary={
        first && last
          ? `Risk-adjusted value grew ${valueGrowth.toFixed(1)}% over the year to ${formatCurrency(last.riskAdjustedClv)} while churn moved ${churnChange >= 0 ? 'up' : 'down'} ${Math.abs(churnChange).toFixed(2)} percentage points to ${formatPercent(last.churnRate)}. The shaded gap between the two value lines is what retention work is competing for.`
          : 'No trend data for the current filters.'
      }
      height={300}
    >
      <ComposedChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 4 }}>
        <defs>
          <linearGradient id="potentialFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={CHART_COLOURS.blue} stopOpacity={0.18} />
            <stop offset="100%" stopColor={CHART_COLOURS.blue} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLOURS.grid} vertical={false} />
        <XAxis dataKey="month" {...AXIS_STYLE} />
        <YAxis
          yAxisId="value"
          {...AXIS_STYLE}
          width={56}
          tickFormatter={(value: number) => formatCurrencyCompact(value)}
        />
        <YAxis
          yAxisId="churn"
          orientation="right"
          {...AXIS_STYLE}
          width={44}
          domain={[0, 'dataMax + 2']}
          tickFormatter={(value: number) => `${value.toFixed(0)}%`}
        />
        <Tooltip
          content={({ active, payload, label }: ChartTooltipProps<TrendPoint>) => {
            if (!active || !payload?.length) return null;
            const point = payload[0]?.payload;
            if (!point) return null;
            return (
              <TooltipShell
                label={String(label)}
                rows={[
                  {
                    name: 'Potential CLV',
                    value: formatCurrency(point.potentialClv),
                    colour: CHART_COLOURS.blue,
                  },
                  {
                    name: 'Risk-adjusted CLV',
                    value: formatCurrency(point.riskAdjustedClv),
                    colour: CHART_COLOURS.teal,
                  },
                  {
                    name: 'Value at risk',
                    value: formatCurrency(point.valueAtRisk),
                    colour: CHART_COLOURS.risk,
                  },
                  {
                    name: 'Churn rate',
                    value: formatPercent(point.churnRate),
                    colour: CHART_COLOURS.gold,
                  },
                ]}
              />
            );
          }}
        />
        <Legend
          verticalAlign="top"
          height={30}
          iconType="plainline"
          iconSize={14}
          formatter={(value) => <span className="text-xs text-muted-foreground">{value}</span>}
        />
        <Area
          yAxisId="value"
          type="monotone"
          dataKey="potentialClv"
          name="Potential CLV"
          stroke={CHART_COLOURS.blue}
          strokeWidth={1.5}
          strokeDasharray="4 3"
          fill="url(#potentialFill)"
          isAnimationActive={false}
        />
        <Line
          yAxisId="value"
          type="monotone"
          dataKey="riskAdjustedClv"
          name="Risk-adjusted CLV"
          stroke={CHART_COLOURS.teal}
          strokeWidth={2.4}
          dot={false}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
        <Line
          yAxisId="churn"
          type="monotone"
          dataKey="churnRate"
          name="Churn rate (right axis)"
          stroke={CHART_COLOURS.gold}
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ChartFrame>
  );
}

/* -------------------------------------------------------------------------- */
/* Customer journey funnel                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Rendered as proportional bars rather than a Recharts funnel: the stage-to-
 * stage conversion rate is the number managers act on, and a literal funnel
 * shape makes it harder to read, not easier.
 */
export function JourneyFunnel({ stages }: { stages: FunnelStage[] }) {
  const top = stages[0]?.customers ?? 1;

  return (
    <ol className="space-y-3">
      {stages.map((stage, index) => {
        const previous = index > 0 ? stages[index - 1]! : null;
        const conversion = previous ? (stage.customers / previous.customers) * 100 : 100;
        const width = Math.max((stage.customers / top) * 100, 3);
        const shade = 0.35 + (index / Math.max(stages.length - 1, 1)) * 0.65;

        return (
          <li key={stage.stage}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-brand-navy">{stage.stage}</span>
              <span className="flex items-baseline gap-2 text-sm">
                <span className="tabular font-semibold text-brand-navy">
                  {formatNumber(stage.customers)}
                </span>
                {previous && (
                  <span className="tabular text-xs text-muted-foreground">
                    {conversion.toFixed(1)}% of previous stage
                  </span>
                )}
              </span>
            </div>

            <div className="mt-1.5 h-7 w-full overflow-hidden rounded-md bg-muted">
              <div
                className="flex h-full items-center rounded-md transition-[width] duration-500"
                style={{
                  width: `${width}%`,
                  backgroundColor: CHART_COLOURS.teal,
                  opacity: shade,
                }}
              />
            </div>

            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {stage.description}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
