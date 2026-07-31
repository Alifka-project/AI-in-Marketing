import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  // Vite's built-in esbuild handles the automatic JSX runtime, so no separate
  // React plugin is needed — which also avoids a Vite major-version conflict
  // with the version Vitest pins.
  esbuild: {
    jsx: 'automatic',
    jsxImportSource: 'react',
  },
  test: {
    // Pure-logic suites run in node. Component suites opt into jsdom with a
    // `@vitest-environment jsdom` docblock, so the fast tests stay fast.
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    setupFiles: ['tests/setup.ts'],
    globals: false,
    restoreMocks: true,
    // Component suites drive real Radix portals; a contended CI runner needs
    // more than the 5s default per test.
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
      // `server-only` throws on import outside a React Server Component, which
      // is exactly the guard that keeps API keys out of the client bundle — so
      // it stays in the source. Point it at the package's own no-op here so the
      // provider's pure request-shape logic can be unit tested. The real guard
      // is unaffected in `next build`.
      'server-only': path.resolve(__dirname, 'node_modules/server-only/empty.js'),
    },
  },
});
