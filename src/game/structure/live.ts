/**
 * `LIVE` — the service proper: loop-and-grow, in a spoke-and-hub shape, with
 * the case verbs hanging off it as floating modules.
 *
 * The conventions this spec is written in (node ids, absent labels, what a
 * guard may read, how a `back` is declared, how a choice is named) are set
 * out at the top of `layer0.ts`.
 *
 * ## Why three pattern words, and where each one is in the data
 *
 * `PatternKind` holds one value, so the claim recorded in `pattern` is the
 * one the design doc leads with — **loop-and-grow**: "a central thread loops;
 * state unlocks and closes options each time around". One issue is one loop,
 * and `CLOSE` is the turn of it.
 *
 * **spoke-and-hub** is the variant, and it is in the shape rather than the
 * word: {@link Structure.hub} is `SOMMAIRE`, and every `spoke:` region
 * starts and ends there.
 *
 * **floating-modules** is what the case verbs are. A correction, an annulment
 * and an intervention have no place on a trunk: they open when the dossier is
 * open, the balance covers them, and (for an annulment) the page has not been
 * annulled this issue already. So does each dialled Teletel service, behind
 * its own tariff. They are the `module:` regions, and `minModules` records
 * how many of them the pattern needs before it collapses into the linear
 * system the source warns about — today's seven, so losing one fails the
 * check rather than quietly thinning the game out.
 *
 * ## What grows
 *
 * The loop-and-grow rule is that at least one guard reads state an earlier
 * loop changed, and several here do: the annulment guard reads the annulments
 * of this issue, the correction and intervention guards read the dossier's
 * status, and every tariff guard reads a balance that `resolveIssue()` tops
 * up by {@link UNITS_PER_ISSUE} rather than resetting. The access log and the
 * Bureau's prediction risk grow too, but nothing *gates* on them: risk is
 * rolled inside `resolveIssue()`, not read by a key. That is a fact about the
 * game today, not an omission — the player's exposure changes what the Bureau
 * does, not what the terminal offers.
 *
 * ## No ending
 *
 * `terminals` is empty, and deliberately: in `LIVE` the issue closes, the
 * balance tops up, a new bulletin is posted and the loop goes round again.
 * There is no exit from this structure in the code today.
 */
import { type EntryOptions, seedEntry } from './entry.js';
import { floatingModule, spoke } from './regions.js';
import { MINUTE_COSTS } from './thresholds.js';
import {
  atPage,
  type Guard,
  guard,
  type NodeId,
  onChoice,
  onKey,
  type StructureSpec,
} from './types.js';

export const LIVE_ID = 'live';

/** Where LIVE starts today: `createGame()` opens on the index. */
export const LIVE_DEFAULT_ENTRY: NodeId = 'SOMMAIRE';

/*#__NO_SIDE_EFFECTS__*/
function affords(cost: number): Guard {
  return guard(['units'], (s) => (s.units ?? 0) >= cost);
}

/** The selected dossier is still open, so a filing against it is accepted. */
const selectedIsPending: Guard = guard(['cases', 'selectedCase'], (s) =>
  (s.cases ?? []).some(
    (c) => c.id === s.selectedCaseId && c.status === 'PENDING',
  ),
);

/** A case is selected at all, so the CORRECTION / ANNULATION keys have a subject. */
const hasSelection: Guard = guard(
  ['selectedCase'],
  (s) => s.selectedCaseId != null,
);

/** There is a dossier on the bulletin to open, and the minutes to open it. */
const canRead: Guard = guard(
  ['cases', 'units'],
  (s) => (s.cases ?? []).length > 0 && (s.units ?? 0) >= MINUTE_COSTS.READ_CASE,
);

/**
 * Committing a filing: the balance covers the tariff and the dossier is open.
 *
 * `annul()` additionally refuses a page already annulled *this issue*, and
 * that one is not stated here: `StructureState` carries an annulment count,
 * not a per-case per-issue set, and a guard reading the count would refuse a
 * second case after the first had been annulled. The structure declares what
 * it can see; the store keeps the rest.
 */
/*#__NO_SIDE_EFFECTS__*/
function canFile(cost: number): Guard {
  return guard(
    ['cases', 'selectedCase', 'units'],
    (s) => (s.units ?? 0) >= cost && selectedIsPending.test(s),
  );
}

const liveSpec: StructureSpec = {
  id: LIVE_ID,
  pattern: 'loop-and-grow',
  mode: { kind: 'LIVE' },
  entry: LIVE_DEFAULT_ENTRY,
  hub: 'SOMMAIRE',

  nodes: [
    { id: 'SOMMAIRE', target: atPage({ id: 'SOMMAIRE' }) },
    { id: 'BULLETIN', target: atPage({ id: 'BULLETIN' }) },
    { id: 'CASE', target: atPage({ id: 'CASE' }) },
    { id: 'LOG', target: atPage({ id: 'LOG' }) },
    { id: 'MAILBOX', target: atPage({ id: 'MAILBOX' }) },
    { id: 'MESSAGE', target: atPage({ id: 'MESSAGE' }) },
    { id: 'CORRECTION', target: atPage({ id: 'CORRECTION' }) },
    { id: 'ANNULATION', target: atPage({ id: 'ANNULATION' }) },
    { id: 'INTERVENTION', target: atPage({ id: 'INTERVENTION' }) },
    { id: 'KIOSQUE', target: atPage({ id: 'KIOSQUE' }) },
    { id: 'SERVICE_ANNU', target: atPage({ id: 'SERVICE_ANNU' }) },
    { id: 'SERVICE_TAXI', target: atPage({ id: 'SERVICE_TAXI' }) },
    { id: 'SERVICE_FLEURS', target: atPage({ id: 'SERVICE_FLEURS' }) },
    { id: 'SERVICE_STAGE', target: atPage({ id: 'SERVICE_STAGE' }) },
    { id: 'RESOLUTION', target: atPage({ id: 'RESOLUTION' }) },
    { id: 'GUIDE', target: atPage({ id: 'GUIDE' }) },
  ],

  edges: [
    // --- the hub ------------------------------------------------------------
    { from: 'SOMMAIRE', to: 'BULLETIN', trigger: onChoice('BULLETIN') },
    { from: 'SOMMAIRE', to: 'BULLETIN', trigger: onKey('SUITE') },
    { from: 'SOMMAIRE', to: 'BULLETIN', trigger: onKey('ENVOI') },
    { from: 'SOMMAIRE', to: 'LOG', trigger: onChoice('LOG') },
    { from: 'SOMMAIRE', to: 'MAILBOX', trigger: onChoice('MAILBOX') },
    { from: 'SOMMAIRE', to: 'MESSAGE', trigger: onChoice('MESSAGE') },
    { from: 'SOMMAIRE', to: 'KIOSQUE', trigger: onChoice('KIOSQUE') },
    // The guide is charged here, unlike Layer 0 and the briefing: even help
    // costs minutes once the service is real (`capabilities.guideFree`).
    {
      from: 'SOMMAIRE',
      to: 'GUIDE',
      trigger: onChoice('GUIDE'),
      guard: affords(MINUTE_COSTS.GUIDE),
      effect: { action: 'openGuide', cost: MINUTE_COSTS.GUIDE },
    },
    {
      from: 'SOMMAIRE',
      to: 'GUIDE',
      trigger: onKey('GUIDE'),
      guard: affords(MINUTE_COSTS.GUIDE),
      effect: { action: 'openGuide', cost: MINUTE_COSTS.GUIDE },
    },
    // One turn of the loop.
    {
      from: 'SOMMAIRE',
      to: 'RESOLUTION',
      trigger: onChoice('CLOSE'),
      effect: { action: 'resolveIssue', cost: 0 },
    },

    // --- bulletin spoke -----------------------------------------------------
    // Opening a dossier *is* consulting it: charged, and published to the
    // access log under the subscriber's own name.
    {
      from: 'BULLETIN',
      to: 'CASE',
      trigger: onKey('ENVOI'),
      guard: canRead,
      effect: { action: 'readCase', cost: MINUTE_COSTS.READ_CASE },
    },
    {
      from: 'BULLETIN',
      to: 'CASE',
      trigger: onChoice('CASE'),
      guard: canRead,
      effect: { action: 'readCase', cost: MINUTE_COSTS.READ_CASE },
    },
    { from: 'BULLETIN', to: 'LOG', trigger: onKey('SUITE') },
    { from: 'BULLETIN', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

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

    // --- log spoke ----------------------------------------------------------
    { from: 'LOG', to: 'MAILBOX', trigger: onKey('SUITE') },
    { from: 'LOG', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    // --- mailbox spoke ------------------------------------------------------
    { from: 'MAILBOX', to: 'MESSAGE', trigger: onChoice('MESSAGE') },
    { from: 'MAILBOX', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
    {
      from: 'MESSAGE',
      to: 'MAILBOX',
      trigger: onKey('ENVOI'),
      guard: affords(MINUTE_COSTS.MESSAGE),
      effect: { action: 'sendMessage', cost: MINUTE_COSTS.MESSAGE },
    },
    {
      from: 'MESSAGE',
      to: 'SOMMAIRE',
      trigger: onKey('ENVOI'),
      guard: affords(MINUTE_COSTS.MESSAGE),
      effect: { action: 'sendMessage', cost: MINUTE_COSTS.MESSAGE },
    },
    { from: 'MESSAGE', to: 'MAILBOX', trigger: onKey('ANNULATION') },
    { from: 'MESSAGE', to: 'SOMMAIRE', trigger: onKey('ANNULATION') },

    // --- case modules -------------------------------------------------------
    // The CORRECTION and ANNULATION keys answer from the bulletin too, taking
    // the selected dossier; the intervention has no key at all and is offered
    // by the dossier's own menu, which disappears once the page is closed.
    { from: 'CASE', to: 'CORRECTION', trigger: onKey('CORRECTION') },
    {
      from: 'BULLETIN',
      to: 'CORRECTION',
      trigger: onKey('CORRECTION'),
      guard: hasSelection,
    },
    {
      from: 'CORRECTION',
      to: 'CASE',
      trigger: onKey('ENVOI'),
      guard: canFile(MINUTE_COSTS.CORRECTION),
      effect: { action: 'fileCorrection', cost: MINUTE_COSTS.CORRECTION },
    },
    {
      from: 'CORRECTION',
      to: 'BULLETIN',
      trigger: onKey('ENVOI'),
      guard: canFile(MINUTE_COSTS.CORRECTION),
      effect: { action: 'fileCorrection', cost: MINUTE_COSTS.CORRECTION },
    },
    { from: 'CORRECTION', to: 'CASE', trigger: onKey('ANNULATION') },
    { from: 'CORRECTION', to: 'BULLETIN', trigger: onKey('ANNULATION') },
    { from: 'CORRECTION', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    { from: 'CASE', to: 'ANNULATION', trigger: onKey('ANNULATION') },
    {
      from: 'BULLETIN',
      to: 'ANNULATION',
      trigger: onKey('ANNULATION'),
      guard: hasSelection,
    },
    {
      from: 'ANNULATION',
      to: 'CASE',
      trigger: onKey('ENVOI'),
      guard: canFile(MINUTE_COSTS.ANNULATION),
      effect: { action: 'annul', cost: MINUTE_COSTS.ANNULATION },
    },
    {
      from: 'ANNULATION',
      to: 'BULLETIN',
      trigger: onKey('ENVOI'),
      guard: canFile(MINUTE_COSTS.ANNULATION),
      effect: { action: 'annul', cost: MINUTE_COSTS.ANNULATION },
    },
    { from: 'ANNULATION', to: 'CASE', trigger: onKey('ANNULATION') },
    { from: 'ANNULATION', to: 'BULLETIN', trigger: onKey('ANNULATION') },
    { from: 'ANNULATION', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    {
      from: 'CASE',
      to: 'INTERVENTION',
      trigger: onChoice('INTERVENTION'),
      guard: selectedIsPending,
    },
    {
      from: 'INTERVENTION',
      to: 'CASE',
      trigger: onKey('ENVOI'),
      guard: canFile(MINUTE_COSTS.INTERVENTION),
      effect: {
        action: 'requestIntervention',
        cost: MINUTE_COSTS.INTERVENTION,
      },
    },
    { from: 'INTERVENTION', to: 'CASE', trigger: onKey('ANNULATION') },
    { from: 'INTERVENTION', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    // --- kiosque spoke, and the userspace modules on it ---------------------
    // `kiosqueEntries()` lists every `ServiceSpec`, PRECOG included — and
    // PRECOG's page is the index, so that row walks back to the hub.
    { from: 'KIOSQUE', to: 'SOMMAIRE', trigger: onChoice('3615 PRECOG') },
    {
      from: 'KIOSQUE',
      to: 'SERVICE_ANNU',
      trigger: onChoice('3611 ANNU'),
      effect: { action: 'dialService', cost: 0 },
    },
    {
      from: 'KIOSQUE',
      to: 'SERVICE_TAXI',
      trigger: onChoice('3615 TAXI'),
      effect: { action: 'dialService', cost: 0 },
    },
    {
      from: 'KIOSQUE',
      to: 'SERVICE_FLEURS',
      trigger: onChoice('3615 FLEURS'),
      effect: { action: 'dialService', cost: 0 },
    },
    {
      from: 'KIOSQUE',
      to: 'SERVICE_STAGE',
      trigger: onChoice('3615 STAGE'),
      effect: { action: 'dialService', cost: 0 },
    },
    { from: 'KIOSQUE', to: 'SOMMAIRE', trigger: onKey('ANNULATION') },
    { from: 'KIOSQUE', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    // The directory answers in place: a lookup redraws the same page.
    {
      from: 'SERVICE_ANNU',
      to: 'SERVICE_ANNU',
      trigger: onKey('ENVOI'),
      guard: affords(MINUTE_COSTS.ANNU),
      effect: { action: 'lookupDirectory', cost: MINUTE_COSTS.ANNU },
    },
    { from: 'SERVICE_ANNU', to: 'KIOSQUE', trigger: onKey('ANNULATION') },
    { from: 'SERVICE_ANNU', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    {
      from: 'SERVICE_TAXI',
      to: 'KIOSQUE',
      trigger: onKey('ENVOI'),
      guard: affords(MINUTE_COSTS.TAXI),
      effect: { action: 'submitWorldAction', cost: MINUTE_COSTS.TAXI },
    },
    { from: 'SERVICE_TAXI', to: 'KIOSQUE', trigger: onKey('ANNULATION') },
    { from: 'SERVICE_TAXI', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    {
      from: 'SERVICE_FLEURS',
      to: 'KIOSQUE',
      trigger: onKey('ENVOI'),
      guard: affords(MINUTE_COSTS.FLEURS),
      effect: { action: 'submitWorldAction', cost: MINUTE_COSTS.FLEURS },
    },
    { from: 'SERVICE_FLEURS', to: 'KIOSQUE', trigger: onKey('ANNULATION') },
    { from: 'SERVICE_FLEURS', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    {
      from: 'SERVICE_STAGE',
      to: 'KIOSQUE',
      trigger: onKey('ENVOI'),
      guard: affords(MINUTE_COSTS.STAGE),
      effect: { action: 'submitWorldAction', cost: MINUTE_COSTS.STAGE },
    },
    { from: 'SERVICE_STAGE', to: 'KIOSQUE', trigger: onKey('ANNULATION') },
    { from: 'SERVICE_STAGE', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    // --- closing the loop ---------------------------------------------------
    // ENVOI on the resolution page goes to the *bulletin*, not the index:
    // the next issue is already posted, and that is where the loop restarts.
    { from: 'RESOLUTION', to: 'BULLETIN', trigger: onKey('ENVOI') },
    { from: 'RESOLUTION', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    { from: 'GUIDE', to: 'SOMMAIRE', trigger: onKey('RETOUR') },
    { from: 'GUIDE', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
  ],

  regions: [
    { id: spoke('bulletin'), nodes: ['BULLETIN', 'CASE'] },
    { id: spoke('log'), nodes: ['LOG'] },
    { id: spoke('mailbox'), nodes: ['MAILBOX', 'MESSAGE'] },
    {
      id: spoke('kiosque'),
      nodes: [
        'KIOSQUE',
        'SERVICE_ANNU',
        'SERVICE_TAXI',
        'SERVICE_FLEURS',
        'SERVICE_STAGE',
      ],
    },
    { id: spoke('guide'), nodes: ['GUIDE'] },
    { id: spoke('resolution'), nodes: ['RESOLUTION'] },

    { id: floatingModule('correction'), nodes: ['CORRECTION'] },
    { id: floatingModule('annulation'), nodes: ['ANNULATION'] },
    { id: floatingModule('intervention'), nodes: ['INTERVENTION'] },
    { id: floatingModule('annu'), nodes: ['SERVICE_ANNU'] },
    { id: floatingModule('taxi'), nodes: ['SERVICE_TAXI'] },
    { id: floatingModule('fleurs'), nodes: ['SERVICE_FLEURS'] },
    { id: floatingModule('stage'), nodes: ['SERVICE_STAGE'] },
  ],

  checks: {
    // LIVE does not end today; see the note at the top of this file.
    terminals: [],
    minModules: 7,
  },
};

/** LIVE, optionally started somewhere other than the index. */
export function live(options: EntryOptions = {}): StructureSpec {
  return seedEntry(liveSpec, options);
}

/** LIVE as the game runs it today. `@__PURE__`: see `layer0.ts`. */
export const LIVE: StructureSpec = /* @__PURE__ */ live();
