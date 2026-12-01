# RFC-002: The Clock — a pattern ladder scaled by consequence delay

Author: independent agent for ladder 2 (the clock)
Status: Draft
Date: 2026-11-30

## 1. Summary

This RFC proposes that the spine of the 3615 PRECOG pattern-language DSL be a scale of **time and consequence delay**. Every pattern is a typed value placed on one of six rungs: Draw, Beat, Act, Issue, Regime, Campaign. A rung is not a duration. It is a class of *landing*: where a thing the player does becomes final, and who is allowed to say so.

The ladder's distinctive move is that a pattern carries two rungs, not one: the rung where it is **issued** (what the player does) and the rung where it **settles** (what judges it). The delay is the difference, and a correction filed at the Act rung that is decided at the Issue rung has a delay of one rung. The completeness rule is then about settlement. Every delayed pattern needs a settling pattern above it, and every settling pattern needs something to settle. That replaces Alexander's "completes" with a relation a ladder of durations can actually support.

The ladder is shown to disagree with the first draft in two places. "Dossier visit" is dropped because nothing in the store ends a visit. "Regime" (a `ServiceMode`) is added because the capability set changes at exactly that boundary. The rung count came out at six, which matches the draft only by coincidence, and section 4 argues why five and seven are worse.

The ladder is strongest at cadence, delay and the single most important structural fact of the game: the player commits now and the Bureau decides later, against hidden truth. It is weakest at saying what contains what. Section 10 says so plainly.

## 2. Motivation

The question this ladder answers: **how long does this take, and when does its effect land?**

3615 PRECOG is a service billed by the minute (`UNITS_PER_ISSUE = 30`, `COSTS` in `src/game/store.ts`), whose product is predictions with dates (`PrecogCase.datetime`), and whose central loop is an issue that resolves against hidden truth (`resolveIssue()`, `CaseTruth`). Time is the game's subject, not its backdrop. Yet today's structure layer cannot say any of this. `StructureSpec` is a graph. An edge may carry `effect: { action, cost }`, but nothing says that `fileCorrection` is judged later and `readCase` is not. The only place the delay appears is a comment in `capabilities.ts`: "the Bureau rolls against a record that survived the turn, and only a loop carries one", and a one-line derivation, `riskActive: structure.pattern === 'loop-and-grow'` (line 111).

What the DSL gains from a clock ladder:

- **Delay becomes a declared, checkable property.** A pattern states when it lands. A checker can then verify that something is there to land it.
- **`riskActive` stops being a pattern-name lookup.** It can be derived from the fact that some pattern in the regime settles at or above the Issue rung.
- **Cadence is stated once.** The three clocks the code already has (see 3.1) get names, and a pattern says which clock it runs on.
- **Time-revision becomes a typed relation.** Page versions and amendments (`PrecogCase.version`, `amendments`) are the game's way of changing the past by appending. A `revises` relation can be checked as append-only.

A caveat on the Alexander analogy, up front. Alexander's ladder is spatial and its relation is containment. A ladder of durations has no natural "contains", and the first-draft report said so. This RFC does not hide that. It argues that **settlement** is the temporal counterpart of "completes", and that the cost of losing containment is paid by deferring to ladder 1 where containment is the question (section 9).

## 3. The ladder

### 3.1 Three clocks, not one

The code runs three clocks, and the ladder only makes sense if they are named.

1. **The billing clock**: `units`, spent by `spend()` (`store.ts:481`) against `COSTS` (`store.ts:65`), topped up by `UNITS_PER_ISSUE` in `resolveIssue()` (`store.ts:1002`). It is the game's currency and its only carried resource.
2. **The wall clock**: the injectable `Clock` in `src/game/clock.ts`, read only through `stamp()` (`store.ts:317`, `formatStamp(clock())`) to print the "JJ/MM HH:MM" stamp on log lines, and the 1200-baud draw in `src/ui/display.ts` (`MINITEL_BAUD`). The timestamps are not derived from `units`: they are real time. A seed or a test controls them with `steppingClock`.
3. **The predicted clock**: `PrecogCase.datetime`, a string the case claims for its crime. It is not read as a clock but it is matched: `caseActivity()` calls `matchesTimeWindow(c.datetime, w.datetime)` (`store.ts:517`, `523`, `530`) so that a WITNESS, RELOCATE or ALIBI booked through a Teletel service only counts if it lands in the predicted window.

Rungs 1 and 2 are mostly wall-clock. Rungs 3 to 6 are mostly billing-clock. The predicted clock is a property of content that the verdict at rung 4 consults. A pattern states which clock it runs on; this is the `clock` field of a rung below.

### 3.2 The rungs

Numbered from the smallest, so that ordinal grows with duration. Each boundary test is a question whose answer decides the side.

| # | Rung | Definition | Boundary test (above this line vs below) | In the code today | Patterns that live here |
|---|------|------------|------------------------------------------|-------------------|-------------------------|
| 1 | **Draw** | One page being painted at the terminal's speed. Wall-clock only. Costs no minutes and changes no game signal. | Draw vs Beat: *is its duration set by the terminal rather than by the player or the rules?* Baud sets it. | `src/ui/display.ts`: `MINITEL_BAUD`, `baudOverride()`, `SKIP_REVEAL_KEY`; the kit's `Screen` `baud` prop. Outside `src/game`. | None in `src/game/structure` today. A `paced` pattern would carry a baud and a skip rule (see weaknesses). |
| 2 | **Beat** | The span between two keystrokes: one page on screen. Free, reversible, and not recorded. | Beat vs Act: *does traversing it spend minutes or append to a seq-numbered record?* If neither, it is a Beat. | `page` and `history` signals (`store.ts:359`); `navigate()` in `navigation.ts` returning `NavOutcome` (`page`, `back`, `repeat`, `none`); `REPETITION` as `{ kind: 'repeat' }` (`navigation.ts:54`). Edges with no `effect`, such as `CASE -> CASE` on SUITE in `live.ts`. | Pure navigation edges; spoke traversal; the stack-pop `back`. |
| 3 | **Act** | One committed effect: minutes spent and a record appended. | Act vs Issue: *does its effect wait for anything other than the next keystroke?* A pure Act lands in the record at once. An Act that also declares a later settlement is still an Act; the settlement is the Issue's. | `COSTS`, `ActionResult.cost` (`types.ts`), `EdgeEffect { action, cost }` (`structure/types.ts`), `STORE_ACTION_IDS`, `MINUTE_COSTS` (`thresholds.ts`), `nextSeq` (`store.ts:316`). Actions: `readCase`, `sendMessage`, `fileCorrection`, `annul`, `requestIntervention`, `lookupDirectory`, `submitWorldAction`, `openGuide`, `dialService`. | Commit-with-cost; state-gated unlock (`canFile`, `affords` guards); the floating-module verbs. |
| 4 | **Issue** | One turn of the loop: thirty minutes of line time, closed by a verdict against hidden truth. | Issue vs Regime: *does the rule set the terminal offers stay the same across it, and the record it judges begin and end inside it?* If the capability set is constant and the verdict window is one issue, it is an Issue. | `UNITS_PER_ISSUE` (`store.ts:81`), `issue` signal, `resolveIssue()` (`store.ts:863`), `resolveCase`, `caseActivity()` (`store.ts:493`), `predictionRisk()` (`prediction.ts:42`, filters on `entry.issue`), `ResolutionReport`, `lastResolution`, the `CLOSE` edge `SOMMAIRE -> RESOLUTION` in `live.ts`. | Verdict; the turn of loop-and-grow; the roll that names the player into issue n+1. |
| 5 | **Regime** | A stretch in which the rules (the capability set) hold still: one `ServiceMode`. Layer 0, each briefing stage, and LIVE are five regimes. | Regime vs Campaign: *is it a unit with its own registered structure and entry node?* A regime has a `StructureSpec`; the sequence of regimes does not. | `ServiceMode` (`types.ts`), `modeKey()`, `STRUCTURE_BY_MODE` (`registry.ts`), `capabilitiesOf()`, `setMode()` (`store.ts:824`), `atMode()` edges such as `MODE:BRIEFING:1` and `MODE:LIVE` in `layer0.ts`, `Capabilities.riskActive`. | The briefing as friendly gauntlet; Layer 0 as a stopped-clock hub; LIVE as an unbounded loop; the handover reset. |
| 6 | **Campaign** | The whole sequence of regimes, from the first inbox to wherever it ends. Today it is the lifetime of one `createGame()` object. | Top rung. Test for membership: *does it outlast every regime and have nothing above it?* | The order of `STRUCTURES` in `registry.ts` ("the whole-game gauntlet"); `createGame()`; no persistence (design doc, open decision 3). `LIVE` has `terminals: []`. | The whole-game gauntlet; any pattern about what survives a handover. |

Two notes on the table.

**The Beat/Act test caught a real case.** Opening a dossier from the bulletin is one keystroke (ENVOI) but is charged 2 minutes and published to the access log (`live.ts`: `BULLETIN -> CASE` with `effect: { action: 'readCase', cost: MINUTE_COSTS.READ_CASE }`). By the test it is an Act, not a Beat, although it looks like a page turn. The adjacent `CASE -> CASE` on SUITE has no effect and is a Beat. A spec author who writes the first by the look of it gets the delay class wrong, and the check in section 7 catches it. This is the ladder earning its keep.

**Each edge advances exactly one clock.** The rung of an edge is the highest rung whose clock it ticks. A plain key edge ticks the Beat. An edge whose effect spends minutes ticks the Act. The `CLOSE` edge with `effect: { action: 'resolveIssue', cost: 0 }` ticks the Issue even though its `cost` is zero. `connectPrecog` and `setMode` edges tick the Regime. So the rung is derivable from `effect.action`, not from `cost`, and that is the one design decision a constructor must encode (section 6).

### 3.3 Why "Dossier visit" is not a rung

The first draft's fourth rung was a dossier visit (page, history, `selectedCaseId`). It fails the ladder's own principle. A rung is where something lands. In the store, `selectedCaseId` is set when a case is read (`store.ts:554`, `1033`) and cleared only by `setMode` (`837`) and by `resolveIssue` (`896`, `925`, `954`, `1004`). Walking back to the index does not clear it, so the visit has no closing event, no cost, no verdict. It is a hub-to-hub excursion along a spoke, which the structure layer already carries as a `Region` (`spoke:bulletin`). The clock ladder defers it to the containment ladder. What survives on the clock is one attribute: a pattern can declare `cadence: 'per-visit'` without a rung.

## 4. Why this many rungs

Six, argued boundary by boundary. The count is a result, not a default.

- **Why not fewer: merge Draw into Beat (five).** The two are measured in different clocks and answer different authors. A Beat is set by the player's thumb and has structure (edges, guards). A Draw is set by the terminal, has no structure in `src/game`, and the display module says it is a setting of the terminal, "not state of the game". Merging them would put a `localStorage` flag on the same rung as the page stack, and `display.ts` would be pulled into a ladder that cannot check it. The cost of keeping Draw is a rung with no pattern today. The reason to keep it is that a game about a 1200-baud billed line should be able to ask, as a design question, whether the draw should cost minutes. Today it does not, and a ladder with no Draw cannot even phrase the question.
- **Why not fewer: merge Beat into Act (five).** Then the CASE-opening edge and the SUITE edge are the same kind of thing. The boundary test above exists precisely because the game charges for something that looks free.
- **Why not fewer: merge Issue and Regime (five).** The briefing is a gauntlet that RETRYs: the issue counter advances and the cases are replaced, but the regime does not change. LIVE is one regime with an unbounded run of issues. The `riskActive` capability (`capabilities.ts`) is true only in LIVE, which is the code agreeing that the verdict window and the rule set are different things.
- **Why not fewer: merge Regime and Campaign (five).** The capability set is constant inside a regime and changes at its edge (`capabilitiesOf()` computes it per structure). The sequence of regimes has no store object. The handover is a distinct event: stage 3 to LIVE resets `accessLog`, `mailbox`, `corrections`, `annulments`, `interventions` and `issue` (`store.ts` around `996-1004`). Only a rung above Regime can say "this reset happens at a boundary, and is the only place the past is erased".
- **Why not more: add Dossier visit (seven).** Section 3.3.
- **Why not more: split Act into "pure Act" and "delayed Act" (seven).** Delay is a property of a pattern (its `settlesAt`), not a rung. Making it a rung would fix the delay class to the rung and prevent a correction (settles at Issue) and a message (settles never) from living together. It would also put the answer to "when does it land" in two places.
- **Why not more: split Campaign into Session and Campaign (seven).** Not yet. There is no persistence, so session and campaign are the same object. If open decision 3 is answered yes, a rung appears between Regime and Campaign (or Campaign is split), and this RFC predicts it. That is a feature of the ladder: a design decision shows up as a new rung, not as an edit to a table.

## 5. Relations

A ladder of durations has two native relations and one borrowed one.

**Ticks.** A rung-k tick contains at least one rung-(k-1) tick, in the weak sense that an Issue is made of Acts and Beats. This is composition of duration only. It is not "lives inside", and the checker does not enforce it, because an Issue with no Acts (a player who just presses CLOSE) is legal.

**Settles.** A pattern issued at rung i and settling at rung j (j >= i) is a *delayed* pattern when j > i. A pattern at rung j that declares `judges: [facets]` is a *settler*. The relation: **the settler at rung j completes the delayed patterns issued below it**. "Completes" in the Alexander sense is replaced by this, and it is the part of the sentence that a ladder of durations can say.

**Revises.** A pattern may revise another at the same rung by appending. It never has a negative delay. This is the one answer to "can time run backwards", and the answer is no. A page version bump with an amendment line (`fileCorrection` in `store.ts:600-615`) is a revision by addition. The earlier page text is not removed.

**Completeness rule.** For every rung j:

1. every delayed pattern with `settlesAt = j` names facets it `reads`, and some settler at j has those facets in `judges`;
2. every settler at j is named by at least one delayed pattern issued below j, otherwise the verdict has no cause;
3. no pattern has `settlesAt < issuedAt`;
4. the context rule: a pattern at rung k that depends on the regime (an Act's guard reading `units`) must find, at rung k+1 or above, the regime that supplies the facet.

Rule 4 is the temporal form of Alexander's remark that a pattern exists only by the larger patterns it sits in (A1). Rules 1 and 2 are the form of "the smaller patterns that complete it".

**Two traversals.** Alexander says the order of a pattern language follows how a design matures and is built (A2). The same ladder is traversed in two directions. The *author* goes top-down (Campaign, Regime, Issue, Act, Beat, Draw), because the whole-game gauntlet fixes which structures exist before any edge is written. The *player* goes bottom-up, Draw to Campaign, because small ticks accumulate into larger ones. A DSL on this ladder should expose both orders and let the checker run either way.

## 6. DSL sketch

TypeScript. This is a sketch, not an implementation. It follows the idiom of `src/game/structure/types.ts`: pure data and pure functions, `/*#__NO_SIDE_EFFECTS__*/` constructors, `guard()` carrying its `reads`. Nothing here imports a store or a formatter, and nothing carries narrative text. The `question` fields are author-facing documentation for reports, not text the service says, so principle 3 is not engaged.

Searched before proposing: `src/game/structure/` (`types.ts`, `conformance.ts`, `capabilities.ts`, `thresholds.ts`, `specs.test.ts`), `src/game/services.ts`, `src/game/clock.ts`, `src/ui/display.ts`, and `lefthook.yml`. What exists and is reused: `EdgeEffect`, `StoreActionId`, `StateFacet`, `LOOP_CARRIED_FACETS`, `guard()`, `ServiceMode`, `modeKey()`, `STRUCTURE_BY_MODE`, the `ConformanceRule` union, the `structure-conformance` lefthook job. What does not exist: any notion of a rung, a settlement or a delay. I did not search outside the repo for a temporal pattern-checking package beyond the repo's own dependencies, and name that as unverified in section 12.

```ts
// src/game/structure/clock.ts  (new; imports types only)

import type { StateFacet, StoreActionId, EdgeTrigger, Guard, NodeId } from './types.js';

/** The ordinals of the scale. Ordered; comparing them is the point. */
export type Ord = 1 | 2 | 3 | 4 | 5 | 6;

/** Which clock a rung runs on. See RFC 3.1. */
export type ClockKind = 'wall' | 'player' | 'billing' | 'turn' | 'rules' | 'sequence';

export interface Rung<N extends Ord = Ord> {
  readonly ord: N;
  readonly name: 'draw' | 'beat' | 'act' | 'issue' | 'regime' | 'campaign';
  readonly clock: ClockKind;
  /** Author-facing boundary test. Not a TextRef: this is tooling, not the service speaking. */
  readonly question: string;
}

export const DRAW:     Rung<1> = { ord: 1, name: 'draw',     clock: 'wall',     question: 'Is the duration set by the terminal?' };
export const BEAT:     Rung<2> = { ord: 2, name: 'beat',     clock: 'player',   question: 'Free and unrecorded?' };
export const ACT:      Rung<3> = { ord: 3, name: 'act',      clock: 'billing',  question: 'Spends minutes or appends a record?' };
export const ISSUE:    Rung<4> = { ord: 4, name: 'issue',    clock: 'turn',     question: 'Decided against hidden truth within one issue?' };
export const REGIME:   Rung<5> = { ord: 5, name: 'regime',   clock: 'rules',    question: 'Is the capability set constant across it?' };
export const CAMPAIGN: Rung<6> = { ord: 6, name: 'campaign', clock: 'sequence', question: 'Outlasts every regime?' };

/** The scale, as one ordered value. */
export const SCALE = [DRAW, BEAT, ACT, ISSUE, REGIME, CAMPAIGN] as const;

/** A rung at or above N. Makes `settlesAt < issuedAt` a compile error. */
type AtLeast = {
  1: Rung<1|2|3|4|5|6>; 2: Rung<2|3|4|5|6>; 3: Rung<3|4|5|6>;
  4: Rung<4|5|6>;       5: Rung<5|6>;       6: Rung<6>;
};

/** What every temporal pattern carries. */
interface PatternBase<R extends Rung> {
  readonly id: string;
  readonly rung: R;
}

/** Issued at rung R, settling at S >= R. Delay is S.ord - R.ord. */
export interface Delayed<R extends Rung, S extends Rung> extends PatternBase<R> {
  readonly kind: 'delayed';
  readonly settlesAt: S;
  /** Facets the settler must read to decide it. */
  readonly reads: readonly StateFacet[];
}

export interface Settler<R extends Rung> extends PatternBase<R> {
  readonly kind: 'settler';
  readonly judges: readonly StateFacet[];
  /** Names the hidden-truth type the verdict compares against, not its content. */
  readonly against: 'CaseTruth';
}

export interface Revision<R extends Rung> extends PatternBase<R> {
  readonly kind: 'revision';
  /** Facet that is appended to, never overwritten. */
  readonly appends: StateFacet;
}
```

Constructors take the pattern's own data and carry their own check. They are functions, not string tags dispatched through a table. Each throws at construction, so a wrong spec fails when it is imported, as `seedEntry` already does for an undeclared node.

```ts
/*#__NO_SIDE_EFFECTS__*/
export function beat(edge: { from: NodeId; to: NodeId; trigger: EdgeTrigger; guard?: Guard }) {
  // A beat declares no effect: if one is passed it is a type error, not a runtime surprise.
  return { id: `${edge.from}>${edge.to}:${JSON.stringify(edge.trigger)}`, rung: BEAT, kind: 'beat', edge } as const;
}

/*#__NO_SIDE_EFFECTS__*/
export function act<S extends AtLeast[3]>(spec: {
  id: string;
  edge: { from: NodeId; to: NodeId; trigger: EdgeTrigger };
  action: StoreActionId;        // checked against keyof Game by STORE_ACTION_IDS
  cost: number;                 // minutes; must equal MINUTE_COSTS entry, see specs.test.ts
  guard: Guard;                 // must read 'units' when cost > 0
  settlesAt?: S;                // omitted = lands at once
  reads?: readonly StateFacet[];
}) {
  if (spec.cost > 0 && !spec.guard.reads.includes('units')) {
    throw new Error(`act ${spec.id}: costs ${spec.cost} min but its guard never reads units`);
  }
  if (spec.settlesAt && !spec.reads?.length) {
    throw new Error(`act ${spec.id}: settles at ${spec.settlesAt.name} but names no facet to be judged on`);
  }
  return { id: spec.id, rung: ACT, kind: 'act', ...spec } as const;
}

/*#__NO_SIDE_EFFECTS__*/
export function verdict(spec: { id: string; judges: readonly StateFacet[] }): Settler<typeof ISSUE> {
  if (spec.judges.length === 0) throw new Error(`verdict ${spec.id}: judges nothing`);
  return { id: spec.id, rung: ISSUE, kind: 'settler', judges: spec.judges, against: 'CaseTruth' };
}

/*#__NO_SIDE_EFFECTS__*/
export function revise(spec: { id: string; appends: StateFacet }): Revision<typeof ACT> {
  return { id: spec.id, rung: ACT, kind: 'revision', appends: spec.appends };
}
```

### Worked example: the CORRECTION action

A correction is filed from the dossier's CORRECTION form. In `live.ts` the edge is `CORRECTION -> CASE` on ENVOI, guarded by `canFile(MINUTE_COSTS.CORRECTION)` (6 minutes), with `effect: { action: 'fileCorrection', cost: 6 }`. In the store, `fileCorrection()` spends 6, appends a published `Correction`, bumps `version` and appends an amendment line, logs a `CORRECTION` entry, and refuses a case that is not `PENDING`. At the close of the issue `caseActivity()` reads `corrections` for that case and issue, and `resolveCase` decides.

```ts
export const CORRECTION_FILING = act({
  id: 'case.correction.file',
  edge: { from: 'CORRECTION', to: 'CASE', trigger: onKey('ENVOI') },
  action: 'fileCorrection',
  cost: MINUTE_COSTS.CORRECTION,                 // 6
  guard: canFile(MINUTE_COSTS.CORRECTION),       // reads cases, selectedCase, units
  settlesAt: ISSUE,                              // delay = 4 - 3 = 1 rung
  reads: ['corrections'],
});

export const CORRECTION_AMENDMENT = revise({
  id: 'case.correction.amend',
  appends: 'cases',                              // version + 1, one amendment TextRef appended
});

export const ISSUE_VERDICT = verdict({
  id: 'issue.resolve',
  judges: ['corrections', 'annulments', 'interventions', 'worldActions', 'accessLog'],
});
```

Reading this aloud gives the game's central bargain in three declarations: it costs six minutes now, it is published at once as a new version of the page, and it is judged at the close of the issue. The checker (section 7) can ask whether `ISSUE_VERDICT.judges` covers `CORRECTION_FILING.reads`. It does. If someone adds an `ALIBI_FILING` that reads `worldActions` and then removes `worldActions` from `judges`, rule 1 fails and the commit names the pattern.

## 7. Checks

All checks extend `ConformanceRule` in `src/game/structure/conformance.ts` and run under the existing `structure-conformance` job in `lefthook.yml`, gated on the same glob. None judges content. They read topology, rungs and facet names, the same material the thirteen current rules read.

**Hard invariants** (a violation fails the commit):

- **H1 No negative delay.** `settlesAt.ord >= rung.ord`. Compile-time via `AtLeast`, and a runtime check for specs built from data.
- **H2 Every delayed pattern is settled.** Its `reads` are a subset of the facets some settler at `settlesAt` `judges`. Completeness rule 1.
- **H3 Every settler has a cause.** Some delayed pattern issued below it reads a facet it judges. Completeness rule 2.
- **H4 A charged edge is an Act.** Any structure edge with an `effect` whose `cost > 0`, or whose `action` is in the Act set, must be wrapped by an `act()`; an edge wrapped by `beat()` that carries an `effect` fails. This is the `BULLETIN -> CASE` catch.
- **H5 A costed Act reads the billing clock.** Its guard declares `'units'`. (Constructor check; already true in `live.ts`.)
- **H6 Cost parity.** `cost` equals the `MINUTE_COSTS` entry, which `specs.test.ts` already holds equal to `COSTS`. The clock layer adds no second copy.
- **H7 Revisions append.** A `revise` pattern's `appends` facet must be one the store treats as append-only (log, corrections, annulments, amendments). A list of such facets is declared once next to `LOOP_CARRIED_FACETS`.
- **H8 Horizon matches capability.** `Capabilities.riskActive` must equal "some pattern in this regime settles at Issue or above and reads a loop-carried facet". Today `capabilitiesOf` answers `structure.pattern === 'loop-and-grow'`; `capabilities.test.ts` and `capabilities.snapshot.ts` already pin the five answers, so the new derivation is held to the old one mode by mode.

**Advisory** (reported, does not fail):

- **A1 Delay budget.** A delay of more than one rung warns. Dick's precog paradox (D1) is about a prediction that cancels itself once it is known; a player cannot attribute a consequence that lands two or more rungs later. The player-named case is already a two-step chain (section 8), and the warning would name it as a conscious choice.
- **A2 Visible trace.** Every delayed Act should leave a published trace at issuance (a log line or an amendment), which is the "evidence trail" the case type is documented to carry.
- **A3 Cadence spread.** Report how many distinct delay classes each regime uses. A regime that uses only immediate patterns has no horizon, which is what Layer 0 is meant to be.
- **A4 Unpatterned rungs.** Report rungs with no pattern in any registered regime. Today: Draw, and part of Campaign. Reported, not failed, because the draft report was right that they are empty.

Dynamic checks (store tests, not structure checks): `seq` is strictly monotone within a regime (the `nextSeq` counter), and no signal that H7 lists is ever replaced by a shorter array. Those live in `store.test.ts`, because the structure layer must not run the store.

## 8. Worked examples on the live game

### 8.1 LIVE: the player named into the next issue

This is the longest delay chain in the game and the best test of the ladder. Reading a dossier is an Act (2 minutes, logged `CONSULTE` under the subscriber's name). `risk` is a `computed` (`store.ts:397`) over `predictionRisk(accessLog, issue, subscriber)`, which counts only entries of the current issue. At `resolveIssue()` the store rolls `rng()` against that risk; on `roll < currentRisk` it builds a player case with `issue: closing + 1` (`buildPlayerCase`). The player's own record has turned into a page in the next issue, and the Bureau's own record of it is the access log.

On the ladder: `readCase` issues at Act and settles at Issue (the roll), and its consequence (the new case) lands at Issue n+1. That is a delay of two rungs counting the settlement, which is why A1 would flag it and why it is the game's signature effect. Two things the ladder makes visible that the graph does not:

- The risk window is exactly one issue. Nothing carries the log's weight across issues except the units balance (`units + UNITS_PER_ISSUE`, not reset). The design doc's "what grows" list says the access log grows; the clock reading is sharper. The log grows, but the verdict forgets it at each close. The delay is bounded by the window of `predictionRisk`, not by the log's length.
- `riskActive` is exactly "this regime has a settler at Issue" (H8). Layer 0 has none, because it has no verdict, and the briefing has one that is rigged (`risk: 0`, `roll: 1` in the briefing branches of `resolveIssue`), which is a different delay class: a settler that decides on pass or retry, not against hidden truth. The ladder separates them where `riskActive` collapses them into one boolean.

### 8.2 Layer 0: the stopped clock and the coupon

Layer 0 opens on a 0-minute line: `createGame` seeds `units` to 0 for `INBOX_CHECK` (`store.ts:290`) and `setMode` does the same (`828`). Its only billing event is the raffle: `enterSweepstakes` (`layer0.ts:249-252`) credits `SWEEPSTAKES_BONUS_MINUTES` (5), after which `credited` and the sweepstakes guard at `layer0.ts:72-77` open the dialler and `connectPrecog` hands over to `MODE:BRIEFING:1`.

On the ladder this is a Regime whose clock is *stopped*, then started by exactly one Act. `enterSweepstakes` is an Act with cost 0 and a facet effect on `units`; it settles nothing. Everything else in Layer 0 is a Beat: deleting a junk flyer (the ANNULATION verb on `INBOX_ITEM`) costs nothing and is, in the code, a state change but not a billed one. The ladder says Layer 0's mundane quality is a *temporal* property. Nothing is billed, nothing is judged later, and there is no horizon (A3). That is a stronger statement of Gavin's reason for opening there (design doc, "Opening: Layer 0 stays first") than "it is a hub with spokes", and it also says what the break into the briefing is: the first moment the clock starts, which is the in-medias-res moment the doc moved there.

I am not proposing a case in front of Layer 0. The ladder is compatible with the default and states the default's content in terms the checker can hold: the entry regime must have `maxDelay = 0`.

### 8.3 The handover reset

Stage 3 to LIVE sets `mode`, `issue = 1`, `units`, `cases`, and empties `accessLog`, `mailbox`, `corrections`, `annulments`, `interventions` (`store.ts` about 996-1004). A Campaign-rung pattern, `reset(['accessLog', 'corrections', ...])`, would declare it, and H7 would exempt exactly this one. It is the single place in the code where the past is erased, and putting it at the top rung makes it greppable. This is also where the Dick material bites (D3).

## 9. Alternatives and relation to the other five ladders

- **Containment (ladder 1).** The right answer to "what lives inside what", and the right owner of the dossier visit (a region). The clock cannot do that. The relation is complementary: a pattern could carry both a containment rung and a clock rung, and the clock's `settlesAt` is an extra axis, not a replacement for "lives inside". My honest view is that containment is a better *spine* for composition and the clock a better *annotation*. If the committee picks containment, the clock should survive as the `cadence` and `settlesAt` attributes with the six rung names as an enum.
- **State lifetime (ladder 4).** The nearest sibling. Lifetime asks how long a fact lives; the clock asks when an effect lands. They share facets (`LOOP_CARRIED_FACETS` is a lifetime list) but differ: the access log lives for the whole regime and is judged only within one issue. A fact's lifetime is longer than its verdict window, and only the clock sees the gap.
- **Layer cake (3).** Orthogonal. `thresholds.ts` copying `COSTS` because the structure layer may not import the store is a layer-cake fact; the clock only requires H6 parity.
- **Apparatus (5).** The apparatus puts the Bureau, the Home Terminal and the service on diegetic levels. The clock's "who settles" is the Bureau at Issue. Overlap, no conflict.
- **Enforcement (6).** The clock's checks (section 7) would be a set of rules in enforcement's registry. Enforcement says where they run (`lefthook.yml`, tests); the clock says what they read.

## 10. Weaknesses and open questions

Honest list.

1. **It cannot say "completes" without help.** I substituted "settles". That works for delayed patterns and says nothing about a pattern with no delay: a Beat completes nothing on this ladder. Alexander's completeness rule (A1) is a statement about size, and the clock only recovers its temporal half.
2. **Two rungs are empty or nearly so.** Draw has no pattern in `src/game`, and it lives in `src/ui`, where the structure layer cannot check it. Campaign has one pattern (the gauntlet of structures) and a reset. A ladder with a third of its rungs empty may be a ladder that is too tall. I kept them because the draft's emptiness was a finding about the code (no pattern is yet stated there), and a scale should be able to point at its own gaps.
3. **Boundary tests are not all executable.** H4 is decidable from the spec (an edge either has an `effect` or does not). The Issue/Regime test ("does the capability set stay constant?") is decidable only through `capabilitiesOf`. The Beat/Draw test is not decidable from the spec at all. Two of the six tests are therefore documentary.
4. **Cadence is partly accidental.** The prices (2, 1, 6, 1, 3 minutes) are tuned by feel, and `UNITS_PER_ISSUE = 30` is one number. A ladder whose rungs are defined by landing, not by duration, survives retuning. It does not tell the designer whether 6 minutes for a correction is right.
5. **The delay count of "two rungs" in 8.1 is a convention.** I count the settlement and the landing in the next issue as two steps. Another author could count one. The A1 threshold depends on that convention, which is why it is advisory.
6. **The rung of an edge is derived from `effect.action`.** `STORE_ACTION_IDS` is a closed list of fourteen. A new action must be classified, which is a table: `readCase -> ACT`, `resolveIssue -> ISSUE`, `setMode -> REGIME`. Principle 4 criticised dispatching a string tag through a lookup table. This one is smaller (a total `Record<StoreActionId, Rung>`, so a missing entry is a compile error, as with `STRUCTURE_BY_MODE`) but it is still a lookup keyed by a string literal. I consider it an acceptable cost and flag it.
7. **Time cannot run backwards in this design, and one might want it to.** `RETRY` in the briefing is the nearest thing to a rewind: the issue number advances while the cases and units reset. My model calls it a new issue in the same regime, not a return. A designer who wants a true Ubik-style regression (D3) would need a pattern the ladder forbids (H1). I think that is correct for the service, which must be auditable, and wrong for any fiction where the record itself is unreliable.
8. **Persistence will change the ladder.** Section 4 says so. The ladder is then incomplete by design until open decision 3 is closed.
9. **Unverified runtime claims** are listed in section 12.

## 11. Citations

### Alexander

**[A1]** Alexander, *A Pattern Language* (#318)
> "Each pattern can exist in the world, only to the extent that is supported by other patterns: the larger patterns in which it is embedded, the patterns of the same size that surround it, and the smaller patterns which are embedded in it."
Source: #318
Rationale: This is the basis of the completeness rule in section 5. A temporal pattern is held up by the rung above (the regime that supplies its facet) and by the rung below (the acts it judges), and the checker enforces both directions as H2 and H3.

**[A2]** Alexander, *A Pattern Language* (#318)
> "It not only corresponds to the order in which a design matures conceptually, in the user’s mind, but also corresponds to the actual physical order of construction."
Source: #318
Rationale: Supports the claim that a pattern ordering is a temporal ordering, and the "two traversals" rule in section 5: the author's order is top-down, the player's is bottom-up. The DSL exposes both so the order of play and the order of writing are not confused.

**[A3]** Alexander, *A Pattern Language* (#318)
> "…patient piecemeal growth, designed in such a way that every individual act is always helping to create or generate these larger global patterns, will, slowly and surely, over the years…"
Source: #318
Rationale: This is the sentence that justifies a ladder with Act below Issue below Regime: every individual act must help a larger pattern. It underwrites H3, a verdict with no issuing act is a defect, and the "ticks" relation of section 5.

**[A4]** Alexander, *A Pattern Language* (#318)
> "The personal rhythms of maintenance and repair are central to the well being of any part of a community, because it is only these rhythms which keep up a steady sequence of adaptations and corrections in the organization of the whole."
Source: #318
Rationale: Names corrections as a rhythm, not an event. This supports giving `CORRECTION` a cadence and a settlement of its own (the worked example in section 6) instead of treating it as a one-off page transition, and it supports the `revise` pattern as the way a record is kept alive.

### Dick

**[D1]** Dick, *Minority Report and Other Stories* (#1930)
> "But there can be no valid knowledge about the future. As soon as precog-nitive information is obtained, it cancels itself out. The assertion that this man will commit a future crime is paradoxical."
Source: #1930
Rationale: Supports the A1 delay-budget advisory and the whole premise of a verdict window: a prediction that is read changes what it predicts. It is also why `CONSULTE` entries, which are acts of reading, are what the Bureau rolls on in section 8.1.

**[D2]** Dick, *Minority Report and Other Stories* (#1930)
> "'Donna' and 'Mike' previewed the same event -- but in two totally different time-paths, occurring under totally different situations."
Source: #1930
Rationale: Two readings of the same event on different paths is the reason a case's page carries `version`, `amendments` and `precogReadings` instead of one text, and the reason `revise` is an append at the same rung rather than an overwrite. A revision adds a path; it does not delete one.

**[D3]** Dick, *Ubik* (#1693)
> "The substance created to reverse the regressive change process has itself regressed."
Source: #1693
Rationale: Supports H1 and the refusal to model a rewind: the repair mechanism is subject to the same decay as the thing repaired, so a record that can be reversed cannot be trusted. It also frames the one place the code does erase the past, the handover reset (section 8.3), which belongs at the top rung where it can be audited.

**[D4]** Dick, *Martian Time-Slip* (#1640)
> "The future had ceased to exist."
Source: #1640
Rationale: A regime with no horizon is a real state, and it is what Layer 0 is on this ladder (section 8.2, check A3). The clock ladder lets the author say the future has ceased to exist on purpose, as a declared `maxDelay = 0`, rather than as an omission.

### Game design

**[G1]** Adams, *Fundamentals of Game Design* (#1802)
> "If a game conveys its message primarily through its mechanics rather than through explicit narration, we say that is uses procedural rhetoric."
Source: #1802
Rationale: The game's argument about time, that a service billed by the minute turns attention into evidence, is carried by the price list and the verdict, not by text. That is why the structure layer can hold the delay as topology (principle 1) and leave the wording to `TextRef`.

**[G2]** Bogost, *Unit Operations: An Approach to Videogame Criticism* (#1778)
> "Only a few basic functional unit operations drive Tetris: the player can turn a piece, move it, or drop it."
Source: #1778
Rationale: Supports a small, closed Act rung. `STORE_ACTION_IDS` is a list of fourteen unit operations, and a clock ladder places each on a rung rather than describing the whole game at once. It also supports deriving the rung from the action, not from a free label.

**[G3]** Adams, *Fundamentals of Game Design* (#1802)
> "…For example, in a real-time strategy game, the pacing depends to a large degree on the player’s own style of play. Those who attack aggressively experience a faster pace than those who slowly build up huge armies before attacking."
Source: #1802
Rationale: Pacing here is set by the player, which is the definition of the Beat rung (the span between two keystrokes) and the reason it is a different rung from the terminal-set Draw. It also argues that the Issue rung's length should be a parameter, not a constant, since the thirty-minute allowance is the designer's pacing.

## 12. What I read and what I did not verify

**Read in full or in the relevant parts:** `docs/design/narrative-structure.md`; `src/game/structure/types.ts`, `live.ts` (whole), `layer0.ts` (header, guards, edge list by search), `briefing.ts` (exports and nodes only), `registry.ts`, `thresholds.ts`, `capabilities.ts` (header and `riskActive` line); `src/game/types.ts`; `src/game/navigation.ts` (first 60 lines); `src/game/services.ts` (first 80 lines); `src/game/clock.ts`; `src/game/prediction.ts` (`predictionRisk`); `src/game/store.ts` (selected ranges: constants, `fileCorrection`, `caseActivity`, `resolveIssue`, the `selectedCaseId` writes by search); `src/ui/display.ts` (header); `lefthook.yml` (header and first jobs); the first-draft `report.html` (text only).

**Not read, or not verified:**

- `src/ui/layout.ts`, `src/i18n/schema.ts`, `src/i18n/check.ts` and the pages under `src/ui/pages/` were not read in full. `src/ui/pages.ts` does not exist (pages are in `src/ui/pages/`), so the report's reference to it is stale.
- I did not read `conformance.ts` in full; the thirteen-rule claim is from the design doc and the file's exports. The `ConformanceRule` union at line 56 is the extension point, and I did not check its exact members.
- I did not confirm that `caseActivity()` reads `interventions` beyond line 506 (it filters them) and did not read `resolveCase`, so which activity facet decides which outcome is not verified. The `judges` list in the worked example is my reading, not a tested fact.
- The handover reset lines (`store.ts` 996-1004) were read from a partial view; the exact line numbers given are approximate.
- I did not check whether pressing a key interrupts the 1200-baud draw, nor what the `Screen` kit does while drawing, beyond what `display.ts` says in its header.
- I did not run the test suite or any proposed code. The TypeScript in section 6 is a sketch and was not type-checked. The `AtLeast` indexing in particular may need adjustment.
- No search was made outside the repo and the Calibre library for an existing temporal-pattern checker. By the project's own rule I should say what was searched: the repository's `src/game/structure/`, `src/game/clock.ts` and `src/ui/display.ts`, and the lefthook config. Nothing there provides rungs, settlement or delay.
- The library listing command (`calibredb list`) returned a lock error for the whole run, so I could not enumerate other game-design or Alexander titles. Game-design citations are limited to ids #1802 and #1778, and Alexander citations to #318. I did not look for *The Timeless Way of Building* or any other Alexander volume.
- All eleven quotes were copied from `calibredb fts_search` snippets returned in this session (Alexander #318: four; Dick #1930 two, #1693 one, #1640 one; Adams #1802 two; Bogost #1778 one). Snippet marker brackets were removed; punctuation, including curly quotes and the `--` in D2, is as returned. A1 retains the snippet's "that is supported", which is the text as indexed. The parent should machine-verify before use.
