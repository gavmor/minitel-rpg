# RFC-001: The containment ladder for the 3615 PRECOG pattern language

Author: independent agent for ladder 1 (containment)
Status: Draft
Date: 2026-11-30

## 1. Summary

This RFC argues that the spine of the pattern-language DSL should be Alexander's own: containment. A pattern sits at the scale where it lives inside exactly one kind of larger thing and is completed by smaller things. Five rungs, largest first:

5. Campaign (the order of modes)
4. Structure (the topology of one mode)
3. Region (a named set of pages that share an access rule)
2. Page (one screen and its place in the graph)
1. Choice (one offered verb, with its guard, effect, cost and landing pages)

Below rung 1 there is a floor, not a rung: Content (TextRef catalogs and case data). The structure layer stops there on purpose.

Three claims distinguish this proposal from the first-draft ladder in the workshop report.

- The top rung is real and cheap to add. The code already has the boundary between Campaign and Structure: `NodeTarget` in `src/game/structure/types.ts` is `{ kind: 'page' }` or `{ kind: 'mode' }`, and an edge that leaves a structure is already written as a `MODE:` node. What is missing is only the spec that owns those edges.
- Choice and Page do not blur, once a Choice is defined as the offer a page makes rather than as an edge. A form page and its commit are a container and a part, not one thing.
- A "language" (a project's chosen subset of patterns) is not a rung. It is a closure condition over rungs, and it is checkable.

The gain is one rule that no other ladder gives in this form: every pattern is placed from above (its context exists) and completed from below (its slots are filled). Today `conformance.ts` checks each structure against the claimed pattern, but nothing checks that a structure is itself inside a whole game, or that a choice is inside a page that exists.

## 2. Motivation

The question this ladder answers: what does this pattern live inside, and what smaller patterns complete it?

Gavin wants patterns as typed values with their own checks, and a scale on which they sit. The current `PatternKind` union (`types.ts`) names nine patterns, but every one of them is about one scale only (the shape of a whole structure graph). The union cannot say that `spoke-and-hub` is made of spokes and that a spoke is made of pages. A `Structure` carries `regions?` and `hub?` as optional fields, so a spoke-and-hub structure with no regions type-checks and is caught only by the rule `spoke-and-hub-spokes-declared` at test time. In a containment ladder those fields are the slots of the pattern, and an unfilled slot is a compile error or a named violation, not a quiet omission.

What the DSL gains from containment specifically:

- Placement is decidable. For any thing in the game, one question (what is the smallest declared thing that contains it?) puts it on a rung.
- The checkable relation is one that Alexander states exactly (A1, A3). It can be run as a graph check using functions the repo already has (`edgesFrom`, `reachableFrom`, `nodeById` in `graph.ts`).
- It follows the grain of the existing code. `Structure`, `Region`, `StructureNode`, `StructureEdge` are already nested types; the ladder names the nesting.
- It respects Flaubert's rule applied to the author's process. Containment says where order lives (structure, topology) and where it stops (TextRef). Nothing on rungs 1 to 5 holds a sentence.

## 3. The ladder

| Rung | Name | Definition | Boundary test (decides which side) | In the code today | Constructs that live here |
|---|---|---|---|---|---|
| 5 | Campaign | The order of operating modes and the edges that hand the player from one to the next. | Does traversing this edge change `mode` (and therefore the active structure and the capability set)? Yes: Campaign. No: it is inside a Structure. | `STRUCTURES` and `STRUCTURE_BY_MODE` in `registry.ts` (order is the progression); `ServiceMode` in `src/game/types.ts`; `NodeTarget` kind `mode` and `atMode()` in `types.ts`; the exits `MODE:BRIEFING:1`, `MODE:LIVE` in `layer0.ts` and `shape.exit` in `briefing.ts`. No spec of its own. | gauntlet of structures; sorting hat (Layer 0 chooses `CONNECT` or `SKIP`); default opening |
| 4 | Structure | The topology of one mode: nodes, edges, hub, entry, terminals. | Can the player be "in" it with a complete capability set of its own, and does it have its own entry node? Yes: Structure. If entry is always a node of some other thing and capabilities do not change: Region. | `StructureSpec`, `Structure`, `StructureChecks` in `types.ts`; `LAYER0`, `BRIEFING_1..3`, `LIVE`; `capabilitiesOf()` in `capabilities.ts` reads the structure back out. | loop-and-grow, spoke-and-hub, gauntlet, floating-modules (as a claim about the whole graph) |
| 3 | Region | A named set of pages governed together: a spoke returns to the hub, a module opens by a guard. | Does one access rule (a path to and from the hub, or one guard or tariff) govern entry to the whole set? Yes: Region. A single screen with no collective rule: Page. | `Region` in `types.ts`; `spoke()`, `floatingModule()`, `SPOKE_PREFIX`, `MODULE_PREFIX`, `spokeRegions()`, `moduleRegions()` in `regions.ts`; the `regions` array in `live.ts` (six spokes, seven modules). | spoke; floating module; (quest cluster, unused) |
| 2 | Page | One screen the player can be on, together with the choices it offers. | Is there a `PageRef` for it (can the store's `page` signal hold it, can REPETITION repaint it)? Yes: Page. No (the player is never "on" it): Choice. | `PageId`, `PageRef` in `src/game/types.ts`; `StructureNode` and `atPage()`; `FORM_PAGES`, `isFormPage()` in `navigation.ts`; screen geometry and row slots in `src/ui/layout.ts` (`ROW`, `COL`, `GEOMETRY`) and the budgets in `src/i18n/check.ts` (`ROW_BUDGETS`). | menu page, form page, paged view, dossier page |
| 1 | Choice | One verb a page offers: its trigger (key or named choice), guard, declared effect and cost, and the set of pages it may land on. | If the page is deleted, does it disappear with it, and is the player never "on" it? Yes: Choice. | `EdgeTrigger`, `onKey()`, `onChoice()`, `Guard`, `guard()`, `EdgeEffect`, `STORE_ACTION_IDS` in `types.ts`; `MINUTE_COSTS` in `thresholds.ts`; `affords()`, `canFile()` in `live.ts`; `navigate()` and `NavOutcome` in `navigation.ts`. | state-gated unlock, commit with cost, retract (ANNULATION key on a form), back (stack pop) |
| floor | Content | The words and the hidden truth. | Does the structure layer carry it? No, by rule. | `TextRef` catalogs, `src/i18n/schema.ts` (`catalogSchema`, `MessageConstraint`), case seeds. | none; not modelled |

Two notes on reading the table.

The Choice rung is deliberately an offer, not an edge. In `live.ts` the commit of a correction is two edges: `CORRECTION -> CASE` and `CORRECTION -> BULLETIN`, both `onKey('ENVOI')`, both guarded by `canFile(MINUTE_COSTS.CORRECTION)`, both with effect `fileCorrection`. The header of `layer0.ts` explains why: `back` is a stack pop, and "a declared graph cannot name a stack", so a pop is declared as one edge per possible origin. That is one verb with two landing pages. Counting it as two choices over-states the game's verbs and under-states what the page offers. In the DSL a Choice carries `lands: NodeId[]`, and a check expands it into edges.

Content is a floor and not a rung because nothing on it is checked for shape by the structure layer. It is still checked, by a different tool: `checkCatalogs()` in `src/i18n/check.ts` measures width and line budget per `RowBudget` at commit time. That check is about the screen, which is Page's scale; see section 9.

## 4. Why this many rungs

The rule for a rung: its members have exactly one kind of container, and its members are made of one kind of part. Each boundary below is also a place the code already has a type seam.

Campaign / Structure (boundary: does it change `mode`?). The seam is `NodeTarget`: a Campaign's nodes are modes, a Structure's nodes are pages. Fewer rungs would merge them and leave `gauntlet` meaning two things: the whole-game gauntlet of structures (`narrative-structure.md`) and the friendly gauntlet inside a briefing stage. Those are different checks (the first checks `STRUCTURES` order and exits; the second checks `mainThread` and `maxBranchDistance`). More rungs above this is not justified: nothing in the code contains the Campaign except the app, and the Issue (one loop) is a cycle inside LIVE, a matter of time, which is the clock ladder's business and not a container.

Structure / Region (boundary: own entry and own capability set?). `capabilitiesOf(structure)` already answers per structure and not per region; the briefing stages differ in capability set, the spokes of LIVE do not. Fewer rungs would make "a spoke" and "a mode" siblings, and the rule `spoke-and-hub-spoke-starts-and-ends-at-hub` would have no container to be relative to.

Region / Page (boundary: one rule for the whole set?). `spoke('kiosque')` holds five pages under one hub-path; `floatingModule('taxi')` holds one page under one tariff. The region is where "how many modules" (`minModules: 7` in `live.ts`) is counted. Fewer rungs would make that count a count of pages, and one page of `RESOLUTION` would count the same as the whole kiosque. A weakness here is stated in section 10: several regions have one page.

Page / Choice (boundary: could the player be on it?). The seam is `PageRef` versus `EdgeTrigger`. The first is something the `page` signal holds; the second is something a key press resolves. Fewer rungs would reproduce the blur the report flags. More rungs below Choice is refused for two reasons. First, a guard such as `affords(cost)` or `hasSelection` is reused across ten or more edges in `live.ts`, which suggests a small pattern, but it can also sit on a region entry (a tariff governs the whole kiosque spoke), so it has more than one container rung. A thing with two possible containers is a typed part (a slot value), not a rung. Second, a rung needs a boundary test with a real seam, and a guard against a cost differs from a choice only by being a field.

Why Language is not a rung: see section 5.

## 5. Relations

Three relations, all directional.

Lives inside (context). A pattern at rung k requires a container at rung k+1, or higher where the intermediate rung is absent. A page that is the hub of its structure (`SOMMAIRE`) belongs to no region and lives directly inside the Structure. This is permitted, and it matches Alexander: ACCESSIBLE GREEN is connected to larger patterns at several scales, not only the next one up (A4). Membership is a directed acyclic graph, not a tree: `SERVICE_TAXI` is both in `spoke('kiosque')` and in `floatingModule('taxi')` (`live.ts`, and `regions.ts` says so in its header).

Completes (parts). A pattern at rung k declares slots that must be filled by patterns at rung k-1. `spoke-and-hub` has a slot for one hub page and for at least one spoke region. `floating-modules` has a slot for at least `minModules` module regions. A form page has two choice slots, commit and cancel. In Alexander's words (A1), the pattern "helps to complete" those above it and "is itself completed" by those below.

Cross-reference (links). A Choice's `lands` is a link to pages, not containment. The player moves along links, and the checker follows them (`reachableFrom`); containment is what the checker uses to decide where a pattern may be placed.

The completeness rule, stated as two checks:

- Context satisfied from above. For every pattern instance P at rung k, let its declared context be a pattern kind at rung j > k. There must be an instance of that kind that contains P. A Choice with no containing Page, a Region with no containing Structure, or a Structure missing from the Campaign is a violation. Today the last is unchecked: `STRUCTURES` is a list, and nothing verifies that each structure's `terminals` (for instance `['MODE:BRIEFING:1', 'MODE:LIVE']` in `layer0.ts`) match the order in the array.
- Completed from below. For every instance P at rung k, each declared slot has the declared number of fillers at rung k-1. Today this is partly done (`spoke-and-hub-spokes-declared`, `floating-modules-enough-modules`) but as separate rules per pattern, written by hand.

A language is a different kind of thing. In A5 the contents list "Choosing a language for your project" as its own chapter, apart from the patterns themselves. A language is a chosen subset of the pattern catalog for one project. It contains no screen and no transition; deleting it removes nothing from the running game. So it fails the rung test (a rung's members are things in the game) and it is a view over the catalog. It has one checkable property that follows from completion: closure. If a project's language includes a pattern, it must include some pattern able to complete each of its slots and some pattern able to serve as its context. 3615 PRECOG's language today is, by reading `registry.ts` and the specs, loop-and-grow, spoke-and-hub, gauntlet, floating-modules; `time-cave`, `open-map` and `quest` are named in `PATTERN_KINDS` but unused (the design doc rejects the first two and the third is "deliberately not used" by omission). A closure check would make that omission a declared fact instead of an absence.

## 6. DSL sketch

This is a design sketch, written but not compiled against the repo. It keeps the repo's idioms (declarative values, `/*#__NO_SIDE_EFFECTS__*/` markers, no new state library) and builds on the existing `Guard`, `NodeId`, `StructureEdge` and `Region` types.

```ts
// scale.ts: the scale as a typed, ordered value.
export const SCALE = ['choice', 'page', 'region', 'structure', 'campaign'] as const;
export type Rung = (typeof SCALE)[number];
export const rungIndex = (r: Rung): number => SCALE.indexOf(r);
export const isAbove = (a: Rung, b: Rung): boolean => rungIndex(a) > rungIndex(b);

// A pattern is a value. It carries its rung, the data it needs, and its check.
export interface Pattern<R extends Rung, D> {
  readonly rung: R;
  readonly name: string;           // for reports only; never dispatched on
  readonly data: D;
  /** The rung kinds this pattern may live inside (nearest first). */
  readonly within: readonly Rung[];
  /** Slots: which rung fills each, and how many. */
  readonly slots: readonly Slot[];
  readonly check: (data: D, ctx: PlacementContext) => readonly Violation[];
}
export interface Slot { readonly name: string; readonly rung: Rung; readonly min: number }
```

Constructors take their own required data. A structure cannot claim `spokeAndHub` without a hub and spokes, because the constructor's parameter type requires them. The pattern name is not a key into a lookup table; the value itself holds the check.

```ts
export interface SpokeAndHubData {
  hub: NodeId;
  spokes: readonly Pattern<'region', RegionData>[];   // typed: only rung-3 values fit
}

/*#__NO_SIDE_EFFECTS__*/
export function spokeAndHub(d: SpokeAndHubData): Pattern<'structure', SpokeAndHubData> {
  return {
    rung: 'structure',
    name: 'spoke-and-hub',
    data: d,
    within: ['campaign'],
    slots: [{ name: 'spoke', rung: 'region', min: 1 }],
    check: (data, ctx) => checkSpokesStartAndEndAt(data.hub, data.spokes, ctx),
  };
}

/*#__NO_SIDE_EFFECTS__*/
export function floatingModule(d: { id: string; pages: readonly NodeId[]; opensWhen: Guard }):
  Pattern<'region', RegionData> { /* rung 'region', within ['structure'], check: opensWhen reads state */ }

/*#__NO_SIDE_EFFECTS__*/
export function commitWithCost(d: {
  from: NodeId; lands: readonly NodeId[]; key: MinitelKey;
  action: StoreActionId; cost: number; guard: Guard;
}): Pattern<'choice', CommitData> {
  return {
    rung: 'choice', name: 'commit-with-cost', data: d,
    within: ['page'], slots: [],
    check: (data) => [
      ...(data.guard.reads.includes('units') ? [] : [v('guard must read units')]),
      ...(data.cost > 0 ? [] : [v('a commit declares a positive cost')]),
    ],
  };
}
```

Because `spokes` is typed `Pattern<'region', ...>[]`, placing a Page or a Choice there is a compile error. That is the typed form of the containment rule, and it needs no runtime dispatch. The `within` and `slots` fields carry the same rule to the checker so that it can be reported by name.

The CORRECTION action, placed on every rung (names are the repo's; the constructors are the proposal):

```ts
const correctionOffer = commitWithCost({
  from: 'CORRECTION', lands: ['CASE', 'BULLETIN'],
  key: 'ENVOI', action: 'fileCorrection',
  cost: MINUTE_COSTS.CORRECTION, guard: canFile(MINUTE_COSTS.CORRECTION),
});                                                          // rung 1: Choice (two edges in live.ts)

const correctionPage = formPage({ id: 'CORRECTION', commit: correctionOffer, cancel: cancelFormOffer(['CASE','BULLETIN']) });
                                                             // rung 2: Page; completed by its two Choices

const correctionModule = floatingModule({ id: 'correction', pages: ['CORRECTION'], opensWhen: selectedIsPending });
                                                             // rung 3: Region (live.ts: floatingModule('correction'))

// rung 4: LIVE = loopAndGrow({ hub, loop, ... }) holding spokes and seven such modules;
//         BRIEFING_2 and BRIEFING_3 hold it too, BRIEFING_1 and Layer 0 do not (shape.correction in briefing.ts).
// rung 5: campaign([layer0, briefing(1), briefing(2), briefing(3), live]); stage 2's lesson is CORRECTION.
```

The vertical reading: the correction is introduced at rung 5 (stage 2), exists at rung 4 in three structures, is one module at rung 3, one form page at rung 2, and one verb at rung 1. A containment checker can answer "which structures offer CORRECTION?" by walking down and "what does this commit complete?" by walking up.

## 7. Checks

Hard invariants (fail the commit hook `structure-conformance` in `lefthook.yml`, which already runs `vitest run src/game/structure`):

1. Context satisfied: every Choice has a containing Page that exists; every Page is in a Structure; every Region is in a Structure; every Structure is in the Campaign.
2. Completion: every pattern's slots meet their `min` (a spoke-and-hub with no spoke; a form page with no commit).
3. Campaign order matches the registry: the structure ids in the Campaign appear in `STRUCTURES` in order, and each structure's `terminals` equal the set of outgoing `MODE:` edges the Campaign declares for it. Layer 0's `['MODE:BRIEFING:1', 'MODE:LIVE']` becomes a statement the Campaign must agree with.
4. Default opening: the Campaign's entry is Layer 0 (`INBOX_CHECK`). This enforces principle 6 as a rule rather than as an array order. A deliberate in-medias-res start would change the declared entry in one place (the existing `entry` parameter on each spec already anticipates that).
5. Choice integrity: every `effect.action` is in `STORE_ACTION_IDS` (already compiled against `keyof Game`), and a Choice with a cost declares a guard that reads `units`.
6. Pure and content-free: no value on rungs 1 to 5 is a string of prose; every label is a `TextRef`. This is checked by type, not by inspecting text, so it never judges content.

Advisory (reported as notes, like `moduleCount` in `ConformanceReport`):

- Singleton regions (a region of one page) are listed, because a region that is also a page is a smell.
- A page reachable by an edge that crosses a region boundary other than through the hub is listed, as a candidate for an `unreachableByDesign`-style annotation.
- Language closure: a pattern used by a structure but absent from the project's declared language.
- Depth: a Structure whose regions are nested more than one level deep. The ladder allows none.

Everything existing stays. The thirteen rules in `CONFORMANCE_RULES` remain the per-pattern `check` functions; they move from a switch on `PatternKind` inside `conformance.ts` into the pattern values. That is a relocation, not a rewrite.

## 8. Worked examples on the live game

Example A: LIVE as loop-and-grow with a spoke-and-hub shape.

- Rung 4: `LIVE` in `live.ts`, `pattern: 'loop-and-grow'`, `hub: 'SOMMAIRE'`. Slots: one hub page, spokes, a loop.
- Rung 3: the spokes `bulletin` (`BULLETIN`, `CASE`), `log`, `mailbox` (`MAILBOX`, `MESSAGE`), `kiosque` (`KIOSQUE` and four `SERVICE_*`), `guide`, `resolution`; and seven floating modules.
- Rung 2: `SOMMAIRE` is a page with no region, directly in the structure (hub).
- Rung 1: `{ from: 'SOMMAIRE', to: 'RESOLUTION', trigger: onChoice('CLOSE'), effect: { action: 'resolveIssue', cost: 0 } }` is the turn of the loop; it is a Choice on the hub page. Completion check: the cycle from the hub back to the hub exists (`loop-and-grow-cycle-returns-to-hub`), and one guard reads loop-carried state.
- What the new ladder adds: the `resolution` spoke's return edge (`RESOLUTION -> BULLETIN` on ENVOI) is a Choice whose landing is not the hub, a fact `live.ts` comments on ("the next issue is already posted"). Under containment that is a declared exception on one Choice (`lands` not including the hub), so the spoke rule applies with a stated waiver and not a silent special case.

Example B: Layer 0, the junk-mail inbox (`layer0.ts`), the default opening.

- Rung 5: first entry of the Campaign (hard invariant 4).
- Rung 4: `LAYER0`, `pattern: 'spoke-and-hub'`, hub `SOMMAIRE`, `terminals: ['MODE:BRIEFING:1', 'MODE:LIVE']`.
- Rung 3: spokes for the inbox (`MAILBOX`, `INBOX_ITEM`, `SWEEPSTAKES`), the guide, and the dialled services.
- Rung 1: the exit `{ from: 'SOMMAIRE', to: 'MODE:BRIEFING:1', trigger: onChoice('CONNECT'), guard: connectable, effect: { action: 'connectPrecog', cost: 0 } }` is a Choice whose landing is a rung-4 node. Under the ladder this is exactly a Campaign edge that is offered by a Page. It is the one place where a Choice's `lands` crosses a rung boundary, and the spec shows it: the Campaign must declare the same edge, and the check in section 7 (item 3) compares them. `SKIP` to `MODE:LIVE` is the same shape and is the Campaign's sorting-hat edge.
- Flaubert reading: the checks here never inspect the flyers. `InboxItem` is `TextRef`s only, and it is on the floor.

Example C (briefly): the stage-3 handoff. `BRIEFING_3.exit` is `MODE:LIVE`, so `terminals` is `['MODE:LIVE']`. The two ways `CLOSE` ends (hand over, or loop through `RESOLUTION`) are one Choice with `lands` of both, the pattern the report flags as "two edges for one menu item".

## 9. Alternatives and relation to the other five ladders

- The clock (cadence). Containment cannot say when an effect lands; it says only where a pattern is. The Issue is a loop inside LIVE; containment sees it as a cycle in one Structure, not a rung. The clock would be a better spine for loop-and-grow's "what grows", but a clock cannot say what completes what. Compatible as a second axis.
- The layer cake (dependency). `src/game` is framework-agnostic and the structure layer imports no store implementation; that is an import rule and a different relation. A Page rung in containment spans ui (`layout.ts`) and game (`PageRef`). Compatible: each pattern could carry a layer tag beside its rung.
- State lifetime. Guards declare `StateFacet` reads; this ladder uses them only for checks. The lifetime ladder is the better home for `LOOP_CARRIED_FACETS`. Compatible.
- The apparatus (diegetic levels). Strongly different cut: the Bureau and the precogs are above the terminal in the fiction (D3) but nothing in the code contains them. Containment is silent about diegesis, which is arguably a virtue under Flaubert's rule.
- Enforcement (what checks what). The lefthook job `structure-conformance` and the three i18n jobs are the enforcement ladder. Containment gives enforcement something to enforce (hard invariants 1 to 5) but does not say when each runs. If enforcement becomes the spine, containment is the content of its middle rung.

On frameworks (principle 5). What I searched: the repo's own structure layer (`types.ts`, `regions.ts`, `conformance.ts`, `registry.ts`, `live.ts`, `layer0.ts`, `briefing.ts`), `navigation.ts`, `lefthook.yml`, `src/i18n/check.ts` exports. Found: `Region`, `Structure`, the nested-types idiom, `ServiceSpec`-style registry, a conformance report with `notes`, and a commit hook. Nothing built: the proposal extends these. What I did not search: npm packages for hierarchical state machines (XState and similar nested-statechart libraries) or graph libraries. From memory only, statecharts are the standard formalism for containment of states, but XState would add a second state container beside `@preact/signals-core`, which principle 2 rules out, and it would model runtime states while this layer is a static description. Treat that as an unverified judgement and test it before building anything beyond rung checks.

## 10. Weaknesses and open questions

Honest list.

- Containment is a DAG, not a tree. Multi-membership (`SERVICE_TAXI` in two regions) and hubs that are in no region break the clean "exactly one container" statement. I resolved it as "nearest declared container, rungs may be skipped downward", but that weakens the boundary tests: a rule that tolerates skipping is easier to satisfy by accident.
- Singleton regions. `spoke('log')`, `spoke('guide')`, `floatingModule('correction')` hold one page each. The Region/Page boundary test says a region is where one access rule governs a set, but a set of one is a page with a name. The advisory check lists them; I have not shown the rung earns its place at those sites, only at `kiosque` and `bulletin`.
- Choice versus edge. Redefining a Choice as an offer with a landing set changes `StructureEdge` consumers (`graph.ts`, `conformance.ts`, `capabilities.ts`). I have not read `graph.ts` or `capabilities.ts` in full and did not check how much code assumes one edge per trigger. The expansion into edges keeps the old shape, but cost is unestimated.
- Form pages are still half-Choice. `FORM_PAGES` in `navigation.ts` includes `KIOSQUE`, which is both a menu of destinations and a form. A formPage constructor with commit and cancel slots does not fit `KIOSQUE` cleanly.
- The ladder is silent on time, visibility and diegesis. The report says this and it remains true; a containment-only spine hides the Issue loop's role.
- The top rung is a new artefact. Adding a Campaign spec means one more thing to keep in step with `registry.ts` and `ServiceMode`. The mitigation is that invariant 3 makes the two verify each other, but a derived Campaign (generated from `STRUCTURES` and the `MODE:` exits) would avoid duplicate truth. I lean to derived, with the order as the one authored fact; this is unresolved.
- Typed constructors give compile-time containment only where data is statically written; anything built in a loop (`stageNodes` in `briefing.ts`) falls back to runtime checks.
- Language closure is only as good as the declared slots. If slots are under-declared, closure passes vacuously.
- Rung count is an argument and not a measurement: a fifth party could defend a sixth rung (Term) or a merge of Region into Structure. The boundary tests are meant to make that argument concrete, but I have not run them against every node.

## 11. Citations

### Alexander

**[A1]** Alexander, *A Pattern Language* (#318)
> "The pattern helps to complete those larger patterns which are “above” it, and is itself completed by those smaller patterns which are “below” it."
Source: #318
Rationale: This is the completeness rule of sections 5 and 7: context satisfied from above, slots filled from below. It decides that patterns declare both a `within` and `slots`, and that a missing filler is a violation, not a style note.

**[A2]** Alexander, *A Pattern Language* (#318)
> "What is most important about this sequence, is that it is based on the connections between the patterns."
Source: #318
Rationale: Supports making the relations (inside, completes, links) first-class data and not a side effect of file layout. The ladder is the sequence, but the connections are what the checker walks.

**[A3]** Alexander, *A Pattern Language* (#318)
> "Each pattern is connected to certain “larger” patterns which come above it in the language; and to certain “smaller” patterns which come below it in the language."
Source: #318
Rationale: Says "certain" larger and smaller patterns, not all of them. That is the basis for allowing a hub page to live directly in a Structure with no region, and for declaring slots per pattern instead of per rung.

**[A4]** Alexander, *A Pattern Language* (#318)
> "Thus, for example, you will find that the pattern ACCESSIBLE GREEN (60), is connected first to certain larger patterns: SUBCULTURE BOUNDARY (13), IDENTIFIABLE NEIGHBORHOOD (14), WORK COMMUNITY (41), and QUIET BACKS (59)."
Source: #318
Rationale: One pattern lists several larger patterns, at different scales. It supports DAG membership (`SERVICE_TAXI` as both kiosque spoke member and floating module) and the choice not to force a strict tree.

**[A5]** Alexander, *A Pattern Language* (#318)
> "Choosing a language for your project"
Source: #318
Rationale: A chapter heading in the book's contents, quoted as such. It is the evidence for treating a language as a separate act of selection over the catalog, so a project language is a closure check and not a rung (section 5).

### Philip K. Dick

**[D1]** Dick, *Ubik* (#1693)
> "The substance created to reverse the regressive change process has itself regressed."
Source: #1693
Rationale: A check that is itself unchecked is how the whole structure decays. This is why the DSL's pattern values carry their own `check`, and why hard invariant 3 makes the Campaign and the registry verify each other and not trust either one.

**[D2]** Dick, *Eye in the Sky* (#1639)
> "layer after layer of men and equipment, the most advanced machines and technicians available."
Source: #1639
Rationale: Nesting levels of apparatus, each housing the next, is the shape the ladder takes in the code (Campaign, Structure, Region, Page, Choice). It supports the visible, countable layering of rungs rather than a flat list of patterns.

**[D3]** Dick, *Minority Report, and Other Stories* (#1930)
> "capable of previewing future events and transferring orally that data to analytical machinery."
Source: #1930
Rationale: In the fiction the precogs are one component feeding a larger machine. This is a model of a Page (what the player sees) completing a larger system without knowing its shape, and it supports keeping the diegetic apparatus out of the containment ladder (section 9).

**[D4]** Dick, *Eye in the Sky* (#1639)
> "Apparently, I’m not on the inside"
Source: #1639
Rationale: "Inside" is a boundary test, not a feeling. The same question ("is this inside that?") is how the ladder places every pattern, and it shows the cost of an unplaced thing: it is simply not inside, and the checker must say so.

### Game design

**[G1]** Adams, *Fundamentals of Game Design, Third Edition* (#1802)
> "To design your game, you create this hierarchy and decide what challenges the player will face."
Source: #1802
Rationale: Game design practice already builds a nested hierarchy (the book's own figure is a hierarchy of challenges). It supports giving the game's structure an explicit ladder, authored once, with decisions made at each level.

**[G2]** Adams, *Fundamentals of Game Design, Third Edition* (#1802)
> "All the artwork and all the audio of the game are part of its user interface, also known as its presentation layer."
Source: #1802
Rationale: Separates the presentation layer from the rules. It supports placing screen geometry and row slots at the Page rung, with Content as a floor outside the structure layer's concern.

**[G3]** Bogost, *Unit Operations: An Approach to Videogame Criticism* (#1778)
> "In complex networks, discrete unit operations form the foundation for emergent structures."
Source: #1778
Rationale: Small discrete units compose the larger structures. This backs completion from below and the choice of the Choice, one offered verb, as the unit from which Pages and Regions are built.

**[G4]** Bogost, *Unit Operations: An Approach to Videogame Criticism* (#1778)
> "Unit operations are characteristically succinct, discrete, referential, and dynamic."
Source: #1778
Rationale: "Discrete" and "referential" describe a Choice: a self-contained offer that points at pages. It supports defining Choice with its own data and `lands`, and refusing to treat a guard alone as a rung.

## 12. What I read and what I did not verify

Read in full or in substantive part: `docs/design/narrative-structure.md` (first 6000 characters, the rest by summary in the workshop report); `src/game/structure/types.ts` in full; `regions.ts` in full; `registry.ts` in full; `live.ts` lines 1 to 409 of 418; `layer0.ts` and `briefing.ts` first 6000 characters each plus targeted matches for `terminals`; `conformance.ts` first 6000 characters; `src/game/types.ts` lines 160 to 284 and export list; `navigation.ts` first 100 lines; `lefthook.yml` in full; the workshop report's Containment section and the opening of the Clock section; export lists of `layout.ts`, `i18n/schema.ts`, `i18n/check.ts`, `services.ts`.

Not read: `store.ts` (the `Game` interface; I rely on `STORE_ACTION_IDS` in `types.ts`), `pages.ts`, `graph.ts` and `capabilities.ts` beyond signatures, the remainder of `conformance.ts`, the test files, and the rest of the other five ladders. The statements about Layer 0 pages beyond what I quoted, and about `capabilitiesOf` reading the structure, come from comments and signatures. A grep that I intended to run against the repo was blocked by the runtime, so some symbol checks rest on reading the files and not on a search. The DSL sketch in section 6 has not been type-checked.

Citations: each quote was copied from a `calibredb fts_search` snippet restricted to the cited book id, with the search markers removed and whitespace normalized. The results were saved in `~/.hermes/cache/scratch/rfcs/containment_out1.json` and `containment_out2.json`. A1 and A3 come from the same passage (different sentences), A5 is a contents heading. No quote was verified by a second tool. The XState remark in section 9 is from memory and unverified.
