# RFC-003: The layer cake: a pattern-language DSL scaled by dependency

Author: independent agent for ladder 3 (the layer cake)
Status: Draft
Date: 2026-11-30
Repo read: `gavmor/minitel-rpg` as checked out at `~/code/minitel-rpg` (uncommitted edits by other workers may be in it)

## 1. Summary

This RFC argues for scaling the pattern language by dependency direction: a pattern's rung says which layer owns it and what that layer may import. The ladder has **five rungs**, bottom to top: Vocabulary, Declaration, Store, Render, Composition. A sixth thing, the Gate (tests, hook jobs, manifest checkers), is not a rung. It is a second kind of root at the top of the graph, with the import rights of rung 5 and no place in the shipped bundle.

Three claims, in order of strength.

1. The layer cake is the only candidate ladder whose boundary tests can be answered by a query over the import graph instead of by reading and judging. That makes it the cheapest to enforce, and the repo currently enforces none of it.
2. The DSL itself belongs here. Its pattern values are Declaration-rung data; its checker is a Gate; neither may be imported by the store. The same language can state the repo's architectural patterns (declarative registry, signals as store, TextRef not sentences, fold then wrap, pure outcome applied by the store) as typed values with checks, which no other ladder can do.
3. The honest limit: the cake cannot scale the play patterns. Loop-and-grow, spoke-and-hub and the rest are all Declaration-rung data. So the cake is a spine for the architecture sub-language and a mandatory second axis (`rung`) on every play pattern, not the spine of the whole language. I argue it should win the architecture half outright and be carried as an attribute everywhere else.

One finding from reading the repo drives the whole RFC: the first-draft order (Specs above Store) is wrong about the code. The store imports the structure registry as values (`src/game/store.ts:39`); the structure layer names the store only as a type (`src/game/structure/types.ts:17`). That one-way value edge, and the copied tariff table it forced (`src/game/structure/thresholds.ts`), are what a dependency ladder is for.

## 2. Motivation

The question this ladder answers: *which layer owns this, and what may it import?*

What the DSL gains from it:

- A pattern that carries its rung can carry a mechanical rung check. "Rung 3 imports nothing that renders" is a fact about files, so the pattern value can check it itself, with no judgment.
- A stated, testable home for the DSL. Where do pattern values live, what may import them, and where does the checker live so that the store cannot import it? Every other ladder leaves this open.
- Architectural patterns as first-class values. `docs/design/narrative-structure.md` already treats four architectural decisions as binding (signals are the store, TextRef not sentences, a declarative registry is the idiom, navigation is pure and the store applies the outcome). They are enforced today by prose and review. This RFC puts them in the same language as the play patterns.

What I checked about enforcement, because the first-draft report left it open ("not enforced by a tool I checked"). It is not enforced:

- `biome.json` is `"preset": "recommended"` only: no `noRestrictedImports`-style rule is configured.
- `tsconfig.json` is one project covering `src`, `scripts` and `vite.config.ts`, with `lib` including DOM everywhere. A DOM reference inside `src/game` would type-check.
- `package.json` has no dependency-cruiser, no boundaries plugin and no knip (searched the repo for `dependency-cruiser`, `eslint-plugin-boundaries`, `no-restricted-imports`, `madge`: no hits).
- `lefthook.yml` has seven jobs (biome, icu-catalogs, manifest-parity, screen-fit, structure-conformance, build, test). None checks imports. `.github/workflows/` holds only `deploy-pages.yml`.
- The rule holds today anyway. A search of `src/game` for imports from `../ui` and `../i18n` finds only type-only imports of `../i18n/ids` (`store.ts:3`, `types.ts:16`, `services.ts:9`, `caseView.ts:1`), plus one test, `modes.test.ts:2`, which imports `../ui/mode.js`. Searching `src/game` for `@preact/signals'`, `preact`, `document.`, `window.` and `localStorage` found only the word "userspace" in comments. `src/game/index.ts:4` states the rule in a comment; `src/i18n/ids.ts` states it again and explains why the module is the smallest in `src/i18n`.

So the rule is obeyed by discipline and documented in three comments. Alexander's own caution about unspoken rules (A3 below) applies: a thing that must hold is better stated and checked than remembered.

## 3. The ladder

Numbering: 1 is the smallest scale (everything may depend on it), 5 the largest (depends on everything, nothing depends on it). The rule: **a module at rung k may import values from rungs 1 to k and no higher.** A module may name a higher-rung type only through a declared reference edge (section 5).

| # | Rung | Definition | Boundary test (with the rung above) | Lives there today | Patterns that live there |
|---|---|---|---|---|---|
| 1 | Vocabulary | The nouns every other rung must be able to say without knowing what any rung does: types, ids, the TextRef shape. | Does it export anything that runs? If it only erases under `verbatimModuleSyntax`, it is rung 1. If it has a function body that decides something, it is rung 2. | `src/game/types.ts` (`PageRef`, `MinitelKey`, `Capabilities`, `ServiceMode`); `src/i18n/ids.ts` (`MessageId`, `TextRef`, `TextValues`). `isTextRef` in `ids.ts` runs, so this test flags it (see section 10). | TextRef not sentences (the shape); typed ids; the printable-cell type |
| 2 | Declaration | Pure data and pure functions over rung-1 nouns. No signals, no formatter, no DOM. A caller can run any of it from a hand-built object. | Does it import `@preact/signals-core` or hold a signal? If yes, it is rung 3. Can a test call it with a plain object and no setup? If yes, it stays here. | `src/game/services.ts` (`ServiceSpec`, `SERVICES`); `src/game/structure/*` (`StructureSpec`, `STRUCTURES`, `LAYER0`, `LIVE`, `BRIEFING_1..3`, `conformance.ts`, `graph.ts`); `src/game/navigation.ts` (`navigate`, `NavOutcome`); `resolution.ts`, `prediction.ts`, `caseView.ts`, `rng.ts`, `clock.ts` | declarative registry; pure outcome (navigate returns `NavOutcome`, never acts); guard with declared reads; the five play structures as values |
| 3 | Store | The one place state lives and changes: signals, computed values, imperative actions that write them. | Does it import anything that needs a DOM, a formatter or a locale? If yes, it is rung 4 or above. Does it write a signal or apply an outcome? Then it is rung 3, not 4. | `src/game/store.ts` `createGame()`; `COSTS` (`store.ts`); the action methods (`fileCorrection` at `store.ts:579`) | signals are the store; pure outcome applied by the store; commit with cost (the action half) |
| 4 | Render | Read-only projection of store state and locale onto the 40 by 25 grid. Fold, then wrap, then pad or fit. | Does it write a signal or call a game action? If yes, it is rung 5. Does it read `locale.value` or touch videotex-ui? Then it is at least rung 4. | `src/ui/pages/*` (`buildPage`, `ScreenModel`), `src/ui/layout.ts` (`GEOMETRY`, `ROW`, `COL`), `src/ui/format.ts` (`fold`, `prose`, `verbatim`), `src/ui/status.ts`, `src/ui/chrome.ts`; the i18n runtime, `src/i18n/index.ts` and `locale.ts` | fold then wrap; row budget; slot; language switch re-letters history |
| 5 | Composition | Wiring: instantiates the store, owns UI-only signals, binds signals to the screen and keys to actions. Nothing else imports it. | Is it reachable from `main.tsx` and imported by no one else? Does it create or write UI state (`createUiState`) or call `game.press`? | `src/main.tsx`, `src/App.tsx`, `src/ui/Overlays.tsx`, `src/ui/state.ts` (`UiState`), `src/ui/shortcuts.ts`, `src/ui/Dialer.tsx`, `src/ui/Field.tsx`, `src/ui/display.ts`, `src/ui/mode.ts`, `src/ui/keys.ts` | provider and wiring; UI-only state per App instance |
| (root) | Gate | Not a rung. Code that checks the others and ships nowhere: it may import everything. | Is it reachable from `main.tsx`? If no, it is a Gate. | `src/i18n/schema.ts` and `check.ts` (both import `../ui/layout`; `check.ts` imports `../ui/format`), `scripts/check-i18n.ts`, every `*.test.ts(x)`, the `structure-conformance` hook job | the checks that patterns carry |

Three corrections to the first-draft ladder, each from a repo fact:

1. **Store and Specs swap.** The first draft put Specs above Store. At the value level the store imports the registry (`store.ts:39`, `from './structure/index.js'`) and `createGame()` computes `structure`, `capabilities` and `reachableEdges` over it. So Declaration is below Store.
2. **Navigation is not its own rung.** `navigation.ts` imports only `./types.js`. It has the same import rights and the same boundary test as a spec; it differs from `services.ts` in being a function, not data. Nothing separates them by dependency, so a rung between them would be decoration.
3. **Kit and glyph is not a rung of ours.** `videotex-ui` is a dependency (`package.json`). `layout.ts:31` imports `COLS` and `ROWS` from it. A pattern language is a statement of what this repo does; the kit appears only as an `external` import edge the checker knows about. Its printable-cell discipline is enforced one rung up, by `fold()` in `format.ts`.

### Where i18n and the manifest go

They are not a rung, and they are not cross-cutting in the dependency sense either. The directory straddles three rungs:

- `src/i18n/ids.ts` is rung 1. It imports only `fr.json`, and `src/game` imports it type-only. Its own header says this is the point.
- `src/i18n/index.ts` and `locale.ts` are rung 4. They import `@preact/signals` and `@formatjs/intl`, which `src/game` may not.
- `src/i18n/schema.ts` and `check.ts` are Gate. They import `../ui/layout` and `../ui/format`, which makes them an import from rung 4 into a directory that rung 4 also imports from. At directory level that is a cycle (`ui/format.ts:30` imports `../i18n`; `i18n/check.ts:40` imports `../ui/format`). At file level it is not, because `ids.ts` was split out and the checker was kept off the shipped graph.

That split is the strongest evidence in the repo that dependency is a real scale: somebody made `ids.ts` the smallest module in `src/i18n` precisely so the game could name messages without importing a formatter. The concern is cross-cutting; the dependency is not. The ladder unit must therefore be the module, not the directory. The manifest checks (`formatjs verify`, `tsc` parity, `check:i18n`) are Gate patterns, and the manifest itself (`catalogSchema`) is Declaration-shaped data owned by a Gate module.

## 4. Why this many rungs

Five, derived from four boundary tests. Each test is a question about imports or effects, so each can be answered without reading prose.

- **1 | 2: does it export anything that runs?** Without this boundary, nouns and decisions are one blob and "the game core may be reached from anywhere" has no home. With one more rung below, you would be splitting `types.ts` from `ids.ts`, which do not differ in what they may import.
- **2 | 3: does it import or hold a signal?** This is the cut `docs/design/narrative-structure.md` needs: "a guard may not touch a signal", and the structure layer is "pure data and pure functions". Removing the boundary merges the registry into the store and the guards stop being callable from hand-built objects. Adding a rung between them would need a module that is pure data, not signal-bearing, and not rung 2. I found none.
- **3 | 4: does it need a DOM, formatter, locale or kit?** This is `src/game/index.ts:4`'s rule. Without it the framework-agnostic core is a comment.
- **4 | 5: does it write?** Render functions are, per `ui/pages/index.ts:5`, "pure: they take a snapshot of the game state and return a Page". Composition owns `createUiState()`, the effect that binds keys to `game.press`, and the singleton wiring. Merging them hides the one place where UI state is mutable; splitting them again (say Overlays from App) finds no difference in import rights.

Why not one fewer: the 4 | 5 cut is the least certain (a single `ScreenModel` argument is all that separates a Render page from a Composition one); dropping it would leave a rung whose members both read and write, and "Render is pure" would no longer be a checkable claim. I could not find a counter-example in the files I read, but I did not read `pages/terminal.ts` end to end (section 12).

Why not one more: the two obvious candidates, Navigation and Kit, fail on dependency grounds above. A candidate "Content" rung (TextRef catalogs, seeded case data in `content.ts`) is not a layer: the catalogs are JSON, and `content.ts` imports only what rung 2 may.

A rung that holds no pattern of its own is dead weight in the table, and a missing step in a sequence is a defect (A5, used for the completeness rule in section 5). Five rungs is the smallest count at which every boundary above has a different import right on each side.

## 5. Relations

The relation between a pattern at rung k and its neighbours is Alexander's, read as imports:

- **Completes (down).** A pattern at rung k is completed by patterns at rungs below k that supply what it imports. Signals-are-store (3) is completed by the declarative registry (2), which it reads, and by TextRef-not-sentences (1), whose values it stores. Alexander's wording is that a pattern "helps to complete" the larger patterns above it and "is itself completed by" the smaller ones below (A1). In the cake, the larger pattern is the importer.
- **Lives inside (up).** A pattern at rung k lives in the context of a pattern at k+1 that wires it. TextRef-not-sentences (1) lives inside fold-then-wrap (4) because fold-then-wrap is where a TextRef becomes a row.
- **Context.** The set of patterns at higher rungs that name this one. A pattern named by none is a root; roots are legal only at rung 5 or the Gate.
- **Reference edge (the declared exception).** A rung-2 pattern may name a rung-3 type, never call it. `StoreActionId` is `(typeof STORE_ACTION_IDS)[number]` with `satisfies readonly (keyof Game)[]` (`structure/types.ts:234-251`), so a renamed store action breaks the spec at compile time. That is a typed upward reference, and it is erased at runtime (`import type { Game }`, `types.ts:17`). The DSL records it as `names: ['store']` on the pattern. An undeclared upward type import is advisory; an upward value import is an invariant failure.

**Completeness rule.** For every pattern P at rung k > 1: at least one pattern at a lower rung is listed in `completedBy`, or P declares `standalone` with a reason. For every pattern P at rung k < 5: at least one pattern at a higher rung lists P in its `completedBy`, or P is declared `leaf`. Rung skipping is allowed downward (the store imports rung-1 types directly). Rung skipping upward by value is not.

## 6. DSL sketch

```ts
// src/arch/scale.ts  -- itself a rung-2 module: data and pure functions.
export const SCALE = ['vocabulary', 'declaration', 'store', 'render', 'composition'] as const;
export type Rung = (typeof SCALE)[number];
export const rankOf = (r: Rung): 1 | 2 | 3 | 4 | 5 => (SCALE.indexOf(r) + 1) as 1 | 2 | 3 | 4 | 5;

/** Rungs strictly below R; completedBy may only name these. */
type Below = {
  vocabulary: never;
  declaration: 'vocabulary';
  store: 'vocabulary' | 'declaration';
  render: 'vocabulary' | 'declaration' | 'store';
  composition: 'vocabulary' | 'declaration' | 'store' | 'render';
};

export interface Layer<R extends Rung> {
  readonly rung: R;
  readonly owns: readonly string[];           // module path globs
  readonly forbidImports: readonly string[];  // packages no module here may import
}
export const LAYERS = {
  vocabulary:  layer('vocabulary',  ['src/game/types.ts', 'src/i18n/ids.ts'], ALL_RUNTIME_PACKAGES),
  declaration: layer('declaration', ['src/game/services.ts', 'src/game/structure/**', 'src/game/navigation.ts'], ['@preact/*', 'preact', '@formatjs/*', 'videotex-ui']),
  store:       layer('store',       ['src/game/store.ts'], ['preact', '@preact/signals', '@formatjs/*', 'videotex-ui']),
  render:      layer('render',      ['src/ui/pages/**', 'src/ui/format.ts', 'src/ui/layout.ts', 'src/i18n/index.ts'], []),
  composition: layer('composition', ['src/main.tsx', 'src/App.tsx', 'src/ui/state.ts'], []),
} satisfies { [R in Rung]: Layer<R> };

/** A pattern is a value. The constructor takes the pattern's own data and carries its own check. */
export interface Pattern<R extends Rung> {
  readonly name: string;
  readonly rung: R;
  readonly completedBy: readonly Pattern<Below[R]>[];
  readonly names?: readonly Rung[];            // declared upward type references
  readonly strength: 'invariant' | 'advisory';
  check(repo: RepoModel): readonly Violation[];
}

// Architectural constructors. Each has different required data; none is a string tag.
export function declarativeRegistry<S, K extends string>(p: {
  module: string; registry: readonly S[]; key: (s: S) => K; completedBy?: Pattern<'vocabulary'>[];
}): Pattern<'declaration'>;           // check: keys unique; module is rung 2; no module below imports it

export function signalsAreStore(p: {
  module: string; factory: () => unknown; completedBy: [Pattern<'declaration'>, ...Pattern<Below['store']>[]];
}): Pattern<'store'>;                 // check: imports @preact/signals-core, no other state library

export function textRefNotSentences(p: { idModule: string; ref: TypeRef }): Pattern<'vocabulary'>;
export function foldThenWrap(p: { module: string; fold: Fn; wrap: Fn; verbatim: Fn }): Pattern<'render'>;
export function pureOutcome(p: { module: string; navigate: Fn; outcome: TypeRef; appliedBy: Pattern<'store'> }): Pattern<'declaration'>;
```

The play patterns keep their existing shape but gain a rung. `StructureSpec.pattern` becomes a value, not a `PatternKind` string; `loopAndGrow({...})` takes the hub, the carried facets and the cycle it claims, and carries its own check. That is the other candidates' work (the containment RFC owns the play-scale spine) and I do not redesign it here. What the cake adds is a `slice`, a cross-rung bundle for one feature, because Alexander's patterns each reach through scale and the cake's honest answer to that is a named vertical.

**Worked example: the CORRECTION action.**

```ts
const CORRECTION_SLICE = slice('correction', {
  // rung 1: the nouns
  vocabulary: [typedIds(['content.amendment.correction', 'status.charged'])],
  // rung 2: the edge, with its guard and declared reads (live.ts:236-248)
  declaration: commitWithCost({
    edge: { from: 'CORRECTION', to: 'CASE', trigger: onKey('ENVOI'),
            guard: canFile(MINUTE_COSTS.CORRECTION),
            effect: { action: 'fileCorrection', cost: MINUTE_COSTS.CORRECTION } },
    names: ['store'],                                    // StoreActionId is a keyof Game reference
  }),
  // rung 3: the action that applies it (store.ts:579)
  store: storeAction('fileCorrection', { cost: COSTS.CORRECTION, writes: ['units', 'corrections', 'cases', 'accessLog'] }),
  // rung 4: the form page and the service-row text
  render: pageFor('CORRECTION', { rows: ROW }),
  // rung 5: the typed body, terminal-local until ENVOI (state.ts correctionBody)
  composition: uiField('correctionBody'),
});
```

Checks this one value carries: the edge's `effect.action` is a `StoreActionId` (type-level, already true); the edge's declared cost equals the store's `COSTS.CORRECTION` (today a hand-copied number checked by `specs.test.ts:36`); `writes` equals the signals the action assigns; every rung present is in the right directory; `fileCorrection` appears in no module above rung 3's callers other than rung 5.

**A concrete payoff.** `thresholds.ts` exists, in its own words, because the structure layer "imports no UI, no formatter and no store" and a spec importing `COSTS` from the store would be a cycle. It keeps a second copy of the tariff and holds the two together with a test that imports both (`specs.test.ts:13`, a Gate importing across rungs, which is what a Gate is for). The cake says the tariff is a declaration. If `COSTS` moved to rung 2 the store would import it and the copy and its parity test would vanish. This is a proposal only; I changed nothing. I did not check whether other things in `COSTS` are rung-3 concerns.

## 7. Checks

What a conformance checker verifies, with strength:

| Check | Strength | Source of truth |
|---|---|---|
| No module imports a value from a higher rung | **Invariant** | Module-to-rung map against the import graph |
| No module imports a forbidden package for its rung (`@preact/signals` below rung 4, any state library, DOM globals) | **Invariant** | `Layer.forbidImports`; `package.json` |
| Every module is owned by exactly one rung (or the Gate) | **Invariant** | `Layer.owns` globs |
| Upward type imports are declared in `names` | Advisory | Pattern value |
| Completeness: each pattern completed from below, each below-rung pattern named from above, or declared leaf/standalone | Advisory | Section 5 rule |
| The measured rung of a module (lowest rung whose import rights cover its imports) is not lower than its declared rung | Advisory | Computed |
| Each architectural pattern's own check (registry keys unique, store imports `signals-core`, `fold` precedes measure) | Mixed, per pattern | Constructors |

The two-strength split is Alexander's. He marks each pattern with two asterisks if he believes it a true invariant, one if partly, none if still a hypothesis (A4). The first three rows are invariants because a violation is a mechanical fact. The rest are hypotheses until they survive contact with the code.

Where the check should run, using what already exists. I did not find these in the repo and have not verified them against current docs, so each is a search lead, not a claim:

- **TypeScript project references.** A `composite` `tsconfig` for `src/game` with `lib` lacking `DOM` makes both "no DOM" and "no import outside the project" compile errors, and `manifest-parity` (`pnpm run check:types`, glob `src/**`) already runs `tsc` at commit. No new job.
- **Biome.** `biome.json` is at 2.6.9; I could not read its docs (web_extract is broken) to confirm which restricted-import rule it has.
- **dependency-cruiser or an equivalent** for the module-to-rung map, if neither of the above can express "rung 2 may not import rung 3 as a value but may as a type".

Per the working rules, the order is: use the compiler and the linter first; build a checker only for what they cannot say. The pattern-level checks (completeness, the per-constructor checks) are unavoidably ours, and live at the Gate beside `conformance.ts`.

## 8. Worked examples on the live game

**Example 1: LIVE's `loop-and-grow` structure, placed on the cake.** `liveSpec` (`live.ts:106`) is a rung-2 value: nodes with `atPage`, edges with `onKey` and `guard`, regions from `floatingModule` and `spoke`, `minModules: 7`. By the cake its rung is 2 and nothing about the pattern changes. What the cake adds is the question "what carries the loop?" The design doc says "what grows is the access log, corrections, annulments, interventions, balance and the Bureau's prediction risk": those are signals, so the *growth* is a rung-3 pattern (state that survives the turn) while the *topology* is rung 2. The conformance rule `loop-and-grow-guard-reads-loop-state` joins the two: it asks a rung-2 guard whether it reads a facet in `LOOP_CARRIED_FACETS`, i.e. a facet the rung-3 store carries across `resolveIssue()`. `live.ts` itself notes that nothing gates on risk or the access log. The cake lets that fact be a typed gap: the pattern's `completedBy` at rung 3 has facets with no rung-2 reader.

**Example 2: Layer 0's `spoke-and-hub`.** `layer0.ts` is `pattern: 'spoke-and-hub'` with hub `SOMMAIRE`, spokes `spoke('inbox')`, `spoke('guide')`, `spoke('kiosque')`, and `terminals: ['MODE:BRIEFING:1', 'MODE:LIVE']`. It is again a rung-2 value. The Layer 0 specific fact the cake makes visible: `capabilities.annulation` cannot be derived from "does the mode have this page", because Layer 0 has the capability and no `ANNULATION` page; the key deletes a flyer (the design doc's explanation). That is a rung-2 function (`capabilitiesOf`) disagreeing with a rung-4 label for the same key (what the screen calls it). Dependency-wise it is fine; as a pattern the cake has nothing to say. I cite it as a case where the cake is silent, not a success.

**Example 3: the store pattern, architecturally.** `signalsAreStore` on `createGame()`: invariant check that `store.ts` imports `@preact/signals-core` (it does: `store.ts:2`) and `src/ui/state.ts` imports `@preact/signals` (it does, `state.ts:15`). Both libraries are the same signal objects, per `game/index.ts:4-7`, so this is permitted; what the check forbids is a *third* library, which is Gavin's principle 2 stated as a lint. This is the pattern the cake handles best.

**Example 4: `ids.ts` as a test of the vocabulary boundary.** The rung-1 test ("does it export anything that runs?") flags `isTextRef`. The right fix is probably to move `isTextRef` to rung 2 and leave `ids.ts` types-only. I raise it as a finding, not a change.

## 9. Alternatives and relation to the other five ladders

- **Containment** (Alexander's own relation). It scales the game: whole game, structure, region, choice, page. It is the natural spine for the play patterns, and I concede it is better than the cake at ordering them. It cannot place the registry idiom or the store, because those do not sit inside anything the game contains. Relation to the cake: a pattern gets a containment rung and a dependency rung, and the two usually disagree (a spoke is mid-containment and rung 2). I would let containment be the spine of the play sub-language and keep `rung` as a required second attribute.
- **The clock.** Time is about the player's experience; the cake is blind to it by design. A `cadence` attribute does not conflict with a `rung` attribute.
- **State lifetime.** Closely related: `StateFacet` is already a declared-reads vocabulary for guards. A fact's lifetime sits across rungs 3 and 5 (store signals versus UiState). The cake adds only the ownership half.
- **The apparatus** (diegetic levels). The cake says nothing about what is in the fiction. Where it overlaps ("the Kiosque is the `SERVICES` registry"), the apparatus names the thing and the cake says where its code lives.
- **Enforcement.** The nearest neighbour. Enforcement scales by what check owns the pattern; the cake's checks are one family within it. If Enforcement became the spine, the cake would be its first-listed owner. The risk is the same in both: grouping patterns by technology rather than by what they are.

What the cake uniquely supplies: a ladder whose boundaries are decidable by tool, a home for the DSL, and the architectural half of the language.

## 10. Weaknesses and open questions

Stated plainly, in order of damage.

1. **All play patterns land on rung 2.** Every `StructureSpec` is Declaration data. The cake cannot tell `LIVE`'s loop-and-grow from Layer 0's spoke-and-hub by scale; they are the same rung. For the play language this is fatal as a spine. Hence the second-axis position.
2. **It describes the program, not the game.** Alexander's warning (A2) is exactly this: engineering structure and the space people live in "follow their own laws" and "do not match". A language scaled by import direction will always feel engineering-shaped; a player never meets a rung.
3. **A DAG is not a ladder.** Gate and Composition are two roots at the same height; the measured graph is not a chain. I handle it with a `root` kind, which is a patch, not a derivation.
4. **The living-whole objection.** Alexander says a pattern cannot exist alone and that building a thing means repairing the world around and within it (A3). A layered stack is the thing his language is written against. The `slice` construct is my answer, and it is untested: nothing guarantees a slice is a meaningful whole instead of a list of file paths.
5. **Type-only edges blur the rule.** `structure/types.ts` header says the layer "imports no UI, no formatter and no store", yet line 17 is `import type { Game } from '../store.js'`. The header overstates by one erased import. Whether a reference edge is a violation or a feature is a matter of taste that the DSL has to decide (I decided: declared reference, section 5).
6. **The thresholds copy shows the cost.** The repo accepted a duplicated tariff to keep the cake clean in the wrong place. The cake would have placed the tariff at rung 2, but I have not checked what else is in `COSTS` and what a move would touch.
7. **`pages/*` purity is a claim from a header comment.** `ui/pages/index.ts:5` says the page functions are pure; I read the header and not the bodies.
8. **Fiction leaks upward.** Dick's layered worlds break exactly where a layer is crossed (D1, D2). A game whose subject is a service that reads the future may want those crossings to be play. The cake treats every upward edge as a fault. That may be right for code and wrong for the pattern language, and I cannot settle it here.
9. **Unknown:** whether TypeScript project references, Biome, or neither can express the rule without a new checker. I did not verify the tools' current options; section 7 lists leads only.
10. **Five rungs is derived from the code of a small repo.** A second layer-producing change (a persistence adapter, the open `snapshot()` and `restore()` question in the design doc) would arrive at a new rung or an extra edge. Four, five and six are all defensible depending on how Gate and kit are counted.

## 11. Citations

**[A1]** Alexander, *A Pattern Language* (#318)
> "The pattern helps to complete those larger patterns which are “above” it, and is itself completed by those smaller patterns which are “below” it."
Source: #318
Rationale: This is the relation in section 5: a pattern completes the ones above and is completed by the ones below. In the cake the importer is the larger pattern, so the completeness rule runs from the rung that imports to the rung it imports.

**[A2]** Alexander, *A Pattern Language* (#318)
> "The engineering follows its own laws, the social space follows its laws—and they do not match."
Source: #318
Rationale: It is the strongest objection to this ladder and is stated in the weaknesses. A dependency scale is an engineering structure; the RFC therefore keeps the cake as a second axis for the play patterns and does not let it become their spine.

**[A3]** Alexander, *A Pattern Language* (#318)
> "when you build a thing you cannot merely build that thing in isolation, but must also repair the world around it, and within it"
Source: #318
Rationale: It motivates the `slice` construct (a cross-rung bundle for one feature such as CORRECTION) and the rule that no pattern may be placed on a rung without naming what completes it. It also argues against a layer being described without the vertical it belongs to.

**[A4]** Alexander, *A Pattern Language* (#318)
> "In the patterns marked with two asterisks, we believe that we have succeeded in stating a true invariant"
Source: #318
Rationale: It supports the two-strength split in section 7. A violation of the import rule is a mechanical fact and is marked invariant; completeness is a hypothesis and is marked advisory.

**[A5]** Alexander, *A Pattern Language* (#318)
> "Pay attention to the full sequence, not just to one room."
Source: #318
Rationale: It supports the completeness rule: a language with a missing step in the sequence is wrong even if each pattern in it is fine. The rule that every pattern above rung 1 names something below, and every pattern below rung 5 is named from above, is that sentence applied to the cake.

**[D1]** Dick, *The Three Stigmata of Palmer Eldritch* (#1691)
> "At median extended the layer of the human, but at any instant a man could plunge—descend as if sinking—into the hell-layer beneath."
Source: #1691
Rationale: A layered world in which movement across a layer is possible but is a fall. It frames the upward-versus-downward edge distinction and the reference-edge exception: a lower layer may be named but only the declared direction is safe.

**[D2]** Dick, *Ubik* (#1693)
> "the reversion of matter to earlier forms can be reversed"
Source: #1693
Rationale: Ubik's world regresses through older layers, and the older layer is always still there. It supports putting the printable-cell and TextRef vocabulary at rung 1: every higher rung is a convenience over it and the checker should be able to show what remains when the higher rungs are stripped away.

**[D3]** Dick, *Eye In The Sky* (#1639)
> "layer after layer of men and equipment, the most advanced machines and technicians available."
Source: #1639
Rationale: An image of a stack whose upper layers are advanced and whose lower layers are the support. It stands for the cake itself, and for the warning in section 10 that a stack of equipment is not a whole.

**[D4]** Dick, *Martian Time-Slip* (#1640)
> "He ran down the steps, which gave beneath his feet. Boards missing."
Source: #1640
Rationale: A structure whose rule exists but is not enforced. It is the picture of this repo's dependency rule today: stated in three comments, checked by no tool, and still holding until someone steps on it.

**[G1]** Adams, *Fundamentals of Game Design* (#1802)
> "When you abstract some aspect of a complicated system, you remove a more accurate and detailed version of that aspect or function and replace it with a less accurate and detailed version or no version at all."
Source: #1802
Rationale: It supports the principle that each rung hides detail from the one above. Render sees a ScreenModel and not the store's signals; the store sees `NavOutcome` and not key handling. The rung boundary is where the abstraction is declared.

**[G2]** Adams, *Fundamentals of Game Design* (#1802)
> "Figure 2.1 The relationships among the core mechanics, the user interface, and the player"
Source: #1802
Rationale: A mainstream game-design text itself draws a layering, with the user interface between the player and the core mechanics. It supports separating Render and Composition from Store as a design position, not a coding habit.

**[G3]** Bogost, *Unit Operations* (#1778), quoting Manovich
> "the logic of a computer can be expected to significantly influence the traditional cultural logic of media"
Source: #1778
Rationale: It is the other side of the layer cake: the computer layer does leak upward into what the game says. That supports keeping the rung as an attribute and not a verdict on a play pattern's meaning, and it supports the weakness in section 10 that engineering layers shape the content they carry.

Paraphrases (no quote labelled): none are presented as quotes. The reading of A1 as "the importer is the larger pattern" is my interpretation of Alexander's words applied to imports, not a claim about his text.

## 12. What I read and what I did not verify

Read in full: `docs/design/narrative-structure.md`; `src/game/structure/types.ts`; `registry.ts`; `thresholds.ts`; `src/game/index.ts`; `src/i18n/ids.ts`; `lefthook.yml`; `biome.json`; `package.json`; `tsconfig.json`; `~/.hermes/cache/scratch/ladders/report.html`.

Read in part (headers, or the named lines): `live.ts` (lines 1 to 150, and by search the CORRECTION edges and region lines); `layer0.ts` (by search); `conformance.ts` (first 120 lines); `regions.ts` (first 50); `navigation.ts` (first 80); `services.ts` (first 40 and by search); `store.ts` (by search for imports, `createGame`, `computed`, and lines 575 to 624); `src/i18n/schema.ts` (first 90 lines); `src/ui/layout.ts` and `src/ui/pages/index.ts` (by search); `src/ui/state.ts` (first 40 lines).

Not read: `briefing.ts`; `capabilities.ts`; `entry.ts`; `graph.ts`; `src/ui/format.ts`; `src/ui/pages/terminal.ts`, `kiosque.ts`, `bureau.ts` bodies; `src/App.tsx` bodies; `src/i18n/check.ts` beyond its imports.

Import-direction facts come from regex searches over `src` for `from '../ui`, `from '../i18n`, `@preact/signals'`, `from '../game'` and `i18n/(schema|check)`. They match single-quoted import specifiers, which Biome's `quoteStyle: single` makes the norm, but I did not rule out double-quoted or `require`/dynamic imports. I did not run `tsc` or any test.

Not verified:

- That TypeScript project references, Biome 2.6.9, or dependency-cruiser can express the section 7 rules. I did not read any of their docs.
- That `pages/*` are pure beyond their header claim.
- Whether any shipped module imports `i18n/schema.ts` (the search found only `check.ts`, `scripts/check-i18n.ts`, and tests).
- Whether the single-line Palmer Eldritch quote is the best passage in the novel; it is the first fit I found.
- The quotes in section 11 were checked by me only against the Calibre FTS snippet text I retrieved (curly quotes inside A1 are as in the snippet). The parent's machine verification is the authority.

Library searches I used: Alexander (#318): "larger patterns", "smaller patterns", "embedded in it", "asterisk", "sequence", "not an engineering"; Adams and Bogost (#1802, #1778): "layers", "abstraction", "core mechanics", "interface", "operational logic", "procedural rhetoric"; Dick (ids 1691, 1693, 1631, 1930, 1640, 1695, 1635, 1639): "reversion", "beneath", "layers", "a record". Searches for "regress", "pattern is a rule", "the order in which" and "rules of the game" failed with Calibre "another program is running" errors and were not retried. A search for a third game-design book (Rules of Play, A Theory of Fun) was not completed; the three game-design citations come from two books, #1802 and #1778.
