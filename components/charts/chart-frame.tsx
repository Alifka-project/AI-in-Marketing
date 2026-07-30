'use client';

import { ResponsiveContainer } from 'recharts';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

/** Shared brand palette for every chart in the platform. */
export const CHART_COLOURS = {
  navy: '#123047',
  teal: '#1C7C7D',
  blue: '#2E74B5',
  darkblue: '#1F4D78',
  gold: '#D9A441',
  success: '#2E8B72',
  risk: '#C65353',
  grid: '#E3E8EE',
  axis: '#6D7A86',
} as const;

/** Categorical sequence used where a chart needs more than two colours. */
export const CHART_SERIES = [
  CHART_COLOURS.teal,
  CHART_COLOURS.blue,
  CHART_COLOURS.gold,
  CHART_COLOURS.navy,
  CHART_COLOURS.risk,
] as const;

export const AXIS_STYLE = {
  tick: { fill: CHART_COLOURS.axis, fontSize: 11 },
  axisLine: { stroke: CHART_COLOURS.grid },
  tickLine: false,
} as const;

interface ChartFrameProps {
  title: string;
  description?: string;
  /**
   * Plain-language reading of what the chart shows.
   *
   * Rendered visibly under the chart AND used as its accessible description —
   * a chart that is only legible to sighted users is not finished.
   */
  summary: string;
  height?: number;
  children: React.ReactElement;
  footer?: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}

export function ChartFrame({
  title,
  description,
  summary,
  height = 280,
  children,
  footer,
  className,
  action,
}: ChartFrameProps) {
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription className="mt-1">{description}</CardDescription>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col">
        <figure className="m-0 flex flex-1 flex-col">
          <div style={{ height }} className="w-full" role="img" aria-label={`${title}. ${summary}`}>
            <ResponsiveContainer width="100%" height="100%">
              {children}
            </ResponsiveContainer>
          </div>
          <figcaption className="mt-3 text-xs leading-relaxed text-muted-foreground text-pretty">
            {summary}
          </figcaption>
        </figure>
        {footer && <div className="mt-3 border-t border-border pt-3">{footer}</div>}
      </CardContent>
    </Card>
  );
}

/** Shared tooltip shell so every chart tooltip looks and reads the same. */
export function TooltipShell({
  label,
  rows,
}: {
  label: string;
  rows: Array<{ name: string; value: string; colour?: string }>;
}) {
  return (
    <div className="rounded-md border border-border bg-card px-3 py-2 shadow-raised">
      <p className="mb-1.5 text-xs font-semibold text-brand-navy">{label}</p>
      <ul className="space-y-1">
        {rows.map((row) => (
          <li key={row.name} className="flex items-center gap-2 text-xs">
            {row.colour && (
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: row.colour }}
                aria-hidden="true"
              />
            )}
            <span className="text-muted-foreground">{row.name}</span>
            <span className="tabular ml-auto font-medium text-foreground">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
