/**
 * End-to-end configuration: Playwright runner, Gherkin features via
 * playwright-bdd.
 *
 * Nothing here parses Gherkin, runs scenarios or formats a report — all three
 * belong to playwright-bdd and Playwright, and the point of this file is to
 * configure them rather than to reimplement any of it. `defineBddProject()`
 * generates one `*.spec.js` per feature into `.features-gen/<project>/` and
 * hands back the `{ name, testDir }` a Playwright project wants.
 *
 * ## Two projects, one feature set
 *
 * `desktop` and `phone` read the same `e2e/features`, and each filters by tag
 * at *generation* time:
 *
 *   - untagged scenario  -> generated for both projects
 *   - `@desktop`         -> desktop only (a phone has no physical keyboard)
 *   - `@mobile`          -> phone only (touch, soft keyboard, 412x915)
 *
 * Tag filtering is `defineBddConfig`'s own `tags` option, which is a Cucumber
 * tag expression; it is not `grep`, so a filtered-out scenario is never
 * generated and never shows up as a skip.
 *
 * ## Determinism
 *
 * The page is seeded through the URL rather than through a hook injected at
 * runtime: `?seed=` pins the rng and the clock, `?baud=off` turns off the
 * 1200-baud reveal so a page is complete on the first frame, `?lang=` picks
 * the catalog, and `?mode=` picks the opening layer. See `src/ui/seed.ts` and
 * `e2e/pages/Terminal.ts`, which is the only place that builds the query.
 *
 * `timezoneId` is pinned because the access log's stamps are formatted from
 * the local clock (`formatStamp` in `src/game/clock.ts`), so a CI box in UTC
 * and a laptop in Paris would otherwise disagree about what the screen says.
 *
 * ## Sharding
 *
 * Not configured here, deliberately: Playwright's own `--shard=i/n` works on
 * generated BDD specs like any other spec, so a CI job that wants three
 * shards runs `pnpm run e2e -- --shard=1/3` and so on. Each shard regenerates
 * its own `.features-gen`, so the shards do not have to share a filesystem.
 *
 * ## The server
 *
 * `vite preview` serves the *built* app, and it serves it under the same
 * `/minitel-rpg/` base the published site uses, so the e2e run exercises the
 * asset paths that actually ship. `webServer.command` therefore builds first:
 * `pnpm run build` is `tsc --noEmit && vite build`, which is a few seconds and
 * is the difference between testing this tree and testing whatever `dist/`
 * happened to hold.
 */
import { defineConfig, devices } from '@playwright/test';
import { defineBddProject } from 'playwright-bdd';

import { COVERAGE } from './e2e/coverage';

/** Must match `base` in vite.config.ts; the published site serves from it. */
export const BASE_PATH = '/minitel-rpg/';

/**
 * `vite preview`'s default, and the one knob that lets two checkouts run the
 * suite at the same time.
 *
 * `--strictPort` below means this is the port or nothing, so overlapping runs
 * on one port fail rather than quietly serving each other's build. Four cards
 * hand-edited this constant to 4273, 4287, 4317 and 4318 and committed none of
 * it; `E2E_PORT` is the same edit, made once. A run that sets it also wants a
 * checkout of its own — see `coverage.lock.ts` for why a port alone is not
 * enough to share a working directory.
 */
export const PORT = Number(process.env.E2E_PORT ?? 4173);

export const BASE_URL = `http://127.0.0.1:${PORT}${BASE_PATH}`;

/**
 * The one feature/step set; both projects read it and filter by tag.
 *
 * `fixtures.ts` is listed under `steps` on purpose: playwright-bdd reads the
 * step files to work out which custom `test` the generated specs must import,
 * and the fixtures file is where that `test` is defined. Leave it out and
 * generation fails with "Can't guess test instance".
 *
 * `missingSteps: 'fail-on-gen'` is the default and is deliberate now that
 * every feature has its glue. This repository wrote its Gherkin ahead of the
 * step definitions, and while it did, generation ran under `'skip-scenario'`
 * so an unimplemented scenario was reported as pending by name rather than
 * taking the implemented ones down with it. That phase is over: from here a
 * scenario whose step quietly stops being covered must break the build, not
 * vanish into a pending count nobody reads.
 */
const bdd = {
  featuresRoot: 'e2e',
  features: 'e2e/features/**/*.feature',
  steps: ['e2e/fixtures.ts', 'e2e/parameters.ts', 'e2e/steps/**/*.steps.ts'],
  missingSteps: 'fail-on-gen' as const,
};

export default defineConfig({
  // A stray `@only` must not quietly shrink a CI run to one scenario.
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Claims this working directory for the run and, under COVERAGE=1, empties
  // `.nyc_output/` so a measured run can never inherit the previous run's
  // counters — nor have its own deleted by a second run. See
  // `coverage.lock.ts`.
  globalSetup: './e2e/coverage.ts',
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list']],
  use: {
    baseURL: BASE_URL,
    timezoneId: 'Europe/Paris',
    trace: 'on-first-retry',
  },
  projects: [
    {
      ...defineBddProject({
        name: 'desktop',
        ...bdd,
        tags: 'not @mobile',
      }),
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // Pixel 7: 412x915, deviceScaleFactor 2.625, isMobile and hasTouch both
      // true — the geometry harness/probe.mjs measures the phone defects at.
      ...defineBddProject({
        name: 'phone',
        ...bdd,
        tags: 'not @desktop',
      }),
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: {
    command: `pnpm run build && pnpm exec vite preview --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: BASE_URL,
    // Under COVERAGE=1 the build is a *different* build — Istanbul counters
    // compiled in — so a preview server left running from an ordinary `pnpm
    // run e2e` must not be reused: it would serve uninstrumented assets and
    // the run would report no coverage at all rather than failing.
    reuseExistingServer: !process.env.CI && !COVERAGE,
    timeout: 120_000,
  },
});
