# Gherkin coverage worklist — baseline and uncovered-path classification

Task: `t_926f4a58` (qa). Companion to `t_7605085b` (dev), which builds the
coverage harness this worklist is scored against.

> **Status: BASELINE PENDING.** `pnpm run e2e:coverage` does not exist on
> `main` yet (commit `805db71`; `package.json` has `e2e`, `e2e:ui`,
> `e2e:gaps` and no coverage script, and no coverage dependency is installed).
> `t_7605085b` is building it. Everything below that is marked **measured**
> was produced on `805db71` with read-only commands; everything marked
> **pending** is filled in once the harness lands. No number in this file is
> invented.

---

## 1. Baseline numbers

| Metric | Baseline (Gherkin suite only) |
| --- | --- |
| Statements | *pending `pnpm run e2e:coverage`* |
| Branches | *pending* |
| Functions | *pending* |
| Lines | *pending* |
| Exclusion count | *pending the harness's own glob list; see §3 for the measured candidate set* |
| Wall time added to the e2e run | *pending* |

Record the figures here and in the `t_926f4a58` task result, from a single
run on `main` with no local modifications.

---

## 2. Denominator — what the percentage is over (measured)

Static import closure from `src/main.tsx`, resolving `./x.js` → `x.ts`
(NodeNext specifier style) and following barrels.

| Set | Count | Meaning |
| --- | --- | --- |
| `.ts`/`.tsx` under `src/` reachable from `src/main.tsx` | **51** | ships in the bundle; this is the denominator |
| `*.test.*` files under `src/` | **27** | test code, excluded by definition |
| non-test `src/` files NOT reachable from `src/main.tsx` | **4** | see §3 |

The 51 bundled files, by area:

- **Game core** (13): `game/index.ts`, `store.ts`, `content.ts`, `types.ts`,
  `navigation.ts`, `resolution.ts`, `services.ts`, `prediction.ts`,
  `caseView.ts`, `apparatus.ts`, `clock.ts`, `rng.ts`
- **Structure layer** (12): `game/structure/{index,registry,types,graph,
  regions,entry,capabilities,thresholds,conformance,layer0,briefing,live}.ts`
- **i18n** (3): `i18n/{index,ids,locale}.ts`
- **UI shell** (11): `App.tsx`, `main.tsx`, `ui/{state,mode,seed,display,
  shortcuts,keys,layout,format,chrome,status}.ts`
- **Components** (6): `ui/Overlays.tsx`, `ui/Dialer.tsx`, `ui/Field.tsx`,
  `ui/terminal/{index,Terminal,KeycapBar,Zone}`
- **Pages** (5): `ui/pages/{index,shared,terminal,bureau,kiosque}.ts`

## 3. Exclusion register (measured candidates)

Four non-test files under `src/` are never reached from `src/main.tsx` and so
cannot be covered by a browser run. They belong in the exclusion globs, not in
the denominator, and each needs a stated reason rather than a silent drop:

| File | Why it is not in the bundle |
| --- | --- |
| `src/game/structure/fixtures.ts` | Structure fixtures consumed only by `*.test.ts` and conformance specs. |
| `src/game/structure/capabilities.snapshot.ts` | Committed snapshot compared by `capabilities.test.ts`; data, not runtime. |
| `src/i18n/check.ts` | Row-budget / catalog checker driven by `pnpm run check:i18n` (a `vite-node` script), never by the app. |
| `src/i18n/schema.ts` | Catalog manifest used by `check.ts` and the i18n specs; not imported by the running UI. |

Plus the 27 `src/**/*.test.*` files, and `e2e/`, `scripts/`, `node_modules/`,
`dist/` outside `src/`. **Expected exclusion count: 31 files under `src/`**
(27 test + 4 non-bundled) — confirm against whatever globs `t_7605085b`
documents, and reconcile any difference here.

---

## 4. Buckets

1. **Dead code** — no caller, no path. Delete it; do not write a scenario.
2. **Defensive branch for an impossible state** — a guard against a state the
   app cannot construct. Leave it, justify it, do not chase the branch.
3. **Reachable behaviour needing a scenario** — a user can get here and no
   Gherkin scenario does. This is the work; grouped by game area in §6.
4. **Genuinely user-unreachable** — environment/platform guards whose other
   arm cannot occur under Playwright Chromium (SSR guards, private-mode
   storage throws). Leave it, justify it.

Every uncovered item gets exactly one bucket and one line of justification.

## 5. Pre-classified by source reading (buckets 2 and 4)

These do not depend on the coverage report: they are identified by reading the
source, and they are the items most likely to be mis-filed as "missing
scenario" once a report lists them. Confirm each is actually reported uncovered
before carrying it into the final worklist; drop any the suite already hits.

| Item | Bucket | Justification |
| --- | --- | --- |
| `src/App.tsx:76` — `typeof window === 'undefined' ? '' : window.location.search` | 4 | SSR guard; the app only ever runs in a browser, so the `''` arm has no user path. |
| `src/ui/display.ts:50` — `typeof matchMedia === 'function' &&` | 4 | Platform guard; `matchMedia` is always present in Playwright Chromium, so the short-circuit arm cannot be taken. |
| `src/ui/display.ts` — `storedSkipReveal()` `catch` | 4 | `localStorage` only throws in Safari private mode; unreachable in the Chromium/Pixel-7 projects. |
| `src/i18n/locale.ts:70-74` — `setStoredLocale()` `catch` | 4 | Same private-mode storage throw; not producible from the suite. |
| `src/i18n/locale.ts:82` — `typeof navigator === 'undefined'` → `return null` | 4 | Headless/SSR guard; `navigator` is always defined in the browser. |
| `src/i18n/locale.ts:89` — fallback `normalizeLocale(navigator.language)` | 4 | Only reached when `navigator.languages` is not an array, which Chromium never does. |
| `src/i18n/locale.ts:155` — `typeof document === 'undefined'` in `syncDocumentLang` | 4 | SSR guard in a module-scope effect; no browser path. |
| `src/game/store.ts:417` — `throw` on a `start.selectedCaseId` not on the opening bulletin | 2 | Defensive guard on the `?case=` deep link; no in-UI action can select a case that is not on the bulletin. Coverable only by deliberately booting a bad URL. |
| `src/game/structure/entry.ts:31` — `withEntry()` throw on an undeclared node | 2 | Guards a malformed spec; every registered spec is checked by the conformance suite, so the throw is unreachable at runtime. |
| `src/game/structure/entry.ts:62` — `entryPage()` throw on a missing entry node | 2 | Same invariant, re-checked at the point of use; unreachable for any registered structure. |
| `src/game/structure/entry.ts:67` — `entryPage()` throw on a mode-handover entry | 2 | A terminal node cannot be a session's opening page; no registry entry declares one. |

Note on 2 vs 3 for the `store.ts` / `entry.ts` throws: they *are* reachable
through the `?case=` and `?entry=` seed hooks documented in `src/ui/seed.ts`,
because the address bar is an input the e2e suite drives. They stay in bucket 2
because no *user* path reaches them and a scenario asserting a boot crash is
not user behaviour. If the team would rather see the branches green, they are
cheap to cover with one negative-seed scenario each — that is a decision for
`t_7605085b`'s follow-ups, not a silent reclassification.

## 6. Bucket 3 — reachable behaviour needing a scenario, by game area

*Per-file / per-branch rows are **pending** the coverage report.* What is
already **measured** is the structural scenario gap, from
`pnpm run e2e:gaps` on `805db71` — advisory, but it predicts where the
uncovered page-builder and navigation branches will land, because an edge no
scenario walks is a `buildPage` / `press` path no browser run executes.

Suite as it stands: 8 feature files
(`smoke`, `layer0-home-terminal`, `briefing-handoff`, `live-service`,
`kiosque`, `locale`, `input`, `screen-fit`).

**`pnpm run e2e:gaps` on `805db71`: 40/166 covered, 126 gaps**
(10 regions, 116 edges; no unknown/stale tags).

| Game area | Structure | Regions covered | Edges covered | Gaps |
| --- | --- | --- | --- | --- |
| Layer 0 (home terminal, junk inbox, raffle) | `layer0-inbox-check` | 1/3 | 7/22 | 17 |
| Handoff / briefing shift 1 | `briefing-1` | 1/3 | 3/17 | 16 |
| Briefing shift 2 | `briefing-2` | 0/3 | 2/22 | 23 |
| Briefing shift 3 | `briefing-3` | 1/4 | 2/30 | 31 |
| LIVE (incl. Kiosque services) | `live` | 13/13 | 10/49 | 39 |

Code likely to surface as bucket 3, by area — to be confirmed against the
report, not asserted:

- **Layer 0** — `game/structure/layer0.ts`, the `SOMMAIRE`/`MAILBOX`/
  `MESSAGE`/`SWEEPSTAKES` builders in `ui/pages/terminal.ts`.
- **Handoff** — the mode-handover nodes in `game/structure/briefing.ts` and
  the `MODE:*` transitions in `game/store.ts` / `game/navigation.ts`.
- **Briefing shifts** — `briefing-2` and `briefing-3` are the thinnest
  (0/3 and 1/4 regions): `INTERVENTION`, `CORRECTION`, `ANNULATION` and `LOG`
  in `ui/pages/bureau.ts`, plus `game/resolution.ts`.
- **LIVE issue resolution** — every region is tagged but only 10/49 edges;
  expect uncovered *return* edges (`*>SOMMAIRE`, `*>BULLETIN`) in
  `game/navigation.ts` and the back-paths of `ui/pages/bureau.ts`.
- **Kiosque services** — `ui/pages/kiosque.ts` and `game/services.ts`:
  `KIOSQUE>SERVICE_{ANNU,TAXI,FLEURS,STAGE}` and all four returns are
  untagged; `SERVICE_ANNU>SERVICE_ANNU` (repeat query) too.
- **Locales** — `i18n/locale.ts` precedence (`?lang=` → stored → navigator →
  default) minus the bucket-4 arms in §5; `locale.feature` exists, so expect
  the gap to be narrow.
- **Keyboard / touch** — `ui/shortcuts.ts`, `ui/keys.ts`,
  `ui/terminal/KeycapBar.tsx`, `ui/Dialer.tsx`. Split by project: `@desktop`
  scenarios never exercise touch paths and `@mobile` never exercises the
  physical-key bindings, so a branch can be uncovered in one project and
  covered in the merged report — read the merged report, and note which
  project covers each.

## 7. Fill-in procedure (once `pnpm run e2e:coverage` exists)

1. `git -C . status --porcelain` must be clean; run on `main`.
2. `pnpm run e2e:coverage`, capture the summary and the per-file uncovered
   list verbatim.
3. Put the four percentages and the exclusion count in §1 and in the task
   result; reconcile the harness's exclusion globs against §3.
4. For each uncovered file, list every uncovered line range and branch as a
   row: `file:line` | bucket | one-line justification. Cross off §5 first.
5. Group the bucket-3 rows under the §6 headings; each row names the scenario
   that would cover it, in one phrase.
6. Acceptance: no uncovered item without a bucket, and no bucket-3 item
   without a game area.
