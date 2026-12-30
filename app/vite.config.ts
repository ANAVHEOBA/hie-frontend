import { fileRoutes } from 'filesystem-routing/vite';
import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';

export default defineConfig(({ command }) => ({
  // The production build is served under /app/ on the main domain (so it shares
  // the login page's session cookie); dev serves at the root. This drives the
  // router base (import.meta.env.BASE_URL in src/router.ts) AND every asset URL,
  // so routes resolve under /app/ and no manual index.html rewrite is needed.
  base: command === 'build' ? '/app/' : '/',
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
    port: 3000,
    // Same backend as hie-frontend; localhost cookies are shared across
    // ports, so the session from the login flow on :3005 works here too.
    proxy: {
      '/auth': 'http://127.0.0.1:8080',
      '/wallet': 'http://127.0.0.1:8080',
      '/users': 'http://127.0.0.1:8080',
      '/transfers': 'http://127.0.0.1:8080',
      '/family': 'http://127.0.0.1:8080',
      '/split-links': 'http://127.0.0.1:8080',
      '/earn': 'http://127.0.0.1:8080',
      '/crypto': 'http://127.0.0.1:8080',
      '/kyc': 'http://127.0.0.1:8080',
      '/offramp': 'http://127.0.0.1:8080',
      '/onramp': 'http://127.0.0.1:8080',
    },
  },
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
}));
