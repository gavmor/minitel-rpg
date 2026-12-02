# 0002 — Retiring the structure-layer coverage residue

- **Status:** Proposed — awaiting acceptance
- **Date:** 2026-12-01
- **Author:** dev (`t_75a7c8c2`)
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

On acceptance:

1. `src/game/structure/guards.ts` — new file, the extraction.
2. `layer0.ts`, `live.ts`, `briefing.ts`, `types.ts` — guards removed,
   imports rewired, seven duplicate predicates collapsed to two.
3. `coverage.exclusions.ts` — one glob, `src/game/structure/guards.ts`.
4. Six `istanbul ignore` hints in `regions.ts`, `registry.ts`, `store.ts`.
5. `docs/testing/coverage-worklist.md` §4 and §7 — re-cut against the new
   numbers.

Reproduce any row above with `pnpm run e2e:coverage` at the named branch.

### Reproducing the measurements

Four local scratch branches, not pushed (same convention as `t_65aa5ac3`),
all off `662961a`:

| branch | row in §4's table |
| --- | --- |
| `scratch/t_75a7c8c2-base` | baseline |
| `scratch/t_75a7c8c2-instrument-a` | (a) extract + glob |
| `scratch/t_75a7c8c2-instrument-b` | (b) 35 hints |
| `scratch/t_75a7c8c2-composite` | composite (recommended) |

Each carries one rig-only change that is **not** part of any proposal and
must not be landed: `playwright.config.ts`'s `PORT` reads `PREVIEW_PORT` so
concurrent cards on this box do not kill each other's preview server
(`--strictPort` on a shared 4173). `src/**` is otherwise untouched outside
the instrument under test.

Two throwaway scripts used to read the numbers back out of
`coverage/coverage-final.json` live on those branches as
`scripts/residue-inventory.ts` and `scripts/compare-snapshots.ts`. They are
measurement scaffolding, not tooling to maintain, and are deliberately not
proposed for `main`.
