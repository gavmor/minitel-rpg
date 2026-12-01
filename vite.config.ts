import vitestBdd from '@michaelhelvey/vitest-bdd';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

// videotex-ui is a React kit (peer deps react >= 18). We run it under preact/compat:
// every `react` / `react-dom` import inside the published dist resolves to Preact's
// compatibility layer, so there is no React in the bundle.
export default defineConfig({
  // Published at https://www.gavmor.com/minitel-rpg/ (GitHub Pages, gh-pages
  // branch), so the built index.html has to reference its assets under that
  // prefix; with the default base they would be absolute /assets/... and 404.
  // A host that serves the app from its own root (Fly) sets BASE_PATH=/.
  base: process.env.BASE_PATH ?? '/minitel-rpg/',
  // given/when/it with lazy $inputs/$subject in *.test.* files (compile-time
  // transform; inert everywhere else). Pinned to 2.x: 3.x requires vite-plus
  // (https://github.com/gavmor/vitest-bdd/issues/1).
  plugins: [preact(), vitestBdd()],
  resolve: {
    alias: {
      react: 'preact/compat',
      'react-dom': 'preact/compat',
      'react-dom/test-utils': 'preact/test-utils',
      'react/jsx-runtime': 'preact/jsx-runtime',
      'react/jsx-dev-runtime': 'preact/jsx-dev-runtime',
    },
  },
  // pnpm (with autoInstallPeers) installs videotex-ui's react/react-dom peers. Under Vitest the kit would
  // otherwise be externalized and loaded by Node, resolving those real React copies and
  // bypassing the aliases above. Inlining it puts it back through Vite's resolver.
  ssr: { noExternal: ['videotex-ui'] },
  test: {
    environment: 'jsdom',
    globals: true,
    // Playwright-BDD generates `.features-gen/**/*.spec.js` from the Gherkin
    // in `e2e/features`. Those are Playwright tests, not Vitest ones, and the
    // default `include` would otherwise pick up `*.spec.js` and fail on an
    // import of `@playwright/test`. `e2e/` itself holds no `*.test.*` file,
    // so excluding the generated output is enough.
    exclude: ['**/node_modules/**', '**/dist/**', '.features-gen/**'],
    // Process CSS instead of stubbing it away: the touch-target sizes and the
    // 16 px that keeps iOS from zooming on a focused zone are CSS, so the
    // tests read them back with getComputedStyle. Only our own component
    // stylesheets are imported from components, so this stays cheap.
    css: true,
    server: { deps: { inline: ['videotex-ui'] } },
  },
});
