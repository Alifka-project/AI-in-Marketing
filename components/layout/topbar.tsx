'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  Bell,
  ChevronRight,
  CircleUserRound,
  LogOut,
  Settings,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { SyntheticBadge } from '@/components/shared/synthetic-badge';
import { DASHBOARD_ALERTS, ALERT_CATEGORY_LABELS } from '@/data/alerts';
import { RELEASE_GATES } from '@/data/governance';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { CasaVidaLogo } from './logo';
import { MobileNav } from './mobile-nav';
import { navItemFor } from './nav-items';

const DEMO_USER = {
  name: 'Elena Marí',
  role: 'Marketing Manager',
  scope: 'Spain & UAE',
  initials: 'EM',
} as const;

export function Topbar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const suffix = query ? `?${query}` : '';

  const current = navItemFor(pathname);
  const critical = DASHBOARD_ALERTS.filter((alert) => alert.severity === 'critical').length;
  const warnings = DASHBOARD_ALERTS.filter((alert) => alert.severity === 'warning').length;

  const gatesNotMet = RELEASE_GATES.filter((gate) => gate.status === 'not-met').length;
  const gatesPartial = RELEASE_GATES.filter((gate) => gate.status === 'partially-met').length;
  const governanceHealthy = gatesNotMet === 0 && gatesPartial === 0;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <MobileNav />

        <Link href={`/${suffix}`} className="lg:hidden" aria-label="CasaVida Growth Engine — home">
          <CasaVidaLogo showWordmark={false} />
        </Link>

        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex min-w-0 items-center gap-1.5 text-sm">
            <li className="shrink-0">
              <Link
                href={`/${suffix}`}
                className="rounded text-muted-foreground transition-colors hover:text-brand-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                CasaVida
              </Link>
            </li>
            {current && (
              <>
                <li aria-hidden="true" className="shrink-0">
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
                </li>
                <li className="min-w-0">
                  <span
                    className="block truncate font-medium text-brand-navy"
                    aria-current="page"
                  >
                    {current.label}
                  </span>
                </li>
              </>
            )}
          </ol>
        </nav>

        <SyntheticBadge variant="compact" className="hidden sm:inline-flex" />

        {/* Governance status */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href={`/governance${suffix}`}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                governanceHealthy
                  ? 'border-brand-success/25 bg-brand-success/10 text-brand-success hover:bg-brand-success/15'
                  : 'border-brand-gold/40 bg-brand-gold/15 text-[#8A6412] hover:bg-brand-gold/25',
              )}
            >
              {governanceHealthy ? (
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden md:inline">Gates</span>
              <span className="tabular">
                {RELEASE_GATES.filter((gate) => gate.status === 'met').length}/
                {RELEASE_GATES.length}
              </span>
            </Link>
          </TooltipTrigger>
          <TooltipContent>
            <p className="font-medium">Release-gate status</p>
            <p className="mt-1 text-white/80">
              {RELEASE_GATES.filter((gate) => gate.status === 'met').length} met,{' '}
              {gatesPartial} partially met, {gatesNotMet} not met. Nothing reaches production until
              every gate is met.
            </p>
          </TooltipContent>
        </Tooltip>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative shrink-0"
              aria-label={`Notifications: ${critical} critical, ${warnings} warnings`}
            >
              <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
              {critical > 0 && (
                <span
                  className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-brand-risk ring-2 ring-card"
                  aria-hidden="true"
                />
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))]">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span>Alerts</span>
              <Badge variant={critical > 0 ? 'risk' : 'muted'}>
                {DASHBOARD_ALERTS.length} open
              </Badge>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {DASHBOARD_ALERTS.map((alert) => (
              <DropdownMenuItem key={alert.id} asChild>
                <Link href={`/${suffix}#alerts`} className="flex flex-col items-start gap-1 py-2">
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-brand-navy">{alert.title}</span>
                    <Badge
                      variant={
                        alert.severity === 'critical'
                          ? 'risk'
                          : alert.severity === 'warning'
                            ? 'warning'
                            : 'info'
                      }
                      className="shrink-0"
                    >
                      {ALERT_CATEGORY_LABELS[alert.category]}
                    </Badge>
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {alert.owner} · {formatDateTime(alert.raisedAt)}
                  </span>
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="h-9 shrink-0 gap-2 px-1.5 sm:px-2"
              aria-label={`Account menu for ${DEMO_USER.name}, ${DEMO_USER.role}`}
            >
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-teal text-[11px] font-semibold text-white"
                aria-hidden="true"
              >
                {DEMO_USER.initials}
              </span>
              <span className="hidden flex-col items-start leading-none xl:flex">
                <span className="text-xs font-medium text-brand-navy">{DEMO_USER.name}</span>
                <span className="mt-0.5 text-[10px] text-muted-foreground">{DEMO_USER.role}</span>
              </span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>
              <span className="block text-sm font-semibold text-brand-navy">{DEMO_USER.name}</span>
              <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                {DEMO_USER.role} · {DEMO_USER.scope}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5">
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Approval rights: retention actions, content approval, experiment decisions.
                Portfolio start/stop requires the Marketing Director.
              </p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href={`/governance${suffix}`}>
                <ShieldCheck aria-hidden="true" />
                Governance &amp; risk register
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/methodology${suffix}`}>
                <Settings aria-hidden="true" />
                Models &amp; methodology
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled>
              <CircleUserRound aria-hidden="true" />
              Account settings
            </DropdownMenuItem>
            <DropdownMenuItem disabled>
              <LogOut aria-hidden="true" />
              Sign out
            </DropdownMenuItem>
            <div className="px-2 pb-1.5 pt-1">
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Demonstration account. Authentication is out of scope for this build.
              </p>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
