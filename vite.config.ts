import { fileRoutes } from 'filesystem-routing/vite';
import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';

/** The backend. */
const api = process.env.HIE_API_URL ?? 'http://127.0.0.1:8080';

export default defineConfig({
  // Turnkey client mode: no index.html and no mount file — the plugin generates
  // the entries around src/App.tsx (wrapped in src/Document.tsx) and `vite build`
  // prerenders the shell into a purely static dist/client.
  plugins: [
    // `extensions` makes @solidjs/vite-plugin also compile the `?pick=` route
    // modules the fileRoutes plugin emits (their ids end in a query string).
    solid({ start: true, extensions: ['.jsx', '.tsx'], diagnostics: true }), // add `ssr: true` for streaming SSR
    fileRoutes({ types: true }),
  ],
  server: {
    // The Google OAuth redirect URI is registered against this exact origin
    // (http://localhost:3005), so the port must not drift.
    port: 3005,
    strictPort: true,
    // HieBackend (Rust/axum). Session cookies stay same-origin through the
    // proxy. `pnpm serve` uses it too, for the built login site and app together.
    proxy: Object.fromEntries(
      [
        'auth',
        'wallet',
        'users',
        'kyc',
        'transfers',
        'family',
        'split-links',
        'earn',
        'crypto',
        'offramp',
        'onramp',
      ].map((path) => [`^/${path}(/|\\?|$)`, api]),
    ),
  },
  preview: { port: 3005, strictPort: true },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./vitest-setup.ts'],
    // if you have few tests, try commenting this
    // out to improve performance:
    isolate: false,
  },
  build: {
    target: 'esnext',
    assetsInlineLimit: 0,
  },
});
