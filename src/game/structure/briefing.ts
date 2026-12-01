/**
 * Layer 1 — the desk handoff, `BRIEFING` stages 1, 2 and 3.
 *
 * A friendly gauntlet, in the design doc's words: "one linear thread,
 * capabilities unlocked stage by stage, `RETRY` as the short prune,
 * `HANDOFF` as the final choice". Each stage is its own structure, because
 * each is a different graph — stage 1 can only file an intervention, stage 2
 * gains the correction, stage 3 gains the access log and the annulment — and
 * because a stage is what the registry is keyed by (`BRIEFING:1` …).
 *
 * The conventions these specs are written in (node ids, absent labels, what a
 * guard may read, how a `back` is declared, how a choice is named) are set
 * out at the top of `layer0.ts`.
 *
 * ## One shift, and the two ways it ends
 *
 * `briefingCases()` seeds exactly one dossier per stage, and
 * `resolveIssue()` passes the shift only when every case resolves to
 * `PREVENTED`. Which verb achieves that is the lesson of the stage, and it
 * follows from the hidden truth (`resolveCase`):
 *
 * - 1 — `PC-4410`, `TRUE`        → a *matching* intervention prevents it.
 * - 2 — `PC-4411`, `FALSE`       → a published correction withdraws it.
 * - 3 — `PC-4412`, `SELF_CAUSED` → the seeded `LAMBERT` read has already
 *   made it real, so only an annulment prevents it. The access log, unlocked
 *   here, is where that read is visible.
 *
 * So the `CLOSE` menu item is two edges, not one: it hands over to the next
 * stage, or it loops back through `RESOLUTION` for another go. The guards on
 * those two edges state the **necessary** condition — that the stage's verb
 * was used at all — and no more: whether an intervention named the right
 * subject and place is decided inside `resolveIssue()` against truth the
 * structure layer is not allowed to see, and `StructureState` carries counts,
 * not validity. A guard that claimed otherwise would be a guard that lies.
 */
import { type EntryOptions, seedEntry } from './entry.js';
import { spoke } from './regions.js';
import { MINUTE_COSTS } from './thresholds.js';
import {
  atMode,
  atPage,
  type Guard,
  guard,
  type NodeId,
  onChoice,
  onKey,
  type StateFacet,
  type StructureEdge,
  type StructureNode,
  type StructureSpec,
  type StructureState,
} from './types.js';

/** Where every briefing stage starts: `setMode()` resets the page to SOMMAIRE. */
export const BRIEFING_DEFAULT_ENTRY: NodeId = 'SOMMAIRE';

/**
 * "The stage's verb has been used at least once", and its complement.
 *
 * Two functions rather than one returning a pair, because a pair would have
 * to be spread into the stage table, and an object spread is a side effect as
 * far as a bundler is concerned — it keeps the call alive in the production
 * bundle even after the table it fed has been shaken out.
 */
/*#__NO_SIDE_EFFECTS__*/
function filed(facet: StateFacet, count: StageCount): Guard {
  return guard([facet], (s) => (count(s) ?? 0) > 0);
}

/*#__NO_SIDE_EFFECTS__*/
function unfiled(facet: StateFacet, count: StageCount): Guard {
  return guard([facet], (s) => (count(s) ?? 0) === 0);
}

/** How many of the stage's verb have been filed, read off the snapshot. */
type StageCount = (s: StructureState) => number | undefined;

/*#__NO_SIDE_EFFECTS__*/
function affords(cost: number): Guard {
  return guard(['units'], (s) => (s.units ?? 0) >= cost);
}

/** A case is selected, so the CORRECTION / ANNULATION keys have a subject. */
const hasSelection: Guard = guard(
  ['selectedCase'],
  (s) => s.selectedCaseId != null,
);

/** What differs from stage to stage. Everything else is the same graph. */
interface StageShape {
  /** Verb the shift teaches; its form page is always reachable from the case. */
  lesson: 'INTERVENTION' | 'CORRECTION' | 'ANNULATION';
  /** Node the shift hands over to when `resolveIssue()` reports PASSED. */
  exit: NodeId;
  /** Mode target of that node. */
  exitTarget: StructureNode['target'];
  /** Stage 3 alone unlocks the public access log. */
  log: boolean;
  /** Stage 2 and 3 can file a correction. */
  correction: boolean;
  /** Stage 3 can annul. */
  annulation: boolean;
  /** The facet, and the count on it, that decides pass from retry. */
  facet: StateFacet;
  count: StageCount;
}

const SHAPES: Record<1 | 2 | 3, StageShape> = {
  1: {
    lesson: 'INTERVENTION',
    exit: 'MODE:BRIEFING:2',
    exitTarget: atMode({ kind: 'BRIEFING', stage: 2 }),
    log: false,
    correction: false,
    annulation: false,
    facet: 'interventions',
    count: (s) => s.interventionCount,
  },
  2: {
    lesson: 'CORRECTION',
    exit: 'MODE:BRIEFING:3',
    exitTarget: atMode({ kind: 'BRIEFING', stage: 3 }),
    log: false,
    correction: true,
    annulation: false,
    facet: 'corrections',
    count: (s) => s.correctionCount,
  },
  3: {
    lesson: 'ANNULATION',
    // Stage 3's handoff and the SKIP item land on the same node: both leave
    // for LIVE. `resolveIssue()` reseeds the sandbox, `setMode()` restarts it.
    exit: 'MODE:LIVE',
    exitTarget: atMode({ kind: 'LIVE' }),
    log: true,
    correction: true,
    annulation: true,
    facet: 'annulments',
    count: (s) => s.annulmentCount,
  },
};

function stageNodes(shape: StageShape): StructureNode[] {
  const nodes: StructureNode[] = [
    { id: 'SOMMAIRE', target: atPage({ id: 'SOMMAIRE' }) },
    { id: 'BULLETIN', target: atPage({ id: 'BULLETIN' }) },
    { id: 'CASE', target: atPage({ id: 'CASE' }) },
  ];
  if (shape.log) nodes.push({ id: 'LOG', target: atPage({ id: 'LOG' }) });
  nodes.push({ id: 'INTERVENTION', target: atPage({ id: 'INTERVENTION' }) });
  if (shape.correction) {
    nodes.push({ id: 'CORRECTION', target: atPage({ id: 'CORRECTION' }) });
  }
  if (shape.annulation) {
    nodes.push({ id: 'ANNULATION', target: atPage({ id: 'ANNULATION' }) });
  }
  nodes.push(
    { id: 'RESOLUTION', target: atPage({ id: 'RESOLUTION' }) },
    { id: 'GUIDE', target: atPage({ id: 'GUIDE' }) },
  );
  if (shape.exit !== 'MODE:LIVE') {
    nodes.push({ id: shape.exit, target: shape.exitTarget });
  }
  nodes.push({ id: 'MODE:LIVE', target: atMode({ kind: 'LIVE' }) });
  return nodes;
}

/**
 * A case form, as the four edges every one of them has: opened from the
 * dossier or from the bulletin (the key takes the selected case), and
 * returning to whichever opened it, because committing and cancelling both
 * pop the history.
 */
function caseForm(
  form: NodeId,
  open: StructureEdge['trigger'],
  action: NonNullable<StructureEdge['effect']>['action'],
  cost: number,
): StructureEdge[] {
  const commit: Guard = affords(cost);
  return [
    { from: 'CASE', to: form, trigger: open },
    { from: 'BULLETIN', to: form, trigger: open, guard: hasSelection },
    {
      from: form,
      to: 'CASE',
      trigger: onKey('ENVOI'),
      guard: commit,
      effect: { action, cost },
    },
    {
      from: form,
      to: 'BULLETIN',
      trigger: onKey('ENVOI'),
      guard: commit,
      effect: { action, cost },
    },
    { from: form, to: 'CASE', trigger: onKey('ANNULATION') },
    { from: form, to: 'BULLETIN', trigger: onKey('ANNULATION') },
    { from: form, to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
  ];
}

function stageEdges(shape: StageShape): StructureEdge[] {
  const edges: StructureEdge[] = [
    // --- hub ---------------------------------------------------------------
    { from: 'SOMMAIRE', to: 'BULLETIN', trigger: onChoice('BULLETIN') },
    { from: 'SOMMAIRE', to: 'BULLETIN', trigger: onKey('SUITE') },
    { from: 'SOMMAIRE', to: 'BULLETIN', trigger: onKey('ENVOI') },
    {
      from: 'SOMMAIRE',
      to: 'GUIDE',
      trigger: onChoice('GUIDE'),
      effect: { action: 'openGuide', cost: 0 },
    },
    {
      from: 'SOMMAIRE',
      to: 'GUIDE',
      trigger: onKey('GUIDE'),
      effect: { action: 'openGuide', cost: 0 },
    },
    {
      from: 'SOMMAIRE',
      to: 'MODE:LIVE',
      trigger: onChoice('SKIP'),
      effect: { action: 'setMode', cost: 0 },
    },

    // --- closing the shift: the handoff, or the short prune -----------------
    {
      from: 'SOMMAIRE',
      to: shape.exit,
      trigger: onChoice('CLOSE'),
      guard: filed(shape.facet, shape.count),
      effect: { action: 'resolveIssue', cost: 0 },
    },
    {
      from: 'SOMMAIRE',
      to: 'RESOLUTION',
      trigger: onChoice('CLOSE'),
      guard: unfiled(shape.facet, shape.count),
      effect: { action: 'resolveIssue', cost: 0 },
    },

    // --- the bulletin, and the one dossier on it ----------------------------
    {
      from: 'BULLETIN',
      to: 'CASE',
      trigger: onKey('ENVOI'),
      guard: affords(MINUTE_COSTS.READ_CASE),
      effect: { action: 'readCase', cost: MINUTE_COSTS.READ_CASE },
    },
    {
      from: 'BULLETIN',
      to: 'CASE',
      trigger: onChoice('CASE'),
      guard: affords(MINUTE_COSTS.READ_CASE),
      effect: { action: 'readCase', cost: MINUTE_COSTS.READ_CASE },
    },
    { from: 'BULLETIN', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    // Paging the dossier is free: the read is what was paid for.
    { from: 'CASE', to: 'CASE', trigger: onKey('SUITE') },
    {
      from: 'CASE',
      to: 'CASE',
      trigger: onKey('RETOUR'),
      guard: guard(['page'], (s) => (s.page?.index ?? 0) > 0),
    },
    {
      from: 'CASE',
      to: 'BULLETIN',
      trigger: onKey('RETOUR'),
      guard: guard(['page'], (s) => (s.page?.index ?? 0) === 0),
    },
    { from: 'CASE', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    // --- the resolution page, and the loop back into the same stage ---------
    { from: 'RESOLUTION', to: 'SOMMAIRE', trigger: onKey('ENVOI') },
    { from: 'RESOLUTION', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    { from: 'GUIDE', to: 'SOMMAIRE', trigger: onKey('RETOUR') },
    { from: 'GUIDE', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
  ];

  // The intervention form is offered by the dossier's own menu in every
  // stage: `caseItems()` gates it on the dossier being open, not on a
  // capability, and during a shift the single seeded case is open until
  // `resolveIssue()` ends the shift.
  edges.push(
    ...caseForm(
      'INTERVENTION',
      onChoice('INTERVENTION'),
      'requestIntervention',
      MINUTE_COSTS.INTERVENTION,
    ),
  );
  if (shape.correction) {
    edges.push(
      ...caseForm(
        'CORRECTION',
        onKey('CORRECTION'),
        'fileCorrection',
        MINUTE_COSTS.CORRECTION,
      ),
    );
  }
  if (shape.annulation) {
    edges.push(
      ...caseForm(
        'ANNULATION',
        onKey('ANNULATION'),
        'annul',
        MINUTE_COSTS.ANNULATION,
      ),
    );
  }
  if (shape.log) {
    edges.push(
      { from: 'SOMMAIRE', to: 'LOG', trigger: onChoice('LOG') },
      { from: 'BULLETIN', to: 'LOG', trigger: onKey('SUITE') },
      { from: 'LOG', to: 'BULLETIN', trigger: onKey('RETOUR') },
      { from: 'LOG', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
    );
  }
  return edges;
}

function stageSpec(stage: 1 | 2 | 3): StructureSpec {
  const shape = SHAPES[stage];
  const caseNodes = ['CASE', 'INTERVENTION'];
  if (shape.correction) caseNodes.push('CORRECTION');
  if (shape.annulation) caseNodes.push('ANNULATION');

  // The anointed thread is a walk, not a tour: `checkGauntlet` requires an
  // edge between each consecutive pair, and the way through a shift really
  // does pass back through the dossier and the index. Stage 3 flips to the
  // access log on the way — the bulletin's SUITE keycap is printed yellow in
  // that stage alone, which is the game pointing at it.
  const mainThread: NodeId[] = shape.log
    ? [
        'SOMMAIRE',
        'BULLETIN',
        'LOG',
        'BULLETIN',
        'CASE',
        shape.lesson,
        'CASE',
        'SOMMAIRE',
        shape.exit,
      ]
    : [
        'SOMMAIRE',
        'BULLETIN',
        'CASE',
        shape.lesson,
        'CASE',
        'SOMMAIRE',
        shape.exit,
      ];

  return {
    id: `briefing-${stage}`,
    pattern: 'gauntlet',
    mode: { kind: 'BRIEFING', stage },
    entry: BRIEFING_DEFAULT_ENTRY,
    hub: 'SOMMAIRE',
    nodes: stageNodes(shape),
    edges: stageEdges(shape),
    regions: [
      { id: spoke('bulletin'), nodes: caseNodes },
      ...(shape.log ? [{ id: spoke('log'), nodes: ['LOG'] }] : []),
      { id: spoke('guide'), nodes: ['GUIDE'] },
      { id: spoke('resolution'), nodes: ['RESOLUTION'] },
    ],
    checks: {
      // A stage ends by leaving it: handed over, or skipped.
      terminals:
        shape.exit === 'MODE:LIVE' ? ['MODE:LIVE'] : [shape.exit, 'MODE:LIVE'],
      mainThread,
      // The longest side branch is the prune: SOMMAIRE -> RESOLUTION ->
      // SOMMAIRE, back on the thread in two edges.
      maxBranchDistance: 2,
      // A friendly gauntlet reads almost nothing: every guard here consults
      // one facet — the balance, the page index, the selection, or whether
      // the stage's verb has been used.
      maxGuardReads: 1,
    },
  };
}

/** One briefing stage, optionally started somewhere other than SOMMAIRE. */
export function briefing(
  stage: 1 | 2 | 3,
  options: EntryOptions = {},
): StructureSpec {
  return seedEntry(stageSpec(stage), options);
}

/** The three shifts as the game runs them. `@__PURE__`: see `layer0.ts`. */
export const BRIEFING_1: StructureSpec = /* @__PURE__ */ briefing(1);
export const BRIEFING_2: StructureSpec = /* @__PURE__ */ briefing(2);
export const BRIEFING_3: StructureSpec = /* @__PURE__ */ briefing(3);
