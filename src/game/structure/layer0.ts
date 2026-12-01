/**
 * Layer 0 — `INBOX_CHECK`, the Home Terminal before 3615 PRECOG exists.
 *
 * A description of what `main` does today, not a proposal. Every node is a
 * page the UI already builds, every edge a transition `navigate()` already
 * returns or a menu handler in `src/App.tsx` already performs, and every
 * guard restates a condition the store already enforces.
 *
 * ## Conventions, shared by all five specs
 *
 * **Node ids.** A page node's id is its {@link PageId}; a node that leaves
 * the structure for another operating mode is `MODE:<key>`, the key being
 * {@link modeKey}'s.
 *
 * **No labels.** {@link StructureNode.label} is left unset everywhere. Each
 * page already titles itself on screen, and a dossier is titled by its own
 * reference (`casePage` prints `c.id`), so the catalog has no generic title
 * to point at — and inventing one is content, which this layer may not add.
 *
 * **Guards declare what varies *within* the mode.** Capabilities are fixed
 * for the whole of a mode, so a capability is expressed by the presence or
 * absence of the edge, not by a guard that would read the same value on every
 * evaluation — which is exactly what `capabilitiesOf()` in `capabilities.ts`
 * reads back out. What the guards do read is what actually changes while the
 * player is here: the line credit, the raffle, the inbox, the case, the
 * filings.
 *
 * **`back` is a stack pop.** `RETOUR`, and cancelling or committing a form,
 * return to whatever page is on top of `history`. A declared graph cannot
 * name a stack, so a pop is declared as one edge per page that can open the
 * popped-from page — the union of its possible targets. Where even that is
 * unbounded (the `GUIDE` key answers from *every* page) only the
 * deterministic exits are declared, and the comment says so.
 *
 * **Choice names.** A choice is named after the UI action identifier where
 * one exists (`SommaireAction`, `InboxItemAction`), after the dial string
 * for a dialled service, and after the target node otherwise.
 *
 * ## The shape
 *
 * Spoke-and-hub, as `docs/design/narrative-structure.md` calls it: "a small
 * hub with spokes (inbox items) ending at the sweepstakes". `SOMMAIRE` is the
 * Home Terminal; the inbox, the guide and the dialled Teletel services are
 * the spokes, and all three return to it.
 *
 * The line opens at **0 minutes**, which is the whole of Layer 0's economy:
 * nothing off-terminal is reachable until the raffle coupon pays
 * {@link SWEEPSTAKES_CREDIT} minutes in, after which the dialer works and
 * `3615 PRECOG` hands over to the briefing. Both exits — the handover and the
 * `SKIP` menu item — are declared terminals, because leaving this structure
 * is the only way it ends.
 */
import { type EntryOptions, seedEntry } from './entry.js';
import { spoke } from './regions.js';
import { MINUTE_COSTS, SWEEPSTAKES_CREDIT } from './thresholds.js';
import {
  atMode,
  atPage,
  guard,
  type NodeId,
  onChoice,
  onKey,
  type StructureSpec,
} from './types.js';

export const LAYER0_ID = 'layer0-inbox-check';

/** Where Layer 0 starts today: the Home Terminal index, as the store boots. */
export const LAYER0_DEFAULT_ENTRY: NodeId = 'SOMMAIRE';

/** The line credit the raffle grants, and the floor every dialled code meets. */
const credited = guard(['units'], (s) => (s.units ?? 0) >= SWEEPSTAKES_CREDIT);

/** `connectPrecog()` needs the raffle entered (or the credit it granted). */
const connectable = guard(
  ['sweepstakes', 'units'],
  (s) => s.sweepstakesEntered === true || (s.units ?? 0) >= SWEEPSTAKES_CREDIT,
);

const layer0Spec: StructureSpec = {
  id: LAYER0_ID,
  pattern: 'spoke-and-hub',
  mode: { kind: 'INBOX_CHECK' },
  entry: LAYER0_DEFAULT_ENTRY,
  hub: 'SOMMAIRE',

  nodes: [
    { id: 'SOMMAIRE', target: atPage({ id: 'SOMMAIRE' }) },
    { id: 'MAILBOX', target: atPage({ id: 'MAILBOX' }) },
    { id: 'INBOX_ITEM', target: atPage({ id: 'INBOX_ITEM' }) },
    { id: 'SWEEPSTAKES', target: atPage({ id: 'SWEEPSTAKES' }) },
    { id: 'GUIDE', target: atPage({ id: 'GUIDE' }) },
    { id: 'SERVICE_ANNU', target: atPage({ id: 'SERVICE_ANNU' }) },
    { id: 'SERVICE_TAXI', target: atPage({ id: 'SERVICE_TAXI' }) },
    { id: 'SERVICE_FLEURS', target: atPage({ id: 'SERVICE_FLEURS' }) },
    { id: 'SERVICE_STAGE', target: atPage({ id: 'SERVICE_STAGE' }) },
    {
      id: 'MODE:BRIEFING:1',
      target: atMode({ kind: 'BRIEFING', stage: 1 }),
    },
    { id: 'MODE:LIVE', target: atMode({ kind: 'LIVE' }) },
  ],

  edges: [
    // --- hub -> inbox spoke -------------------------------------------------
    // Three triggers, one transition: the menu row, and the two keys
    // `navigate()` answers on SOMMAIRE when `caps.bulletin` is off and
    // `caps.mailbox` is on. ENVOI is intercepted first by `App.onKey` when
    // the dialer field has something typed in it (the dial edges below).
    { from: 'SOMMAIRE', to: 'MAILBOX', trigger: onChoice('MAILBOX') },
    { from: 'SOMMAIRE', to: 'MAILBOX', trigger: onKey('SUITE') },
    { from: 'SOMMAIRE', to: 'MAILBOX', trigger: onKey('ENVOI') },

    // --- hub -> guide spoke (free here: capabilities.guideFree) -------------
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

    // --- hub -> the two ways out of Layer 0 ---------------------------------
    // The CONNECT row only appears once the raffle is entered
    // (`sommaireEntries`), and `connectPrecog()` re-checks the same thing.
    {
      from: 'SOMMAIRE',
      to: 'MODE:BRIEFING:1',
      trigger: onChoice('CONNECT'),
      guard: connectable,
      effect: { action: 'connectPrecog', cost: 0 },
    },
    {
      from: 'SOMMAIRE',
      to: 'MODE:LIVE',
      trigger: onChoice('SKIP'),
      effect: { action: 'setMode', cost: 0 },
    },

    // --- hub -> dialled Teletel services ------------------------------------
    // `3615 PRECOG` is toll-free in effect: with the raffle entered it hands
    // over whatever the balance is. Every other code is refused below the
    // raffle credit, which is why Layer 0 on a 0-minute line has nowhere to
    // dial until the coupon is redeemed.
    {
      from: 'SOMMAIRE',
      to: 'MODE:BRIEFING:1',
      trigger: onChoice('3615 PRECOG'),
      guard: connectable,
      effect: { action: 'dialService', cost: 0 },
    },
    {
      from: 'SOMMAIRE',
      to: 'SERVICE_ANNU',
      trigger: onChoice('3611 ANNU'),
      guard: credited,
      effect: { action: 'dialService', cost: 0 },
    },
    {
      from: 'SOMMAIRE',
      to: 'SERVICE_TAXI',
      trigger: onChoice('3615 TAXI'),
      guard: credited,
      effect: { action: 'dialService', cost: 0 },
    },
    {
      from: 'SOMMAIRE',
      to: 'SERVICE_FLEURS',
      trigger: onChoice('3615 FLEURS'),
      guard: credited,
      effect: { action: 'dialService', cost: 0 },
    },
    {
      from: 'SOMMAIRE',
      to: 'SERVICE_STAGE',
      trigger: onChoice('3615 STAGE'),
      guard: credited,
      effect: { action: 'dialService', cost: 0 },
    },

    // --- inbox spoke --------------------------------------------------------
    {
      from: 'MAILBOX',
      to: 'INBOX_ITEM',
      trigger: onChoice('ITEM'),
      guard: guard(['inboxItems'], (s) => (s.inboxItemCount ?? 0) > 0),
    },
    {
      from: 'MAILBOX',
      to: 'SWEEPSTAKES',
      trigger: onChoice('SWEEPSTAKES'),
      guard: guard(['sweepstakes'], (s) => s.sweepstakesEntered !== true),
    },
    { from: 'MAILBOX', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    // Paging a flyer. SUITE clamps at the last screen, so the self-edge is
    // unconditional; the NEXT/PREV rows exist only while there is a screen to
    // go to, which is a fact about the flyer's length and not about state the
    // snapshot carries — the guard states the page it is true on.
    { from: 'INBOX_ITEM', to: 'INBOX_ITEM', trigger: onKey('SUITE') },
    {
      from: 'INBOX_ITEM',
      to: 'INBOX_ITEM',
      trigger: onChoice('NEXT'),
      guard: guard(['page'], (s) => s.page?.id === 'INBOX_ITEM'),
    },
    {
      from: 'INBOX_ITEM',
      to: 'INBOX_ITEM',
      trigger: onChoice('PREV'),
      guard: guard(['page'], (s) => (s.page?.index ?? 0) > 0),
    },
    {
      from: 'INBOX_ITEM',
      to: 'INBOX_ITEM',
      trigger: onKey('RETOUR'),
      guard: guard(['page'], (s) => (s.page?.index ?? 0) > 0),
    },
    {
      from: 'INBOX_ITEM',
      to: 'MAILBOX',
      trigger: onKey('RETOUR'),
      guard: guard(['page'], (s) => (s.page?.index ?? 0) === 0),
    },
    { from: 'INBOX_ITEM', to: 'MAILBOX', trigger: onChoice('BACK') },
    {
      from: 'INBOX_ITEM',
      to: 'MAILBOX',
      trigger: onKey('ANNULATION'),
      effect: { action: 'deleteInboxItem', cost: 0 },
    },
    {
      from: 'INBOX_ITEM',
      to: 'MAILBOX',
      trigger: onChoice('DELETE'),
      effect: { action: 'deleteInboxItem', cost: 0 },
    },
    { from: 'INBOX_ITEM', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    // The coupon. Committing it clears the history and returns to the Home
    // Terminal outright (`enterSweepstakes`), which is why this edge names
    // the hub rather than the page it was opened from.
    {
      from: 'SWEEPSTAKES',
      to: 'SOMMAIRE',
      trigger: onKey('ENVOI'),
      effect: { action: 'enterSweepstakes', cost: 0 },
    },
    { from: 'SWEEPSTAKES', to: 'MAILBOX', trigger: onKey('ANNULATION') },
    { from: 'SWEEPSTAKES', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    // --- guide spoke --------------------------------------------------------
    { from: 'GUIDE', to: 'SOMMAIRE', trigger: onKey('RETOUR') },
    { from: 'GUIDE', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    // --- dialled services ---------------------------------------------------
    // ANNU answers in place: a lookup redraws the same page with its results.
    {
      from: 'SERVICE_ANNU',
      to: 'SERVICE_ANNU',
      trigger: onKey('ENVOI'),
      guard: guard(['units'], (s) => (s.units ?? 0) >= MINUTE_COSTS.ANNU),
      effect: { action: 'lookupDirectory', cost: MINUTE_COSTS.ANNU },
    },
    { from: 'SERVICE_ANNU', to: 'SOMMAIRE', trigger: onKey('ANNULATION') },
    { from: 'SERVICE_ANNU', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    {
      from: 'SERVICE_TAXI',
      to: 'SOMMAIRE',
      trigger: onKey('ENVOI'),
      guard: guard(['units'], (s) => (s.units ?? 0) >= MINUTE_COSTS.TAXI),
      effect: { action: 'submitWorldAction', cost: MINUTE_COSTS.TAXI },
    },
    { from: 'SERVICE_TAXI', to: 'SOMMAIRE', trigger: onKey('ANNULATION') },
    { from: 'SERVICE_TAXI', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    {
      from: 'SERVICE_FLEURS',
      to: 'SOMMAIRE',
      trigger: onKey('ENVOI'),
      guard: guard(['units'], (s) => (s.units ?? 0) >= MINUTE_COSTS.FLEURS),
      effect: { action: 'submitWorldAction', cost: MINUTE_COSTS.FLEURS },
    },
    { from: 'SERVICE_FLEURS', to: 'SOMMAIRE', trigger: onKey('ANNULATION') },
    { from: 'SERVICE_FLEURS', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },

    {
      from: 'SERVICE_STAGE',
      to: 'SOMMAIRE',
      trigger: onKey('ENVOI'),
      guard: guard(['units'], (s) => (s.units ?? 0) >= MINUTE_COSTS.STAGE),
      effect: { action: 'submitWorldAction', cost: MINUTE_COSTS.STAGE },
    },
    { from: 'SERVICE_STAGE', to: 'SOMMAIRE', trigger: onKey('ANNULATION') },
    { from: 'SERVICE_STAGE', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
  ],

  regions: [
    { id: spoke('inbox'), nodes: ['MAILBOX', 'INBOX_ITEM', 'SWEEPSTAKES'] },
    { id: spoke('guide'), nodes: ['GUIDE'] },
    {
      id: spoke('kiosque'),
      nodes: [
        'SERVICE_ANNU',
        'SERVICE_TAXI',
        'SERVICE_FLEURS',
        'SERVICE_STAGE',
      ],
    },
  ],

  checks: {
    // Layer 0 ends by leaving Layer 0, and only in these two ways.
    terminals: ['MODE:BRIEFING:1', 'MODE:LIVE'],
  },
};

/**
 * Layer 0, optionally started somewhere other than the Home Terminal index.
 *
 * The seed is the whole of the "in medias res" question
 * (`docs/design/narrative-structure.md`): with no options this returns
 * exactly today's structure, entry `SOMMAIRE`, which is where `createGame()`
 * boots. Passing `{ entry }` moves the start and nothing else.
 */
export function layer0(options: EntryOptions = {}): StructureSpec {
  return seedEntry(layer0Spec, options);
}

/**
 * Layer 0 as the game boots it today.
 *
 * `@__PURE__` so a bundler may drop the whole structure layer: nothing in the
 * running game reads the registry yet, and a factory call in a `const`
 * initialiser is otherwise opaque to tree shaking. Without it this spec, its
 * four siblings and the registry ride along in every production bundle at no
 * benefit to the page.
 */
export const LAYER0: StructureSpec = /* @__PURE__ */ layer0();
