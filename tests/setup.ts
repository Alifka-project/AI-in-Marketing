import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';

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
