/**
 * Hand-built structures for the conformance checks: one that conforms per
 * pattern, and one that breaks each rule on purpose.
 *
 * Why fixtures and not the real specs: a check is only trustworthy if you
 * have watched it fail, and you can only watch it fail on a graph small
 * enough to hold in your head. Every structure here is four to seven nodes,
 * and each violating one differs from its valid sibling in exactly one way,
 * named by the constant. The real specs land in the registry separately and
 * are run through the same {@link checkStructure}.
 *
 * Test-only. Nothing re-exports this module from `index.ts`, so none of it
 * reaches the bundle.
 */
import type { ConformanceInput } from './conformance.js';
import { atMode, atPage, guard, onKey } from './types.js';

// ---------------------------------------------------------------------------
// gauntlet — the tutorial shape: one thread, short prunes off it
// ---------------------------------------------------------------------------

/**
 * BRIEFING 1 -> 2 -> 3 -> HANDOFF, with RETRY as a one-edge backtrack off
 * stage 1 and REJECT as a one-edge failure off stage 2. Both ways a branch is
 * allowed to end, inside the stated distance of 2.
 */
export const validGauntlet: ConformanceInput = {
  entry: 'STAGE_1',
  structure: {
    id: 'fixture-gauntlet',
    pattern: 'gauntlet',
    nodes: [
      { id: 'STAGE_1', target: atMode({ kind: 'BRIEFING', stage: 1 }) },
      { id: 'STAGE_2', target: atMode({ kind: 'BRIEFING', stage: 2 }) },
      { id: 'STAGE_3', target: atMode({ kind: 'BRIEFING', stage: 3 }) },
      { id: 'HANDOFF', target: atMode({ kind: 'LIVE' }) },
      { id: 'RETRY', target: atPage({ id: 'GUIDE' }) },
      { id: 'REJECT', target: atPage({ id: 'INTERVENTION' }) },
    ],
    edges: [
      { from: 'STAGE_1', to: 'STAGE_2', trigger: onKey('ENVOI') },
      { from: 'STAGE_2', to: 'STAGE_3', trigger: onKey('ENVOI') },
      {
        from: 'STAGE_3',
        to: 'HANDOFF',
        trigger: onKey('ENVOI'),
        guard: guard(['capabilities'], (s) => s.capabilities?.kiosque === true),
      },
      { from: 'STAGE_1', to: 'RETRY', trigger: onKey('REPETITION') },
      { from: 'RETRY', to: 'STAGE_1', trigger: onKey('RETOUR') },
      { from: 'STAGE_2', to: 'REJECT', trigger: onKey('ANNULATION') },
    ],
  },
  checks: {
    terminals: ['HANDOFF', 'REJECT'],
    mainThread: ['STAGE_1', 'STAGE_2', 'STAGE_3', 'HANDOFF'],
    maxBranchDistance: 2,
    maxGuardReads: 1,
  },
};

/** No `mainThread` declared at all. */
export const gauntletWithoutMainThread: ConformanceInput = {
  ...validGauntlet,
  structure: { ...validGauntlet.structure, id: 'fixture-gauntlet-no-thread' },
  checks: { ...validGauntlet.checks, mainThread: undefined },
};

/** A thread with a hole in it: no edge joins STAGE_1 to STAGE_3. */
export const gauntletWithBrokenMainThread: ConformanceInput = {
  ...validGauntlet,
  structure: {
    ...validGauntlet.structure,
    id: 'fixture-gauntlet-broken-thread',
  },
  checks: {
    ...validGauntlet.checks,
    mainThread: ['STAGE_1', 'STAGE_3', 'HANDOFF'],
  },
};

/** The thread starts somewhere the structure does not enter. */
export const gauntletNotStartingAtEntry: ConformanceInput = {
  ...validGauntlet,
  structure: { ...validGauntlet.structure, id: 'fixture-gauntlet-late-start' },
  checks: {
    ...validGauntlet.checks,
    mainThread: ['STAGE_2', 'STAGE_3', 'HANDOFF'],
  },
};

/** A three-edge detour before it finds its way back, where two are allowed. */
export const gauntletWithLongBranch: ConformanceInput = {
  entry: 'STAGE_1',
  structure: {
    ...validGauntlet.structure,
    id: 'fixture-gauntlet-long-branch',
    nodes: [
      ...validGauntlet.structure.nodes,
      { id: 'DETOUR_1', target: atPage({ id: 'KIOSQUE' }) },
      { id: 'DETOUR_2', target: atPage({ id: 'SERVICE_ANNU' }) },
      { id: 'DETOUR_3', target: atPage({ id: 'SERVICE_TAXI' }) },
    ],
    edges: [
      ...validGauntlet.structure.edges,
      { from: 'STAGE_1', to: 'DETOUR_1', trigger: onKey('GUIDE') },
      { from: 'DETOUR_1', to: 'DETOUR_2', trigger: onKey('SUITE') },
      { from: 'DETOUR_2', to: 'DETOUR_3', trigger: onKey('SUITE') },
      { from: 'DETOUR_3', to: 'STAGE_3', trigger: onKey('RETOUR') },
    ],
  },
  checks: validGauntlet.checks,
};

/** A branch that neither rejoins nor terminates: it loops among itself. */
export const gauntletWithOrphanedBranch: ConformanceInput = {
  entry: 'STAGE_1',
  structure: {
    ...validGauntlet.structure,
    id: 'fixture-gauntlet-orphan-branch',
    nodes: [
      ...validGauntlet.structure.nodes,
      { id: 'LIMBO_A', target: atPage({ id: 'SERVICE_FLEURS' }) },
      { id: 'LIMBO_B', target: atPage({ id: 'SERVICE_STAGE' }) },
    ],
    edges: [
      ...validGauntlet.structure.edges,
      { from: 'STAGE_2', to: 'LIMBO_A', trigger: onKey('GUIDE') },
      { from: 'LIMBO_A', to: 'LIMBO_B', trigger: onKey('SUITE') },
      { from: 'LIMBO_B', to: 'LIMBO_A', trigger: onKey('RETOUR') },
    ],
  },
  checks: validGauntlet.checks,
};

/** A gauntlet guard that reads three facets where one is allowed. */
export const gauntletWithStatefulGuard: ConformanceInput = {
  entry: 'STAGE_1',
  structure: {
    ...validGauntlet.structure,
    id: 'fixture-gauntlet-stateful-guard',
    edges: validGauntlet.structure.edges.map((e) =>
      e.from === 'STAGE_2' && e.to === 'STAGE_3'
        ? {
            ...e,
            guard: guard(
              ['units', 'risk', 'corrections'],
              (s) => (s.units ?? 0) > 0 && (s.risk ?? 0) < 1,
            ),
          }
        : e,
    ),
  },
  checks: validGauntlet.checks,
};

// ---------------------------------------------------------------------------
// spoke-and-hub — LIVE: SOMMAIRE is the hub, everything comes home
// ---------------------------------------------------------------------------

/** Two spokes, each entered from SOMMAIRE and each returning to it. */
export const validSpokeAndHub: ConformanceInput = {
  entry: 'SOMMAIRE',
  structure: {
    id: 'fixture-hub',
    pattern: 'spoke-and-hub',
    hub: 'SOMMAIRE',
    nodes: [
      { id: 'SOMMAIRE', target: atPage({ id: 'SOMMAIRE' }) },
      { id: 'BULLETIN', target: atPage({ id: 'BULLETIN' }) },
      { id: 'CASE', target: atPage({ id: 'CASE' }) },
      { id: 'MAILBOX', target: atPage({ id: 'MAILBOX' }) },
    ],
    edges: [
      { from: 'SOMMAIRE', to: 'BULLETIN', trigger: onKey('SUITE') },
      { from: 'BULLETIN', to: 'CASE', trigger: onKey('ENVOI') },
      { from: 'CASE', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
      {
        from: 'SOMMAIRE',
        to: 'MAILBOX',
        trigger: onKey('ENVOI'),
        guard: guard(['capabilities'], (s) => s.capabilities?.mailbox === true),
      },
      { from: 'MAILBOX', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
    ],
    regions: [
      { id: 'bulletin-spoke', nodes: ['BULLETIN', 'CASE'] },
      { id: 'mailbox-spoke', nodes: ['MAILBOX'] },
    ],
  },
  checks: { terminals: [] },
};

/** A hub pattern that never says which node the hub is. */
export const hubWithoutHubNode: ConformanceInput = {
  ...validSpokeAndHub,
  structure: {
    ...validSpokeAndHub.structure,
    id: 'fixture-hub-undeclared',
    hub: undefined,
  },
};

/** A hub with no spokes declared: a wheel that is only an axle. */
export const hubWithoutSpokes: ConformanceInput = {
  ...validSpokeAndHub,
  structure: {
    ...validSpokeAndHub.structure,
    id: 'fixture-hub-no-spokes',
    regions: [],
  },
};

/** LOG is a spoke you can only fall into from CASE, never from the hub. */
export const spokeNotStartingAtHub: ConformanceInput = {
  entry: 'SOMMAIRE',
  structure: {
    ...validSpokeAndHub.structure,
    id: 'fixture-hub-sideways-spoke',
    nodes: [
      ...validSpokeAndHub.structure.nodes,
      { id: 'LOG', target: atPage({ id: 'LOG' }) },
    ],
    edges: [
      ...validSpokeAndHub.structure.edges,
      { from: 'CASE', to: 'LOG', trigger: onKey('SUITE') },
      { from: 'LOG', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
    ],
    regions: [
      ...(validSpokeAndHub.structure.regions ?? []),
      { id: 'log-spoke', nodes: ['LOG'] },
    ],
  },
  checks: { terminals: [] },
};

/**
 * KIOSQUE is entered from the hub and never comes back. Declared a terminal
 * so the dead-end rule stays quiet and the spoke rule is the only one left
 * to fire.
 */
export const spokeNotReturningToHub: ConformanceInput = {
  entry: 'SOMMAIRE',
  structure: {
    ...validSpokeAndHub.structure,
    id: 'fixture-hub-one-way-spoke',
    nodes: [
      ...validSpokeAndHub.structure.nodes,
      { id: 'KIOSQUE', target: atPage({ id: 'KIOSQUE' }) },
    ],
    edges: [
      ...validSpokeAndHub.structure.edges,
      { from: 'SOMMAIRE', to: 'KIOSQUE', trigger: onKey('GUIDE') },
    ],
    regions: [
      ...(validSpokeAndHub.structure.regions ?? []),
      { id: 'kiosque-spoke', nodes: ['KIOSQUE'] },
    ],
  },
  checks: { terminals: ['KIOSQUE'] },
};

// ---------------------------------------------------------------------------
// loop-and-grow — one issue is one loop, and the log grows
// ---------------------------------------------------------------------------

/** A cycle through SOMMAIRE, with a guard reading the corrections it leaves. */
export const validLoopAndGrow: ConformanceInput = {
  entry: 'SOMMAIRE',
  structure: {
    id: 'fixture-loop',
    pattern: 'loop-and-grow',
    hub: 'SOMMAIRE',
    nodes: [
      { id: 'SOMMAIRE', target: atPage({ id: 'SOMMAIRE' }) },
      { id: 'CASE', target: atPage({ id: 'CASE' }) },
      { id: 'CORRECTION', target: atPage({ id: 'CORRECTION' }) },
      { id: 'RESOLUTION', target: atPage({ id: 'RESOLUTION' }) },
    ],
    edges: [
      { from: 'SOMMAIRE', to: 'CASE', trigger: onKey('ENVOI') },
      {
        from: 'CASE',
        to: 'CORRECTION',
        trigger: onKey('CORRECTION'),
        effect: { action: 'fileCorrection' },
      },
      { from: 'CORRECTION', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
      {
        from: 'SOMMAIRE',
        to: 'RESOLUTION',
        trigger: onKey('ENVOI'),
        guard: guard(['corrections'], (s) => (s.correctionCount ?? 0) > 0),
        effect: { action: 'resolveIssue' },
      },
      { from: 'RESOLUTION', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
    ],
  },
  checks: { terminals: [] },
};

/** A loop pattern that never says which node the loop closes on. */
export const loopWithoutHub: ConformanceInput = {
  ...validLoopAndGrow,
  structure: {
    ...validLoopAndGrow.structure,
    id: 'fixture-loop-no-hub',
    hub: undefined,
  },
};

/** A corridor claiming to be a loop: nothing leads back to the hub. */
export const loopThatNeverReturns: ConformanceInput = {
  entry: 'SOMMAIRE',
  structure: {
    id: 'fixture-loop-open',
    pattern: 'loop-and-grow',
    hub: 'SOMMAIRE',
    nodes: [
      { id: 'SOMMAIRE', target: atPage({ id: 'SOMMAIRE' }) },
      { id: 'CASE', target: atPage({ id: 'CASE' }) },
      { id: 'RESOLUTION', target: atPage({ id: 'RESOLUTION' }) },
    ],
    edges: [
      { from: 'SOMMAIRE', to: 'CASE', trigger: onKey('ENVOI') },
      {
        from: 'CASE',
        to: 'RESOLUTION',
        trigger: onKey('ENVOI'),
        guard: guard(['corrections'], (s) => (s.correctionCount ?? 0) > 0),
      },
    ],
  },
  checks: { terminals: ['RESOLUTION'] },
};

/**
 * The loop closes, but every guard reads only where you are, never what the
 * last loop left behind, so nothing grows.
 */
export const loopThatNeverGrows: ConformanceInput = {
  entry: 'SOMMAIRE',
  structure: {
    ...validLoopAndGrow.structure,
    id: 'fixture-loop-flat',
    edges: validLoopAndGrow.structure.edges.map((e) =>
      e.guard
        ? { ...e, guard: guard(['page'], (s) => s.page !== undefined) }
        : e,
    ),
  },
  checks: { terminals: [] },
};

// ---------------------------------------------------------------------------
// floating-modules — cases inside an issue: no trunk, state opens each one
// ---------------------------------------------------------------------------

/** Three cases, each opened by its own guard off KIOSQUE, each returning. */
export const validFloatingModules: ConformanceInput = {
  entry: 'KIOSQUE',
  structure: {
    id: 'fixture-modules',
    pattern: 'floating-modules',
    nodes: [
      { id: 'KIOSQUE', target: atPage({ id: 'KIOSQUE' }) },
      { id: 'CASE_A', target: atPage({ id: 'CASE', caseId: 'a' }) },
      { id: 'CASE_B', target: atPage({ id: 'CASE', caseId: 'b' }) },
      { id: 'CASE_C', target: atPage({ id: 'CASE', caseId: 'c' }) },
    ],
    edges: [
      {
        from: 'KIOSQUE',
        to: 'CASE_A',
        trigger: onKey('ENVOI'),
        guard: guard(['cases'], (s) => (s.cases?.length ?? 0) > 0),
      },
      {
        from: 'KIOSQUE',
        to: 'CASE_B',
        trigger: onKey('ENVOI'),
        guard: guard(['accessLog'], (s) => (s.accessLogCount ?? 0) > 0),
      },
      {
        from: 'KIOSQUE',
        to: 'CASE_C',
        trigger: onKey('ENVOI'),
        guard: guard(['risk'], (s) => (s.risk ?? 0) > 0.5),
      },
      { from: 'CASE_A', to: 'KIOSQUE', trigger: onKey('SOMMAIRE') },
      { from: 'CASE_B', to: 'KIOSQUE', trigger: onKey('SOMMAIRE') },
      { from: 'CASE_C', to: 'KIOSQUE', trigger: onKey('SOMMAIRE') },
    ],
    regions: [
      { id: 'case-a', nodes: ['CASE_A'] },
      { id: 'case-b', nodes: ['CASE_B'] },
      { id: 'case-c', nodes: ['CASE_C'] },
    ],
  },
  checks: { terminals: [], minModules: 3 },
};

/** The modules are chained, so CASE_A is the trunk the others hang off. */
export const floatingModulesWithTrunk: ConformanceInput = {
  entry: 'KIOSQUE',
  structure: {
    ...validFloatingModules.structure,
    id: 'fixture-modules-trunk',
    edges: [
      {
        from: 'KIOSQUE',
        to: 'CASE_A',
        trigger: onKey('ENVOI'),
        guard: guard(['cases'], (s) => (s.cases?.length ?? 0) > 0),
      },
      {
        from: 'CASE_A',
        to: 'CASE_B',
        trigger: onKey('SUITE'),
        guard: guard(['accessLog'], (s) => (s.accessLogCount ?? 0) > 0),
      },
      {
        from: 'CASE_B',
        to: 'CASE_C',
        trigger: onKey('SUITE'),
        guard: guard(['risk'], (s) => (s.risk ?? 0) > 0.5),
      },
      { from: 'CASE_C', to: 'KIOSQUE', trigger: onKey('SOMMAIRE') },
    ],
  },
  checks: { terminals: [], minModules: 3 },
};

/** CASE_B is a plain corridor off the entry: no state, no chance, no guard. */
export const floatingModulesWithUnguardedEntry: ConformanceInput = {
  entry: 'KIOSQUE',
  structure: {
    ...validFloatingModules.structure,
    id: 'fixture-modules-unguarded',
    edges: validFloatingModules.structure.edges.map((e) =>
      e.from === 'KIOSQUE' && e.to === 'CASE_B'
        ? { ...e, guard: undefined }
        : e,
    ),
  },
  checks: { terminals: [], minModules: 3 },
};

/** Two modules where three are stated: the pattern has collapsed. */
export const floatingModulesTooFew: ConformanceInput = {
  entry: 'KIOSQUE',
  structure: {
    ...validFloatingModules.structure,
    id: 'fixture-modules-too-few',
    nodes: validFloatingModules.structure.nodes.filter(
      (n) => n.id !== 'CASE_C',
    ),
    edges: validFloatingModules.structure.edges.filter(
      (e) => e.from !== 'CASE_C' && e.to !== 'CASE_C',
    ),
    regions: (validFloatingModules.structure.regions ?? []).filter(
      (r) => r.id !== 'case-c',
    ),
  },
  checks: { terminals: [], minModules: 3 },
};

// ---------------------------------------------------------------------------
// every pattern — reachability and dead ends, on a pattern with no clause of
// its own, so only the universal rules can be what fires
// ---------------------------------------------------------------------------

/** A small quest: two clusters, both reachable, one declared ending. */
export const validQuest: ConformanceInput = {
  entry: 'SOMMAIRE',
  structure: {
    id: 'fixture-quest',
    pattern: 'quest',
    nodes: [
      { id: 'SOMMAIRE', target: atPage({ id: 'SOMMAIRE' }) },
      { id: 'ANNU', target: atPage({ id: 'SERVICE_ANNU' }) },
      { id: 'TAXI', target: atPage({ id: 'SERVICE_TAXI' }) },
      { id: 'SWEEPSTAKES', target: atPage({ id: 'SWEEPSTAKES' }) },
    ],
    edges: [
      { from: 'SOMMAIRE', to: 'ANNU', trigger: onKey('ENVOI') },
      { from: 'SOMMAIRE', to: 'TAXI', trigger: onKey('SUITE') },
      { from: 'ANNU', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
      { from: 'TAXI', to: 'SWEEPSTAKES', trigger: onKey('ENVOI') },
    ],
  },
  checks: { terminals: ['SWEEPSTAKES'] },
};

/** FLEURS exists and nothing leads to it. */
export const questWithOrphanNode: ConformanceInput = {
  entry: 'SOMMAIRE',
  structure: {
    ...validQuest.structure,
    id: 'fixture-quest-orphan',
    nodes: [
      ...validQuest.structure.nodes,
      { id: 'FLEURS', target: atPage({ id: 'SERVICE_FLEURS' }) },
    ],
    edges: [
      ...validQuest.structure.edges,
      { from: 'FLEURS', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
    ],
  },
  checks: { terminals: ['SWEEPSTAKES'] },
};

/** The same orphan, this time stated as deliberate. */
export const questWithDeclaredOrphan: ConformanceInput = {
  ...questWithOrphanNode,
  structure: {
    ...questWithOrphanNode.structure,
    id: 'fixture-quest-declared-orphan',
  },
  checks: { terminals: ['SWEEPSTAKES'], unreachableByDesign: ['FLEURS'] },
};

/** SWEEPSTAKES is a sink and nobody declared it a terminal. */
export const questWithDeadEnd: ConformanceInput = {
  ...validQuest,
  structure: { ...validQuest.structure, id: 'fixture-quest-dead-end' },
  checks: { terminals: [] },
};

/** The entry names a node that does not exist. */
export const questWithMissingEntry: ConformanceInput = {
  ...validQuest,
  structure: { ...validQuest.structure, id: 'fixture-quest-no-entry' },
  entry: 'NOWHERE',
};
