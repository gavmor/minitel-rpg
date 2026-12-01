# RFC-004: The State Lifetime Ladder

Author: independent agent for ladder 4 (state lifetime)
Status: Draft
Date: 2026-11-30
Repo read: ~/code/minitel-rpg (read-only)

## 1. Summary

This RFC proposes that the spine of the pattern-language DSL is the answer to one question asked of every fact the game holds: **who knows this, and what event ends it?** A pattern is placed on the ladder at the rung of the longest-lived fact it needs in order to work. A pattern that needs only a form field sits low; a pattern that needs a record that survives the turn of the loop sits high.

The ladder has **five rungs**, ordered by the event that ends a fact:

1. **Gesture**: ends when a form is sent or abandoned.
2. **Cursor**: ends when the player leaves the dossier or the issue closes.
3. **Issue**: ends when `resolveIssue()` turns the loop.
4. **Shift**: survives the turn; ends at a mode handover.
5. **Standing**: survives the handover; the only rung a future `snapshot()`/`restore()` would have to carry.

Lifetime is the spine, but visibility is not the same axis. A second typed field, **Audience** (`terminal`, `subscriber`, `published`, `sealed`), travels with every fact and is checked at each rung against a table of legal cells. Section 5 argues that keeping the axes separate is the main thing this ladder offers, and the empty cells of the grid (short-lived and public; long-lived and sealed) are where the game's design space is.

Three findings from reading the code drive the argument:

- `StateFacet` in `src/game/structure/types.ts` already names the slices a guard may read, and `StructureState.cases` is typed `Pick<PrecogCase, 'id' | 'status' | 'isPlayer'>`. The hidden `truth` is therefore *already* sealed at the type level from the structure layer. The ladder is half-built.
- In LIVE, no guard reads the access log or the prediction risk (verified; section 8). The loop "grows" through `units` and `cases`. The exposure mechanic is only in `resolveIssue()`.
- `predictionRisk()` filters the log by the current issue (`if (entry.issue !== issue) continue`). Risk is an Issue-rung value that resets each turn, yet `LOOP_CARRIED_FACETS` lists `'risk'` as loop-carried. The flag is wrong by the ladder's own logic.

## 2. Motivation

**The question this ladder answers.** Every other candidate ladder answers *where does it go* or *what may it import*. This one answers *what must the game remember, for whom, and for how long*. That is the question a game about records has to answer. 3615 PRECOG is built on one asymmetry: the Bureau holds a sealed truth and publishes a ledger; the subscriber holds an account and publishes themselves by reading. Whether a case is TRUE, FALSE or SELF_CAUSED is sealed; whether you consulted it is published; how many minutes you have left is yours.

**What the DSL gains.**

- A pattern's constructor can demand the facts it needs and refuse to build if they sit on the wrong rung. `loop-and-grow` becomes "a loop whose `grows` includes a fact at Shift or above". Today that is a post-hoc conformance rule over `LOOP_CARRIED_FACETS`, and the list is wrong about `risk`.
- Design Principle 3 (everything the service says is a `TextRef`) is a statement about *lifetime*: a stored sentence freezes a language into a long-lived fact. The ladder makes it a check: a Shift-or-higher fact may hold facts and `TextRef`s, never prose.
- Principle 1 (structure carries topology only) gets a sharper form. The structure layer may *name* a fact's custody (rung and audience). It may not read a sealed value, and it never carries the value.
- Principle 2 (signals are the store) is respected: the ladder classifies the existing signals. It adds no state library.

**Dependencies.** Searched before proposing to build: `src/game/structure/types.ts` (`StateFacet`, `LOOP_CARRIED_FACETS`, `StructureState`, `guard()`), `conformance.ts` (existing rule shape), `store.ts` (`structureState` computed, `batch`), `docs/design/narrative-structure.md`, `package.json` scripts and `lefthook.yml` (checks run as tests plus the commit hook). Nothing in them classifies facts by lifetime or audience. No state-lifetime library is proposed: `@preact/signals-core` already supplies `signal`, `computed` and `batch`, which is all the DSL needs to describe. The DSL is a typed manifest over existing signals, like the 40-column manifest.

## 3. The ladder

Order runs from shortest-lived (1) to longest-lived (5). "Today" cites code read for this RFC.

| # | Rung | Definition | Boundary test (decides the rung below vs this one) | Lives here today | Patterns that live here |
|---|------|------------|------|------------------|------|
| 1 | **Gesture** | A fact that exists only while the player is composing an act. Ends on send, cancel or `resetForms()`. Audience: the terminal. | Would it be lost if the player pressed ANNULATION on the form? If yes, Gesture. | `UiState` in `src/ui/state.ts` (`messageBody`, `correctionBody`, `interventionName`, `interventionCode`, `annuQuery`, `kiosqueCode`, `message`). `repaints` is the nearest store signal. | Draft (a buffer with a commit edge), Notice (the service-row `TextRef`) |
| 2 | **Cursor** | Where the player is, not what the player has done. Ends when the player leaves the dossier or the issue closes. Audience: the subscriber. | Does it describe a position in the structure (page, selection, stack) rather than a record of an act? If yes, Cursor. | `page`, `history`, `selectedCaseId` (nulled by `resolveIssue()`), `mode` (store signals in `store.ts`). | Position, Stack (`back` as a pop, which `layer0.ts` calls "a stack pop" it cannot declare) |
| 3 | **Issue** | A fact whose meaning is scoped to one loop and which the next loop starts without. Ends at `resolveIssue()`. | After `resolveIssue()`, does any rule still read it *as of the old issue*? If no, Issue. | The prediction window (`predictionRisk` counts only `entry.issue === issue`), `currentLog`, `lastResolution` (replaced each turn), the "annulled once per issue" rule (`ALREADY_ANNULLED`), `caseActivity(caseId, issue)`. | Window (a derived count over a ledger slice), Once-per-issue |
| 4 | **Shift** | A fact that survives the turn of the loop and ends only when the mode hands over. Audience varies: published, subscriber or sealed. | Does a later issue's rule read it? If yes, Shift. | Published: `accessLog`, `corrections`, `annulments`, `interventions`, the public fields of `cases`. Subscriber: `units` (topped up by `UNITS_PER_ISSUE`, never reset), `mailbox`. Sealed: `PrecogCase.truth`. | Ledger (append-only published record), Tally (a running balance), Seal (a sealed value with an unseal event) |
| 5 | **Standing** | A fact that survives the mode handover: Layer 0 into briefing into LIVE, and, if adopted, the page reload. | Does it outlive `resolveIssue()` at the BRIEFING stage-3 handoff, which clears the log, mailbox, corrections, annulments and interventions? If yes, Standing. | `sweepstakesEntered`, `subscriberName`, `worldActions` (none of these is in the handoff's clearing batch). `localStorage` locale and display speed are device facts, not game state. | Standing flag (set once, never cleared), Archive (a persisted snapshot: not built; open decision 3 of the design doc) |

A note on **derived views** (`capabilities`, `risk`, `bulletin`, `currentCase`, `currentLog`, `structure`, `reachableEdges`). The first draft made these the top rung. They are not a rung. A `computed` has no lifetime of its own: it lives exactly as long as its shortest-lived input. So the DSL types it as `Derived<Rung>` taking the minimum rung of its sources, and a conformance check forbids storing one in a signal that outlives it. `risk` is the live example: derived over `accessLog` (Shift) but windowed by `issue`, therefore Issue.

A note on **the first draft's "Hidden truth" rung**. It is not a rung either. It is an audience (`sealed`) at the Shift rung. That is the central change this RFC makes to the draft, argued in section 5.

## 4. Why this many rungs

The rule for adding a rung: *a rung exists when a distinct game event ends facts and some rule in the code or the design depends on the difference.* Five events end facts today:

1. a form is sent or abandoned (`resetForms`);
2. the player leaves a dossier, or the issue closes (`selectedCaseId.value = null`, `pushPage({ id: 'RESOLUTION' })`);
3. `resolveIssue()` turns the loop;
4. the mode hands over (stage-3 `HANDOFF` rewrites `cases`, `accessLog`, `mailbox`, `corrections`, `annulments`, `interventions`);
5. nothing: there is no persistence, so no event ends Standing facts except closing the tab.

**Why not one fewer.**

- Merge Gesture into Cursor and the Draft pattern disappears: a half-typed correction would be classed with the page stack. They differ in the one way that matters to a check: a Gesture must never be read by a guard, because a guard reads the store's snapshot and the draft is UI-local (`createUiState()` is built per App instance). A Cursor is read by guards constantly (`page.index`).
- Merge Cursor into Issue and `selectedCaseId` is classed with the risk window. They differ in the test "does `resolveIssue()` end it by explicit reset" versus "does it end because its window moved".
- Merge Issue into Shift and the `issue` tag on every ledger record loses its job. This is the rung where the design doc's central claim is falsified: an Issue fact that is mistaken for a Shift fact produces a loop that does not grow. `risk` is that mistake today.
- Merge Shift into Standing and the BRIEFING handoff, which clears five signals and keeps three, becomes an inconsistency instead of a boundary. Whether that split is intended is a question only this ladder can ask (section 10).

**Why not one more.**

- A "Case" rung (lives from posting until resolved) is the obvious candidate. It is rejected because a case's span is a *range of issues*, not a distinct ending event. A case's lifetime is expressed in the DSL as `from: Issue, until: 'resolution'` within Shift; it is a lifetime parameter, not a rung.
- A "Hidden" rung is rejected for the reason in section 5: audience is a second axis.
- An "Archive" rung beyond Standing is rejected until persistence exists. Today Standing is the rung where it would be added, and a rung with nothing to hold is a promise.

If persistence is rejected for good (open decision 3), Standing collapses into Shift and the ladder has four rungs. That is stated as a real possibility in section 10.

## 5. Relations

Alexander's relation is up and down: a pattern "completes" the larger patterns above it and is "completed" by the smaller ones below. The state ladder reads that relation as **custody**.

- **Lives inside (down to up).** A pattern at rung *k* is completed by the rung *k-1* patterns it reads. A Ledger entry (Shift) is completed by the Draft (Gesture) that produced it: `fileCorrection` takes the form body, spends units, appends to `corrections`, bumps the case version, and appends an access-log line. The Draft dies at the commit; the Ledger entry is its completion.
- **Context (up to down).** A pattern at rung *k* has as context a pattern at rung *k+1* that makes its facts meaningful. A Window (Issue) needs a Ledger (Shift) to slice, or it counts nothing.
- **Completeness rule.** Every pattern lists the rungs of the facts it reads, writes and exposes. A pattern at rung *k* must be *completed* by something at *k-1* (a gesture or cursor fact that causes it) and *in the context of* something at *k+1* (a longer-lived fact that scopes it), except at rungs 1 and 5. The checker reports a Ledger with no Draft above it (a record nothing in the game writes) and a Draft with no Ledger below it (a form that commits nothing).
- **Monotone writes.** A fact may be written only by an act whose own rung is not higher than the fact's rung, and may be read by a guard only if the guard sits at or below the fact's rung. A Gesture-rung fact is never read by a guard.

**Lifetime and audience are two axes, and the grid shows why.**

| | terminal | subscriber | published | sealed |
|---|---|---|---|---|
| 1 Gesture | form fields, service-row notice | | | |
| 2 Cursor | | page, history, selection | | |
| 3 Issue | | | prediction window, `currentLog` | `roll`, until `lastResolution` (stored in the open) |
| 4 Shift | | `units`, `mailbox` | `accessLog`, `corrections`, `annulments`, `interventions`, case status | `PrecogCase.truth` |
| 5 Standing | | `sweepstakesEntered`, `subscriberName`, `worldActions` | | |

The legal cells are the filled ones. The empty ones are informative:

- **Short and published.** Nothing in the game is public for one issue and then gone. That is precisely a Ubik regression (D2): a page that decays. It is a design opening, and the grid names it.
- **Long and sealed.** Only `truth`, and it is unsealed by an event (resolution), not by time. So audience carries an optional `unsealedBy` event: a sealed fact has a lifetime *of its secrecy* distinct from its own.
- **Published at Standing.** No published fact outlives the handoff: the briefing handoff wipes the log. The player's public record is therefore reset by the tutorial's end. That may be right (a fresh Bureau), and the ladder makes it a stated rule instead of an accident.

**Is hidden truth state, or a property of content?** Both, and the ladder gives each its own place. The *value* of `truth` is content-authored at case creation, and the structure layer must never carry it (principle 1). The *custody* of that value is state: it lives at Shift, sealed, and is read exactly once, by `resolveCase()` in `src/game/resolution.ts` (the only non-test reader of `c.truth`, verified by grep). So the DSL records `Seal({ rung: Shift, unsealedBy: 'resolveIssue' })` for the facet and never the value. This matches how `StructureState` already behaves: `cases` is `Pick<..., 'id' | 'status' | 'isPlayer'>`, so a guard cannot see `truth` even if it tries. The seal is a type, enforced by the compiler; today it is a seal only against *guards*. Against the store's subscribers it is a convention (a comment: "Hidden; UI must not render this"), and `CaseResolution.truth` and `ResolutionReport.roll` sit in the open `lastResolution` signal "for tests and for the GM". The RFC's check in section 7 closes that gap.

## 6. DSL sketch

The scale is a typed ordered value. Patterns are built by constructors that carry their rung and their own check; there is no string tag dispatched through a lookup table. (Sketch: names are proposals, not code in the repo.)

```ts
// src/game/structure/lifetime.ts  (proposed; pure data, no signals)
import type { StateFacet } from './types.js';

/** The scale: an ordered tuple, so `rank` is an index, not a magic number. */
export const RUNGS = ['gesture', 'cursor', 'issue', 'shift', 'standing'] as const;
export type Rung = (typeof RUNGS)[number];
export const rank = (r: Rung): number => RUNGS.indexOf(r);

/** Who can read it. `sealed` carries the event that breaks the seal. */
export type Audience =
  | { kind: 'terminal' }
  | { kind: 'subscriber' }
  | { kind: 'published' }
  | { kind: 'sealed'; unsealedBy: StoreEvent };

export type StoreEvent = 'send' | 'resolveIssue' | 'handover' | 'never';

/** The ending event each rung implies; a fact's `endsAt` must not be shorter. */
const ENDS: Record<Rung, StoreEvent | 'reload'> = {
  gesture: 'send', cursor: 'resolveIssue', issue: 'resolveIssue',
  shift: 'handover', standing: 'reload',
};

/** A fact is a typed value, not a tag: it carries custody and its own check. */
export class Fact<R extends Rung = Rung> {
  private constructor(
    readonly facet: StateFacet,
    readonly rung: R,
    readonly audience: Audience,
    readonly storesProse: false,           // a TextRef is allowed, a sentence is not
  ) {}
  static at<R extends Rung>(rung: R, facet: StateFacet, audience: Audience): Fact<R> {
    if (rung === 'gesture' && audience.kind !== 'terminal')
      throw new Error(`${facet}: a gesture is terminal-local`);
    if (audience.kind === 'sealed' && rank(rung) < rank('shift'))
      throw new Error(`${facet}: a seal must outlive the issue it guards`);
    return new Fact(facet, rung, audience, false);
  }
  /** Derived facts take the shortest-lived input's rung, and are never stored. */
  static derived<R extends Rung>(facet: StateFacet, ...from: Fact[]): Fact<R> {
    const rung = from.reduce((lo, f) => (rank(f.rung) < rank(lo) ? f.rung : lo), from[0].rung);
    return new Fact(facet, rung as R, from.some(f => f.audience.kind === 'sealed')
      ? from.find(f => f.audience.kind === 'sealed')!.audience : { kind: 'subscriber' }, false);
  }
}

/** A pattern is a value that states which facts it reads and writes. */
export class Pattern<R extends Rung> {
  protected constructor(
    readonly name: string,
    readonly rung: R,
    readonly reads: readonly Fact[],
    readonly writes: readonly Fact[],
    readonly check: (spec: StructureLike) => Violation[],   // its own check
  ) {}

  /** Ledger: append-only, published, survives the turn. Needs an actor and a kind. */
  static ledger(f: Fact<'shift'>, opts: { scopedBy: 'issue'; actorField: string }): Pattern<'shift'> { /* ... */ }
  /** Seal: a sealed value with an unseal event. Never carries the value. */
  static seal(f: Fact<'shift'>): Pattern<'shift'> { /* ... */ }
  /** Window: a derived count over a ledger slice; therefore Issue-rung. */
  static window(over: Pattern<'shift'>, size: 'issue'): Pattern<'issue'> { /* ... */ }
  /** Loop-and-grow: needs at least one growing fact at Shift or above. */
  static loopAndGrow(hub: string, grows: readonly Fact[]): Pattern<'shift'> {
    if (!grows.some(g => rank(g.rung) >= rank('shift')))
      throw new Error('loop-and-grow: nothing it grows survives the turn');
    /* ... */
  }
}
```

**Worked example: the CORRECTION action.** `fileCorrection(caseId, body)` in `store.ts` touches four facts at four rungs, and the DSL says so in one place:

```ts
const draft      = Fact.at('gesture',  'corrections', { kind: 'terminal' });   // UiState.correctionBody
const balance    = Fact.at('shift',    'units',        { kind: 'subscriber' });
const correction = Fact.at('shift',    'corrections',  { kind: 'published' });  // Correction.published: true
const logLine    = Fact.at('shift',    'accessLog',    { kind: 'published' });  // log('CORRECTION', caseId)
const pageTrail  = Fact.at('shift',    'cases',        { kind: 'published' });  // version + amendments
const truth      = Fact.at('shift',    'cases',        { kind: 'sealed', unsealedBy: 'resolveIssue' });

export const CORRECTION = Pattern.action('CORRECTION', {
  reads:  [draft, balance, truth],         // truth is read only by resolveCase later, not by the action
  writes: [correction, logLine, pageTrail, balance],
});
```

What the checker learns. The action reads a Gesture and writes four Shift facts, so it is a legal Draft-to-Ledger completion (monotone writes hold). It writes a `published` log line the player did not choose to publish: that is the exposure mechanic in one declaration. The `truth` it must not read is already excluded by the `StructureState` type, and the pattern's own check flags any `reads` entry naming a sealed fact outside `resolveIssue`.

## 7. Checks

**Hard invariants** (fail the commit, like the 40-column manifest):

1. **No stored prose above Gesture.** A fact at Cursor or above must hold ids, counts or `TextRef`s. (Principle 3; `AccessLogEntry.text` is a `TextRef`, which passes.) The existing `Message.body` and `Correction.body` are strings at Shift. They are *player-typed content*, not service text, so the rule exempts facts tagged `typedByPlayer`. That exemption is a judgment call and is flagged in section 10.
2. **Monotone writes.** No act writes a fact at a lower rung than a fact it is completed by without a declared commit edge.
3. **Sealed facts are unread by guards.** No `Guard.reads` names a facet whose audience is sealed. Today this is enforced by the `Pick<>` on `StructureState.cases`; the check makes it a rule independent of how `StructureState` is typed.
4. **Every derived fact's rung equals the minimum of its inputs'.** `risk` declared at Shift fails this check; declared at Issue it passes.
5. **`loop-and-grow` grows at Shift or above.** Replaces `LOOP_CARRIED_FACETS` as a flat list with a rung comparison, and removes `'risk'` from it by derivation instead of by editing the list.
6. **Seals have an unseal event, and the unseal is reached.** A sealed fact whose `unsealedBy` event no edge in the active structure carries is a seal nothing breaks.

**Advisory** (reports, does not fail):

7. **Open seals.** A sealed fact appears in a signal that any subscriber can read (`lastResolution.changes[].truth`, `lastResolution.roll`). Advisory because those are read by tests and the GM; it should become a hard check if a second client ever subscribes.
8. **Grid occupancy.** List the empty cells of the Rung x Audience grid, once per release, so the design space is visible. Never fails: an empty cell is a question, not an error.
9. **Handoff asymmetry.** List the signals the handoff clears and the signals it keeps. Today: five cleared, `worldActions`, `sweepstakesEntered` and `subscriberName` kept.
10. **Gesture read by guard.** Advisory only because `UiState` is not in `StructureState` today, so the failure is currently impossible; the rule is for when someone adds it.

Strength is by rung: rungs 1 and 5 are advisory-heavy (low coupling, high speculation); rungs 3 and 4 carry the hard invariants because that is where the loop's logic lives.

## 8. Worked examples on the live game

**Example A: LIVE as loop-and-grow, read through lifetime.** `live.ts` declares `pattern: 'loop-and-grow'` and the header says the access log and prediction risk "grow too, but nothing *gates* on them: risk is rolled inside `resolveIssue()`, not read by a key." Verified: the guards in `live.ts` read `units` (via `affords`), `cases`, `selectedCase` and `page` only. No edge guard names `accessLog`, `risk`, `corrections`, `annulments` or `interventions`. The conformance rule `loop-and-grow-guard-reads-loop-state` passes because `units` and `cases` are both in `LOOP_CARRIED_FACETS`.

Through the ladder this is sharper than "what grows". The thing the loop *carries* is `units` (a Tally at Shift, topped up by `UNITS_PER_ISSUE` rather than reset) and the case list (a Ledger of appended pages). The thing the game is *about*, the player's exposure, is a Window at Issue rung: `predictionRisk(log, issue, actor)` sums weights over entries of the *current* issue only. Reading a dossier in issue 3 does not make issue 4's risk higher; it raises issue 3's roll, which is then spent. The access log accumulates, but nothing reads the older entries. So the design doc's phrase "what grows is the access log ... and the Bureau's prediction risk" is true of the log and false of the risk. The ladder predicts this the moment `risk` is typed `Derived` over a windowed Shift ledger. If the game is meant to remember, over many issues, that you were once named, the missing pattern is a *Ratchet*: a Shift-rung fact written at resolution (for example, "player has been named N times") that a guard or the risk base reads. That is a content-free structural addition; its values and wording remain content.

**Example B: Layer 0 (`INBOX_CHECK`), the cheapest state in the game.** `layer0.ts` is spoke-and-hub with a 0-minute line. The facts it uses: `units` (Shift, subscriber, starts 0), `inboxItems` (Shift, subscriber; `INBOX_ITEM` pages are deleted by ANNULATION), `sweepstakesEntered` (Standing, subscriber; the guards `connectable` and the `MAILBOX` to `SWEEPSTAKES` edge read it), and a Cursor for paging a flyer. It has no ledger, no seal, and per `capabilities.ts` no risk (`riskActive` is only for `loop-and-grow`). Layer 0 is therefore a structure with *no published and no sealed facts at all*: everything in it is the player's own. That is a precise statement of "mundane", and Gavin's choice of Layer 0 as the opening is a choice of the state-poorest opening the game can have. The ladder can check it: a conformance rule `layer0-has-no-published-or-sealed-facts` fails the moment someone puts a Ledger in front of the player before BRIEFING.

Dick's junk mail is the reason this works (D3): kipple is the lowest-lifetime fact in his world, and it multiplies. Layer 0's flyers are kipple at Shift; the sweepstakes coupon is the one Standing fact in the room.

**Example C: the briefing gauntlet passes on a ledger count.** `briefing.ts` `SHAPES[n].facet` and `count` pass a stage on `interventionCount`, `correctionCount` or `annulmentCount`. These are Shift facts read inside a mode that the handoff then clears. The tutorial uses the loop-carried ledger to teach, and discards it. Under the ladder that is a stated pattern (a Ledger scoped to a mode), not a quirk.

## 9. Alternatives and relation to the other five ladders

- **Containment** (what contains what). Lifetime nests with containment partway: an Issue contains a visit, a Shift contains issues. It cannot say who sees what, and `lastResolution` or `truth` do not sit anywhere on a containment scale.
- **The clock** (cadence). The nearest neighbour. Clock asks "when does the consequence land"; this ladder asks "what survives until then and for whom". They share rungs 1 to 4 in spirit (gesture, visit, issue, shift). They diverge on audience, which the clock ladder cannot express, and at Standing, which is about persistence rather than cadence.
- **The layer cake** (dependency layers). Dependency says what may import what. It cannot tell the guard from the facet: `StateFacet` is a dependency *declared as data*, which is a lifetime ladder's own subject. The layer cake is the right check for the file tree; lifetime is the right check for the signals.
- **The apparatus** (diegetic levels). Where a fact lives in the fiction: the Bureau's ledger, the subscriber's account, the precog's vision. The audience axis of this ladder is a thin version of that: `sealed` is the Bureau, `published` is the Kiosque, `subscriber` is the account. The apparatus ladder will probably give richer names; the state ladder gives the check.
- **Enforcement** (what checks what). Orthogonal and compatible: section 7 is an enforcement list over this ladder's classes.

I would take this ladder as the spine of the *state* layer and let the others hang off it: the clock names the events that end facts, the apparatus names the audiences, containment names the nesting. If one ladder must be the spine, the argument for this one is that it is the only one where the game's central asymmetry (the Bureau knows, you publish) is a typed field rather than a comment.

## 10. Weaknesses and open questions

1. **Lifetime is only partly a single axis.** The Standing rung is a prediction. Nothing persists today; "survives the handover" is the whole difference between Shift and Standing and it rests on three signals (`sweepstakesEntered`, `subscriberName`, `worldActions`) that the stage-3 handoff happens not to clear. It is not clear that is intended. In particular, `worldActions` surviving into LIVE would be a bug if BRIEFING grants no Kiosque; I did not verify whether BRIEFING stages can book one. If it is a bug, Standing is nearly empty and the ladder has four rungs.
2. **The ladder does not order structure patterns well.** `spoke-and-hub`, `gauntlet` and `floating-modules` are about topology, and their facts are all at Cursor. The ladder places them by which state they read, so most topology patterns pile up at one rung. State lifetime is a spine for the state-bearing patterns and an afterthought for the rest. That is the largest weakness.
3. **Audience is a second axis, so this is not a pure ladder.** The task asked for a scale; a scale with a required second field is a grid with a spine. The honest claim is that rung order is total and audience is a checked attribute, but a reader who wants "one dimension" will not get it.
4. **Hidden truth is custody only.** The DSL records that `truth` is sealed and when it is unsealed; it cannot say whether a case's truth is *good design*. That is correct under principle 1, and it also means the ladder says nothing about the very thing the game is strange about.
5. **The seal is mostly convention.** `CaseResolution.truth`, `ResolutionReport.roll` and the `cases` signal expose the hidden values to any subscriber. The rng is a closure (`const rng = options.rng ?? mulberry32(0x3615)`), not a signal, so the roll's *generator state* is truly sealed while its *outcome* is public in `lastResolution`. A hard seal would need the structure layer to hand out a sealed projection; I do not propose that, because it adds an indirection for a threat model (a second client) the game does not have.
6. **`typedByPlayer` exemption is a loophole.** `Message.body` and `Correction.body` are stored strings. The principle says nothing the service says may be a stored sentence; the player's own words are not the service's. Whether a published correction is "the service speaking" once the Bureau prints it is a real question.
7. **Cost of the manifest.** Every signal needs a declaration. The design doc already notes the structure layer adds about 17 kB raw; a fact manifest is small by comparison, but it is a second place to keep in sync with `createGame()`. A check that every signal in `Game` has a `Fact` entry (compile-time via `satisfies Record<keyof ..., Fact>`) is required, or the manifest drifts.
8. **The ladder suggests a game change.** Section 8's `risk` finding implies a design decision (a Ratchet) that is not this RFC's to make. It is raised as a question to Gavin: open decision 2 (show risk, or keep it hidden) is a Seal question this ladder frames, because showing risk would turn a sealed Issue fact into a published one.
9. **`LOOP_CARRIED_FACETS` and `risk`.** I claim `risk` is mis-listed as loop-carried. The claim is verified against `prediction.ts` (issue filter) and `store.ts` (`risk` computed). It is not verified against `docs/design/minority-report-loop.md`, which `prediction.ts` cites and which I did not read; that document might state an intent that the filter contradicts.

## 11. Citations

**[A1]** Alexander, *A Pattern Language* (#318)
> "Each pattern is connected to certain “larger” patterns which come above it in the language; and to certain “smaller” patterns which come below it in the language."
Source: #318
Rationale: Supports the up-and-down relation of section 5 and the completeness rule. A Ledger entry at Shift is completed by the Draft at Gesture below it and sits in the context of the longer-lived fact above it, so the checker can report both orphans.

**[A2]** Alexander, *A Pattern Language* (#318)
> "The holy bread is sheltered by five layers of ever more difficult approach. This layering, or nesting of precincts, seems to correspond to a fundamental aspect of human psychology."
Source: #318
Rationale: Supports the audience axis: access to a fact is graded, and each rung of nearer-to-sealed is harder to reach. It is the reason `Audience` is a typed value with a `sealed` case that carries its own unseal event, rather than a boolean.

**[A3]** Alexander, *A Pattern Language* (#318)
> "Slowly, very slowly, a coherent path network will be created by the accumulation of these piecemeal acts."
Source: #318
Rationale: Supports the Ledger pattern and the Shift rung: a whole forms by accumulation of small acts that persist. It is also why `loop-and-grow` must grow a fact that survives the turn; a loop that resets every issue accumulates nothing.

**[D1]** Dick, *The Minority Report* in *Minority Report, and Other Stories* (#1930)
> "That created the illusion of a majority report. Actually, that's all it was -- an illusion."
Source: #1930
Rationale: A published record can be an artefact of which reports are kept. This is the reason the Ledger is typed separately from the Seal: what the Bureau publishes (the majority) and what it holds (the minority) are different facts with different audiences, and the DSL must not let one stand in for the other.

**[D2]** Dick, *Ubik* (#1693)
> "The substance created to reverse the regressive change process has itself regressed."
Source: #1693
Rationale: Supports typing lifetimes explicitly. The thing that is meant to preserve a fact can itself decay, so a Shift fact whose carrier is an Issue-rung window (as `risk` is) is a defect the checker should find. It also names the empty "short and published" cell: a public page that decays.

**[D3]** Dick, *Do Androids Dream of Electric Sheep?* (#1631)
> "Kipple is useless objects, like junk mail or match folders after you use the last match or gum wrappers or yesterday’s homeopape. When nobody’s around, kipple reproduces itself."
Source: #1631
Rationale: Supports the claim that Layer 0 is the state-poorest opening: junk mail is the paradigm low-stakes accumulation. It also justifies the Layer 0 rule that no published or sealed fact may appear before the briefing.

**[D4]** Dick, *Now Wait For Last Year* (#1635)
> "Humans have always striven to retain the past, to keep it convincing; there’s nothing wicked in that. Without it we have no continuity; we have only the moment."
Source: #1635
Rationale: Supports the Standing rung: without a fact that outlives the handover the game has only the moment, which is the persistence question of open decision 3. It argues that Shift and Standing must stay distinct while that decision is open.

**[D5]** Dick, *The Minority Report* in *Minority Report, and Other Stories* (#1930)
> "Why should they? They've got that minority report that says I've changed my mind." "Then the minority report is incorrect?" "No," Anderton said, "it's absolutely correct. But I'm going to…"
Source: #1930
Rationale: A correct record that the system sets aside is a sealed fact whose value is never the point; what matters is who holds it and when it is read. It supports recording only custody (`Seal`) and never the value, and the rule that guards cannot read sealed facets.

**[G1]** Adams, *Fundamentals of Game Design* (#1802)
> "Your game needs to keep settings or preferences about the way the player appears and likes to play, as well as information that’s actually relevant to the game state: the player’s position, score, possessions, and so on."
Source: #1802
Rationale: A game-design source for the first cut of the ladder: some state is about the player's setup and some is the game's. It supports separating `UiState` (Gesture, terminal-local) from the store signals, and the rule that a Gesture is never read by a guard.

**[G2]** Adams, *Fundamentals of Game Design* (#1802)
> "In a turn-based game of perfect information (one that contains no element of chance or hidden information), players may use pure strategy to choose their moves by analyzing possible future states of the game."
Source: #1802
Rationale: Hidden information and chance are what stop the player from solving the game. This supports giving the `sealed` audience its own case and refusing to let any guard read it: a sealed truth that guards could see would turn LIVE into a game of perfect information.

**[G3]** Bogost, *Unit Operations* (#1778)
> "The game boasted numerous technical innovations, including the first on-cartridge read/writable memory, which allowed players to save a game on the cart"
Source: #1778
Rationale: Persistence is a design feature with its own cost, not a default. It supports making Standing a separate rung that exists only if persistence is adopted, with `snapshot()` and `restore()` as its only carriers.

## 12. What I read and what I did not verify

**Read:** `docs/design/narrative-structure.md`; `src/game/structure/types.ts`, `live.ts`, `layer0.ts`, `conformance.ts` (head and the loop-and-grow rule), `capabilities.ts` (head and `riskActive`), `briefing.ts` (stage `SHAPES`); `src/game/types.ts`; `src/game/store.ts` (`Game` interface, `risk`, `structureState`, `log`, `fileCorrection`, `resolveIssue`); `src/game/prediction.ts`; `src/game/resolution.ts` (`resolveCase`); `src/ui/state.ts`; the first-draft report's ladder summary; greps for `.truth`, `.roll`, `localStorage`, guard reads.

**Not read or not verified:**

- `src/game/navigation.ts`, `src/game/services.ts`, `src/ui/layout.ts`, `pages.ts`, `src/i18n/schema.ts`, `check.ts`, `lefthook.yml` and `registry.ts` beyond its export list. Nothing here depends on them, but I cannot vouch for their contents.
- `docs/design/minority-report-loop.md` (cited by `prediction.ts`).
- Whether BRIEFING stages can book a world action (bears on Standing).
- Whether `subscriberName` is ever reset by the handoff (I saw it assigned in `enterSweepstakes` and not in the handoff batch).
- Whether `resolveIssue()` resets `history`; I read `pushPage` calls, not the helper.
- The DSL sketch has not been compiled or run.
- Quotes were taken from `calibredb fts_search` snippets (restricted to the listed ids) and copied without alteration, except that the snippet's match markers were removed. The Alexander and Dick quotes were not re-run through `verify_citations.py`; the parent should do that. Calibre intermittently reported the library as locked while other workers ran, and I retried until it answered.
