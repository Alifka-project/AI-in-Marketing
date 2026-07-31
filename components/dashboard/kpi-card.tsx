import { ArrowDownRight, ArrowRight, ArrowUpRight, Cpu } from 'lucide-react';

import type { Kpi, KpiComparison } from '@/types';
import { Card } from '@/components/ui/card';
import { InfoTip } from '@/components/shared/info-tip';
import { formatDelta, formatKpiValue } from '@/lib/format';
import { cn } from '@/lib/utils';

const TONE_CLASSES: Record<KpiComparison['tone'], string> = {
  positive: 'text-brand-success',
  negative: 'text-brand-risk',
  neutral: 'text-muted-foreground',
};

function ComparisonIcon({ tone, delta }: { tone: KpiComparison['tone']; delta: number }) {
  // The arrow shows direction of movement; the colour shows whether that
  // movement is good. They deliberately do not always agree — churn falling is
  // a down arrow and a good outcome.
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : ArrowRight;
  return <Icon className={cn('h-3.5 w-3.5 shrink-0', TONE_CLASSES[tone])} aria-hidden="true" />;
}

export function KpiCard({ kpi, className }: { kpi: Kpi; className?: string }) {
  return (
    <Card className={cn('flex flex-col p-4', className)}>
      <div className="flex items-start justify-between gap-2">
        {/* Labels wrap rather than truncate — "Segmentation silhouette score"
            was being cut to "Segmentation silhouette …", which hides the one
            word that identifies the metric. */}
        <div className="flex min-w-0 items-start gap-1">
          <h3 className="text-xs font-medium uppercase leading-snug tracking-wide text-muted-foreground">
            {kpi.label}
          </h3>
          <InfoTip label={kpi.label} content={kpi.definition} className="mt-px" />
        </div>
        {kpi.modelMetric && (
          <span
            className="inline-flex shrink-0 items-center gap-1 rounded border border-brand-blue/25 bg-brand-blue/10 px-1 py-0.5 text-[10px] font-medium text-brand-darkblue"
            title="Model diagnostic, not a business result"
          >
            <Cpu className="h-2.5 w-2.5" aria-hidden="true" />
            Model
          </span>
        )}
      </div>

      <p className="tabular mt-2.5 text-2xl font-semibold leading-none tracking-tight text-brand-navy">
        {formatKpiValue(kpi.value, kpi.format)}
      </p>

      {/* Comparisons pin to the bottom so cards with two and three of them
          still line up across a row. */}
      <dl className="mt-auto space-y-1 pt-3">
        {kpi.comparisons.map((comparison) => (
          <div key={comparison.label} className="flex items-center gap-1.5 text-xs">
            <ComparisonIcon tone={comparison.tone} delta={comparison.delta} />
            <dd className={cn('tabular font-medium', TONE_CLASSES[comparison.tone])}>
              {formatDelta(comparison.delta, comparison.format)}
            </dd>
            <dt className="truncate text-muted-foreground">{comparison.label}</dt>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export function KpiGrid({ kpis }: { kpis: Kpi[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {kpis.map((kpi) => (
        <KpiCard key={kpi.id} kpi={kpi} />
      ))}
    </div>
  );
}
