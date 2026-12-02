/**
 * Narrative structure, as typed data.
 *
 * Vocabulary and intent: `docs/design/narrative-structure.md`, after
 * "Standard patterns in choice-based games" (Heterogenous Tasks, 2015).
 *
 * This layer is **pure data and pure functions**. It imports no UI, no
 * formatter and no store: it describes the shape of the game's movement, it
 * never performs it. Anything the service would *say* stays a {@link TextRef}
 * — a message id plus values — exactly as in `src/game/types.ts`, so a
 * structure cannot freeze a language into itself either.
 *
 * The idiom is the one `src/game/services.ts` already uses: declarative spec
 * objects in a frozen array, plus lookups over it. Adding a structure means
 * adding one entry to {@link STRUCTURES}, not editing parallel switches.
 */
import type { Game } from '../store.js';
import type {
  Capabilities,
  MinitelKey,
  PageRef,
  PrecogCase,
  ServiceMode,
  TextRef,
} from '../types.js';

/**
 * The patterns, as a vocabulary rather than a taxonomy: most structures blend
 * several, and the design doc says so. One-line paraphrases:
 *
 * - `time-cave`           heavy branching, little re-merging, many endings.
 * - `gauntlet`            one anointed thread; side branches end in failure,
 *                         backtracking or a quick rejoin.
 * - `branch-and-bottleneck` branches rejoin at shared events; leans on state.
 * - `quest`               modular clusters of nodes, organised by geography.
 * - `open-map`            quest geography with reversible travel, no direction.
 * - `sorting-hat`         early branching decides which near-linear branch you get.
 * - `floating-modules`    no trunk; encounters open by state or chance.
 * - `loop-and-grow`       a central thread loops; state opens and closes options.
 * - `spoke-and-hub`       the loop-and-grow variant where every spoke returns
 *                         to one hub node.
 */
export type PatternKind =
  | 'time-cave'
  | 'gauntlet'
  | 'branch-and-bottleneck'
  | 'quest'
  | 'open-map'
  | 'sorting-hat'
  | 'floating-modules'
  | 'loop-and-grow'
  | 'spoke-and-hub';

/** Every pattern name, for exhaustiveness tests and for reports. */
export const PATTERN_KINDS = [
  'time-cave',
  'gauntlet',
  'branch-and-bottleneck',
  'quest',
  'open-map',
  'sorting-hat',
  'floating-modules',
  'loop-and-grow',
  'spoke-and-hub',
] as const satisfies readonly PatternKind[];

/** Stable identifier of a node within one structure. */
export type NodeId = string;

/** Stable identifier of a named set of nodes (a spoke, a cluster). */
export type RegionId = string;

/** Stable identifier of a structure. */
export type StructureId = string;

/**
 * What a node *is*, in the terms the running game already has: a page of the
 * service, or an operating mode of the terminal (the whole-game gauntlet has
 * modes for nodes, while a mode's own structure has pages).
 */
export type NodeTarget =
  | { kind: 'page'; page: PageRef }
  | { kind: 'mode'; mode: ServiceMode };

/** Node target for a page of the service. */
/*#__NO_SIDE_EFFECTS__*/
export function atPage(page: PageRef): NodeTarget {
  return { kind: 'page', page };
}

/** Node target for an operating mode of the terminal. */
/*#__NO_SIDE_EFFECTS__*/
export function atMode(mode: ServiceMode): NodeTarget {
  return { kind: 'mode', mode };
}

export interface StructureNode {
  id: NodeId;
  target: NodeTarget;
  /**
   * Optional label for reports and dev tooling. A {@link TextRef}, never a
   * sentence: this layer holds the fact, not the wording.
   */
  label?: TextRef;
}

/**
 * The slices of game state a guard is allowed to say it consults.
 *
 * Declared rather than inferred, because two of the conformance checks in
 * `docs/design/narrative-structure.md` are statements *about* what guards
 * read — "guards read little or no state" for a gauntlet, "at least one guard
 * reads state that earlier loops changed" for loop-and-grow — and a predicate
 * body cannot be introspected. A guard therefore carries its reads alongside
 * its test; {@link guard} keeps the two together.
 */
export type StateFacet =
  | 'mode'
  | 'page'
  | 'units'
  | 'issue'
  | 'capabilities'
  | 'cases'
  | 'selectedCase'
  | 'accessLog'
  | 'mailbox'
  | 'corrections'
  | 'annulments'
  | 'interventions'
  | 'worldActions'
  | 'inboxItems'
  | 'sweepstakes'
  | 'risk'
  | 'lastResolution';

/**
 * Facets that survive one turn of the LIVE loop and accumulate across it —
 * "what grows" in the design doc. A loop-and-grow structure has to have at
 * least one guard reading one of these, or the loop is decorative.
 */
export const LOOP_CARRIED_FACETS = [
  'units',
  'issue',
  'cases',
  'accessLog',
  'mailbox',
  'corrections',
  'annulments',
  'interventions',
  'worldActions',
  'risk',
] as const satisfies readonly StateFacet[];

/**
 * The read model a guard sees: a flat, already-read snapshot of the store's
 * signals. Plain data on purpose — the structure layer must not reach into
 * `@preact/signals-core`, and a guard must be callable from a test with a
 * hand-built object.
 *
 * Every field is optional so a check or a test can supply only the facets its
 * guards declare; a guard reading a facet the caller omitted gets `undefined`
 * and should fall back, not throw.
 */
export interface StructureState {
  mode?: ServiceMode;
  page?: PageRef;
  units?: number;
  issue?: number;
  capabilities?: Partial<Capabilities>;
  cases?: readonly Pick<PrecogCase, 'id' | 'status' | 'isPlayer'>[];
  selectedCaseId?: string | null;
  accessLogCount?: number;
  mailboxCount?: number;
  correctionCount?: number;
  annulmentCount?: number;
  interventionCount?: number;
  worldActionCount?: number;
  inboxItemCount?: number;
  sweepstakesEntered?: boolean;
  risk?: number;
  resolvedIssues?: number;
}

/** A pure predicate over the read model. No side effects, no signals. */
export type GuardPredicate = (state: StructureState) => boolean;

/** A predicate plus the declaration of what it consults. */
export interface Guard {
  /** Facets of {@link StructureState} this predicate reads. */
  reads: readonly StateFacet[];
  test: GuardPredicate;
}

/**
 * Build a guard, binding its declared reads to its predicate.
 *
 * The guards themselves live in `guards.ts`, not here: a predicate body is
 * only ever evaluated by the checkers, and keeping them together is what
 * lets that fact be stated once.
 */
/*#__NO_SIDE_EFFECTS__*/
export function guard(
  reads: readonly StateFacet[],
  test: GuardPredicate,
): Guard {
  return { reads, test };
}

/**
 * What the player does to take the edge: press a Minitel key (the game's whole
 * verb set) or pick a named choice on a form.
 */
export type EdgeTrigger =
  | { kind: 'key'; key: MinitelKey }
  | { kind: 'choice'; choice: string };

/** Trigger for a Minitel key press. */
/*#__NO_SIDE_EFFECTS__*/
export function onKey(key: MinitelKey): EdgeTrigger {
  return { kind: 'key', key };
}

/** Trigger for a named choice (a committed form, a menu item). */
/*#__NO_SIDE_EFFECTS__*/
export function onChoice(choice: string): EdgeTrigger {
  return { kind: 'choice', choice };
}

/**
 * Names of the store actions an edge may say it corresponds to. Checked
 * against `Game` at compile time, so renaming a store action breaks here
 * instead of leaving an edge pointing at nothing.
 *
 * The structure layer never calls these; it only names them. Applying an
 * effect stays the store's job.
 */
export const STORE_ACTION_IDS = [
  'readCase',
  'sendMessage',
  'fileCorrection',
  'annul',
  'requestIntervention',
  'deleteInboxItem',
  'enterSweepstakes',
  'connectPrecog',
  'dialService',
  'lookupDirectory',
  'submitWorldAction',
  'openGuide',
  'resolveIssue',
  'setMode',
] as const satisfies readonly (keyof Game)[];

export type StoreActionId = (typeof STORE_ACTION_IDS)[number];

/** A declarative note of what traversing an edge does. Never applied here. */
export interface EdgeEffect {
  action: StoreActionId;
  /** Minutes the edge is declared to cost, when that is known statically. */
  cost?: number;
}

export interface StructureEdge {
  from: NodeId;
  to: NodeId;
  trigger: EdgeTrigger;
  /** Open when the guard passes; an absent guard is {@link ALWAYS}. */
  guard?: Guard;
  effect?: EdgeEffect;
}

/** A named set of nodes: a spoke of a hub, a cluster of a quest. */
export interface Region {
  id: RegionId;
  nodes: readonly NodeId[];
  label?: TextRef;
}

/**
 * One structure: a graph of nodes and guarded edges, labelled with the pattern
 * it is meant to be. The pattern is a claim; the conformance checks are what
 * make the claim falsifiable.
 */
export interface Structure {
  id: StructureId;
  pattern: PatternKind;
  nodes: readonly StructureNode[];
  edges: readonly StructureEdge[];
  /** Named node sets. Spokes, for a hub pattern; clusters, for a quest. */
  regions?: readonly Region[];
  /** The node every spoke starts and ends at, for hub patterns. */
  hub?: NodeId;
}

/**
 * Per-structure parameters the conformance checks read. Every rule that needs
 * a number or a list takes it from here rather than hard-coding one, so a
 * structure states its own tolerances and a check can quote them when it
 * fails.
 */
export interface StructureChecks {
  /**
   * Nodes where stopping is legal. A node with no open outgoing edge that is
   * not declared here is a dead end, and a dead end is a bug.
   */
  terminals: readonly NodeId[];
  /** gauntlet: the anointed thread, in order. */
  mainThread?: readonly NodeId[];
  /**
   * gauntlet: how many edges a side branch may run before it must terminate,
   * reject, or rejoin the main thread.
   */
  maxBranchDistance?: number;
  /** gauntlet: how many facets one guard may read before it is "state-heavy". */
  maxGuardReads?: number;
  /**
   * floating-modules: how many modules the structure needs before the pattern
   * collapses into a linear system (the source's own warning).
   */
  minModules?: number;
  /** Nodes deliberately exempt from the "every node reachable" rule. */
  unreachableByDesign?: readonly NodeId[];
}

/**
 * A registered structure: the graph, the mode it describes, where it starts,
 * and the parameters its checks read.
 *
 * Flat, like {@link ServiceSpec}, and registered the same way — one entry in
 * {@link STRUCTURES} is the whole of adding a structure.
 */
export interface StructureSpec extends Structure {
  /** The operating mode this structure describes. */
  mode: ServiceMode;
  /**
   * Where the structure starts. Parameterised on purpose: "in medias res"
   * means changing this and nothing else.
   */
  entry: NodeId;
  checks: StructureChecks;
}
