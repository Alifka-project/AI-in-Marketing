'use client';

import { useCallback, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { CalendarRange, Globe2, Loader2, RotateCcw, Users } from 'lucide-react';

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { SEGMENTS } from '@/data/segments';
import { PERIODS } from '@/data/markets';
import { COUNTRY_OPTIONS, DEFAULT_FILTERS, parseFilters } from '@/lib/filters';
import { cn } from '@/lib/utils';

/**
 * Global filter bar.
 *
 * Writes to the URL rather than to component state. Every page reads the same
 * search params on the server, so the filters apply consistently and a filtered
 * view can be shared as a link.
 */
export function FilterBar({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  const filters = parseFilters(Object.fromEntries(searchParams.entries()));

  const update = useCallback(
    (key: 'country' | 'segment' | 'period', value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value === DEFAULT_FILTERS[key]) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      const query = params.toString();
      startTransition(() => {
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      });
    },
    [pathname, router, searchParams],
  );

  const reset = useCallback(() => {
    startTransition(() => {
      router.replace(pathname, { scroll: false });
    });
  }, [pathname, router]);

  const isFiltered =
    filters.country !== DEFAULT_FILTERS.country ||
    filters.segment !== DEFAULT_FILTERS.segment ||
    filters.period !== DEFAULT_FILTERS.period;

  return (
    <div
      className={cn('flex flex-wrap items-center gap-2', className)}
      role="group"
      aria-label="Global data filters"
    >
      <div className="flex items-center gap-1.5">
        <Globe2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <label htmlFor="filter-country" className="sr-only">
          Filter by market
        </label>
        <Select value={filters.country} onValueChange={(value) => update('country', value)}>
          <SelectTrigger id="filter-country" className="h-8 w-[132px] text-xs">
            <SelectValue placeholder="All markets" />
          </SelectTrigger>
          <SelectContent>
            {COUNTRY_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value} className="text-xs">
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-1.5">
        <Users className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <label htmlFor="filter-segment" className="sr-only">
          Filter by customer segment
        </label>
        <Select value={filters.segment} onValueChange={(value) => update('segment', value)}>
          <SelectTrigger id="filter-segment" className="h-8 w-[190px] text-xs">
            <SelectValue placeholder="All segments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL" className="text-xs">
              All segments
            </SelectItem>
            {SEGMENTS.map((segment) => (
              <SelectItem key={segment.id} value={segment.id} className="text-xs">
                {segment.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-1.5">
        <CalendarRange className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <label htmlFor="filter-period" className="sr-only">
          Select reporting period
        </label>
        <Select value={filters.period} onValueChange={(value) => update('period', value)}>
          <SelectTrigger id="filter-period" className="h-8 w-[142px] text-xs">
            <SelectValue placeholder="Last 90 days" />
          </SelectTrigger>
          <SelectContent>
            {PERIODS.map((period) => (
              <SelectItem key={period.id} value={period.id} className="text-xs">
                {period.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isFiltered && (
        <Button
          variant="ghost"
          size="sm"
          onClick={reset}
          className="h-8 gap-1.5 text-xs text-muted-foreground"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset
        </Button>
      )}

      <span className="flex h-8 items-center" aria-live="polite">
        {pending && (
          <>
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
            <span className="sr-only">Updating results</span>
          </>
        )}
      </span>
    </div>
  );
}
