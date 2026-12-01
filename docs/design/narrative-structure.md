# Narrative structure: modelling choice-game patterns literally

Source vocabulary: "Standard patterns in choice-based games" (Heterogenous Tasks, 2015-01-26, https://heterogenoustasks.wordpress.com/2015/01/26/standard-patterns-in-choice-based-games). The one-line definitions below are our paraphrase; the effects text there is worth reading in full.

Status: design. Nothing here is implemented. The patterns are a vocabulary, not discrete categories; most works blend several, and so does this one.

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
- Navigation is pure: `navigate()` in `navigation.ts` turns a key plus context into a `NavOutcome`; the store applies it. Capabilities come from a hand-written table, `capabilitiesForMode(mode)`.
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

## Opening: Layer 0 stays first (decided by Gavin)
First-run boots Layer 0 (`INBOX_CHECK`): a junk-mail inbox on a 0-minute line, a mundane interaction, before any case. This is deliberate and stays the default: Gavin's reason is that the first interaction should be a mundane one for the user. The in-medias-res idea is not dropped, it moves: the break from Layer 0 into the first case (the desk handoff, `BRIEFING` stage 1) is where the game drops the player into the middle of a file. Do not put a case in front of Layer 0.

The entry node of the first structure is still parameterised, but only so tests and development can seed a start (for example a mid-case state, or a `?start=` deep link). It does not change what a new player sees.

As built (`src/game/structure/`): the seed is `layer0({ entry })`, and `withEntry(spec, node)` does the same to any registered structure. Both are pure functions returning a new spec, and both refuse a node the structure does not declare. `LAYER0` — the registered spec, and the one anything reading the registry gets — is `layer0()` with no options, entry `SOMMAIRE`, which is exactly where `createGame()` boots. Nothing in `src/ui/mode.ts` changed, so first-run still opens Layer 0.

## Open decisions
1. ~~Layer 0 first, or in medias res first?~~ Decided: Layer 0 first.
2. Show prediction risk as a coarse signal, or keep it hidden?
3. Game-state persistence across sessions: yes or no?
