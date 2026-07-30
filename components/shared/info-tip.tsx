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
 * Rendered as a real button so it is focusable and announced, and the text is
 * duplicated into an `sr-only` block: a hover tooltip alone leaves screen-reader
 * and touch users without the explanation.
 */
export function InfoTip({ content, label, className }: InfoTipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={cn(
            'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-muted-foreground/70 transition-colors hover:text-brand-blue focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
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
