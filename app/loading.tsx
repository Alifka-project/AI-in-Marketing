import { Skeleton } from '@/components/ui/skeleton';

/**
 * Shared route-loading skeleton.
 *
 * Mirrors the standard page layout — header block, filter row, KPI strip, then
 * content panels — so the transition into a real page does not jump.
 */
export default function Loading() {
  return (
    <>
      <div className="border-b border-border bg-card px-4 py-5 sm:px-6 sm:py-6">
        <Skeleton className="h-7 w-72 max-w-full" />
        <Skeleton className="mt-3 h-4 w-[36rem] max-w-full" />
        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
          <Skeleton className="h-8 w-[132px]" />
          <Skeleton className="h-8 w-[190px]" />
          <Skeleton className="h-8 w-[142px]" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1600px] space-y-8 px-4 py-6 sm:px-6 sm:py-8">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-[124px] w-full rounded-xl" />
          ))}
        </div>

        <div className="grid gap-4 xl:grid-cols-[1.15fr_1fr]">
          <Skeleton className="h-[420px] w-full rounded-xl" />
          <Skeleton className="h-[420px] w-full rounded-xl" />
        </div>

        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-[360px] w-full rounded-xl" />
          ))}
        </div>
      </div>
    </>
  );
}
