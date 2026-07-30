'use client';

import { Suspense, useEffect, useState } from 'react';

import { TooltipProvider } from '@/components/ui/tooltip';
import { Skeleton } from '@/components/ui/skeleton';
import { CasaVidaLogo } from './logo';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

/**
 * Nav reads the current query string so global filters survive navigation,
 * which means it depends on `useSearchParams` and must sit behind a Suspense
 * boundary for static prerendering to succeed.
 */
function SidebarFallback({ collapsed }: { collapsed: boolean }) {
  return (
    <aside
      className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-card lg:flex ${
        collapsed ? 'w-[76px]' : 'w-[264px]'
      }`}
      aria-hidden="true"
    >
      <div className="flex h-16 items-center border-b border-border px-4">
        <CasaVidaLogo showWordmark={!collapsed} />
      </div>
      <div className="space-y-2 p-3">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-9 w-full" />
        ))}
      </div>
    </aside>
  );
}

function TopbarFallback() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <Skeleton className="h-5 w-40" />
        <div className="ml-auto flex items-center gap-2">
          <Skeleton className="h-8 w-16" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>
      </div>
    </header>
  );
}

const STORAGE_KEY = 'casavida:sidebar-collapsed';

/**
 * Application shell.
 *
 * Client-side only because the sidebar collapse state is interactive and
 * persisted. Page content is passed through as `children`, so every route
 * underneath stays a server component and its data is rendered on the server.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);

  // Read persisted preference after mount — reading localStorage during render
  // would produce a server/client markup mismatch.
  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(STORAGE_KEY) === 'true');
    } catch {
      // Private browsing or blocked storage: fall back to the expanded default.
    }
  }, []);

  const toggle = () => {
    setCollapsed((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Persistence is a convenience, never a requirement.
      }
      return next;
    });
  };

  return (
    <TooltipProvider delayDuration={200} skipDelayDuration={400}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="flex min-h-dvh w-full">
        <Suspense fallback={<SidebarFallback collapsed={collapsed} />}>
          <Sidebar collapsed={collapsed} onToggle={toggle} />
        </Suspense>

        <div className="flex min-w-0 flex-1 flex-col">
          <Suspense fallback={<TopbarFallback />}>
            <Topbar />
          </Suspense>
          <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
            {children}
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
