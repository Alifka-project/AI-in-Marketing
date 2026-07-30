import { FlaskConical } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * Synthetic-data label.
 *
 * Present on every screen. Anyone who lands on a single page in isolation —
 * from a shared link, a screenshot or a projector — must be able to see that
 * nothing here describes real customers or real commercial results.
 */
export function SyntheticBadge({
  className,
  variant = 'default',
}: {
  className?: string;
  variant?: 'default' | 'compact';
}) {
  if (variant === 'compact') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-md border border-brand-gold/40 bg-brand-gold/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#8A6412]',
          className,
        )}
      >
        <FlaskConical className="h-3 w-3" aria-hidden="true" />
        Synthetic
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border border-brand-gold/40 bg-brand-gold/15 px-2 py-1 text-xs font-medium text-[#8A6412]',
        className,
      )}
    >
      <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Synthetic demonstration data
    </span>
  );
}

/** Longer-form disclaimer used at the foot of each page. */
export function SyntheticNotice({ className, children }: { className?: string; children?: React.ReactNode }) {
  return (
    <p className={cn('text-xs leading-relaxed text-muted-foreground', className)}>
      <span className="font-medium text-[#8A6412]">Synthetic demonstration data.</span>{' '}
      {children ??
        'Every customer, figure and result in this platform is generated for an academic demonstration. Nothing here describes CasaVida’s actual customers, financial performance or commercial results, and no figure should be used to estimate them.'}
    </p>
  );
}
