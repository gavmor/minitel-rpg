# Narrative structure: modelling choice-game patterns literally

Source vocabulary: "Standard patterns in choice-based games" (Heterogenous Tasks, 2015-01-26, https://heterogenoustasks.wordpress.com/2015/01/26/standard-patterns-in-choice-based-games). The one-line definitions below are our paraphrase; the effects text there is worth reading in full.

Status: implemented in `src/game/structure/`, and read by the store. The patterns are a vocabulary, not discrete categories; most works blend several, and so does this one.

## Why model them at all
Flaubert's advice, applied to the work itself: be orderly and ordinary in the structure so the story can be violent and original. The standard patterns are the orderly part, a known, tested vocabulary for how choices connect. Modelling them literally (typed structures with conformance checks) keeps the plumbing boring and verifiable, which leaves the content free to be strange and transgressive. Corollary for the code: the structure layer carries topology only (nodes, edges, guards, regions). It never carries story. Narrative text and its oddness live in `TextRef` catalogs and case content, where nothing in the structure checks them for taste.

## Vocabulary (`PatternKind`)
- `time-cave`: heavy branching, little re-merging, many endings.
- `gauntlet`: one anointed thread; side branches end in failure, backtracking or quick rejoining. Deadly or friendly.
- `branch-and-bottleneck`: branches rejoin at shared events; leans on state so past choices still matter.
- `quest`: modular clusters of nodes, organised by geography, few endings.
- `open-map`: quest geography with reversible travel; no built-in direction.
- `sorting-hat`: early heavy branching and rejoining decides which near-linear branch you get.
- `floating-modules`: no trunk; encounters become available by state or chance.
- `loop-and-grow`: a central thread loops; state unlocks and closes options each time around. Variant: `spoke-and-hub`.

## What the game is, in those terms
- **Whole-game progression** is a gauntlet of structures: Layer 0 (`INBOX_CHECK`) then the desk handoff (`BRIEFING` stages 1, 2, 3) then `LIVE`.
- **The tutorial (`BRIEFING` 1 to 3)** is a friendly gauntlet: one linear thread, capabilities unlocked stage by stage, `RETRY` as the short prune, `HANDOFF` as the final choice.
- **Layer 0** is a small hub with spokes (inbox items) ending at the sweepstakes.
- **`LIVE`** is loop-and-grow with a spoke-and-hub shape. One issue is one loop. `SOMMAIRE` is the hub; BULLETIN to CASE, LOG, MAILBOX and KIOSQUE to the services are spokes. What grows is the access log, corrections, annulments, interventions, balance and the Bureau's prediction risk.
- **Cases inside an issue** behave like floating modules: new cases are appended per issue, and what you can do with each depends on state (truth, whether it is you, the log) and chance, not on a trunk. Warning from the source: this collapses into a linear system without a lot of content.
- Deliberately not used: time-cave (we want consequences that carry), open-map (the balance clock gives a direction of travel).

## Architecture as it is (read from `main`)
- `src/game` is framework-agnostic. `createGame()` is the store: one object holding `@preact/signals-core` signals for state (units, issue, cases, accessLog, mailbox, inboxItems, corrections, annulments, interventions, worldActions, page, history, selectedCaseId, mode, lastResolution), `computed` values for derivations (capabilities, modeNotice, risk, bulletin, currentCase, currentLog), and imperative action methods (readCase, fileCorrection, resolveIssue, dialService, setMode, press ...) that write the signals.
- Navigation is pure: `navigate()` in `navigation.ts` turns a key plus context into a `NavOutcome`; the store applies it. Capabilities are derived from the active structure by `capabilitiesOf()` in `src/game/structure/capabilities.ts`; the hand-written `capabilitiesForMode(mode)` table it replaced is gone, and `capabilities.snapshot.ts` keeps that table's last output as the parity anchor.
- Text is never stored as sentences: everything the service says is a `TextRef` (message id plus values), so the language switch re-letters history.
- `src/ui` owns UI-only state in `createUiState()` (form fields, the service-row message), built per App instance. Geometry is in `src/ui/layout.ts`. `src/i18n` holds the locale signal and a `computed` intl.
- A declarative registry already exists for Teletel services (`src/game/services.ts`, `ServiceSpec`). That is the idiom to reuse.
- Not used, and not to be added: Redux, Zustand, nanostores or any second state library. The signals objects are the store.
- Persistence: none for game state; only `localStorage` for locale and display speed. Loop-and-grow needs state to survive the loop, so a `snapshot()` and `restore()` over the signal set is an open question.

## Proposal: a declarative structure layer (`src/game/structure/`)
The patterns become typed data with conformance checks, the same way the 40-column rules are a manifest checked at commit.
- `PatternKind` as above.
- `Structure`: `{ id, pattern, nodes, edges, regions?, hub? }` where a node is a `PageRef` or `ServiceMode`, an edge is `{ from, to, key | choice, guard?, effect? }`, a guard is a pure predicate over game state, and a region is a named set of nodes (a spoke).
- One `StructureSpec` per mode (Layer 0, each BRIEFING stage, LIVE), registered like `ServiceSpec`.
- Two new `computed` values in the store: the active structure (from `mode`) and the reachable edges (from `page` and state). `capabilities` is derived from the active structure instead of the hand-written table.
- Conformance checks, per pattern, as tests plus the commit hook:
  - gauntlet: one main thread; every branch terminates, rejects, or rejoins within a stated distance; guards read little or no state.
  - spoke-and-hub: every spoke starts and ends at the hub.
  - loop-and-grow: a cycle returns to the hub, and at least one guard reads state that earlier loops changed.
  - floating-modules: no trunk; every module is reachable only through guards; report how many modules exist, because few modules means collapse.
  - all: every node reachable, no dead ends outside declared terminals.
- The structure layer is pure data and pure functions: no UI imports, no i18n formatter. Narrative text stays as `TextRef`.

### As built: the store reads the structure
The proposal above is implemented. What the wiring actually does, and what it deliberately does not:

- **`game.structure`** is a `computed` over `mode`: the registered spec for the mode the terminal is in. `structureForMode()` is total — `STRUCTURE_BY_MODE` is a `Record<ModeKey, StructureSpec>`, so a mode without a structure is a compile error, not an `undefined` the store has to interpret.
- **`game.reachableEdges`** is a `computed` over the structure, the page and the state: the edges leaving the current page whose guard passes right now. The store flattens its own signals into one `StructureState` snapshot for the guards, because a guard may not touch a signal. Empty when the current page has no node in the active mode's structure — that is the structure saying the page is not part of this mode.
- **It is a reading, not a ruling.** `press()` still asks `navigate()`. The structure describes what `navigate()` does; it does not yet drive it. Making the structure authoritative over navigation is a separate change and a bigger one.
- **`capabilities` is derived, and the table is deleted.** Seven of the ten gates are "does the mode have this page?" — the convention the specs are written in, where a capability constant for a whole mode is expressed by the presence of a node and its edges rather than by a guard. `guideFree` is read off the tariff the edges that open the guide declare. `annulation` is the one that cannot be a node test: Layer 0 has the capability and no `ANNULATION` page, because there the key deletes a junk-mail flyer, so the rule is the one `navigate()` itself applies — the key is a verb here, as opposed to a form cancelling itself. `riskActive` is the pattern: the Bureau rolls against a record that survived the turn, and only a loop carries one.
- **Cost.** Taking the structure layer back out would save about **4.17 kB raw (1.08 kB gzipped)** — measured by actually performing the cut, not estimated, and roughly a sixth of the "~17 kB raw (3 kB gzipped)" this line used to claim. The reason the saving is so small is that the node and edge graphs stay in the bundle whatever happens to `reachableEdges`: `capabilitiesOf()` derives the ten capability booleans from node presence and edge tariffs, and `entryPage()` reads the entry node. So there is no cheaper capabilities-only build to fall back to, and `reachableEdges` is not what puts the graph in the bundle — what the cut actually removes is the guard-evaluation machinery around it. `conformance.ts` costs nothing at all: Rollup tree-shakes it out of the production bundle. See [`decisions/0001-structure-layer-coverage.md`](decisions/0001-structure-layer-coverage.md).

### As built: conformance against the real specs
`conformance.test.ts` runs all thirteen rules against every registered spec, one Vitest case per structure, plus the suite-wide assertion that no registered structure has a violation. All five conform as written: **no exceptions are recorded, and none were needed.** If one is ever needed it belongs here, in this document, named — not in a weakened rule.

### As built: seeding a start mid-case
`createGame({ start })` opens a session in the middle of something. `start.entry` moves the structure's entry node through `seedEntry()`; the store opens on `entryPage()` of the result, so the boot page is now derived from the structure rather than hard-coded. `start.units` opens on a balance already partly spent, `start.accessLog` on a log that already says something happened (seeded entries are built the way `log()` builds them, so they are indistinguishable from entries the player caused), and `start.selectedCaseId` on a dossier. Seeding is strict: an undeclared entry node, an entry that is a mode handover, or a case that is not on the opening bulletin all throw.

The default boot is untouched: no `start` means entry `SOMMAIRE`, the full allowance, an empty log — exactly as before — and `src/ui/mode.ts` still decides first-run on its own.

## Opening: Layer 0 stays first (decided by Gavin)
First-run boots Layer 0 (`INBOX_CHECK`): a junk-mail inbox on a 0-minute line, a mundane interaction, before any case. This is deliberate and stays the default: Gavin's reason is that the first interaction should be a mundane one for the user. The in-medias-res idea is not dropped, it moves: the break from Layer 0 into the first case (the desk handoff, `BRIEFING` stage 1) is where the game drops the player into the middle of a file. Do not put a case in front of Layer 0.

The entry node of the first structure is still parameterised, but only so tests and development can seed a start (for example a mid-case state, or a `?start=` deep link). It does not change what a new player sees.

As built (`src/game/structure/`): the seed is `layer0({ entry })`, and `withEntry(spec, node)` does the same to any registered structure. Both are pure functions returning a new spec, and both refuse a node the structure does not declare. `LAYER0` — the registered spec, and the one anything reading the registry gets — is `layer0()` with no options, entry `SOMMAIRE`, which is exactly where `createGame()` boots. Nothing in `src/ui/mode.ts` changed, so first-run still opens Layer 0.

The store-side half is `createGame({ start })`, described under "As built: seeding a start mid-case" above: the entry node plus the state a mid-case start needs (balance, log, selected dossier). It is reachable only from code today — no URL parameter, no menu — and that is the remaining open question below.

## Open decisions
1. ~~Layer 0 first, or in medias res first?~~ Decided: Layer 0 first.
2. Show prediction risk as a coarse signal, or keep it hidden?
3. Game-state persistence across sessions: yes or no?
4. Should the browser layer be able to seed a start — a `?start=` deep link wired into `src/ui/mode.ts` alongside `?mode=` — or does `createGame({ start })` stay a code-only facility for tests and development? Nothing is exposed today; the seed exists and `src/ui/mode.ts` is untouched.
