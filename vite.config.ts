import vitestBdd from '@michaelhelvey/vitest-bdd';
import preact from '@preact/preset-vite';
import istanbul from 'vite-plugin-istanbul';
import { defineConfig } from 'vitest/config';

/**
 * ## Coverage mode (`COVERAGE=1`)
 *
 * `pnpm run e2e:coverage` builds the app **once more** with Istanbul counters
 * compiled into it, so the Gherkin suite's own code coverage can be read back
 * out of the browser. Nothing below changes the normal build: with `COVERAGE`
 * unset the plugin is not in the array at all and `build.sourcemap` is
 * `false`, which is Vite's default.
 *
 * Why instrument the source rather than read Chromium's V8 coverage through
 * `page.coverage`: V8 reports byte ranges over the *bundle*, so every number
 * has to be mapped back through a source map and the branch arms have to be
 * inferred. Istanbul counts the arms the compiler actually saw — every `if`,
 * `? :`, `??`, `||`, `&&`, default parameter and `switch` case is a counter in
 * the module itself — and the coverage object it emits is keyed by the
 * original `src/**` path, so nothing is remapped and the two Playwright
 * projects merge by addition. This is the setup documented at
 * github.com/mxschmitt/playwright-test-coverage (vite-plugin-istanbul + nyc),
 * which is where the `beforeunload` collector in `e2e/fixtures.ts` comes from
 * too.
 *
 * ### The denominator, in one place
 *
 * `COVERAGE_INCLUDE` / `COVERAGE_EXCLUDE` are the only declaration of which
 * files are counted; `nyc` is run without a config of its own and reports
 * exactly the files these globs produced. A module is in the report when the
 * plugin instrumented it **and** Vite put it in the bundle, so the
 * denominator is "the code that ships" by construction: a file no shipping
 * module imports (`src/game/structure/fixtures.ts`, the snapshots) never
 * reaches the browser and so is never counted. The excludes below say that
 * out loud anyway, so the intent survives someone importing one by accident.
 */
const COVERAGE_INCLUDE = ['src/**/*.ts', 'src/**/*.tsx'];

const COVERAGE_EXCLUDE = [
  // Vitest's own suites. They are not shipped and they are not the Gherkin
  // suite, which is the whole point of this measurement.
  'src/**/*.test.ts',
  'src/**/*.test.tsx',
  // Test-only material under src/: conformance fixtures, the recorded
  // capability snapshot, the jsdom harness the onboarding specs mount. Each
  // is imported by `*.test.*` and by nothing that ships.
  'src/**/fixtures.ts',
  'src/**/*.snapshot.ts',
  'src/**/harness.tsx',
  // Not application code, and never in the bundle: the harness that drives
  // the app, the maintenance scripts, the retired probes, dependencies.
  'e2e/**',
  'scripts/**',
  'harness/**',
  'node_modules/**',
];

const coverage = process.env.COVERAGE === '1';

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
  plugins: [
    preact(),
    vitestBdd(),
    // `forceBuildInstrument` because the e2e run serves the *built* app
    // through `vite preview`; without it the plugin only instruments the dev
    // server. `requireEnv: false` because the gate is `COVERAGE` above, not
    // the plugin's own `VITE_COVERAGE`.
    ...(coverage
      ? [
          istanbul({
            include: COVERAGE_INCLUDE,
            exclude: COVERAGE_EXCLUDE,
            extension: ['.ts', '.tsx'],
            requireEnv: false,
            forceBuildInstrument: true,
          }),
        ]
      : []),
  ],
  // Istanbul instruments after Preact's JSX transform, so it needs the
  // upstream map to put a counter back on the line the author wrote.
  build: { sourcemap: coverage },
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
