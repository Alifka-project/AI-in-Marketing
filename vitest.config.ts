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
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
