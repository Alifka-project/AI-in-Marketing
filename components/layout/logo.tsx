import { cn } from '@/lib/utils';

/**
 * CasaVida wordmark.
 *
 * Drawn inline as SVG rather than loaded as an image so it stays crisp at any
 * size, inherits brand colours from the design tokens, and adds no network
 * request to first paint.
 */
export function CasaVidaLogo({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg
        viewBox="0 0 32 32"
        className="h-8 w-8 shrink-0"
        role="img"
        aria-label="CasaVida"
        focusable="false"
      >
        <rect width="32" height="32" rx="8" fill="#123047" />
        {/* Roofline over an open doorway — "casa". */}
        <path
          d="M6.5 15.5 16 7.5l9.5 8"
          fill="none"
          stroke="#D9A441"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.5 15.2v9.3h13V15.2"
          fill="none"
          stroke="#F4F6F9"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Leaf in the doorway — "vida". */}
        <path
          d="M16 24.5v-4.2c0-2 1.5-3.6 3.4-3.6-.1 2.1-1.5 3.8-3.4 4.2z"
          fill="#1C7C7D"
        />
        <path
          d="M16 24.5v-2.8c0-1.7-1.3-3-2.9-3 .1 1.8 1.3 3.2 2.9 3.5z"
          fill="#1C7C7D"
          opacity="0.75"
        />
      </svg>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-tight text-brand-navy">
            Casa<span className="text-brand-teal">Vida</span>
          </span>
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Growth Engine
          </span>
        </span>
      )}
    </span>
  );
}
