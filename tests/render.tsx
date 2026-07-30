import type { ReactElement } from 'react';
import { render as rtlRender, type RenderOptions } from '@testing-library/react';

import { TooltipProvider } from '@/components/ui/tooltip';

/**
 * Render a page-level client component with the providers `AppShell` supplies
 * in the real application, so components under test behave exactly as they do
 * in the running app.
 */
export function renderWithProviders(ui: ReactElement, options?: Omit<RenderOptions, 'wrapper'>) {
  return rtlRender(ui, {
    wrapper: ({ children }) => <TooltipProvider>{children}</TooltipProvider>,
    ...options,
  });
}

export * from '@testing-library/react';
