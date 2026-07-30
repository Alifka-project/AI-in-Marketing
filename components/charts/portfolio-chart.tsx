'use client';

import {
  CartesianGrid,
  Cell,
  ReferenceLine,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';

import type { RankedInitiative } from '@/lib/analytics/portfolio';
import { DECISION_LABELS } from '@/data/initiatives';
import { AXIS_STYLE, CHART_COLOURS, ChartFrame, TooltipShell } from './chart-frame';
import type { ChartTooltipProps } from './types';

const DECISION_COLOURS: Record<string, string> = {
  'start-now': CHART_COLOURS.success,
  'controlled-pilot': CHART_COLOURS.teal,
  'integrate-wave-2': CHART_COLOURS.blue,
  'postpone-wave-3': CHART_COLOURS.gold,
  'merge-into-platform': CHART_COLOURS.darkblue,
  cancel: CHART_COLOURS.risk,
};

/**
 * Score against execution confidence.
 *
 * The quadrant reading is the point: a high score with low confidence in
 * delivery is not a "do it now" — it is a scoping problem to solve before
 * committing a slot.
 */
export function PortfolioQuadrantChart({ initiatives }: { initiatives: RankedInitiative[] }) {
  const data = initiatives.map((initiative) => ({
    ...initiative,
    x: initiative.executionConfidence,
    y: initiative.score,
    z: initiative.effortWeeks,
  }));

  const starters = initiatives.filter((initiative) => initiative.decision === 'start-now');

  return (
    <ChartFrame
      title="Priority score against execution confidence"
      description="Bubble size is effort in weeks. Colour is the portfolio decision taken."
      summary={`Top-right is where work should start: high priority and high confidence it can be delivered as scoped — ${starters.map((i) => i.name).join(', ')}. Bottom-right holds cheap, safe work worth doing later. Top-left is the trap: attractive on paper, but the team cannot yet deliver it, which is why the AI style consultant was postponed rather than started. The dashed lines mark the midpoint of each axis.`}
      height={340}
    >
      <ScatterChart margin={{ top: 12, right: 20, left: 4, bottom: 26 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLOURS.grid} />
        <XAxis
          type="number"
          dataKey="x"
          name="Execution confidence"
          domain={[1, 5]}
          ticks={[1, 2, 3, 4, 5]}
          {...AXIS_STYLE}
          label={{
            value: 'Execution confidence (1–5)',
            position: 'insideBottom',
            offset: -16,
            style: { fill: CHART_COLOURS.axis, fontSize: 11 },
          }}
        />
        <YAxis
          type="number"
          dataKey="y"
          name="Priority score"
          domain={[1, 5]}
          ticks={[1, 2, 3, 4, 5]}
          width={40}
          {...AXIS_STYLE}
        />
        <ZAxis type="number" dataKey="z" range={[160, 900]} name="Effort (weeks)" />

        <ReferenceLine x={3} stroke={CHART_COLOURS.grid} strokeDasharray="4 4" />
        <ReferenceLine y={3.5} stroke={CHART_COLOURS.grid} strokeDasharray="4 4" />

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
                  {
                    name: 'Priority score',
                    value: row.score.toFixed(2),
                    colour: DECISION_COLOURS[row.decision],
                  },
                  { name: 'Execution confidence', value: `${row.executionConfidence.toFixed(1)} / 5` },
                  { name: 'Effort', value: `${row.effortWeeks} weeks` },
                  { name: 'Decision', value: DECISION_LABELS[row.decision] },
                  { name: 'Owner', value: row.owner },
                ]}
              />
            );
          }}
        />
        <Scatter data={data} isAnimationActive={false} name="Initiatives">
          {data.map((row) => (
            <Cell
              key={row.id}
              fill={DECISION_COLOURS[row.decision] ?? CHART_COLOURS.navy}
              fillOpacity={0.7}
              stroke={DECISION_COLOURS[row.decision] ?? CHART_COLOURS.navy}
            />
          ))}
        </Scatter>
      </ScatterChart>
    </ChartFrame>
  );
}
