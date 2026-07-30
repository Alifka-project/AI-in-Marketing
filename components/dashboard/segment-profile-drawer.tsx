'use client';

import {
  Activity,
  AlertTriangle,
  Compass,
  Gem,
  Heart,
  ListChecks,
  Scale,
  Store,
} from 'lucide-react';

import type { Segment } from '@/types';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { PostureBadge } from '@/components/shared/posture-badge';
import { POSTURE_DESCRIPTIONS } from '@/data/segments';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/format';

function ProfileList({
  icon: Icon,
  title,
  items,
  tone = 'default',
}: {
  icon: typeof Activity;
  title: string;
  items: string[];
  tone?: 'default' | 'risk' | 'action';
}) {
  const dotColour =
    tone === 'risk' ? 'bg-brand-risk' : tone === 'action' ? 'bg-brand-teal' : 'bg-brand-blue';

  return (
    <section>
      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {title}
      </h3>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-sm leading-relaxed text-foreground/90">
            <span className={`mt-[7px] h-1 w-1 shrink-0 rounded-full ${dotColour}`} aria-hidden="true" />
            <span className="text-pretty">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Full behavioural profile for one segment. */
export function SegmentProfileDrawer({
  segment,
  open,
  onOpenChange,
}: {
  segment: Segment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!segment) return null;

  const spain = segment.countrySplit.find((split) => split.country === 'ES');
  const uae = segment.countrySplit.find((split) => split.country === 'AE');

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: segment.colour }}
              aria-hidden="true"
            />
            <SheetTitle>{segment.name}</SheetTitle>
          </div>
          <SheetDescription className="text-pretty">{segment.profile.summary}</SheetDescription>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <PostureBadge posture={segment.posture} />
            <Badge variant="outline">{segment.strategicAction}</Badge>
          </div>
        </SheetHeader>

        <div className="space-y-6 px-5 pb-6 sm:px-6">
          {/* Key figures */}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { label: 'Customers', value: formatNumber(segment.customers) },
              { label: 'Portfolio share', value: formatPercent(segment.portfolioShare) },
              { label: 'UAE share', value: formatPercent(segment.uaeShare) },
              { label: 'Average basket', value: formatCurrency(segment.averageBasket) },
              { label: 'Average 24m CLV', value: formatCurrency(segment.averageClv24m) },
              { label: 'Churn risk', value: formatPercent(segment.predictedChurnRisk) },
              { label: 'NPS', value: segment.nps.toFixed(2) },
              { label: 'Value at risk', value: formatCurrency(segment.valueAtRisk) },
              {
                label: 'Total segment CLV',
                value: formatCurrency(segment.customers * segment.averageClv24m),
              },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-border bg-muted/40 p-2.5">
                <dt className="text-[11px] leading-tight text-muted-foreground">{item.label}</dt>
                <dd className="tabular mt-1 text-sm font-semibold text-brand-navy">{item.value}</dd>
              </div>
            ))}
          </dl>

          {/* Market split */}
          <section>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Spain versus UAE
            </h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {[
                { label: 'Spain', flag: '🇪🇸', split: spain },
                { label: 'UAE', flag: '🇦🇪', split: uae },
              ].map(({ label, flag, split }) =>
                split ? (
                  <div key={label} className="rounded-lg border border-border p-3">
                    <p className="flex items-center gap-1.5 text-sm font-medium text-brand-navy">
                      <span aria-hidden="true">{flag}</span>
                      {label}
                      <span className="tabular ml-auto text-xs font-normal text-muted-foreground">
                        {formatPercent(split.shareOfSegment, 1)} of segment
                      </span>
                    </p>
                    <dl className="mt-2 space-y-1 text-xs">
                      {[
                        { key: 'Customers', value: formatNumber(split.customers) },
                        { key: 'Average basket', value: formatCurrency(split.averageBasket) },
                        { key: 'Average CLV', value: formatCurrency(split.averageClv) },
                        { key: 'Churn risk', value: formatPercent(split.predictedChurnRisk) },
                        { key: 'Value at risk', value: formatCurrency(split.valueAtRisk) },
                      ].map((row) => (
                        <div key={row.key} className="flex justify-between gap-2">
                          <dt className="text-muted-foreground">{row.key}</dt>
                          <dd className="tabular font-medium text-foreground">{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ) : null,
              )}
            </div>
          </section>

          <Separator />

          <ProfileList icon={Activity} title="Behaviour" items={segment.profile.behaviour} />
          <ProfileList icon={Heart} title="Needs" items={segment.profile.needs} />
          <ProfileList icon={Gem} title="Value drivers" items={segment.profile.valueDrivers} />
          <ProfileList icon={Scale} title="Sacrifices" items={segment.profile.sacrifices} />
          <ProfileList icon={AlertTriangle} title="Risks" items={segment.profile.risks} tone="risk" />
          <ProfileList
            icon={ListChecks}
            title="Recommended actions"
            items={segment.profile.recommendedActions}
            tone="action"
          />

          <Separator />

          <section>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Categories and channels
            </h3>
            <div className="mt-2 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Dominant categories:</span>
                {segment.profile.dominantCategories.map((category) => (
                  <Badge key={category} variant="secondary">
                    {category}
                  </Badge>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Preferred channels:</span>
                {segment.profile.preferredChannels.map((channel) => (
                  <Badge key={channel} variant="outline">
                    {channel}
                  </Badge>
                ))}
              </div>
            </div>
          </section>

          <div className="rounded-lg border border-brand-gold/40 bg-brand-gold/10 p-3">
            <p className="text-xs leading-relaxed text-[#7A570F]">
              <span className="font-semibold">Posture: {segment.posture}. </span>
              {POSTURE_DESCRIPTIONS[segment.posture]} This profile describes a group average. It is
              not an eligibility rule, and it must never be used on its own to decide what an
              individual customer receives.
            </p>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
