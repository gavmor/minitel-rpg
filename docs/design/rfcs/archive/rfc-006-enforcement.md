# RFC-006: The enforcement ladder: scale by what checks a pattern, and when

Author: independent agent for ladder 6 (enforcement)
Status: Draft
Date: 2026-11-30
Repo read: ~/code/minitel-rpg at 2cf3338 (the store reads the structure registry)

## 1. Summary

The pattern language is a ladder, and this RFC proposes that the spine of the ladder is the question "what checks this, and when does it run?" Every claim the project makes about itself already has an owner and a moment: the compiler while you edit, the commit hook, the test run, a person with a Minitel. A pattern is a typed value that declares the rung that owns its claim and how firmly the claim is held, in the manner of Alexander's two, one or no asterisks.

The ladder has six rungs, numbered from 0. The count was derived, not inherited. The first draft's Message and Row are merged because they share one checker and one moment; a Type rung is added because the compiler is a distinct owner that makes claims unrepresentable rather than checking them.

| Rung | Name | Owner and moment |
|---|---|---|
| 0 | Type | `tsc`, at edit and at commit |
| 1 | Catalog | `formatjs verify` and `checkCatalogs()`, at commit |
| 2 | Structure | `checkStructure()` over the registry, at commit (own job) and in the suite |
| 3 | Frame | the composed 25 x 40 frame test, in the suite |
| 4 | Journey | scripted paths through the mounted app, in the suite |
| 5 | Playthrough | a person, at no scheduled moment |

The constructor for every pattern takes its own data, carries its rung, and carries its own check. The existing `PatternKind` string union and the `PATTERN_CHECKS` lookup table in `src/game/structure/conformance.ts` become the Structure rung's constructors; nothing is dispatched on a string.

The honest cost of this ladder is that it groups by tooling, not by what things are. Section 10 puts that first among the weaknesses, and section 3 gives the one rule that is meant to keep it from being merely a list of test files.

## 2. Motivation

The question this ladder answers: for a given claim about 3615 PRECOG, who finds out it is false, how soon, and how sure can they be?

The repository has no CI. `lefthook.yml` says so in its first lines and then states the consequence: "the screen-fit rules ... are worth exactly as much as the moment they run." Everything the project guarantees is guaranteed by one of seven pre-commit jobs (`biome`, `icu-catalogs`, `manifest-parity`, `screen-fit`, `structure-conformance`, `build`, `test`), or by a person. That is a small, fully enumerable enforcement apparatus, which makes it unusually good as a scale: each rung can be read off a file.

What the DSL gains from putting enforcement on the spine:

1. It makes the strength of a claim part of the pattern. Today `conformance.ts` has thirteen rules, all hard (a violation fails the job), plus one advisory-ish "note" (`floating-modules` module count). The design doc says "no exceptions are recorded", but nothing in the type system says which claims could ever have an exception and which could not.
2. It makes gaps visible as data. Two gaps are known and currently live only in prose: no pattern attaches at the Journey rung (the journeys in `src/App.test.tsx` do not mention `structure` or `reachableEdges`; I searched `src/App.test.tsx` and `src/ui/*.ts*` for both and found nothing), and `navigate()` in `src/game/navigation.ts` still drives `press()`, so the structure is a reading, not a ruling (design doc, "As built: the store reads the structure"). A ladder in which each pattern must name a witness at each rung above it turns "nothing checks this yet" into a value you can list.
3. It fits Gavin's Flaubert principle exactly. The orderly part is everything rungs 0 to 4 can check; the violent and original part is what only rung 5 can judge. The structure layer carries topology only and "conformance checks never judge content", so there must be a rung, labelled as such, where content is judged by a person and no machine is asked to.
4. It gives the typed-value requirement a natural home. A constructor that "takes the pattern's own required data and carries its own check" is a rung-0 idea (make the invalid unrepresentable) feeding rung 2 (check what the types cannot).

## 3. The ladder

Organising rule: a rung is a distinct triple of (what the verdict is about, what the check must be able to see, when it runs). Two checks sharing all three are one rung. The rungs run from the author's own source text, through static data, then through execution, to a human.

| # | Rung | Definition | Boundary test (decides the side below/above) | In the code today | Constructs that live here |
|---|---|---|---|---|---|
| 0 | Type | A claim the compiler holds by making its violation unwritable. | Could a program that breaks this fail to compile? If yes, it is Type. If it needs a value (a string, a number) inspected, go up. | `MessageId = keyof typeof fr`, so an id missing from `catalogSchema` is a missing property (`manifest-parity` job, `lefthook.yml`); `STORE_ACTION_IDS ... satisfies readonly (keyof Game)[]` (`src/game/structure/types.ts`); `STRUCTURE_BY_MODE ... satisfies Record<ModeKey, StructureSpec>` and `structureForMode()` total (`registry.ts`); `guard(reads, test)` binds a predicate to its declared reads (`types.ts`) | Typed pattern constructors; totality over `ModeKey`; the guard's `reads` declaration |
| 1 | Catalog | A claim about a string or number that can be decided from the catalogs, the manifest and the geometry alone, with no app mounted and no game state. | Can the verdict be reached from files on disk without mounting the app or holding game state? If yes, and the claim is about what a value says or occupies, it is Catalog. If the claim is about how nodes connect, it is Structure. | `formatjs verify` (key parity, ICU structure; job `icu-catalogs`); `checkCatalogs()` in `src/i18n/check.ts` (ICU parse, fold, 40-column width, line count, per-message `maxCols`/`maxLines` from `catalogSchema` in `src/i18n/schema.ts`); `ROW_BUDGETS` and `rowBudgets()` (`check.ts`, shared-row sums); run by `pnpm run check:i18n` and by `check.test.ts` | Message constraint; row budget (a Row is a multi-key claim of this one checker, not its own rung) |
| 2 | Structure | A claim about topology: nodes, edges, guards, regions of a mode. | Does the verdict concern how pages or modes connect, decidable from the declared graph alone? If yes, Structure. If it needs the page drawn, go to Frame; if it needs the game run, go to Journey. | `checkStructure()`, `checkReachability`, `checkDeadEnds`, `checkGauntlet`, `checkSpokeAndHub`, `checkLoopAndGrow`, `checkFloatingModules` in `conformance.ts`; `STRUCTURES` in `registry.ts`; job `structure-conformance` (glob `src/game/structure/**`) and `conformance.test.ts`, `specs.test.ts` | The nine `PatternKind` values as constructors (gauntlet, spoke-and-hub, loop-and-grow, floating-modules, and the five with no clause yet); `Guard`; `Region`; `StructureChecks` |
| 3 | Frame | A claim about one composed screen: 25 rows of 40 printable ASCII columns, both languages, worst-case values. | Does the verdict need the app mounted and a page drawn, but only one state at a time? If yes, Frame. If it depends on more than one input in order, Journey. | `src/ui/frame.test.tsx` (`composeFrame`, `ALL_PAGES` including `{ id: 'CORRECTION', caseId: 'PC-4418' }`, per-locale sweep); `src/ui/format.test.ts`; `src/ui/layout.test.ts` | Page-fit claim; overlay placement; locale re-lettering |
| 4 | Journey | A claim about a path: an ordered sequence of inputs through store and UI. | Does the verdict depend on the order of events, so that no single state can decide it? If yes, Journey. | `given(...)` blocks in `src/App.test.tsx` (for example "a new subscriber at their home terminal", line 747, and "a LIVE subscriber", line 924), using `@michaelhelvey/vitest-bdd` | Today, no pattern. This is the known gap. |
| 5 | Playthrough | A claim only a reader can settle: tone of the English, whether the mystery works. | Can a machine return the verdict given a stated oracle? If the only oracle is a person's reading, it is Playthrough. | Nothing runs. By design there is no check on content. | Content patterns: voice, pacing, strangeness. Held as hypotheses. |

Two clarifications keep the table honest.

First, the ordering is by distance from the author's source: rungs 0 to 2 never run the game (the checker at rung 1 runs the formatting pipeline, but no store and no app), rungs 3 and 4 run it, rung 5 is a mind. Cost is not monotone with that order. The Structure job runs in under a second (the hook header measures the catalog jobs at 2.4 to 2.6 s and says the structure job is faster than the whole suite), while the Frame sweep sits inside the whole `vitest run`. I accept that: the ladder orders by what the evidence is, not by what it costs.

Second, the rule that is meant to prevent the ladder from being only a list of test files: a pattern is placed on a rung by the claim it makes, never by the file that happens to test it. If someone moves `frame.test.tsx` to a different runner, the Frame rung does not move; if a Frame claim becomes checkable from the catalogs alone (say, a better row budget that subsumes it), the claim descends and the pattern's declared rung changes with it. The tooling is a property of the rung's owner field, not of its definition.

## 4. Why this many rungs

Why not fewer.

- Merge Type into Catalog? They have different owners (`tsc` against `formatjs` and `checkCatalogs`) and different evidence (types against values). The practical difference is large: a Type claim is held at zero marginal cost and cannot be forgotten, while a Catalog claim needs a measured worst case. The boundary test "could a violation fail to compile?" gives a clean answer on every item I tried: `fileCorrection` being a real `Game` method is Type; `prose.correction.explain` fitting four lines is Catalog.
- Merge Structure into Catalog? Both are static, but a Structure claim is about relations between nodes and cannot be seen in any one catalog entry.
- Merge Frame into Catalog? The frame test exists because the catalog check cannot see what the kit overlays on the page. Its own header says menu labels, the service row and input zones are "none of them in the page the other suite reads". That is a distinct kind of evidence: a rendered DOM.
- Merge Frame and Journey? A frame is one state; a journey is a sequence. `frame.test.tsx` calls `t.show(page)` for each of the pages and never presses a key; `App.test.tsx` presses keys and never composes the frame. They differ in what they must see.
- Merge Journey and Playthrough? A journey has a scripted oracle (`expect(...).toContain('UNITES INSUFFISANTES')`); a playthrough has a reader. This is the line between what can be falsified and what can only be judged, and it is the line the Flaubert principle draws.

Why not more.

- Split Catalog into Message and Row? They share `checkCatalogs()`, the `check:i18n` script and the `screen-fit` hook job; the Violation type has `kind: 'row'` as one of six kinds next to `'width'`. The difference is the arity of the claim (one key or several sharing a line), not the owner or the moment. Arity is a field on the pattern, `scope: 'message' | 'row'`, not a rung. Dropping the split is the main departure from the first draft, and it is a loss of vocabulary I accept in exchange for the rule that rungs are owners.
- Split Structure into "static graph" and "graph vs running game" (the parity between `reachableEdges` and `navigate()`)? That is a real distinction, but it is a Journey-rung claim about the Structure, and section 5 handles it as a relation, not a rung.
- Add a release or CI rung? There is no CI and no release gate in the repository. A rung for something that does not exist would be decoration. If one is added later, the boundary test "does it run on a machine other than the author's, after the commit?" would admit it between Journey and Playthrough.

The count is six, which is the same number as the first draft, by coincidence of two edits (one merge, one addition) rather than by carry-over.

## 5. Relations

Alexander's rule is that each pattern "helps to complete those larger patterns which are 'above' it, and is itself completed by those smaller patterns which are 'below' it" (A3). Here:

- Completes (upward). A pattern at rung k is completed by the rung k-1 patterns that supply its evidence. A Structure pattern's edge names a store action, which is only meaningful because a Type pattern fixes `StoreActionId` against `keyof Game`. A Frame claim is only meaningful because the Catalog claim established that each message fits its own box and each shared row fits its budget. A Journey claim is derived from the Structure's declared edges. A Playthrough claim presupposes that the path has been walked by a script first, so a person is not asked to find a dead end a machine could have found.
- Lives inside (containment). Every rung k pattern lives inside the claim of the rung above that quotes it. The CORRECTION filing at Structure lives inside the Journey that files a correction. This is the relation the other ladders call containment; here it is a relation between checks, not between objects.
- Context. A pattern's strength is set by its context rung. A Catalog claim about a message is invariant, because the whole answer is arithmetic. A Playthrough claim is a hypothesis, because no arithmetic reaches it.

Completeness rule, stated as a check (strength in section 7): every pattern registered at rung k, for k from 2 to 4, must name either a witness at rung k+1 or an explicit `unwitnessed(reason)`. Every pattern at rung k >= 1 must name its supporting rung k-1 pattern or `foundation` (nothing below it). The rule does not require witnesses everywhere; it requires that absence be declared. That converts the Journey gap from an unwritten fact into a list the hook can print.

## 6. DSL sketch

TypeScript. The scale is an ordered typed value; a constructor takes the pattern's data and returns a value carrying its rung and its own check. Nothing here is dispatched through a string-keyed lookup.

```ts
// src/game/pattern/scale.ts  (proposal; not written)
export const RUNGS = [
  'type', 'catalog', 'structure', 'frame', 'journey', 'playthrough',
] as const satisfies readonly string[];
export type Rung = (typeof RUNGS)[number];
export const rungIndex = (r: Rung) => RUNGS.indexOf(r);

/** Alexander's asterisks. Every strength is still a hypothesis. */
export type Strength =
  | { kind: 'invariant' }                       // blocks the commit
  | { kind: 'measured'; limit: number }         // reports a number, blocks past the limit
  | { kind: 'hypothesis'; reviewedBy: string }; // advisory: a person owns it

/** Who checks it and when. Data, so a report can print it. */
export type Owner =
  | { tool: 'tsc'; moment: 'edit' }
  | { tool: 'checkCatalogs' | 'formatjs-verify'; moment: 'commit' }
  | { tool: 'checkStructure'; moment: 'commit' }
  | { tool: 'vitest'; file: string; moment: 'commit' | 'suite' }
  | { tool: 'person'; moment: 'unscheduled' };

export interface Verdict { ok: boolean; messages: readonly string[] }

/** A pattern: its rung, strength and owner are fields, its check is a function. */
export interface Pattern<R extends Rung, D> {
  readonly rung: R;
  readonly name: string;
  readonly data: D;
  readonly strength: Strength;
  readonly owner: Owner;
  readonly supports: readonly Pattern<Rung, unknown>[] | 'foundation';
  readonly witnessedBy: readonly Pattern<Rung, unknown>[] | { unwitnessed: string };
  check(input: CheckInput<R>): Verdict;
}
// CheckInput is indexed by rung, so a Catalog pattern cannot be handed a Structure.
```

Constructors. The structure patterns are the ones the repository already has, with the lookup table removed:

```ts
export function gauntlet(d: {
  mainThread: readonly NodeId[];
  maxBranchDistance?: number;
  maxGuardReads?: number;
}): Pattern<'structure', typeof d> {
  return structurePattern('gauntlet', d, checkGauntlet, { kind: 'invariant' });
}
export function floatingModules(d: { minModules: number }) {
  // measured: the module count is reported even when it passes
  return structurePattern('floating-modules', d, checkFloatingModules,
    { kind: 'measured', limit: d.minModules });
}
export function messageFits(d: { id: MessageId; maxCols: number; maxLines: number }) { /* catalog */ }
export function rowBudget(d: RowBudget) { /* catalog; scope 'row' */ }
export function journeyWalks(d: { structure: StructureId; edges: readonly EdgeRef[] }) { /* journey */ }
```

Today `Structure.pattern` is a `PatternKind` and `PATTERN_CHECKS` is a `Partial<Record<PatternKind, ...>>`. In the proposal the pattern is the constructed value; `checkStructure()` calls `spec.pattern.check(...)`, and a pattern with no clause of its own (the five without one) is a constructor whose `check` runs only the two universal rules, which is today's behaviour made explicit.

Worked example: the CORRECTION action. One action, one column of claims, each owned by a different rung. All references are to the live code.

```ts
const correction = {
  // 0 Type: the action exists on Game and its tariff is a typed constant.
  type: typeFact({ action: 'fileCorrection' satisfies StoreActionId, cost: MINUTE_COSTS.CORRECTION }),

  // 1 Catalog: the three messages the form prints fit their boxes.
  catalog: [
    messageFits({ id: 'header.title.correctionForm', maxCols: WIDTH.TITLE_BANNER, maxLines: 1 }),
    messageFits({ id: 'form.label.correction.reason', maxCols: WIDTH.TEXT, maxLines: 1 }),
    messageFits({ id: 'prose.correction.explain',     maxCols: WIDTH.TEXT, maxLines: 4 }),
    // the stored log line is a TextRef, 'log.correction', LOG_LINE
  ],

  // 2 Structure: it is the 'module:correction' region of LIVE, a floating module,
  //   whose edge CORRECTION -> CASE on ENVOI carries canFile(6) and effect fileCorrection.
  structure: floatingModules({ minModules: 7 }),

  // 3 Frame: the CORRECTION page of PC-4418 is in ALL_PAGES and fits in both locales.
  frame: pageFits({ page: { id: 'CORRECTION', caseId: 'PC-4418' } }),

  // 4 Journey: none today.
  journey: unwitnessed('no App.test.tsx journey files a correction and reads the log'),

  // 5 Playthrough: does contesting a page feel like contesting it?
  playthrough: hypothesis({ question: 'is the amendment line legible as an act?', reviewedBy: 'Gavin' }),
};
```

What this shows that no other ladder shows: the same action has six owners, and the one missing owner (Journey) is a field, not a feeling. Note also what the table cannot say. The guard `canFile` deliberately does not restate that `annul()` refuses a page already annulled this issue (the comment in `live.ts` says the structure "declares what it can see; the store keeps the rest"); for `fileCorrection` the store additionally refuses an empty body (`refuse('EMPTY')` in `src/game/store.ts`), which the structure does not see either. These are exactly the claims a Journey pattern would have to hold.

## 7. Checks

What a conformance checker verifies, with strength.

Hard invariants (block the commit, matching today's behaviour where it exists):

- Type: `tsc --noEmit` passes (job `manifest-parity`); `STORE_ACTION_IDS` stays within `keyof Game`; `STRUCTURE_BY_MODE` is total over `ModeKey`.
- Catalog: both catalogs have the same keys and the same ICU structure (`formatjs verify ... --missing-keys --extra-keys --structural-equality`); every message parses (checkCatalogs uses `@formatjs/icu-messageformat-parser` because `formatMessage` swallows syntax errors, as the file header explains); every folded row is printable ASCII and within `maxCols`; every block is within `maxLines`; every shared row within its `RowBudget`.
- Structure: the thirteen `ConformanceRule`s, two universal (`structure-every-node-reachable`, `structure-no-undeclared-dead-end`) and eleven pattern clauses.
- Frame: 25 rows of exactly 40 printable columns for every page in `ALL_PAGES` in every locale.

Measured (report a number, block past a stated limit):

- The floating-modules count. `checkStructure` already pushes a note with the count when the structure conforms; `minModules` is the limit. LIVE states seven. This is the one place the repository already has a middle strength.
- Guard read counts under a gauntlet (`maxGuardReads`, default 1).

Advisory (hypothesis; printed, never blocking):

- Completeness (section 5): every registered Structure pattern lists a Journey witness or `unwitnessed(reason)`. Initially advisory, because forcing it on the commit hook would fail every structure today.
- Edge parity: for every edge in `reachableEdges` that carries a `key` trigger, `navigate()` produces the same target page for the same state. This would be a Journey-rung pattern relating the declared graph to the running game. It starts advisory, and is the check that would justify promoting Structure from a reading to a ruling. It is proposed, not present.
- Playthrough claims: a list of questions with a named reviewer, printed on request, never gated.

A rule on strength changes: a pattern may be promoted from advisory to invariant only by changing its constructor argument in the same commit, and every exemption of an invariant must be named in `docs/design/narrative-structure.md`, as that document already requires ("If one is ever needed it belongs here, in this document, named").

Checks of the checks. The ladder makes one requirement of its own: each rung's checker must have a test in which it fails. The repository already does this at two rungs. `conformance.test.ts` has a negative case for each of its rules ("names the orphan node and the entry it is not reachable from", "names the trunk and what removing it strands"). `frame.test.tsx` asserts that the sweep drew what it claims to measure ("really did draw the overlays it is measuring"; and that `new Set(drawn).size` equals the number of pages, so a sweep that drew one page twelve times cannot pass). The proposal generalises this into a rule: a pattern at rungs 1 to 4 must carry at least one `counterexample` value that its check rejects. The constructor refuses to build a pattern whose own check accepts its counterexample.

## 8. Worked examples on the live game

### 8.1 LIVE, loop-and-grow with a spoke-and-hub shape

LIVE's `pattern` is `'loop-and-grow'`, `hub: 'SOMMAIRE'`, `checks.terminals: []`, `minModules` seven (`src/game/structure/live.ts`). Placed on the ladder:

- Structure rung, invariant: `loop-and-grow-cycle-returns-to-hub` and `loop-and-grow-guard-reads-loop-state`. The second is satisfied by the annulment guard, the correction and intervention guards and every tariff guard reading `units`, which `resolveIssue()` tops up by `UNITS_PER_ISSUE` rather than resetting (the file's header says so).
- Structure rung, measured: seven floating modules (`module:correction`, `module:annulation`, `module:intervention`, `module:annu`, `module:taxi`, `module:fleurs`, `module:stage`; asserted equal to `minModules` in `specs.test.ts`). Losing one fails the check.
- Type rung: `LIVE` is typed `StructureSpec` and registered in a `Record<ModeKey, StructureSpec>`.
- Journey rung: the `given('a LIVE subscriber')` block in `src/App.test.tsx` walks 3615 KIOSQUE, a 3611 ANNU lookup of VERMEIL and a 3615 FLEURS order. That is a real journey, and it witnesses the `module:annu` and `module:fleurs` regions. No pattern says so; the link is by reading. In the proposal it would be `journeyWalks({ structure: 'live', edges: [...] })` attached to those two modules, and the other five modules would list as `unwitnessed`.
- Playthrough rung, hypothesis: the doc's own observation that floating modules "collapse into a linear system without a lot of content". The count is mechanical; whether the content is enough is a reader's judgement.

The honest reading: the loop's growth (balance topped up, log growing) is checked at rung 2 by declared reads, but "risk is rolled inside `resolveIssue()`, not read by a key" (live.ts header), so the Bureau's risk growth is not checkable at rung 2 at all. It can only be witnessed at rung 4, by a journey that closes several issues. No such journey is registered. I did not search `src/game/resolution.test.ts` for one; it may exist at the store level, which would be a rung-4-adjacent test with no UI.

### 8.2 Layer 0, the junk-mail inbox

`LAYER0` is `spoke-and-hub` with regions `spoke:inbox` (MAILBOX, INBOX_ITEM, SWEEPSTAKES), `spoke:guide` and `spoke:kiosque`, entry `SOMMAIRE`, terminals `['MODE:BRIEFING:1', 'MODE:LIVE']` (`layer0.ts`, `specs.test.ts` lines 67 to 83). The line opens at 0 minutes and the sweepstakes pays `SWEEPSTAKES_CREDIT`.

- Type: `SWEEPSTAKES_CREDIT` in `thresholds.ts` is a duplicate of `SWEEPSTAKES_BONUS_MINUTES` in the game. Types cannot say they are equal. A test does: `specs.test.ts` line 150, `expect(SWEEPSTAKES_CREDIT).toBe(SWEEPSTAKES_BONUS_MINUTES)`. In ladder terms, a rung-0 gap closed by a rung-2 test. The same holds for `MINUTE_COSTS.CORRECTION` against `COSTS.CORRECTION` (line 36). This is a copy standing in for its original, and the parity assertion is the only thing that detects drift.
- Structure, invariant: every spoke starts and ends at the hub (`spoke-and-hub-spoke-starts-and-ends-at-hub`); every node reachable; no undeclared dead end.
- Journey, witnessed by reading: `given('a new subscriber at their home terminal')` in `App.test.tsx` (line 747) dials 3615 PRECOG with no credit and expects refusal with "UNITES INSUFFISANTES", then opens the mailbox, reads the coffee-maker ad, redeems the coupon and expects `units` to be 5 and the page `SOMMAIRE`. This is precisely the spoke-and-hub claim "a mundane inbox ending at the sweepstakes", walked. Today it is unconnected to the Layer 0 structure in the type system.
- Playthrough, hypothesis: Gavin's reason for keeping Layer 0 first, that "the first interaction should be a mundane one for the user". No check can say whether it is mundane. This is the pattern where the rung system is most useful: it tells us that the most important claim about the opening is a rung-5 claim and must not be mistaken for something the 13 rules protect.

## 9. Alternatives and relation to the other five ladders

I was told the other candidates are containment, the clock, the layer cake, state lifetime and the apparatus. I have not read their RFCs and make no claim about them.

- Containment would organise by what lives inside what (message in row in screen in mode). Its rungs overlap the first draft's Message, Row, Screen. Its strength is that it follows the nested boxes of the 40 x 25 grid. Its weakness against enforcement is that containment alone does not say who checks the node: `fileCorrection` lives in a mode, a page and a message, and the nesting does not say that the compiler, the catalog and the structure suite each hold a different part.
- The clock (cadence) and enforcement are close relatives: both have a "when". The clock asks when the game's own events recur (turn, issue, session); enforcement asks when the author's checks recur (edit, commit, suite). Where the two meet is the Journey rung: a journey is a path through game time, owned by an author-time check. I would expect the clock ladder to supply the Journey rung's internal order.
- The layer cake (dependency layers) orders by what imports what. Enforcement partly coincides with it (Type below Structure below Frame, as `structure/` imports no UI), but differs where a lower layer is checked by a higher-rung test, as with the duplicated constants in 8.2.
- State lifetime asks how long a datum survives (a turn, an issue, a session, localStorage). Enforcement can host it as a claim kind at rung 2 (`LOOP_CARRIED_FACETS` is exactly a lifetime declaration read by a check), but cannot generate it.
- The apparatus (diegetic levels) orders by what the fiction says the machine is. It is the only ladder here that organises by meaning, and enforcement is the one that organises by instrument; they should not be thought of as competitors so much as a map and a legend, with this ladder best used as the second, a column attached to each pattern. I mean this as a real alternative, not a defeat: if the spine is the apparatus, then "owner and moment" becomes a field on every pattern, which is cheap in the DSL sketch above (`Owner`, `Strength`).

Composability I would defend: enforcement fits best as the ladder that places a pattern's check, and a different ladder (containment or apparatus) as the ladder that places the pattern's subject. Advocating for it as the spine means accepting that the spine groups by tooling.

## 10. Weaknesses and open questions

1. It groups by tooling. This is the objection I take most seriously. The rung of a pattern is a fact about the test infrastructure at a given date. If the commit hook is replaced by CI, nothing about the game changed and every pattern's `Owner` changed. I limited the damage by defining rungs by evidence kind (boundary tests ask about what the verdict must see, not about which tool runs), but a cleaner ladder would not have this exposure at all.
2. The rung of a claim is not always unique. "Every CORRECTION page fits" is Catalog (each message in its box) and Frame (the page as drawn). I resolved it by letting one action carry one pattern per rung, but a pattern with two claims is still ambiguous. The rule "place it by the claim, not by the file" helps only when the claim is stated carefully.
3. Cost and order disagree. Structure is cheaper than Frame but sits below it in my order, because the order is by evidence kind. A reader expecting a cost ladder will be surprised.
4. Journey is empty. The rung most in need of patterns has none, and the proposed `journeyWalks` and edge-parity check are my inventions; I have not run them or prototyped them. Whether journeys can be derived from structure automatically (a walk over declared edges) or must be hand-written is open. If they must be hand-written, the "witness" relation becomes bookkeeping that rots.
5. The structure registry is only partly read by the running game. The store reads `capabilities` and `reachableEdges` from it (`src/game/store.ts` lines 374 to 376), but `press()` still asks `navigate()`. Until that changes, a Structure claim about an edge is a claim about the spec, not about the game, and the only bridge is the hand-written parity tests in `specs.test.ts`. The shared brief describes the registry as not yet read; the docs and store say it is read for capabilities and for the reachable-edge computed. I report both and rely on the code.
6. Strength is easy to inflate. "Invariant" is a word a constructor argument can claim. Alexander's own scheme says that, "no matter what the asterisks say", all patterns are tentative (A2). My `reviewedBy` field is a weak imitation of that humility; nothing stops an author promoting a hypothesis by editing one argument. The `counterexample` rule helps only at rungs 1 to 4.
7. The checker of the checker regresses. The Dick material (D1, D4) says why a green result is evidence and not proof: a graph that shows a telepath was present may have been faked in the same lab that produced it, and a substance made to reverse regression can itself regress. The counterexample rule and the self-witnessing assertions in `frame.test.tsx` add one level of regress, not a way out. A frame test that composes the DOM can pass on a DOM that is wrong in the same way the page builder is wrong. At rung 5 the answer is a person; I do not claim any rung proves the next one.
8. A concern about the Flaubert principle. Putting content at rung 5 invites the reading "content is what the machine cannot check". It must not become "content is what is checked least". The intent is the opposite: the structure is boring so that rung 5 is where the effort is.
9. Playtesting is not a free rung. The game-design texts treat it as necessary and insufficient (G1 to G3), and a ladder that mentions it only as the last rung under-describes how much of the work lives there. I did not attempt a protocol.
10. Open: whether `Owner.moment` is a design concept or an operations concept. If the latter, it belongs in `lefthook.yml` and not in the DSL, and the DSL should carry only `rung` and `strength`.

## 11. Citations

### Alexander

**[A1]** Alexander, *A Pattern Language* (#318)
> "In the patterns marked with two asterisks, we believe that we have succeeded in stating a true invariant: in short, that the solution we have stated summarizes a property common to all possible ways of solving the stated problem."
Source: #318
Rationale: This is the model for the `Strength` type. Only some claims may be held as invariant; in the repository those are the arithmetic ones (ICU parse, 40-column fit, reachability), and the hook may block on them. The strength is declared per pattern, not assumed for all.

**[A2]** Alexander, *A Pattern Language* (#318)
> "But of course, no matter what the asterisks say, the patterns are still hypotheses, all 253 of them—and are therefore all tentative, all free to evolve under the impact of new experience and observation."
Source: #318
Rationale: It supports the rule that even an invariant is revised by changing a named exemption, never by a silent weakening (the design doc's "named in this document, not in a weakened rule"), and it supports section 10, item 6, on inflating strength.

**[A3]** Alexander, *A Pattern Language* (#318)
> "The pattern helps to complete those larger patterns which are “above” it, and is itself completed by those smaller patterns which are “below” it."
Source: #318
Rationale: It is the source of the relation in section 5: a rung k pattern is completed by the rung k-1 patterns that supply its evidence, and the completeness rule (witness or declared `unwitnessed`) follows from the "completed by" direction.

**[A4]** Alexander, *A Pattern Language* (#318)
> "This third part has so far only been tested in a small number of relatively minor buildings. That means, obviously, that this material needs a good deal of improvement."
Source: #318
Rationale: Alexander states which of his own patterns are the least tested. This is the precedent for the empty Journey rung: the ladder should say plainly which rung nothing yet attaches to, rather than imply coverage.

### Dick

**[D1]** Dick, *Ubik* (#1693)
> "Of course, Herbert thought musingly to himself, I took their word for it that a telepath got in here; they showed me a graph they had obtained, citing it as proof. Maybe they faked it, made up the graph in their own labs."
Source: #1693
Rationale: Evidence can be produced by the party that benefits from it. A conformance report that comes from the same module family as the spec (`inputForSpec(spec)` feeds a check written beside the spec) is the graph from the lab; this supports the counterexample rule in section 7 and weakness 7.

**[D2]** Dick, *Ubik* (#1693)
> "Maybe it’s not real; maybe the banks will refuse it. But that’s not the real question."
Source: #1693
Rationale: A passing check and the thing it was meant to guarantee are different questions. It supports separating Frame (the 40 x 25 sweep passes) from Playthrough (the page reads as something), and the refusal to let "all thirteen rules pass" stand for "the structure is a good game".

**[D3]** Dick, *The Three Stigmata of Palmer Eldritch* (#1691)
> "It’s experienced as real; that’s all I know.” “So are dreams."
Source: #1691
Rationale: A test frame that is composed from the DOM is experienced as the screen; whether it is the screen is a separate fact. It supports keeping rung 3 labelled as a composed approximation and the `really did draw the overlays` self-witness assertion in `frame.test.tsx`.

**[D4]** Dick, *Ubik* (#1693)
> "The substance created to reverse the regressive change process has itself regressed."
Source: #1693
Rationale: The thing that is meant to detect decay can decay. It is the single-sentence form of the checker-of-checkers problem, and it is why section 7 asks every rung's checker to have a failing test and why section 10 refuses to claim any rung proves the next.

**[D5]** Dick, *A Scanner Darkly* (#1695)
> "And of course the scanners should never be visible. It took skill to so mount them."
Source: #1695
Rationale: Checks of the structure should stay in the author's apparatus and never reach the player: a `Violation` is a developer diagnostic, "not game text", as `conformance.ts` says, and nothing it prints is a `TextRef`. It supports leaving enforcement outside the game's own text.

### Game design

**[G1]** Adams, *Fundamentals of Game Design, Third Edition* (#1802)
> "experience has shown that large games must be designed and constructed in an iterative process, with repeated playtesting and tuning, and occasional modifications to the design, throughout development."
Source: #1802
Rationale: It supports rung 5 as a recurring owner, not a gate at the end, and the rule that a pattern's strength can be revised across the project (advisory now, invariant later).

**[G2]** *Practical Game Design* (#1760), Packt Publishing
> "In short, playtesting is the process in which you expose your game to the members of your target audience in order to uncover issues and design flaws, and gather actionable feedback that can help improve the game"
Source: #1760
Rationale: It defines the rung 5 oracle: a member of the target audience, not a script. This is the boundary test at 4|5, whether a machine can return the verdict given a stated oracle.

**[G3]** Baur and others, *The Kobold Guide to Game Design Volume II: How to Pitch, Playtest & Publish* (#1806)
> "Rune was playtested, but playtesting isn’t enough."
Source: #1806
Rationale: A rung can be occupied and the claim still go unchecked; Rune's cost errors needed a second, mechanical pass. It supports not treating Playthrough as a substitute for rungs 1 to 3, and it motivates keeping balance numbers (tariffs, `MINUTE_COSTS`) under a parity test rather than a reader's impression.

## 12. What I read and what I did not verify

Read in full or in the parts quoted: `lefthook.yml`; `docs/design/narrative-structure.md`; `src/game/structure/types.ts`, `conformance.ts`, `registry.ts`; `src/game/structure/live.ts` (lines 1 to 140 and 225 to 252); `layer0.ts` (header and a search for sweepstakes/terminals/spokes); `src/game/structure/specs.test.ts` (lines 28 to 152); `src/i18n/check.ts` (lines 1 to 200, 320 to 410); `src/i18n/schema.ts` (lines 40 to 170 and the CORRECTION entries by search); `src/ui/frame.test.tsx` (header, lines 280 to 312 and the `ALL_PAGES` references); `src/App.test.tsx` (the `describe`/`given` index, lines 745 to 804 and 924 to 950); `src/game/store.ts` (`fileCorrection`, lines 575 to 625, and the structure computeds by search); `scripts/check-i18n.ts`; `package.json` scripts; `src/game/types.ts` (TextRef re-export). A `git status`/`git log` read showed the head at 2cf3338.

Not verified or not done:

- I did not run the test suite, `lefthook`, `tsc` or `pnpm run check:i18n`; every statement about what a job runs comes from reading `lefthook.yml` and the files above. The timings (2.4 to 2.6 s, 18 ms) are the hook's own comments, not measured by me. I did not verify that the Structure job is faster than the Frame sweep beyond the comment that it runs "in under a second".
- I did not read `src/game/structure/briefing.ts`, `capabilities.ts`, `entry.ts`, `fixtures.ts`, `graph.ts`, `regions.ts`; `src/game/navigation.ts`, `services.ts` or `src/ui/layout.ts` and `pages.ts` (there is no `src/ui/pages.ts`; pages are in `src/ui/pages/` and `pages.test.ts`) in detail; so statements about BRIEFING structures rely on `specs.test.ts` only.
- I did not read the rest of `App.test.tsx` (about 650 lines beyond the portions listed), `format.test.ts`, `check.test.ts` and `conformance.test.ts` beyond the test names, so "every rule has a negative test" is from the `it(...)` titles I listed (about thirty for the four pattern families and the two universal rules), not from reading each assertion. I did not confirm that every one of the thirteen rules has a negative case; I saw titles for all four pattern families and both universal rules.
- I searched `src/App.test.tsx` and `src/ui/*.ts*` for `structure` and `reachableEdges` and found no match; I did not search the rest of `src`. The claim "no pattern attaches at the Journey rung" is limited to that search and to the brief.
- I did not check `src/game/resolution.test.ts` or `store.test.ts` for a multi-issue journey that would witness the Bureau's risk growth.
- The proposed DSL (section 6), the edge-parity check, the completeness rule and the counterexample rule are proposals; none was written into the repository or type-checked. The sketch's type-level indexing `CheckInput<R>` is not defined here.
- Citations: A1 to A4 and D1 to D5 and G1 to G3 were copied from calibredb full-text-search snippets saved in `~/.hermes/cache/scratch/rfcs/s1.json`. Whitespace in the snippets was normalised to single spaces, and ellipses and markers (`[[ ]]`) were stripped; no word was altered. The ellipsis at the start or end of a snippet is dropped, not added. D3 joins two sentences from one passage across a closing curly quote. G1 begins mid-sentence at "experience" (the snippet began "...That is how the game industry built games in the 1980s, but experience has shown"), and G2 ends without a full stop (the snippet ended at "the game…"). I did not run the parent's machine verifier. Curly apostrophes and quotation marks in D2, D3, G3 and A3 are as in the source text. I did not find a Bogost (#1778) quote that served a decision, so none is cited. The attribution of #1760 to "Packt Publishing" and of #1806 to Baur and others comes from the calibredb listing, which for #1806 lists several authors; I give the first only.
