import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

/**
 * Testing Library's default 1000ms async timeout is comfortable on an idle
 * developer machine and marginal on a loaded CI runner — these suites drive
 * real Radix portals and React Hook Form validation, and were observed failing
 * intermittently when a build was running alongside them. The assertions are
 * correct; they just need headroom that does not depend on how busy the host
 * happens to be.
 */
configure({ asyncUtilTimeout: 5_000 });

/**
 * Shared test setup.
 *
 * Only applies to suites running in jsdom — the guards below make it a no-op
 * for the node-environment logic suites.
 */
if (typeof window !== 'undefined') {
  // Radix primitives rely on browser APIs jsdom does not implement.
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    });
  }

  if (!window.ResizeObserver) {
    window.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }

  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => {};
  }

  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
    Element.prototype.setPointerCapture = () => {};
    Element.prototype.releasePointerCapture = () => {};
  }

  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });
}
