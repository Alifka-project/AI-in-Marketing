import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  Database,
  Info,
  Layers,
  Megaphone,
  Scale,
  TrendingDown,
} from 'lucide-react';

import type { DashboardAlert } from '@/types';
import { ALERT_CATEGORY_LABELS } from '@/data/alerts';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const CATEGORY_ICONS: Record<DashboardAlert['category'], typeof Megaphone> = {
  brand: Megaphone,
  churn: TrendingDown,
  'data-quality': Database,
  fairness: Scale,
  'portfolio-capacity': Layers,
};

const SEVERITY_STYLES: Record<
  DashboardAlert['severity'],
  { border: string; badge: 'risk' | 'warning' | 'info'; icon: typeof AlertTriangle; tint: string }
> = {
  critical: {
    border: 'border-l-brand-risk',
    badge: 'risk',
    icon: AlertOctagon,
    tint: 'text-brand-risk',
  },
  warning: {
    border: 'border-l-brand-gold',
    badge: 'warning',
    icon: AlertTriangle,
    tint: 'text-brand-gold',
  },
  info: { border: 'border-l-brand-blue', badge: 'info', icon: Info, tint: 'text-brand-blue' },
};

/**
 * Alert panel.
 *
 * Every alert carries a named owner and a recommended response — an alert
 * without an owner is decoration.
 *
 * Detail and response sit inside a native `<details>` disclosure. Rendering all
 * five alerts expanded made this column roughly three times the height of the
 * management brief beside it, which left a large empty gap in the brief card
 * and buried everything below the fold. Critical alerts open by default, and
 * `<details>` keeps it keyboard-accessible with no JavaScript.
 */
export function AlertPanel({ alerts }: { alerts: DashboardAlert[] }) {
  const critical = alerts.filter((alert) => alert.severity === 'critical').length;

  return (
    <Card id="alerts" className="scroll-mt-20">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Operational alerts</CardTitle>
          <Badge variant={critical > 0 ? 'risk' : 'muted'}>
            {alerts.length} open{critical > 0 ? ` · ${critical} critical` : ''}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-2.5">
        {alerts.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-8 text-center">
            <p className="text-sm font-medium text-brand-navy">No open alerts</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Brand, churn, data-quality, fairness and capacity monitors are all within threshold.
            </p>
          </div>
        ) : (
          alerts.map((alert) => {
            const severity = SEVERITY_STYLES[alert.severity];
            const CategoryIcon = CATEGORY_ICONS[alert.category];
            const SeverityIcon = severity.icon;

            return (
              <details
                key={alert.id}
                open={alert.severity === 'critical'}
                className={cn(
                  'group rounded-lg border border-border border-l-[3px] bg-card',
                  severity.border,
                )}
              >
                <summary
                  className={cn(
                    'flex cursor-pointer list-none items-start gap-2 p-3 transition-colors hover:bg-muted/40',
                    'rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    '[&::-webkit-details-marker]:hidden',
                  )}
                >
                  <SeverityIcon
                    className={cn('mt-0.5 h-4 w-4 shrink-0', severity.tint)}
                    aria-hidden="true"
                  />

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold leading-snug text-brand-navy text-pretty">
                      {alert.title}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Badge variant={severity.badge}>
                        <CategoryIcon className="h-3 w-3" aria-hidden="true" />
                        {ALERT_CATEGORY_LABELS[alert.category]}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">{alert.owner}</span>
                    </span>
                  </span>

                  <ChevronDown
                    className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>

                <div className="space-y-2 border-t border-border px-3 pb-3 pt-2.5">
                  <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
                    {alert.detail}
                  </p>

                  <p className="flex items-start gap-1.5 rounded-md bg-muted/60 p-2 text-xs leading-relaxed text-foreground/90">
                    <ArrowRight
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-teal"
                      aria-hidden="true"
                    />
                    <span>
                      <span className="font-medium">Recommended response: </span>
                      {alert.recommendedResponse}
                    </span>
                  </p>

                  <p className="text-[11px] text-muted-foreground">
                    Raised {formatDateTime(alert.raisedAt)}
                  </p>
                </div>
              </details>
            );
          })
        )}

        <p className="pt-1 text-xs text-muted-foreground">
          Alert thresholds and control owners are documented in the{' '}
          <Link
            href="/governance"
            className="font-medium text-brand-blue underline-offset-2 hover:underline"
          >
            risk register
          </Link>
          .
        </p>
      </CardContent>
    </Card>
  );
}
