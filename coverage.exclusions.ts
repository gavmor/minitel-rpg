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
  // The guard predicates, collected in one file so this reason can be stated
  // once. A `Guard`'s `test()` is evaluated only by `edgesFrom()` in
  // `graph.ts`, whose callers are `conformance.ts` (excluded above), the
  // Vitest suites, and `store.ts`'s `reachableEdges` computed, which nothing
  // subscribes to — and signals compute lazily, so that one never runs. The
  // nodes, edges and effect costs the live `capabilitiesOf()` reads stay in
  // the spec files and stay counted. See decision 0002.
  //
  // Guards and only guards may live behind this line, and that is not left to
  // the file's header: `structure.test.ts`'s "guards.ts membership rule"
  // fails on any export that is not a `Guard`, a listed factory returning
  // one, or one of the three named `StageCount` accessors.
  //
  // Revisit trigger, inherited from decision 0001 and binding here: **if a
  // shipped consumer of `reachableEdges` is ever wired — F5 adopting decision
  // 0001's option 1 — the predicates become scenario-reachable and every
  // instrument of decision 0002 is void.** This glob comes back out, and so
  // do all six `istanbul ignore` hints in `regions.ts`, `registry.ts` and
  // `store.ts`. The guards are precisely what such a consumer would begin
  // evaluating, so the trigger governs this line at least as directly as it
  // governs the two above it. The glob is its own commit so that firing it is
  // a one-line revert.
  'src/game/structure/guards.ts',
  // Not application code, and never in the bundle: the harness that drives
  // the app, the maintenance scripts, the retired probes, dependencies.
  'e2e/**',
  'scripts/**',
  'harness/**',
  'node_modules/**',
];
