# RFC-005: The apparatus ladder (scale by where a thing lives inside the fiction)

Author: independent agent for ladder 5
Status: Draft
Date: 2026-11-30
Repo read: ~/code/minitel-rpg (read-only; nothing in it was edited, staged or committed)

## 1. Summary

This RFC proposes that the spine of the 3615 PRECOG pattern language is the apparatus: the stack of things that stand between the player's fingers and the facts of the fictional city. It has five rungs, ordered by mediation depth, the number of mediations between the glass and the thing:

1. Terminal: the Minitel and its resident Home Terminal. It works with the line dead.
2. Network: Teletel, the wire. Addressing, tariff, the Kiosque directory.
3. Service: a dialled host with its own pages (3615 PRECOG, ANNU, TAXI, FLEURS, STAGE).
4. Institution: the body that stands behind a host and keeps its records. The Bureau is the one the game dwells on; the taxi firm and the florist are the others.
5. World: what is the case regardless of who claims it. Case truth, and what a world action does.

A pattern is a typed value that carries its rung in its type, the data that rung requires, and its own check. Each effect a pattern declares names the institution it goes through and the rung it reaches. The conformance checker verifies that no effect skips a rung. That one rule carries most of the ladder's weight. It is what makes CORRECTION (amend the Bureau's record) different from INTERVENTION (act on the world), and what makes a florist's delivery a route around the Bureau instead of a feature of it.

I advocate for this ladder, and I say now what it is not. It is not Alexander's containment, and it is the weakest of the six ladders at being machine-checked from existing code. Where it earns its place is as the vocabulary for where new content goes, and as the only ladder in which the game's central tension (the record versus the truth) is a boundary and not a coincidence.

## 2. Motivation

The question this ladder answers: where in the world of the game does this exist, and what must the player pass through to touch it?

What the DSL gains from it:

- A place for new content that does not require reading the code. A new service is a Service-rung pattern with a declared Institution. A new verb would sit at the Terminal rung, which is closed (eight keys, `MinitelKey` in `src/game/types.ts`), so the ladder tells an author "this is not a new verb" before they write one.
- A statement of the Bureau-bypass design. `docs/design/userspace-services.md` makes "Bureau access-log trace: None" a column of its service table. Today that is a prose table. On this ladder it is a checkable property: the effect's `via` institution is not the Bureau.
- Flaubert's principle in structure: the ladder carries topology only. A rung says where a thing lives, never what it says. Nothing in the rung tags, tests or checks reads text.

## 3. The ladder

Scale runs largest to smallest in Alexander's manner, here meaning most mediated to least. Depth is the number of mediations from the glass.

| # | Rung | Definition | Boundary test (against the rung below) | In the code today | Patterns that live here |
|---|------|------------|----------------------------------------|-------------------|-------------------------|
| 5 | World | Facts that hold whether or not anyone claims them or dials anything. | "Is this a claim someone makes about the world, or the world's own answer?" World is the answer. | `CaseTruth` and `PrecogCase.truth` (`src/game/types.ts`); `WorldEffect` (`LOOKUP`, `WITNESS`, `RELOCATE`, `ALIBI`) and `WorldAction`; `CaseResolution.truth`, which `resolveIssue` compares to the Bureau's status. | the hidden-truth pattern; the world-effect pattern |
| 4 | Institution | A body that keeps records and answers for a host. | "If the host were re-skinned (new pages, same records), would the thing survive?" If yes, it is the institution's. | Today only as `ServiceSpec.kind` (`'BUREAU' \| 'DIRECTORY' \| 'WORLD_ACTION'`, `src/game/services.ts`). Bureau state in the store: `cases`, `accessLog`, `corrections`, `annulments`, `interventions`, `risk`; `resolveIssue` and `UNITS_PER_ISSUE = 30` (`src/game/store.ts`, line 81); the desk handoff (`BRIEFING`). | posted prediction; amendment; access log; the issue as the Bureau's publishing cadence |
| 3 | Service | A dialled host with its own pages, reached by a dial code. | "If a different host answered this code, would the thing change?" Pages change, so they are Service; prefix and tariff would not. | `ServiceSpec.pageId`; the `LIVE` and `BRIEFING` structures (`src/game/structure/live.ts`, `briefing.ts`); the `SERVICE_*` pages; the `3615 PRECOG` channel label. | spoke-and-hub, loop-and-grow, floating module, as shapes of a host's own graph |
| 2 | Network | The wire: addressing, tariff, billing by the minute, the directory of dialable codes. | "Does it route or bill, as opposed to answering?" | `ServiceSpec.prefix`, `.code`, `.cost`, `.tollFree`; `resolveDialCode`; `dialService` (`store.ts`, line 724); `units`; `SWEEPSTAKES_CREDIT`; the `KIOSQUE` page and `status.channel.kiosque`. | metered line; directory of services |
| 1 | Terminal | The Minitel and the software resident on it. Works with the line dead. | "Would it still work if the line were dead (no code dialled, no minutes)?" | `MinitelKey` (`types.ts`, line 199); `src/ui/layout.ts` (40 by 25); `src/ui/display.ts` (baud, a setting "of the terminal, not state of the game"); the Home Terminal: `INBOX_CHECK`, `LAYER0` (`structure/layer0.ts`), `status.channel.home`. | fixed verb set; resident inbox; slot and row budget |

How many levels does the code really distinguish? I read `channelForScreen()` in `src/ui/status.ts` (lines 52 to 58), the commit history (`0f41fde` "Decouple generic civic OS chrome from 3615 PRECOG service", `6c4340d` the shared `<Dialer />` on "Home Terminal and 3615 Kiosque", `adff985` "Redesign Layer 0 as 0-min Kiosque line", `65c2a47` the Kiosque userspace services), and `services.ts`. The code distinguishes three channels by name: the Home Terminal (the civic OS), the Kiosque, and the individual services, with PRECOG as the default label. It gives the Network an identity in `ServiceSpec` and nowhere else. It has no Institution type and no World type, only the tags and facets listed above. So three of the five rungs have a code identity and two are implicit. That is the honest state. This RFC proposes to make the two implicit rungs explicit, not to claim that they are already there.

One structural finding. `LIVE` registers the Kiosque and the four userspace services as nodes of one graph (`regions` in `live.ts`: `spoke('kiosque')` holds `KIOSQUE`, `SERVICE_ANNU`, `SERVICE_TAXI`, `SERVICE_FLEURS`, `SERVICE_STAGE`). In the fiction those are different hosts, run by different institutions, across a hang-up. The graph flattens a Network boundary into a region. That is fine for navigation. The ladder would make the flattening visible and require the crossing edge to be declared.

## 4. Why this many rungs

Five. Each boundary has a test, and each test is a question a person could answer from a design note without opening the code.

Why not one rung fewer, at each boundary:

- Merge World and Institution, and you lose the distinction the whole game is about. `CORRECTION` edits the Bureau's prediction record and leaves the case truth alone; `INTERVENTION` and the world-action services act on the case. If both are one rung there is no way to say which a verb is. The first-draft ladder had "The Bureau" at the top with case truth inside it. That is the thing I am correcting.
- Merge Institution and Service, and the access log has no home. The access log is the Bureau's record of who looked, and it survives a re-skin of the service. Page history (`history` in the store) does not. The code already treats them differently.
- Merge Network and Service, and the tariff blurs into the page. The code almost does this: `ServiceSpec` is a flat record with both `cost` and `pageId`. I keep them apart because the tariff is what makes Layer 0 the economic opening (the 0-minute line) and because `tollFree` is a network fact that a page should not need to know.
- Merge Terminal and Network, and Layer 0 has no place. Layer 0 is mundane because it works without a line. The Home Terminal's inbox is a Terminal-rung thing; dialling out of it is the first Network-rung act.

Why not one rung more:

- Split Terminal into hardware and resident software (Minitel versus Home Terminal). I considered it. The test would be "could the manufacturer have shipped it with no software?" Nothing in the code needs the distinction, and nothing in a conformance rule would read it. I leave it unsplit and flag it in section 10.
- Split Network into the line (baud, minutes) and the directory (Kiosque). Baud is a setting of the terminal, and the minutes are the network's tariff, so the line has no state of its own. This is why the first draft's rung "The line" is gone: it dissolved into Terminal (baud) and Network (minutes). The Kiosque is likewise not a rung: it is the Network's directory, a thing the network lists.
- Split World into case truth and world effects. Truth and effect are two views of the same rung: one is what is so, the other is what changes it. Both are reached only through an institution.

## 5. Relations

The relation between neighbouring rungs is mediation. A pattern at rung k is reached through rung k-1 and is about rung k+1. Alexander's own statement of the relation is a pattern completing a larger one, and mediation is the apparatus version of it.

- Completes: a pattern at rung k completes patterns at rung k+1. The posted-prediction pattern (Institution) is completed by the dossier page (Service) that displays it. The dossier page is completed by the fixed verb set (Terminal) that operates it.
- Lives inside: a pattern lives inside the host above it. `SERVICE_TAXI` lives inside the TAXI host, which lives inside the taxi firm's institution.
- Context: a pattern's context is the pattern at rung k+1 that makes it make sense.

The completeness rule: every pattern at rung k declares a context at rung k+1 unless k is the top, and every pattern above the Terminal is completed by at least one pattern below it. The first half is a hard invariant (no pattern floats). The second is advisory (see section 7).

The mediation rule, the main structural check. An effect declares two rungs. The `via` rung is the institution it goes through; the `reaches` rung is what it changes. The rule is `depth(via) <= depth(home) + 1` and `depth(reaches) <= depth(via) + 1`. Home is the rung where the pattern's node lives. An effect that skips a rung is a violation. Worked consequence: `submitWorldAction` on `SERVICE_TAXI` has home Service (3), via the taxi firm (4), reaches World (5). That is legal and it does not pass through the Bureau, which is exactly the "no Bureau trace" property the design document wants. `fileCorrection` on the `CORRECTION` page has home Service, via the Bureau, reaches Institution state (the record). It may not reach World.

## 6. DSL sketch

TypeScript. The scale is an ordered, typed value, and patterns are constructed with it.

```ts
// src/game/structure/apparatus.ts  (sketch; not in the repo)
import type { MinitelKey } from '../types.js';
import type { ServiceSpec } from '../services.js';
import type { StructureSpec, StoreActionId } from './types.js';
import type { Violation } from './conformance.js';

/** The scale: an ordered, typed value. depth is the mediation depth. */
export const SCALE = {
  TERMINAL:    { name: 'TERMINAL',    depth: 1 },
  NETWORK:     { name: 'NETWORK',     depth: 2 },
  SERVICE:     { name: 'SERVICE',     depth: 3 },
  INSTITUTION: { name: 'INSTITUTION', depth: 4 },
  WORLD:       { name: 'WORLD',       depth: 5 },
} as const;
export type RungName = keyof typeof SCALE;
export type Rung<R extends RungName = RungName> = (typeof SCALE)[R];

/** A body behind a host. A value, not a tag: it is built from the data it needs. */
export interface Institution { id: string; keepsAccessLog: boolean }
export const institution = (id: string, o: { keepsAccessLog: boolean }): Institution =>
  ({ id, ...o });
export const BUREAU = institution('BUREAU', { keepsAccessLog: true });
export const TAXI_FIRM = institution('TAXI', { keepsAccessLog: false });

/** What an effect does: through whom, and what it reaches. */
export interface Reach {
  action: StoreActionId;          // the name already checked against Game
  via: Institution;
  reaches: Rung;
}

/** A pattern: rung in the type, context, effects, and its own check. */
export interface Pattern<R extends RungName> {
  readonly id: string;
  readonly rung: Rung<R>;
  readonly context: readonly Pattern<RungName>[];   // patterns at a higher rung
  readonly reaches: readonly Reach[];
  check(spec: StructureSpec): Violation[];
}

/** Terminal: the fixed verb set. Takes the keys it closes over; checks no edge uses another. */
export function fixedVerbSet(keys: readonly MinitelKey[]): Pattern<'TERMINAL'> { /* ... */ }

/** Network: a metered line. Takes the ServiceSpec fields that are network facts. */
export function meteredLine(s: Pick<ServiceSpec, 'prefix' | 'code' | 'cost' | 'tollFree'>): Pattern<'NETWORK'> { /* ... */ }

/** Service: a dialled host. Takes its spec, its institution and its structure. */
export function dialedHost(
  s: ServiceSpec, by: Institution, graph: StructureSpec,
): Pattern<'SERVICE'> { /* ... */ }

/** Institution: a posted record. Declares what facet it owns. */
export function postedRecord(o: { by: Institution; facet: 'cases' | 'accessLog' | 'corrections' }):
  Pattern<'INSTITUTION'> { /* ... */ }

/** An amendment: edits the record, never the world. Carries its own check. */
export function amendment(o: {
  verb: MinitelKey; page: string; action: 'fileCorrection' | 'annul';
  cost: number; by: Institution; record: Pattern<'INSTITUTION'>; host: Pattern<'SERVICE'>;
}): Pattern<'SERVICE'> {
  return {
    id: `amendment:${o.page}`,
    rung: SCALE.SERVICE,
    context: [o.record, o.host],
    reaches: [{ action: o.action, via: o.by, reaches: SCALE.INSTITUTION }],
    check: (spec) => /* edge from node o.page has effect.action === o.action and effect.cost === o.cost,
                        and no edge from o.page carries a reach to WORLD */ [],
  };
}
```

The worked example: the CORRECTION action.

```ts
const PRECOG_HOST = dialedHost(SERVICE_BY_ID.PRECOG, BUREAU, LIVE);
const BUREAU_RECORD = postedRecord({ by: BUREAU, facet: 'corrections' });

export const CORRECTION_ACTION = amendment({
  verb: 'CORRECTION', page: 'CORRECTION', action: 'fileCorrection',
  cost: 6,                         // COSTS.CORRECTION, store.ts line 68
  by: BUREAU, record: BUREAU_RECORD, host: PRECOG_HOST,
});
```

The constructor takes only what an amendment needs: the verb, the page, the store action, the cost, the institution, and the two patterns it completes. It cannot be built without a record to amend and a host to be reached through. Its check is attached to the value, not looked up from a table by a string tag. This is the answer to the `PatternKind` criticism: the existing `PatternKind` union stays what it is (the shape vocabulary of a graph) and is not extended. The apparatus patterns are a second family of values, built by constructors.

Compare with how the same action reads on the ladder's rungs. The `CORRECTION` key is Terminal. The page is Service. The access it logs and the amendment it files are Institution. Case truth is World, and the action does not reach it.

What I searched before proposing to build this. In the repo: `src/game/structure/types.ts` (`StateFacet`, `STORE_ACTION_IDS`, `guard()`, `onKey()`, the spec shape), `conformance.ts` (`Violation`, `checkStructure`), `services.ts` (`ServiceSpec`), and `regions.ts`. I reuse all of them: `Reach.action` is a `StoreActionId`, the checks emit `Violation`, and the new checks register in `checkStructure`. In `package.json`: `@preact/signals-core`, `preact`, `@formatjs/intl`, `tinykeys` and `videotex-ui` do nothing here, and I found no schema or typed-registry dependency. I did not search npm for a modelling library, so that is not claimed. I propose building only the rung and reach layer, which none of the above provide.

## 7. Checks

Hard invariants (a violation fails `structure-conformance`):

1. Rung declared: every pattern is built by a constructor that fixes its rung. This is a type-level guarantee, not a runtime check.
2. No skipped rung: for every `Reach`, `depth(via) <= depth(home) + 1` and `depth(reaches) <= depth(via) + 1`.
3. Context is above: every context pattern of a pattern at rung k is at rung k+1 or higher.
4. Opening is Terminal: the entry node of `LAYER0` has home rung Terminal. This encodes Gavin's decision that Layer 0 stays the default opening, and the check names the structure if someone puts a case in front of it.
5. Amendments do not reach the world: no edge out of an `amendment` node carries a `reaches` of World.
6. Tariff lives on the network: the cost an edge declares equals `meteredLine`'s cost for that host. Today the same number sits in `ServiceSpec.cost` and `COSTS` in `store.ts`.

Advisory (reported, not failing):

7. Region homogeneity: a region whose nodes have different home rungs must cross at a declared dial or hang-up edge. `spoke('kiosque')` is the existing case.
8. Completion from below: every pattern above Terminal is completed by at least one pattern below it. Advisory because an institution may legitimately exist before any page shows it.
9. Facet reach: a guard at a node of home rung H should not read a facet owned by a rung above H+1. A page guard reading `risk` directly would be reported.

The checks fit the existing hook. `lefthook.yml` already has a `structure-conformance` job on `src/game/structure/**`; this adds rules to that suite and no new job. Per Gavin's principle, none of the checks reads a TextRef or any content.

## 8. Worked examples on the live game

Example 1: the LIVE hub, with the Kiosque spoke. `LIVE.hub` is `SOMMAIRE`. The `KIOSQUE` node and the four `SERVICE_*` pages are one spoke. On this ladder:

- `SOMMAIRE`, `BULLETIN`, `CASE`, `LOG`, `MAILBOX` and `RESOLUTION` have home Service, hosted by `dialedHost(PRECOG, BUREAU, LIVE)`.
- `KIOSQUE` has home Network: it is the directory of dialable codes, shown as a page.
- `SERVICE_TAXI` has home Service, hosted by a different `dialedHost`, with `TAXI_FIRM` as its institution, and an effect via `TAXI_FIRM` reaching World (`submitWorldAction`, the `RELOCATE_OR_ALIBI` spec).
- The edge `SOMMAIRE` to `KIOSQUE` is `onChoice('KIOSQUE')`, the hang-up. Check 7 requires that edge to be declared as a crossing, and today it is: the choice has its own edge.
- Check 2 passes for every edge. The interesting result is the negative one: a (hypothetical) `SERVICE_FLEURS` that also wrote the access log would fail, because its `via` is the florist and the access log is owned by an institution with `keepsAccessLog: true`.

Example 2: Layer 0, the Home Terminal. `LAYER0` is `spoke-and-hub` with `SOMMAIRE` as the Home Terminal index, and the inbox, guide and dialled services as spokes. On this ladder the inbox, `ANNULATION` as "delete a flyer", the sweepstakes form and the guide are all Terminal rung, and check 4 holds. The dial edges leaving Layer 0 are Network crossings, and `connectPrecog` / `dialService` with `setMode({ kind: 'BRIEFING', stage: 1 })` is the hand across to a Service whose institution is the Bureau.

A finding here. `ANNULATION` has Terminal reach in Layer 0 (a junk flyer deleted) and Institution reach in LIVE (the player's own case annulled). `capabilities.snapshot.ts` and the design doc already note this: "annulation is the one that cannot be a node test". On the apparatus ladder it is not an exception. It is one key with two declared `Reach` values, in two structures, and the ladder states the difference plainly: same verb, different rung reached.

Example 3: Layer 0's junk-mail flyer and the Kiosque. The design document foreshadows `3615 FLEURS` or `3615 TAXI` as a junk flyer in Layer 0. On this ladder, that flyer is a Terminal-rung inbox item whose content points at a Network address. This is Dick's Ubik ad structure: consumer noise on the same network, a world-level service advertised by the surface. A rule could say "a Terminal flyer that foreshadows a service must name a code in `SERVICES`." I list it in section 10 as an unproven idea.

## 9. Alternatives and relation to the other five ladders

- Containment (ladder 1) is Alexander's own ladder and the one the structure layer already half-implements. The apparatus is not containment. The network does not contain the Bureau; the Bureau stands behind a host that the network addresses. If an author wants "what does this live inside" answered by graph nesting (structure, region, node), containment is the right answer and mine is not. The two do not conflict: they annotate different things.
- The clock (ladder 2) is orthogonal. The 30-minute issue is a cadence of one institution, the Bureau. The clock says when; the apparatus says who. A pattern could carry both a rung and a cadence.
- The layer cake (ladder 3) sorts code by what may import what. The apparatus rungs map badly onto it: the store implements Terminal, Network, Service, Institution and World state in one `createGame()`. That is a feature for the apparatus, whose rungs are fictional, and a defect for anyone who wants it to partition the codebase.
- State lifetime (ladder 4) overlaps in the facets: `cases`, `accessLog` and `risk` are Institution state and last across a loop. But a facet's lifetime does not tell you its owner. The two could cross-reference: `LOOP_CARRIED_FACETS` in `structure/types.ts` could be annotated with a rung.
- Enforcement (ladder 6) is the ladder with the clearest checking story. The apparatus has a thinner one. The enforcement ladder wins on that, and I do not contest it.

My claim is not that the apparatus should be the only spine. It is that it is the best spine for authoring: for deciding where new content goes, and for stating the Bureau-bypass design. If the committee picks another spine, the `home` and `reaches` fields of section 6 are small enough to add as annotations to it.

## 10. Weaknesses and open questions

- Two of five rungs do not exist in code. There is no `Institution` type and no World type. Adopting the ladder means adding `institution()` and tagging every service with one, and the `ServiceSpec.kind` union (`BUREAU | DIRECTORY | WORLD_ACTION`) is stringly typed and would have to be replaced by an institution value. That is the primitive-obsession case the brief criticises, and I would fix it, but it is real work.
- The checks depend on declared annotations. `home` and `reaches` are authored, not inferred, so the checker verifies consistency of the declarations, not that `fileCorrection` truly leaves `truth` alone. That second claim needs a behavioural test on the store (after `fileCorrection`, `PrecogCase.truth` is unchanged). I have not written or run it.
- Much of the ladder is vocabulary. Pages, nodes and guards have no apparatus rung in the existing specs, so the first work is tagging, and a tag is only as good as the author's care. A sceptic could fairly say this ladder is the author's vocabulary dressed up as structure.
- Bureau and Service blur. The code has one host for the Bureau, so Institution and Service coincide for PRECOG. The boundary test only bites for the userspace services, where the host and institution differ. If the game never adds a second Bureau-like institution, rung 4 may be thin.
- Mediation depth is not Alexander's scale. Alexander's ladder is by size and containment; mine is by reach through mediation. I use the intimacy gradient as warrant (citation A3), but a purist can say this is a gradient and not a scale.
- The World rung has little to check. World is hidden by design. Nothing in the structure layer should model it (Flaubert's principle), so checks at that rung are mostly reach-compatibility, not content.
- Terminal versus Home Terminal may want to split, and Layer 0's own commit title ("0-min Kiosque line") shows the code's author sometimes treats the Home Terminal as being on a line of zero credit, which would put it on the Network rung. The test "does it work with the line dead" gives Terminal, but the vocabulary in the repo is not uniform.
- `SOMMAIRE` is the same `PageId` in Layer 0 and in LIVE. Rung cannot be a property of the page id. It must be a property of the node in a given structure, which means mode-keyed tagging.
- Open question: should the Bureau's own `BRIEFING` desk handoff (Vallois) be a Service-rung structure or an Institution-rung pattern? I treated it as Service, because it has pages.

## 11. Citations

**[A1]** Alexander, *A Pattern Language* (#318)
> "Make a transition space between the street and the front door. Bring the path which connects street and entrance through this transition space, and mark it with a change of light, a change of sound, a change of direction"
Source: #318
Rationale: The dial from the Home Terminal to a service is a transition space, and the pattern says it should be marked by changes. In the DSL this is the declared crossing edge of check 7: a region may cross a rung only through an edge that is named as a crossing, and the Layer 0 to PRECOG handoff is the one that matters.

**[A2]** Alexander, *A Pattern Language* (#318)
> "each pattern has an introductory paragraph, which sets the context for the pattern, by explaining how it helps to complete certain larger patterns."
Source: #318
Rationale: This is the source of the completes relation and of the hard invariant in section 5: every pattern names a context at a higher rung. The `context` field of `Pattern<R>` carries it.

**[A3]** Alexander, *A Pattern Language* (#318)
> "We know from INTIMACY GRADIENT (127) that a building has a natural sequence of spaces"
Source: #318
Rationale: The ladder is an intimacy gradient from the glass outward: the Terminal is the most intimate and the World the most mediated. I cite this as warrant for ordering by mediation instead of size, and I flag in section 10 that it is a warrant and not a proof.

**[D1]** Dick, *Ubik* (#1693)
> "Has perspiration odor taken you out of the swim? Ten-day Ubik deodorant spray or Ubik roll-on ends worry of offending, brings you back where the happening is. Safe when used as directed in a conscientious program of body hygiene."
Source: #1693
Rationale: The Ubik advertisement is consumer noise carried on the same apparatus as the plot. It supports keeping Layer 0's junk mail a Terminal-rung inbox item that points at Network addresses, and the optional foreshadowing rule in section 8.

**[D2]** Dick, *The Minority Report* (#1930)
> "That created the illusion of a majority report. Actually, that's all it was -- an illusion."
Source: #1930
Rationale: Anderton's institution produces a record (the majority report) that is not the same thing as what happens. This is the Institution/World boundary test: the posted prediction is a claim, the truth is the world's answer, and `CORRECTION` edits only the first.

**[D3]** Dick, *The Three Stigmata of Palmer Eldritch* (#1691)
> "Layouts, the great pale synthetic-cement building from which Perky Pat and all the units of her miniature world originated. The doll, he reflected, which had conquered man as man at the same time had conquered the planets of the Sol system."
Source: #1691
Rationale: Perky Pat's world is manufactured by an institution (P. P. Layouts) and consumed through an apparatus. It supports the Institution rung as distinct from World: the body that issues a world is not the world, which is why a service's `via` institution is a separate value from the rung it reaches.

**[D4]** Dick, *Do Androids Dream of Electric Sheep?* (#1631)
> "Wilbur Mercer is not human, does not in fact exist."
Source: #1631
Rationale: Mercerism is an apparatus (the empathy box) whose shared world is a produced fact. It supports separating what a host presents from what is so, so a Service-rung page may carry something that has no World-rung referent, and the mediation rule says only that effects must not skip rungs, not that every page reaches the world.

**[G1]** Adams, *Fundamentals of Game Design* (#1802)
> "Because the user interface lies between the player and the core mechanics, it is sometimes referred to as the presentation layer."
Source: #1802
Rationale: This is the game-design counterpart of the bottom rungs: a layer that lies between the player and the mechanics. The Terminal and Network rungs are the presentation layer in the fiction, and I keep them as rungs because the fiction treats them as places, not as code layers.

**[G2]** Adams, *Fundamentals of Game Design* (#1802)
> "Games entertain through gameplay, but many also entertain by taking the player away to an imaginary place—a game world."
Source: #1802
Rationale: The World rung is the game world, and the ladder's job is to say what it takes to reach it. The rung stays almost empty of structure, in keeping with the principle that structure does not carry narrative.

**[G3]** Bogost, *Unit Operations* (#1778)
> "The arena, the card table, the magic circle . . . all are in form and function playgrounds, i.e. forbidden spots, isolated, hedged round, hallowed, within which special rules obtain. All are temporary worlds within the ordinary world"
Source: #1778
Rationale: Bogost quotes Huizinga here. The Terminal rung is the magic circle's edge: the point from which the player's own Minitel keys become the whole verb set. It supports the fixed-verb-set pattern and the opening-is-Terminal check.

Counts: Alexander 3, Dick 4, game design 3.

## 12. What I read and what I did not verify

Read: `docs/design/narrative-structure.md`, `docs/design/userspace-services.md`, `docs/design/tutorial.md` (first 60 lines), `src/game/structure/types.ts`, `registry.ts`, and the heads of `layer0.ts` and `live.ts` (nodes, regions, checks), `conformance.ts` (exports and rule names, not every rule body), `src/game/services.ts`, `src/game/types.ts` (the types cited), `src/game/store.ts` (the line ranges 705 to 779, plus a grep of the others), `src/ui/status.ts` (lines 44 to 63), `src/ui/chrome.ts` (head), `lefthook.yml`, `package.json`, the first-draft report, and a git log grep of commit subjects.

Not verified:

- I did not read `briefing.ts`, `capabilities.ts`, `navigation.ts`, `src/i18n/schema.ts` or `check.ts`, `pages.ts` or the body of `layout.ts` in full. Claims about them rest on the design documents and on grep hits.
- The DSL sketch is not compiled. The `/* ... */` bodies are unwritten, and the types are plausible but not type-checked against the repo.
- `COSTS.CORRECTION = 6` and `UNITS_PER_ISSUE = 30` were taken from grep output at the lines cited.
- I could not run `calibredb list`, because other workers held the library lock. I therefore did not look for other game-design books (Rules of Play, A Theory of Fun, Half-Real and so on) or for other Alexander books, and used only ids 318, 1802 and 1778 among the known ones. The Dick passages came from `fts_search` snippets; all ten quotes are copied from snippet output, but I did not machine-re-verify them after pasting, so apostrophe and dash characters are the likeliest place for a mismatch (D2 and G3 in particular).
- The commit `adff985` message body could not be read (git show was blocked); only its subject line was seen.
- I did not write or run the behavioural test that `fileCorrection` leaves `truth` unchanged.
