import { AlertCircle, Gauge, Lightbulb, Sparkles, TrendingUp, UserCheck } from 'lucide-react';

import type { ManagementBrief } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { InfoTip } from '@/components/shared/info-tip';

const CONFIDENCE_VARIANT = {
  high: 'success',
  medium: 'warning',
  low: 'risk',
} as const;

function Block({
  icon: Icon,
  title,
  items,
}: {
  icon: typeof TrendingUp;
  title: string;
  items: string[];
}) {
  return (
    <section>
      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5 shrink-0 text-brand-teal" aria-hidden="true" />
        {title}
      </h3>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-sm leading-relaxed text-foreground/90">
            <span
              className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-brand-teal"
              aria-hidden="true"
            />
            <span className="text-pretty">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * AI management brief.
 *
 * Deliberately deterministic: it is composed from the same figures the KPI
 * cards render, so it can never contradict the dashboard it sits on, and two
 * people opening the same view in a meeting read exactly the same words.
 */
export function ManagementBriefPanel({ brief }: { brief: ManagementBrief }) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brand-navy">
              <Sparkles className="h-4 w-4 text-brand-gold" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <CardTitle>AI management brief</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">{brief.generatedFor}</p>
            </div>
          </div>

          <span className="flex items-center gap-1">
            <Badge variant={CONFIDENCE_VARIANT[brief.confidence]} className="capitalize">
              <Gauge className="h-3 w-3" aria-hidden="true" />
              {brief.confidence} confidence
            </Badge>
            <InfoTip label="brief confidence" content={brief.confidenceRationale} />
          </span>
        </div>

        <p className="mt-3 border-l-2 border-brand-gold pl-3 text-sm font-medium leading-relaxed text-brand-navy text-pretty">
          {brief.headline}
        </p>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-5">
        <Block icon={TrendingUp} title="What changed" items={brief.whatChanged} />
        <Block icon={AlertCircle} title="Why it matters" items={brief.whyItMatters} />
        <Block icon={Lightbulb} title="Recommended action" items={brief.recommendedAction} />

        {/* Not `mt-auto`: when the column beside this one is taller, pinning
            this block to the bottom opened a large gap in the middle of the
            card. Trailing whitespace below the content reads as intentional;
            a hole in the middle does not. */}
        <section className="rounded-lg border border-brand-blue/25 bg-brand-blue/5 p-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-darkblue">
            <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Human decision required
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-foreground/90 text-pretty">
            {brief.humanDecisionRequired}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            This brief recommends and explains. It does not decide, and it cannot execute anything.
            Every action it proposes requires a named person to approve it.
          </p>
        </section>
      </CardContent>
    </Card>
  );
}
