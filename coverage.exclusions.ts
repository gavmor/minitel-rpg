/**
 * The coverage denominator, declared once.
 *
 * `vite.config.ts` hands these to `vite-plugin-istanbul` so the instrumented
 * build counts exactly these files, and `scripts/coverage-report.ts` reads the
 * same arrays back to print the exclusion register at the end of
 * `pnpm run e2e:coverage`. There is no second list anywhere: if a file is
 * counted, it is because these globs said so.
 *
 * ## Two kinds of exclusion, and why only one of them lives here
 *
 * A **file** leaves the denominator through a glob below. That is all Istanbul
 * and `nyc` offer by configuration — neither accepts a line or a branch arm, so
 * a *line* can only leave through an `istanbul ignore` hint written at the site
 * itself (`/* istanbul ignore next -- reason *\/`). Those hints are the second
 * half of this register and they are deliberately not duplicated here: a copy
 * kept in this file would be a list Istanbul never reads, free to drift from
 * the code it claims to describe. `scripts/coverage-report.ts` scans the
 * instrumented sources for them instead and prints each one with its reason, so
 * both halves of the register still surface in one place — the report — without
 * either half being written down twice.
 */

/** Everything that ships is counted. */
export const COVERAGE_INCLUDE = ['src/**/*.ts', 'src/**/*.tsx'];

export const COVERAGE_EXCLUDE = [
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
  // The structure layer's own checkers. Their only consumers are Vitest suites
  // — conformance.test.ts and structure.test.ts — so a measurement of what the
  // Gherkin suite exercises has nothing to say about them, and counting them
  // only depresses a percentage no scenario can ever raise. See decision 0001.
  'src/game/structure/conformance.ts',
  'src/game/structure/graph.ts',
  // Not application code, and never in the bundle: the harness that drives
  // the app, the maintenance scripts, the retired probes, dependencies.
  'e2e/**',
  'scripts/**',
  'harness/**',
  'node_modules/**',
];
