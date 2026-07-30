import { Suspense } from 'react';

import { SyntheticBadge } from '@/components/shared/synthetic-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { FilterBar } from './filter-bar';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: string;
  description: string;
  /** Set false on pages where the global filters do not change the content. */
  showFilters?: boolean;
  actions?: React.ReactNode;
  className?: string;
}

/**
 * Standard page header: title, one-line purpose, global filters and the
 * synthetic-data label. Consistent placement across all eight routes.
 */
export function PageHeader({
  title,
  description,
  showFilters = true,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn('border-b border-border bg-card', className)}>
      <div className="px-4 py-5 sm:px-6 sm:py-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-brand-navy sm:text-2xl">
                {title}
              </h1>
              <SyntheticBadge className="sm:hidden" variant="compact" />
            </div>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted-foreground text-pretty">
              {description}
            </p>
          </div>

          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>

        {showFilters && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            {/* useSearchParams requires a Suspense boundary during static rendering. */}
            <Suspense fallback={<Skeleton className="h-8 w-[480px] max-w-full" />}>
              <FilterBar />
            </Suspense>
            <SyntheticBadge className="hidden sm:inline-flex" />
          </div>
        )}
      </div>
    </div>
  );
}

/** Consistent page body wrapper — matched padding and max width on every route. */
export function PageBody({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8', className)}>
      {children}
    </div>
  );
}

/** Section heading used inside page bodies. */
export function SectionHeading({
  title,
  description,
  actions,
  id,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h2 id={id} className="text-base font-semibold tracking-tight text-brand-navy">
          {title}
        </h2>
        {description && (
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground text-pretty">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
