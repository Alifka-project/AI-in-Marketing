import { cn } from '@/lib/utils';

/**
 * Formula display.
 *
 * Long single-line formulas were previously set `whitespace-nowrap` inside a
 * scrolling box, which clipped them mid-word — the reader saw
 * "incremental gross margin − c…" and had to discover the horizontal scroll.
 *
 * Single-line formulas now wrap on narrow viewports and stay on one line when
 * there is room. Multi-line formulas (`pre`) keep their formatting and scroll,
 * because re-wrapping an aligned block destroys the alignment that makes it
 * readable.
 */
export function FormulaBlock({
  children,
  multiline = false,
  className,
}: {
  children: React.ReactNode;
  multiline?: boolean;
  className?: string;
}) {
  if (multiline) {
    return (
      <div className={cn('scroll-x rounded-lg bg-brand-navy', className)}>
        <pre className="w-max min-w-full px-4 py-3 font-mono text-[11px] leading-relaxed text-white sm:text-xs">
          {children}
        </pre>
      </div>
    );
  }

  return (
    <p
      className={cn(
        'rounded-lg bg-brand-navy px-4 py-3 font-mono text-[11px] leading-relaxed text-white',
        'break-words sm:text-xs',
        className,
      )}
    >
      {children}
    </p>
  );
}
