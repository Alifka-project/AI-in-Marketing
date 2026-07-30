'use client';

import { CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';

import type { Experiment } from '@/types';
import { AXIS_STYLE, CHART_COLOURS, ChartFrame, TooltipShell } from './chart-frame';
import type { ChartTooltipProps } from './types';

type TimelinePoint = Experiment['timeline'][number];

/**
 * Control versus treatment over the run.
 *
 * Both arms are plotted on the same axis deliberately: the gap between the
 * lines is the effect, and showing only the treatment arm is how an experiment
 * gets misread as a success.
 */
export function ControlTreatmentChart({ experiment }: { experiment: Experiment }) {
  const last = experiment.timeline[experiment.timeline.length - 1];
  const gap = last ? last.treatment - last.control : 0;

  return (
    <ChartFrame
      title="Control versus treatment"
      description={`${experiment.primaryKpi} across the run.`}
      summary={
        last
          ? `The treatment arm finished at ${last.treatment.toFixed(2)} against ${last.control.toFixed(2)} for control — a gap of ${gap >= 0 ? '+' : ''}${gap.toFixed(2)}. The gap between the lines is the effect; the treatment line alone says nothing, because it cannot separate the treatment from what would have happened anyway.`
          : 'This experiment has no readings yet — it is still in design.'
      }
      height={260}
    >
      <LineChart data={experiment.timeline} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLOURS.grid} vertical={false} />
        <XAxis dataKey="week" {...AXIS_STYLE} />
        <YAxis {...AXIS_STYLE} width={44} tickFormatter={(value: number) => value.toFixed(0)} />
        <Tooltip
          content={({ active, payload, label }: ChartTooltipProps<TimelinePoint>) => {
            if (!active || !payload?.length) return null;
            const point = payload[0]?.payload;
            if (!point) return null;
            return (
              <TooltipShell
                label={String(label)}
                rows={[
                  {
                    name: 'Treatment',
                    value: point.treatment.toFixed(2),
                    colour: CHART_COLOURS.teal,
                  },
                  {
                    name: 'Control',
                    value: point.control.toFixed(2),
                    colour: CHART_COLOURS.axis,
                  },
                  {
                    name: 'Difference',
                    value: `${point.treatment - point.control >= 0 ? '+' : ''}${(point.treatment - point.control).toFixed(2)}`,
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
          dataKey="control"
          name="Control"
          stroke={CHART_COLOURS.axis}
          strokeWidth={2}
          strokeDasharray="5 3"
          dot={{ r: 2.5 }}
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="treatment"
          name="Treatment"
          stroke={CHART_COLOURS.teal}
          strokeWidth={2.4}
          dot={{ r: 2.5 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartFrame>
  );
}

/**
 * Confidence interval around the measured effect.
 *
 * Rendered as a bar rather than a chart because the only question that matters
 * is whether the interval crosses zero — and a bar makes that unmissable.
 */
export function ConfidenceIntervalBar({
  low,
  high,
  point,
  unit = 'pp',
}: {
  low: number;
  high: number;
  point: number;
  unit?: string;
}) {
  const span = Math.max(Math.abs(low), Math.abs(high)) * 1.25 || 1;
  const toPercent = (value: number) => ((value + span) / (2 * span)) * 100;
  const crossesZero = low <= 0 && high >= 0;

  return (
    <div>
      <div
        className="relative h-8 w-full rounded-md bg-muted"
        role="img"
        aria-label={`95% confidence interval from ${low} to ${high} ${unit}, point estimate ${point} ${unit}. The interval ${crossesZero ? 'includes' : 'excludes'} zero.`}
      >
        {/* Zero line */}
        <div
          className="absolute top-0 h-full w-px bg-brand-navy/40"
          style={{ left: `${toPercent(0)}%` }}
          aria-hidden="true"
        />
        {/* Interval */}
        <div
          className={`absolute top-1/2 h-2 -translate-y-1/2 rounded-full ${
            crossesZero ? 'bg-brand-gold/50' : 'bg-brand-success/40'
          }`}
          style={{ left: `${toPercent(low)}%`, width: `${toPercent(high) - toPercent(low)}%` }}
          aria-hidden="true"
        />
        {/* Point estimate */}
        <div
          className={`absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full ${
            crossesZero ? 'bg-brand-gold' : 'bg-brand-success'
          }`}
          style={{ left: `${toPercent(point)}%` }}
          aria-hidden="true"
        />
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="tabular">
          {low.toFixed(2)} {unit}
        </span>
        <span className={crossesZero ? 'font-medium text-brand-gold' : 'font-medium text-brand-success'}>
          {crossesZero ? 'Interval includes zero — effect unproven' : 'Interval excludes zero'}
        </span>
        <span className="tabular">
          {high.toFixed(2)} {unit}
        </span>
      </div>
    </div>
  );
}
