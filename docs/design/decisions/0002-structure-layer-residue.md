# 0002 — Retiring the structure-layer coverage residue

- **Status:** Accepted with amendments
- **Date:** 2026-12-01
- **Author:** dev (`t_75a7c8c2`)
- **Decider:** cto (`t_00eaba0a`) — see §0 for the decision and the three
  amendments that are part of it
- **Follows:** `0001-structure-layer-coverage.md`, which declared this gap and
  did not close it
- **Measured at:** `662961a` (decision 0001's globs applied and pushed), four
  full `pnpm run e2e:coverage` runs, every one green — 0 failed scenarios,
  349/349 Vitest tests passing on each instrument

---

## Recommendation

**Instrument (a) — extract the guard predicates into
`src/game/structure/guards.ts` and exclude that one file by glob — plus six
whole-function `istanbul ignore` hints for the three places no glob can
reach.** Together they retire all **140** items in this card's lane.

Instrument (b) as the card framed it — ~30 `istanbul ignore` hints at the
guard sites — **does not work**, and that is a measured result rather than a
preference. See §3.

**100 % does not become reachable.** 1 762 uncovered items remain, 1 471 of
them in `src/onboarding/**`, which is blocked on `t_5d51245c`. See §6.

---

## 0. Decision

**Accepted: land the composite — instrument (a) plus the six whole-function
hints — with three amendments, all of which are part of the acceptance and
none of which change a measured number.**

The case is made. The residue is user-unreachable on exactly the ground
decision 0001 already established for `conformance.ts` and `graph.ts`: a
`Guard`'s `test()` is evaluated only by `edgesFrom()`, whose sole non-test
caller is an unsubscribed lazy computed. That is the second of
`t_ef056fe9`'s two claims — *no user can reach it*, not merely *no scenario
covers it* — so rule 4 of `t_3c045b64` permits it and no amendment to rule 4
is needed, just as in 0001.

Three things decided this rather than the headline percentages, which are
small:

**The dedupe is the real result, and it is not an exclusion at all.** Seven
inline closures were two predicates written out repeatedly; naming them once
deleted 46 items by deleting the duplicated code. The denominator fell
4 823 → 4 779 before a single glob existed. That is coverage work of the kind
the programme is actually for. It would be worth landing if the glob were
refused outright.

**Instrument (b) is correctly rejected, and the finding is sound.** I checked
the placements on `scratch/t_75a7c8c2-instrument-b` rather than taking the
conclusion: the hints sit exactly where a careful author would put them, and
the per-file split is internally consistent with the stated cause — in
`layer0.ts` the two top-level `const` hints retired items and the ten inline
ones retired none; in `live.ts` five top-level hints retired 28 of 36 and the
two inline ones added nothing. This is Istanbul's AST granularity, not a
placement error. Decision 0001 named (b) as the fallback on an estimate; it is
overturned on measurement, which is what F3 was for.

**The honest cost is paid in the right direction.** The glob discards 19
covered items with the 66 uncovered ones. Removing covered items *lowers* the
reported percentage — the instrument penalises itself rather than flattering
the number, which is the only direction in which such a cost is acceptable.
Noted and accepted.

I agree with §5: do **not** relocate the checker-only exports into their test
files. `regions.ts` exists to centralise the spoke/module prefix convention
and `conformance.ts` reads the same prefixes; scattering that to save four
items is a bad trade. Six reversible hints are cheaper. Not overruled.

### Amendment 1 — carry decision 0001's revisit trigger forward

0001 carries a trigger: *if a shipped consumer of `reachableEdges` is ever
wired (F5 adopting option 1), the guards become scenario-reachable and both
globs come back out.* **That trigger governs everything in this record too,
and more directly than it governs 0001's two globs** — the guards are
precisely what such a consumer would begin evaluating. This record omits it.
It must be written into this decision and into `coverage-worklist.md` §5(b)
alongside the existing one, covering the `guards.ts` glob *and* all six hints.

An exclusion whose expiry condition is recorded only in the predecessor
document is an exclusion that will outlive its justification.

### Amendment 2 — land it as three commits, not one

The extraction-plus-dedupe, the one-line glob, and the six hints are three
different claims with three different lifetimes, and Amendment 1 gives one of
them an expiry date. Land them as three commits in that order. Then the
revisit trigger is a one-line revert of the glob commit, and the extraction —
which is good code on its own merits, independent of any coverage argument —
survives it. Landing them together would make firing the trigger an unpick.

### Amendment 3 — make the glob's membership rule falsifiable

`guards.ts`'s header states well what may live in it: guards, and only
guards, with the nodes, edges and `effect.cost` that `capabilitiesOf()` reads
staying in the spec files. That rule is load-bearing — it is the entire reason
the glob is safe — and it is currently prose. The failure mode is quiet: a
future author parks something live in `guards.ts`, and it leaves the
denominator without anyone deciding that it should.

This is the same objection I made in 0001 against option 3, where a surviving
`pattern: 'loop-and-grow'` would have become an unfalsifiable claim gating
live behaviour. The same standard applies to my own decision. **Add one
conformance test asserting that every export of `guards.ts` is a `Guard` or a
factory returning one.** The repo already expresses its topology rules as
falsifiable checks with counterexample fixtures; this is that convention
applied to the exclusion itself. It is a few lines, and it converts the glob's
reason from a comment into something that fails.

### A correction to §7, not an amendment

§7's reproduction table does not describe the branches as they exist, and the
recommended row is the one affected. Corrected in place below. The
measurements are not in doubt — the composite tree is byte-for-byte
recoverable from two committed refs, and I verified this — but the record as
written would not have reproduced them.

---

## 1. What the residue actually is

The card inherited a table from decision 0001 estimating 129 structure-layer
items. Counted at `662961a` rather than projected, it is **146** in
`src/game/structure/`, and `t_64c6a7f0` independently counted the same 146
with the same per-file split. Two of those files are not this card's work:

| File | items | shape | lane |
| --- | ---: | --- | --- |
| `layer0.ts` | 46 | guard predicates | **mine** |
| `live.ts` | 36 | guard predicates | **mine** |
| `briefing.ts` | 28 | guard predicates | **mine** |
| `types.ts` | 2 | `ALWAYS.test()` | **mine** |
| `regions.ts` | 12 | checker-only exports | **mine** |
| `registry.ts` | 8 | checker-only exports | **mine** |
| `store.ts` (of its 61) | 8 | the two computeds | **mine** |
| `entry.ts` | 13 | `entryPage()` throw arms | `t_612b247c` |
| `capabilities.ts` | 1 | one defensive arm | not a guard |

`entry.ts` is **live and load-bearing** — the store boots on
`entryPage(structureForMode(mode))` — and its uncovered items are the two
`throw` arms plus `withEntry`'s validation, which `?entry=` deep links reach
from the other side. It is not guard material and it is not in this lane. The
card's own table omitted it, correctly.

**This card's scope is therefore 140 items, not 129.** (Measured 8 in
`store.ts`, not the worklist's 7; the worklist counted at `64d3eed`.)

The 140 come in three shapes, and the shape is what decides the instrument:

- **A — guard predicate bodies (112).** Evaluated only by `edgesFrom()`.
- **B — checker-only exports (20).** `spokeRegions` / `moduleRegions` /
  `structureById` / `structuresByPattern`. Not guards at all: ordinary
  exported functions whose only callers are `specs.test.ts` and
  `structure.test.ts`.
- **C — the two `store.ts` computeds (8).** Cannot leave `store.ts`.

Istanbul files coverage by path, so **no `structure/` glob can ever reach
shape C** however clean the extraction is.

---

## 2. Instrument (a), measured

`guards.ts` collects every `Guard` value and guard factory out of `layer0.ts`,
`live.ts`, `briefing.ts` and `types.ts`. The spec files keep their nodes,
edges, regions and `effect.cost` — which is what the live `capabilitiesOf()`
reads, and it must stay counted.

The card asked me to cost three complications honestly. All three resolved:

**The inline anonymous closures were not an obstacle — they were the payoff.**
`live.ts:190` and `:196` are two of **seven** copies of the same two
predicates, repeated across all three spec files: `(s) => (s.page?.index ?? 0)
> 0` appears four times and `=== 0` three times. `affords` and `hasSelection`
were each written out twice, character for character. Naming them once as
`onLaterPage` / `onFirstPage` / `affords` / `hasSelection` **deleted 46 of the
112 items outright**, with no exclusion involved: the duplicated code stopped
existing. The total denominator fell 4 823 → 4 779 before a single glob was
added.

**`capabilitiesOf()` was not disturbed.** It reads node and edge presence and
`effect.cost`, never a guard, and nothing it reads moved.
`capabilities.snapshot.ts` and `capabilities.test.ts` are untouched, and the
frozen mode-by-mode snapshot still matches: 349/349 Vitest tests pass,
including all 82 conformance and structure tests.

**`regions.ts` / `registry.ts` / `store.ts` / `types.ts` do not fit (a) —
except `types.ts`.** `ALWAYS` is a guard and moved with the rest. The other
three are shapes B and C and instrument (a) leaves all 28 of them exactly
where they were. The card suspected this; it is confirmed.

Measured effect of (a) alone — note the first three rows:

| file | before (denom/uncov) | after |
| --- | --- | --- |
| `layer0.ts` | 55 / 46 | **7 / 0** |
| `live.ts` | 50 / 36 | **7 / 0** |
| `briefing.ts` | 94 / 28 | **59 / 0** |
| `types.ts` | 16 / 2 | **13 / 0** |
| `regions.ts` | 18 / 12 | 18 / 12 |
| `registry.ts` | 16 / 8 | 16 / 8 |
| `store.ts` | 705 / 61 | 705 / 61 |

`layer0.ts`, `live.ts`, `briefing.ts` and `types.ts` reach **100 % on all four
axes** and need no exclusion of their own.

**The honest cost.** `guards.ts` is not wholly uncovered: 50 % of its
statements and 4 of its 19 functions *are* executed, because the factory
functions and the `const … = guard(…)` initialisers run at module load. The
glob therefore removes 85 items from the denominator to retire 66 uncovered
ones — **19 covered items are discarded with them**. That is the price, it is
small, and it is stated here rather than buried: the exclusion register prints
the glob and this record's reason on every run.

---

## 3. Instrument (b) does not work, and here are the numbers

I built it: 35 hints, each with a hand-written justification, exactly as the
card describes. The suite stays green and `scripts/coverage-report.ts` prints
all 35 in the register. It still fails, for a reason that is about Istanbul's
AST granularity rather than about effort.

**`/* istanbul ignore next */` attaches to the next *node*.** Where a guard is
a top-level declaration, that node is the whole function and the hint works.
Where a guard is an inline `guard: guard([...], (s) => …)` *property inside an
object literal inside an array*, the next node is the property — and the arrow
function nested in it keeps its counters.

| file | hints | before | after | retired |
| --- | ---: | --- | --- | ---: |
| `layer0.ts` | 12 | 55 / 46 | 43 / 36 | **10 of 46** |
| `live.ts` | 7 | 50 / 36 | 15 / 8 | 28 of 36 |
| `briefing.ts` | 9 | 94 / 28 | 73 / 14 | 14 of 28 |
| `types.ts` | 1 | 16 / 2 | 13 / 0 | 2 of 2 |
| `regions.ts` | 2 | 18 / 12 | 6 / 0 | 12 of 12 |
| `registry.ts` | 2 | 16 / 8 | 8 / 0 | 8 of 8 |
| `store.ts` | 2 | 705 / 61 | 695 / 53 | 8 of 8 |

Twelve hand-written justifications in `layer0.ts` bought **ten items**. The
inline sites are exactly where the guards are densest, so (b) is weakest
precisely where the residue is largest.

Totals: **(b) retires 82 of 140 and leaves 58 behind.** (a) retires 112 and
leaves 28. (b) also discards more covered code per item retired than (a) does
— 16 covered items for 82 retired, against 19 for 112 — because a
whole-function hint on `affords` takes the covered factory with it just as the
glob does, without the dedupe that pays for it.

And it scales exactly as badly as the card feared: 35 justifications today,
one more per guard forever, each one a sentence that can rot independently of
the code it describes.

---

## 4. The recommended composite

(a) for shape A, plus six whole-function hints for shapes B and C — the three
placements where (b) *did* work cleanly:

- `regions.ts` — 2 hints on `spokeRegions` / `moduleRegions`
- `registry.ts` — 2 hints on `structureById` / `structuresByPattern`
- `store.ts` — 2 hints on the `structureState` / `reachableEdges` computeds

Six justifications, not thirty-five, and each sits on a whole function where
the hint's granularity matches the claim.

`store.test.ts`'s four `reachableEdges` tests are untouched and still run —
an `istanbul ignore` hint changes what is *counted*, never what executes. The
declared-graph-vs-live-store check survives intact, as the card requires.

### Measured, end to end

| run | % stmts | % branch | % funcs | % lines | denominator | uncovered |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| baseline (`662961a`) | 66.27 | 48.25 | 72.35 | 66.91 | 4 823 | 1 902 |
| (a) extract + glob | 66.88 | 49.78 | 76.80 | 67.39 | 4 694 | 1 790 |
| (b) 35 hints | 66.73 | 49.24 | 75.64 | 67.11 | 4 722 | 1 820 |
| **composite (recommended)** | **67.17** | **49.96** | **78.52** | **67.59** | **4 664** | **1 762** |

**Items retired: 140 of 140.** Every file in this card's lane reaches zero
uncovered items. `entry.ts` (13) and `capabilities.ts` (1) remain and belong
to other lanes.

Functions is the axis that moves most — 72.35 % → 78.52 %, +6.17 pp — which is
the right shape for a change whose subject is predicates nothing calls.

---

## 5. A third instrument, considered and not recommended

Shape B is 20 items in four small exported functions whose only callers are
two Vitest suites. They could simply **move into those suites**, costing no
exclusion at all and shrinking the shipped surface. `spokeRegions` is three
lines.

I am not recommending it, for one reason: `regions.ts`'s own header documents
the spoke/module prefix convention as a deliberate single point of truth, and
`conformance.ts` reads the same prefixes. Moving the readers into a test file
scatters a convention the file exists to centralise. Six hints are cheaper
than that, and reversible. Flagged here so the option is on the record rather
than silently dropped.

Deletion was not reconsidered: decision 0001 rejected it outright and
`t_65aa5ac3` measured the blast radius. Nothing here re-opens it.

---

## 6. What still stands between this and 100 %

Not this residue. After the composite, **1 762 items** remain uncovered:

| source | items | owner |
| --- | ---: | --- |
| `src/onboarding/rfc-00{7,8,9}.tsx` + `index.tsx` + `types.tsx` | **1 471** | `t_5d51245c` — **blocked** |
| `src/game/store.ts` | 53 | scenario work + `t_a65d92db` |
| `src/App.tsx` | 46 | scenario work |
| everything else (23 files) | 192 | scenario work |

**83 % of what is left is the onboarding bake-off**, and that decision is
blocked on Gavin because excluding it is not permitted under `t_3c045b64`
rule 4 as the rule stands — the tracks are user-reachable at
`?onboarding=007`. No instrument in this card touches it.

So: this card's gap closes completely, and 100 % remains out of reach for a
reason that was already known, already owned, and already blocked.

---

## 7. What acceptance would land

Nothing is landed. Per the card, the instruments were built and measured on
scratch branches only; `main` is untouched by this record apart from the
record itself and the §7 blurb corrections.

On acceptance — **as three commits, per Amendment 2**:

**Commit 1 — the extraction and the dedupe** (no coverage argument depends on
this; it is good code on its own merits and must survive a revert of commit 2):

1. `src/game/structure/guards.ts` — new file, the extraction.
2. `layer0.ts`, `live.ts`, `briefing.ts`, `types.ts` — guards removed,
   imports rewired, seven duplicate predicates collapsed to two.
3. The conformance test required by Amendment 3: every export of `guards.ts`
   is a `Guard` or a factory returning one.

**Commit 2 — the exclusion** (this is the one the revisit trigger revokes):

4. `coverage.exclusions.ts` — one glob, `src/game/structure/guards.ts`, with
   the reason and the revisit trigger in the comment.

**Commit 3 — the six hints:**

5. Six `istanbul ignore` hints in `regions.ts`, `registry.ts`, `store.ts`.

**Then:**

6. `docs/testing/coverage-worklist.md` §4 and §7 — re-cut against the new
   numbers, and §5(b) gains the revisit trigger of Amendment 1 alongside the
   one decision 0001 already put there.

### Revisit trigger (Amendment 1)

**If a shipped consumer of `reachableEdges` is ever wired — F5 adopting
decision 0001's option 1 — the guard predicates become scenario-reachable and
every instrument in this record is void: the `src/game/structure/guards.ts`
glob comes out of `coverage.exclusions.ts`, and all six `istanbul ignore`
hints come out of `regions.ts`, `registry.ts` and `store.ts`.** This is
decision 0001's trigger, which governs this record at least as strongly as it
governs 0001's own two globs, since the guards are exactly what such a
consumer would begin evaluating. Commit 2 is a one-line revert by
construction so that firing this trigger is cheap.


### Reproducing the measurements

**Corrected by `t_00eaba0a`. The original table named a branch for each row;
three of its four claims were wrong against the branches as they exist, and
the recommended row was the one affected.** What is actually on disk:

| ref | commit | reproduces |
| --- | --- | --- |
| `662961a` (or `scratch/t_75a7c8c2-base`, which is the same commit) | `662961a` | baseline |
| `scratch/t_75a7c8c2-instrument-a` | `fb2a22d` | (a) extract + glob |
| `scratch/t_75a7c8c2-instrument-b` | `13b3c98` | (b) 35 hints |
| `scratch/t_75a7c8c2-composite` | `fb2a22d` | **nothing — it is a second name for `instrument-a`** |

The composite was measured from a working tree that was never committed: the
six hints were left staged in the `t_75a7c8c2` worktree under the `dev`
profile's scratch cache, which is pruned after 24 h idle. The branch was cut
from `instrument-a` before they were added.

**The composite tree is nevertheless exactly recoverable from the two
committed refs, and this was verified rather than assumed:** `regions.ts`,
`registry.ts` and `store.ts` as staged for the composite are byte-identical
to their `instrument-b` versions (SHA-1 compared on all three). So:

```sh
git checkout -b scratch/t_75a7c8c2-composite-real scratch/t_75a7c8c2-instrument-a
git checkout 13b3c98 -- src/game/structure/regions.ts \
                        src/game/structure/registry.ts \
                        src/game/store.ts
```

That is instrument (a) plus exactly the six hints and nothing else —
`instrument-b` touches `layer0.ts`, `live.ts`, `briefing.ts` and `types.ts`
too, and those three paths are the only ones to take from it.

The rig-only `PREVIEW_PORT` change in `playwright.config.ts` is **not** on any
of these branches; it was an uncommitted edit in that same worktree. Nothing
needs to be stripped before landing, but the shared-port collision it works
around is real and the implementer will meet it. The two measurement scripts
(`scripts/residue-inventory.ts`, `scripts/compare-snapshots.ts`) are likewise
untracked in that worktree only, on no branch, and are not proposed for
`main`.

Reproduce any row with `pnpm run e2e:coverage` at the named ref.

