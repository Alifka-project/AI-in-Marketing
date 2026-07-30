'use client';

import { CartesianGrid, Legend, Line, LineChart, ReferenceDot, Tooltip, XAxis, YAxis } from 'recharts';

import { gainsCurve, MODEL_DIAGNOSTICS } from '@/lib/analytics/model';
import { AXIS_STYLE, CHART_COLOURS, ChartFrame, TooltipShell } from './chart-frame';
import type { ChartTooltipProps } from './types';

type GainsPoint = ReturnType<typeof gainsCurve>[number];

/**
 * Cumulative gains curve.
 *
 * Shows what the lift figure actually buys: how many churners are captured by
 * contacting the top N% of the base, against contacting people at random.
 */
export function GainsChart() {
  const data = gainsCurve();
  const captureAtTwenty = Math.min(MODEL_DIAGNOSTICS.topDecileLift * 0.2, 1) * 100;

  return (
    <ChartFrame
      title="Cumulative gains: model against random targeting"
      description="Share of all churners captured as the targeted share of the base grows."
      summary={`Contacting the 20% of customers the model scores highest captures roughly ${captureAtTwenty.toFixed(0)}% of all churners, against 20% if you picked at random — a lift of ${MODEL_DIAGNOSTICS.topDecileLift.toFixed(2)}×. The gap between the two lines is the entire practical value of the model. Where the curves meet, the model adds nothing.`}
      height={280}
    >
      <LineChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLOURS.grid} />
        <XAxis
          dataKey="populationShare"
          type="number"
          domain={[0, 100]}
          ticks={[0, 20, 40, 60, 80, 100]}
          {...AXIS_STYLE}
          tickFormatter={(value: number) => `${value}%`}
          label={{
            value: 'Share of customers contacted',
            position: 'insideBottom',
            offset: -12,
            style: { fill: CHART_COLOURS.axis, fontSize: 11 },
          }}
        />
        <YAxis
          domain={[0, 100]}
          width={44}
          {...AXIS_STYLE}
          tickFormatter={(value: number) => `${value}%`}
        />
        <Tooltip
          content={({ active, payload }: ChartTooltipProps<GainsPoint>) => {
            if (!active || !payload?.length) return null;
            const point = payload[0]?.payload;
            if (!point) return null;
            return (
              <TooltipShell
                label={`Top ${point.populationShare.toFixed(0)}% of customers`}
                rows={[
                  {
                    name: 'Churners captured (model)',
                    value: `${point.modelCapture.toFixed(1)}%`,
                    colour: CHART_COLOURS.teal,
                  },
                  {
                    name: 'Churners captured (random)',
                    value: `${point.randomCapture.toFixed(1)}%`,
                    colour: CHART_COLOURS.axis,
                  },
                ]}
              />
            );
          }}
        />
        <Legend
          verticalAlign="top"
          height={28}
          iconType="plainline"
          iconSize={14}
          formatter={(value) => <span className="text-xs text-muted-foreground">{value}</span>}
        />
        <Line
          type="monotone"
          dataKey="randomCapture"
          name="Random targeting"
          stroke={CHART_COLOURS.axis}
          strokeWidth={1.8}
          strokeDasharray="5 4"
          dot={false}
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="modelCapture"
          name="Churn model"
          stroke={CHART_COLOURS.teal}
          strokeWidth={2.4}
          dot={false}
          isAnimationActive={false}
        />
        <ReferenceDot
          x={20}
          y={captureAtTwenty}
          r={4}
          fill={CHART_COLOURS.gold}
          stroke={CHART_COLOURS.navy}
          strokeWidth={1.5}
        />
      </LineChart>
    </ChartFrame>
  );
}
