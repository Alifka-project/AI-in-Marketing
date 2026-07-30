import Link from 'next/link';
import { Compass, MapPinOff } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { NAV_ITEMS } from '@/components/layout/nav-items';

export default function NotFound() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 text-center sm:py-24">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-navy/5">
        <MapPinOff className="h-6 w-6 text-brand-navy" aria-hidden="true" />
      </span>

      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-brand-navy">
        That page does not exist
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        The address you followed is not part of the CasaVida Growth Engine. It may have been renamed,
        or the link may have been mistyped.
      </p>

      <Button asChild className="mt-6">
        <Link href="/">
          <Compass aria-hidden="true" />
          Back to the cockpit
        </Link>
      </Button>

      <nav aria-label="All sections" className="mt-10 w-full">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Or jump to a section
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex items-start gap-2.5 rounded-lg border border-border bg-card p-3 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" aria-hidden="true" />
                  <span>
                    <span className="block text-sm font-medium text-brand-navy">{item.label}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                      {item.description}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
