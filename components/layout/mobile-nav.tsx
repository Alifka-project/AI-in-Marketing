'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Menu } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { CasaVidaLogo } from './logo';
import { NAV_GROUPS, NAV_ITEMS } from './nav-items';

/** Navigation drawer for tablet and mobile widths. */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const suffix = query ? `?${query}` : '';

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation menu">
          <Menu className="h-5 w-5" aria-hidden="true" />
        </Button>
      </SheetTrigger>

      <SheetContent side="left" className="p-0">
        <SheetHeader>
          <SheetTitle className="sr-only">Main navigation</SheetTitle>
          <CasaVidaLogo />
        </SheetHeader>

        <nav className="flex-1 overflow-y-auto px-3 pb-6" aria-label="Main">
          {NAV_GROUPS.map((group) => (
            <div key={group} className="mb-5 last:mb-0">
              <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {group}
              </p>
              <ul className="space-y-1">
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const active = isActive(item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={`${item.href}${suffix}`}
                        onClick={() => setOpen(false)}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'flex items-start gap-3 rounded-lg px-2.5 py-2.5 text-sm transition-colors',
                          active
                            ? 'bg-brand-navy text-white'
                            : 'text-foreground/80 hover:bg-secondary hover:text-brand-navy',
                        )}
                      >
                        <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                        <span className="flex flex-col gap-0.5">
                          <span className="font-medium leading-tight">{item.label}</span>
                          <span
                            className={cn(
                              'text-xs leading-snug',
                              active ? 'text-white/70' : 'text-muted-foreground',
                            )}
                          >
                            {item.description}
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
