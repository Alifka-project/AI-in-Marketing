import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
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
  { border: string; badge: 'risk' | 'warning' | 'info'; icon: typeof AlertTriangle; label: string }
> = {
  critical: {
    border: 'border-l-brand-risk',
    badge: 'risk',
    icon: AlertOctagon,
    label: 'Critical',
  },
  warning: {
    border: 'border-l-brand-gold',
    badge: 'warning',
    icon: AlertTriangle,
    label: 'Warning',
  },
  info: { border: 'border-l-brand-blue', badge: 'info', icon: Info, label: 'For information' },
};

/**
 * Alert panel.
 *
 * Every alert carries a named owner and a recommended response. An alert
 * without an owner is decoration — it tells a manager something is wrong and
 * gives them nowhere to go with it.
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

      <CardContent className="space-y-3">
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
              <article
                key={alert.id}
                className={cn(
                  'rounded-lg border border-border border-l-[3px] bg-card p-3.5 transition-colors hover:bg-muted/40',
                  severity.border,
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="flex min-w-0 items-start gap-2 text-sm font-semibold text-brand-navy">
                    <SeverityIcon
                      className={cn(
                        'mt-0.5 h-4 w-4 shrink-0',
                        alert.severity === 'critical'
                          ? 'text-brand-risk'
                          : alert.severity === 'warning'
                            ? 'text-brand-gold'
                            : 'text-brand-blue',
                      )}
                      aria-hidden="true"
                    />
                    <span className="text-pretty">{alert.title}</span>
                  </h3>
                  <Badge variant={severity.badge} className="shrink-0">
                    <CategoryIcon className="h-3 w-3" aria-hidden="true" />
                    {ALERT_CATEGORY_LABELS[alert.category]}
                  </Badge>
                </div>

                <p className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
                  {alert.detail}
                </p>

                <p className="mt-2 flex items-start gap-1.5 rounded-md bg-muted/60 p-2 text-xs leading-relaxed text-foreground/90">
                  <ArrowRight
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-teal"
                    aria-hidden="true"
                  />
                  <span>
                    <span className="font-medium">Recommended response: </span>
                    {alert.recommendedResponse}
                  </span>
                </p>

                <p className="mt-2 text-[11px] text-muted-foreground">
                  <span className="font-medium text-foreground/70">Owner:</span> {alert.owner} ·
                  Raised {formatDateTime(alert.raisedAt)}
                </p>
              </article>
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
