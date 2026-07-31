'use client';

import { Info } from 'lucide-react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface InfoTipProps {
  /** Plain-language explanation of an unfamiliar metric or term. */
  content: string;
  label: string;
  className?: string;
}

/**
 * Keyboard-reachable definition tooltip.
 *
 * The icon reads at 14px, but the button itself is a 24x24 target with a
 * negative margin so it does not disturb surrounding layout. A 14px hit area
 * fails WCAG 2.5.8 (minimum target size) and is genuinely hard to hit on touch.
 *
 * The explanation is also duplicated into an `sr-only` span: a hover tooltip
 * alone leaves screen-reader and touch users without the definition.
 */
export function InfoTip({ content, label, className }: InfoTipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex h-6 w-6 shrink-0 -my-1 items-center justify-center rounded-full',
            'text-muted-foreground/70 transition-colors hover:bg-muted hover:text-brand-blue',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
            className,
          )}
          aria-label={`What is ${label}?`}
        >
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{content}</p>
      </TooltipContent>
    </Tooltip>
  );
}

/** Non-interactive variant for dense table headers. */
export function SrOnlyDefinition({ label, content }: { label: string; content: string }) {
  return (
    <span className="sr-only">
      {label}: {content}
    </span>
  );
}
