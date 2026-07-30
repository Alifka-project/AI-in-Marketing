import Link from 'next/link';
import { ArrowRight, CircleAlert, Layers } from 'lucide-react';

import type { Initiative } from '@/types';
import { INITIATIVES, TEAM_CAPACITIES } from '@/data/initiatives';
import { countActiveStrategic, summariseTeamLoad, WIP_LIMIT } from '@/lib/analytics/portfolio';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { InfoTip } from '@/components/shared/info-tip';
import { cn } from '@/lib/utils';

/**
 * Work-in-progress capacity indicator.
 *
 * Shows the strategic slot count as the hard constraint it is, plus the team
 * that is actually binding. In this portfolio the limit is not the slot count —
 * it is Legal & privacy at 4.5 person-weeks against a capacity of 4.
 */
export function CapacityIndicator({
  initiatives = INITIATIVES,
}: {
  initiatives?: Initiative[];
}) {
  const active = countActiveStrategic(initiatives);
  const atLimit = active >= WIP_LIMIT;
  const teams = summariseTeamLoad(initiatives, TEAM_CAPACITIES);
  const overloaded = teams.filter((team) => team.overloaded);

  const activeInitiatives = initiatives.filter(
    (initiative) =>
      initiative.strategic && (initiative.status === 'active' || initiative.status === 'piloting'),
  );

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CardTitle>Active initiative capacity</CardTitle>
            <InfoTip
              label="the work-in-progress limit"
              content="CasaVida runs at most three strategic initiatives at once. The limit is enforced in the tool, not in a policy document: a fourth cannot be started until an active one is completed or stopped."
            />
          </div>
          <Badge variant={atLimit ? 'warning' : 'success'}>
            <Layers className="h-3 w-3" aria-hidden="true" />
            {active} / {WIP_LIMIT} slots
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Slot indicator */}
        <div>
          <div className="flex gap-1.5" role="img" aria-label={`${active} of ${WIP_LIMIT} strategic delivery slots in use`}>
            {Array.from({ length: WIP_LIMIT }, (_, index) => (
              <div
                key={index}
                className={cn(
                  'h-2 flex-1 rounded-full',
                  index < active ? 'bg-brand-navy' : 'bg-muted',
                )}
              />
            ))}
          </div>

          <ul className="mt-3 space-y-1.5">
            {activeInitiatives.map((initiative) => (
              <li key={initiative.id} className="flex items-center gap-2 text-sm">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-teal"
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1 truncate text-foreground/90">
                  {initiative.name}
                </span>
                <span className="tabular shrink-0 text-xs text-muted-foreground">
                  {initiative.effortWeeks}w
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Team utilisation */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Team utilisation
          </h3>
          <ul className="space-y-2">
            {teams.map((team) => {
              const percentage = Math.min(team.utilisation * 100, 140);
              return (
                <li key={team.team}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="text-foreground/80">{team.label}</span>
                    <span
                      className={cn(
                        'tabular font-medium',
                        team.overloaded ? 'text-brand-risk' : 'text-muted-foreground',
                      )}
                    >
                      {team.allocated} / {team.capacity} wks
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn(
                        'h-full rounded-full',
                        team.overloaded ? 'bg-brand-risk' : 'bg-brand-teal',
                      )}
                      style={{ width: `${Math.min(percentage, 100)}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {(atLimit || overloaded.length > 0) && (
          <div className="rounded-lg border border-brand-gold/40 bg-brand-gold/10 p-3">
            <p className="flex items-start gap-2 text-xs leading-relaxed text-[#7A570F]">
              <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                <span className="font-semibold">Initiative overload warning. </span>
                {atLimit && `All ${WIP_LIMIT} strategic slots are committed. `}
                {overloaded.length > 0 &&
                  `${overloaded.map((team) => team.label).join(' and ')} ${overloaded.length === 1 ? 'is' : 'are'} allocated beyond capacity. `}
                Starting more work now would slow what is already running and squeeze the governance
                steps first.
              </span>
            </p>
          </div>
        )}

        <Link
          href="/portfolio"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-blue underline-offset-2 hover:underline"
        >
          Open the portfolio capacity gate
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardContent>
    </Card>
  );
}
