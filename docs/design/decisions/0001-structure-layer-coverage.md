# 0001 — The structure layer and the Gherkin coverage denominator

- **Status:** Accepted
- **Date:** 2026-12-01
- **Decider:** cto (`t_95b4ce79`)
- **Supersedes:** the open question in `docs/testing/coverage-worklist.md` §5(b)
- **Inputs:** `t_229a478d` (option 2 scoped), `t_310c9c1d` (option 1 scoped),
  `t_65aa5ac3` (option 3 performed on a scratch branch and measured)
- **Measured against:** `src/game/structure/**` and `src/game/store.ts` are
  byte-identical from `dbd57dd` to `430a712` (`git diff dbd57dd..HEAD --` on
  those paths is empty), so every number the three scoping cards produced still
  holds at today's HEAD.

---

## Decision

**Option 2, and only option 2: exclude `src/game/structure/conformance.ts` and
`src/game/structure/graph.ts` from the Gherkin coverage denominator by glob.**

- **Option 3 (delete the unread half) is rejected.** Not deferred — rejected.
- **Option 1 (wire a consumer of `reachableEdges`) is not a coverage change and
  is not scheduled by this decision.** It is re-filed as a product question
  about whether the structure should *rule* or *describe*, for Gavin.
- The structure layer **stays**, guards and conformance checker included.
- This does **not** reach 100 %. 129 structure-layer items survive the
  exclusion; retiring them is a separate, scoped follow-up (F3) and the gap is
  declared, not papered over.

---

## Reasoning

### 1. The worklist put these two files in the wrong bucket, and that is the whole case

`conformance.ts` and `graph.ts` are classified in §7 as **bucket 1 — dead
code**. They are not dead code. They are **test-only material that happens to
live under `src/`** — precisely the category `coverage.exclusions.ts` already
excludes by established precedent:

```ts
  // Test-only material under src/: conformance fixtures, the recorded
  // capability snapshot, the jsdom harness the onboarding specs mount.
  'src/**/fixtures.ts',
  'src/**/*.snapshot.ts',
  'src/**/harness.tsx',
```

`fixtures.ts` is excluded for being imported only by `conformance.test.ts`.
`conformance.ts` is imported by exactly the same file. The register already
contains the principle; it was applied to the fixtures and missed on the
checker they feed.

This matters because it decides which rule of `t_3c045b64` governs. The
apparent collision — rule 1 says *delete dead code*, rule 4 permits excluding
only *genuinely user-unreachable code* — dissolves once the bucket is
corrected. These are not bucket 1, so rule 1 never applied; they are
user-unreachable, which is what rule 4 already permits. **No amendment to rule
4 is required**, unlike the onboarding case in `t_5d51245c`, which asks to
exclude code that genuinely *is* reachable and is rightly blocked on Gavin.
These two cases look alike and are not: one needs a new rule, this one needs a
corrected label.

### 2. Option 3 wins the number and loses the argument

The measured cut is real work and the numbers are the best of the three:
+5.24 pp statements and +12.85 pp functions, against option 2's +4.46 and
+6.83. On statements that is **about one point of difference, bought with 2 691
deleted lines.** What those lines are is the point:

- thirteen falsifiable topology rules, each with a hand-built counterexample
  fixture that must fail it — reachability, dead ends, main-thread continuity,
  branch distance, guard-read budget, spoke round-trips, the LIVE cycle, the
  floating-module trunk/guard/count tests;
- the only check in the repository that compares the declared graph against the
  live store (`store.test.ts`, 4 tests);
- the region half of `pnpm run e2e:gaps`, stranding 16 `@region:` tags in the
  feature files as text the script actively reports as stale;
- rung 2 of the rfc-006 enforcement ladder, which `conformance.ts` is the
  entire evidence for.

**The decisive item is none of those.** It is that `pattern: 'loop-and-grow'`
survives the cut and still gates `riskActive` at `store.ts:441`. After option 3
a string that switches real behaviour on becomes an unfalsifiable claim —
today a spec that stops being a loop fails a test; afterwards it silently keeps
accruing risk. Trading a live gate's falsifiability for one point of statement
coverage is the wrong direction, and the coverage programme exists to raise
confidence, not to raise a number at confidence's expense.

A second reading supports this. Rule 1 of `t_3c045b64` is *"Dead code (no path
can reach it): delete it, **with tests staying green**."* Option 3 keeps the
suite green by deleting 62 of the tests. That is not the clause being
satisfied; it is the clause being routed around.

### 3. Option 1 cannot do the job it was nominated for

Three measured findings from `t_310c9c1d` close this:

- **Its ceiling is below option 2 on every axis** — ≈ 59.9 / 43.6 / 70.2
  against option 2's measured 63.24 / 44.17 / 70.45 — and it leaves 329 of
  bucket 1's 503 items untouched, so the `conformance.ts` denominator question
  still has to be answered afterwards. Option 1 does not replace option 2; it
  adds to it.
- **A dev-only consumer yields exactly zero coverage.** `playwright.config.ts`
  serves a production build, so `import.meta.env.DEV` is false and Rollup
  tree-shakes the branch. Only a *shipped* consumer moves the number, and a
  shipped consumer forfeits the status quo's one genuine virtue — the checker
  is free because it is tree-shaken — while introducing a new class of
  production crash on a path nobody has needed to be correct until now.
- **`navigate()` is the wrong authority for the tariffed half of the graph.**
  At a full balance the declared graph and `navigate()` disagree on 3 of 300
  open key-edge readings; at zero units, on 46. RFC-006 §7's literal wording
  fails 46 times on a broke subscriber, which is a common game state.

Against that, the probe produced the best news in this whole investigation:
**0 of 300 open key-edges point at the wrong page.** The declared graph is an
accurate description. What it is not is a ruling, and the distance to ruling is
C1 (pricing), C3 (54 undeclared edge shapes) and C4 (capability drift) — real
design work, including at least one question only the game's author can answer
(is `CORRECTION` from the `LOG` page intended?).

So option 1 is sound as a *product* proposal and incoherent as a *coverage*
proposal. It is re-filed as the former (F5) and refused as the latter.

### 4. The honest cost, stated rather than buried

**`graph.ts` ships.** `conformance.ts` does not — Rollup tree-shakes it — but
`graph.ts` reaches the bundle through `store.ts`'s import for the unsubscribed
`reachableEdges` computed, and `reachableEdges` survives minification. So this
is the register's first exclusion of code that is actually in the production
bundle, and it is justified by **unreachability, not by absence from the
bundle**. Nothing subscribes to the computed, signals compute lazily, and so no
user action executes a single line of the file — it is the only file in the
report at 0 % statements, 0 % branches and 0 % functions.

There is a cheaper-looking alternative that I am explicitly declining: delete
the `reachableEdges` computed, which would stop `graph.ts` shipping and make
the exclusion uncontroversial. It would also take `store.test.ts`'s four tests
with it — the only comparison of declared graph to live store — and make option
1 unbuildable without reinstating the computed. **Keep the computed. Pay the
1.08 kB.**

### 5. On the consultation with `t_ef056fe9`

The card requires agreement from `t_ef056fe9` before finalising an option-2
choice. **That agreement cannot be obtained: `t_ef056fe9` completed at 20:06:58
and the consultation comment landed at 20:07:18, twenty seconds later.** The
card is closed and will not reply. Ownership of the question therefore reverts
to this decision, and I adjudicate it against the standard `t_ef056fe9`
published rather than against a reply it never had the chance to give.

Its stated test, from the `dbd57dd` commit message: *"'no scenario covers it'
and 'no user can reach it' are different claims and only the second one
justifies leaving a counter out of the denominator."* Both candidates are the
second claim, verified independently here at HEAD:

```
grep -rn reachableEdges src e2e scripts   # store.ts:216 (type), :507 (computed),
                                          # :1167 (publication), store.test.ts only
grep -rn conformance src e2e scripts      # conformance.test.ts + the barrel re-export
```

No component, no page builder, no e2e step. And `coverage.exclusions.ts`'s own
header already designates a glob as the correct instrument for removing a whole
file, which is exactly what these two are.

The one concession `t_ef056fe9` would have had to make — excluding bucket-1
code instead of deleting it — is dissolved by §1 above: the bucket was wrong,
so the concession is not needed. I am satisfied this decision is consistent
with how that card actually reasoned, and it is recorded here so the judgement
is auditable rather than assumed.

---

## What this does not fix

Option 2 retires **328 of bucket 1's 503 items**. **175 remain, 129 of them
structure-layer**, and no glob can take them because every one sits in a file
whose other half is live:

| Still uncovered after option 2 | Items |
| --- | ---: |
| `layer0.ts` guard predicates | 45 |
| `live.ts` guard predicates | 34 |
| `briefing.ts` guard predicates | 25 |
| `regions.ts` — `spokeRegions` / `moduleRegions` | 11 |
| `store.ts` — `structureState` / `reachableEdges` computeds | 7 |
| `registry.ts` — `structureById` / `structuresByPattern` | 6 |
| `types.ts` — `ALWAYS.test()` | 1 |
| **structure-layer subtotal** | **129** |
| ordinary dead exports elsewhere (`t_cf0ed85d`'s lane) | 46 |

**`t_3c045b64`'s 100 % target is therefore not reachable on this decision
alone.** That is a declared gap with a card against it (F3), not an oversight.
Two instruments are candidates and F3 must measure both before choosing:

- **(a) Make the residue globbable.** The guard predicates are the uncovered
  part, and in `live.ts` their constructors are already named top-level
  functions (`affords`, `canRead`, `canFile`, `selectedIsPending`,
  `hasSelection`). Extracting them to one `src/game/structure/guards.ts` would
  collapse ~104 of the 129 items into a single file with a single reason.
  **Unverified complication:** some guards are inline anonymous closures in the
  spec bodies (`live.ts:190,196`), which would have to be extracted too, and
  the move must not disturb `capabilitiesOf()`.
- **(b) ~30 `istanbul ignore` hints** at the guard sites. Honest and visible in
  the printed register, but it is 30 hand-written justifications for predicates
  that nothing evaluates, and it scales badly with every new guard.

Preference, not instruction: (a) if it is as clean as it looks, (b) as the
fallback. F3 decides on measurement.

**Revisit trigger for this decision.** If a shipped consumer of
`reachableEdges` is ever wired (F5 adopting option 1), the guards become
scenario-reachable and both globs come back out of the exclusion list. Write
that trigger into §5(b) the way §5(a) already carries one.

---

## Corrected wording

Three factual claims in the docs are wrong **today, regardless of this
decision**, and three independent cards (`t_cf0ed85d` at `b111806`,
`t_229a478d` and `t_65aa5ac3` at `dbd57dd`) verified the corrections against a
clean production bundle.

### `docs/testing/coverage-worklist.md` §5(b) — replace lines 175–184 with:

> **(b) The structure layer's checkers are Vitest-checked, not Gherkin-checked
> — 328 items, excluded from the denominator; 129 more remain.** A `Guard`'s
> `test()` is evaluated only by `edgesFrom()`; the only non-test caller of that
> is `store.ts`'s `reachableEdges` computed; and no component subscribes to
> `reachableEdges`, so the computed never runs. `graph.ts` therefore reads 0 %
> of statements, branches and functions — the only file in the report that does
> — and `conformance.ts` reads 3 %, which is its top-level constants at import
> and nothing else. **No scenario can fix this**, and neither file is the
> Gherkin suite's business: `conformance.test.ts` and `structure.test.ts`
> already exercise both. They are excluded by name in `coverage.exclusions.ts`
> as test-only material under `src/`, the same class as `fixtures.ts` and
> `capabilities.snapshot.ts`.
>
> Three corrections to the earlier wording of this section. **First, the
> structure layer as a whole is not idle**: `capabilitiesOf()` is live and
> load-bearing, deciding whether GUIDE is free, whether risk accrues and
> whether the journal, correction and annulation verbs are offered at all, and
> it derives from node and edge *presence*, never from a guard. **Second,
> `conformance.ts` does not ship** — Rollup tree-shakes it out of the
> production bundle, and it appears in the instrumented build only because
> Istanbul's counters make the module side-effectful. `graph.ts` *does* ship,
> via `store.ts`'s import for the unsubscribed computed rather than via the
> `structure/index.ts` barrel, so this is an exclusion of shipped code
> justified by unreachability, not by absence from the bundle. **Third, these
> two files were mis-bucketed**: they are test-only material, not bucket-1 dead
> code, which is why excluding them does not need `t_3c045b64`'s rule 4 to be
> amended.
>
> What remains after the exclusion is 129 structure-layer items — the guard
> predicates in `layer0.ts`, `briefing.ts` and `live.ts`, the unread exports of
> `regions.ts` and `registry.ts`, the `structureState` / `reachableEdges`
> computeds and `types.ts`'s `ALWAYS.test()` — all inside files whose other
> half is live, so no glob can take them. See decision 0001; they are owned by
> a separate card. **Revisit trigger:** if a shipped consumer of
> `reachableEdges` is ever wired, the guards become scenario-reachable and both
> globs come out again.

### `docs/testing/coverage-worklist.md` §7 — the two per-file entries

`### src/game/structure/conformance.ts` (line 834), replace the bucket heading
and note with:

> **Excluded — test-only material under `src/`** (256 items)
>
> Structure-conformance checker: imported only by `conformance.test.ts`. It
> does **not** ship — Rollup tree-shakes it from the production bundle, and it
> appears in the instrumented build only because Istanbul's counters make the
> module side-effectful. Excluded by glob in `coverage.exclusions.ts`; see
> decision 0001.

`### src/game/structure/graph.ts` (line 879), same treatment:

> **Excluded — test-only material under `src/`** (72 items)
>
> Graph query helpers, exercised by `structure.test.ts`. Called from
> `conformance.ts` (test-only) and from `store.ts`'s `reachableEdges` computed,
> which nothing subscribes to — so the file reads 0 % on every measure, the
> only file in the report that does, and no user action executes a line of it.
> It *does* ship, via that computed; the exclusion is justified by
> unreachability, not by absence from the bundle. See decision 0001.

### `e2e/README.md:394–399`

The bullet says both files "ship in the bundle because `structure/index.ts`
re-exports them", and that the denominator "is the honest place for it until it
is either used or dropped". Both halves are wrong and both need rewriting:
`conformance.ts` does not ship at all; `graph.ts` ships through `store.ts`, not
through the barrel; and the final clause is the position this decision
overturns.

### `docs/design/narrative-structure.md:58`

The "~17 kB raw (3 kB gzipped)" claim is wrong by about 6×. Measured by
actually performing the full cut: **4.17 kB raw / 1.08 kB gzipped**, because
the node and edge graphs stay in the bundle regardless — `capabilitiesOf()`
reads node presence and edge tariffs, and `entryPage()` reads the entry node.
The sentence blaming `reachableEdges` for "the whole graph in the bundle" is
the part to fix.

### Register arithmetic — a discrepancy to resolve, not to copy

Two cards quote incompatible counts and **the implementer must re-derive from
the printed register rather than trusting either**:

- `t_ef056fe9`'s actual printed output at merged HEAD:
  `Exclusions: 37 — 33 file(s) removed by 9 glob(s), 4 line hint(s). 58 file(s)
  remain in the denominator.`
- `t_229a478d` quotes "8 patterns → 33 files → 53 reported".

They disagree because the "8" predates `dbd57dd` (which made it 9), and because
**"58 remain" and "53 reported" measure different things**: 58 is
denominator-eligible files under `src/` (33 + 58 = the 91 `.ts`/`.tsx` files
there), while 53 is the count that actually appears in `coverage-final.json`,
i.e. files the instrumented build loaded. Both are correct; mixing them is not.
After this decision the glob count goes **9 → 11**; derive the rest from the
report.

---

## Follow-ups

| # | Work | Owner | Gate |
| --- | --- | --- | --- |
| F1 | Add the two globs to `coverage.exclusions.ts` with the one-sentence reason; re-run `pnpm run e2e:coverage`; publish the authoritative post-exclusion baseline at HEAD | `dev` | blocks `t_3c045b64` |
| F2 | Apply the corrected wording above to §5(b), §7, `e2e/README.md` and `narrative-structure.md:58` | `qa` | — |
| F3 | Scope the 129-item residue: measure instrument (a) extract guards to one globbable module vs (b) ~30 `istanbul ignore` hints, and recommend | `dev` | blocks `t_3c045b64` |
| F4 | Product question: should the structure *rule* rather than *describe*? Option 1 on its merits, with C1/C3/C4 as the agenda. Needs Gavin | `pm` | — |

F1's reason string, ready to paste:

```ts
  // The structure layer's own checkers. Their only consumers are Vitest suites
  // — conformance.test.ts and structure.test.ts — so a measurement of what the
  // Gherkin suite exercises has nothing to say about them, and counting them
  // only depresses a percentage no scenario can ever raise. See decision 0001.
  'src/game/structure/conformance.ts',
  'src/game/structure/graph.ts',
```
