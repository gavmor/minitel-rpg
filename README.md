# Minitel RPG

A roleplaying game played entirely through French Videotex (Minitel/Teletel).
No world outside the terminal: every scene is a 40x25 screen, every verb a Minitel key.

Source texts: Philip K. Dick (Calibre library, `~/cubby/lib-of-al`). See `docs/pkd-interfaces.md`.

## Install

```sh
pnpm install       # also runs `lefthook install` via `prepare`
```

That second half matters. CI runs the end-to-end suite and nothing else, so
the commit hook is still the only thing standing between a translated catalog
and a row that falls off the 40-column screen. If you cloned before the hook
existed, or you ever see commits going through without it, run
`pnpm exec lefthook install` once.

Staging a locale catalog, `src/i18n/schema.ts`, `src/game/content.ts` or
`src/ui/format.ts` makes `git commit` run `pnpm run i18n:verify` (key parity
and ICU), `pnpm run check:types` (every id has a constraint in the manifest)
and `pnpm run check:i18n` (fold, width, line budget) — about 2.5 s. Every other
commit skips the hook in about 20 ms. `lefthook.yml` says why.

Note for non-Linux machines: `@formatjs/cli` and `lefthook` both ship native
binaries as optional per-platform packages, so install from your own machine
rather than copying someone else's `node_modules`.

## Tests

```sh
pnpm test              # Vitest: the game, the catalogs, the composed frame (jsdom)
pnpm run e2e           # Playwright: the user stories, in a real browser
pnpm run e2e:ui        # the same, in Playwright UI mode
pnpm run e2e:coverage  # the same, reporting which code paths the stories reach
```

The two do not overlap, on purpose.

**`pnpm test`** is the unit and rendering suite: the rules of the game, the
catalogs, the 40x25 arithmetic, and the DOM contracts a component owns. It
runs under jsdom, which has no layout engine, so it cannot answer a question
about pixels.

**`pnpm run e2e`** is every _journey_ — switching the terminal on, working an
issue, the briefing shifts, the Kiosque, the raffle, playing with a thumb —
written as Gherkin under `e2e/features/` and run by [playwright-bdd] against
the built app served by `vite preview`. Both scripts are `bddgen &&
playwright test`: `bddgen` compiles each `.feature` into a Playwright spec
under `.features-gen/`, and Playwright runs those.

**`pnpm run e2e:coverage`** is the project's coverage measure: the same suite
over an Istanbul-instrumented build, reporting statements, branches, functions
and lines for the `src/**` that ships, and naming every line, branch arm and
function no scenario reaches. Nothing from `pnpm test` is merged into it. See
[`e2e/README.md`](e2e/README.md#code-coverage) for the baseline and the cost.

Two projects read the same features and filter by tag at generation time:

| project   | device                                    | runs                      |
| --------- | ----------------------------------------- | ------------------------- |
| `desktop` | Desktop Chrome                            | everything `not @mobile`  |
| `phone`   | Pixel 7 — 412x915, `isMobile`, `hasTouch` | everything `not @desktop` |

So an untagged scenario runs on both, which is the common case and should
stay that way. Tag a scenario only where the behaviour genuinely differs:
`@desktop` for the physical keyboard (a phone has none), `@mobile` for touch
and soft-keyboard geometry. The per-area tags (`@live`, `@kiosque`, `@locale`
and so on) are for `--grep`, not for selection.

`e2e/README.md` has the rest: the step vocabulary, the page objects, how the
screen is read, and how a scenario seeds the game through the URL.

`pnpm run e2e` is deliberately **not** in `lefthook.yml`. It builds the app
and starts two browsers; the pre-commit hook is for checks that answer in
seconds. `pnpm test` is in the hook, gated on `src/**`.

## CI

Two workflows, and between them every push is covered exactly once:

- `.github/workflows/e2e.yml` runs `pnpm run e2e` on every branch push
  **except** `main`, and is also `workflow_call`-able.
- `.github/workflows/deploy-pages.yml` runs on a push to `main`: it calls the
  e2e workflow as a `needs:` job and publishes `dist/` to the `gh-pages`
  branch only if that passes. A red suite skips the deploy.

A push to `main` therefore runs the suite once, as the deploy gate, rather
than twice. Generation is set to `missingSteps: 'fail-on-gen'`, so a feature
step with no definition fails the run instead of being reported pending:
green means every scenario passed, not "the implemented ones passed".

## Languages

French (`src/i18n/fr.json`) is the base catalog. Precedence at boot is
`?lang=` > localStorage (the switcher) > `navigator.language` > `fr`.

The English catalog (`src/i18n/en.json`) is an UNREVIEWED FIRST DRAFT. It keeps
the Bureau's terse voice but has not been tightened by a human. Read it on the
rendered 40x25 screens (`pnpm run dev`) before any deploy.

## Status

Concept stage. Candidate premises live in `docs/premises/`.

[playwright-bdd]: https://vitalets.github.io/playwright-bdd/
