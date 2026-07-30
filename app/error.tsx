'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { LayoutDashboard, RefreshCw, TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';

/**
 * Route-level error boundary.
 *
 * Shows what failed and what the reader can do about it, rather than a blank
 * screen. The digest is surfaced because it is the only handle a developer has
 * on a production stack trace.
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // In a real deployment this would go to the error-tracking service.
    console.error('Unhandled error in CasaVida Growth Engine:', error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-16 text-center sm:py-24">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-risk/10">
        <TriangleAlert className="h-6 w-6 text-brand-risk" aria-hidden="true" />
      </span>

      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-brand-navy">
        Something went wrong on this page
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        The page could not be rendered. No data has been changed and no action has been taken —
        every decision in this platform requires an explicit human approval, so nothing was
        submitted on your behalf.
      </p>

      {error.digest && (
        <p className="mt-3 rounded-md bg-muted px-3 py-1.5 font-mono text-xs text-muted-foreground">
          Reference: {error.digest}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Button onClick={reset}>
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/">
            <LayoutDashboard aria-hidden="true" />
            Back to the cockpit
          </Link>
        </Button>
      </div>
    </div>
  );
}
