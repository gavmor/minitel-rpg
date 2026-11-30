/**
 * Everything the service row (row 0) can say, and how it is composed.
 *
 * The kit's `StatusRow` draws three things on one 40-column row: a `left`
 * label, a centred `message` and a `right` field. When the three do not fit,
 * `statusRegion` gives the message priority and lets it run over `right` —
 * which is where the balance lives. With `left = '3615 PRECOG'` (11 columns,
 * plus the blank the kit keeps on each side) the message had 19 columns, and
 * `CORRECTION DEPOSEE  -6 MN` is 25: it printed on top of `22 MN` and left a
 * stray `N` behind (QA t_ea95c9aa, D2).
 *
 * Two things keep that from happening again:
 *
 * 1. {@link serviceRow} drops the service name for as long as there is a
 *    message. Row 0 is the service's own status line — showing the name when
 *    it has nothing to say and the message when it does is what a Minitel
 *    service row did — and it buys the message 13 columns, enough for every
 *    string below with room to spare.
 * 2. It then clamps the message to {@link messageWidth} anyway, so no future
 *    string can reach the balance even if nobody re-reads this file. The clamp
 *    is a backstop, not the fix: src/ui/status.test.ts asserts that nothing
 *    this module can build is long enough to trip it — in every shipped
 *    language, because a translation is exactly how a message outgrows a row.
 *
 * Nothing here is a finished sentence. Every export is a `TextRef`, or a
 * function that builds one, and {@link serviceRow} is the single place that
 * turns one into characters: translate, then fold to the Bureau's ASCII (the
 * row is drawn on the grid, so it has the page's voice), then measure. In
 * that order — measuring first would count `Œ` as one column and `É` as one
 * too, and the clamp would be out by however much the fold adds.
 */

import type { PageId, RefusalReason, ServiceMode } from '../game';
import { type TextRef, text } from '../i18n';
import { fitWidth, fold, minutes } from './format';
import { SCREEN, SERVICE } from './layout';

/** The Bureau's service name, shown on row 0 while connected to 3615 PRECOG. */
export const SERVICE_NAME: TextRef = { id: 'status.service' };

/**
 * Active OS / network carrier label for row 0.
 *
 * The terminal itself is a generic civic OS; `3615 PRECOG` is only one dialed
 * service on the wire, so row 0 reflects whichever channel is currently open.
 */
export function channelForScreen(mode: ServiceMode, pageId: PageId): TextRef {
  if (mode.kind === 'INBOX_CHECK') return { id: 'status.channel.home' };
  switch (pageId) {
    case 'KIOSQUE':
      return { id: 'status.channel.kiosque' };
    case 'SERVICE_ANNU':
      return { id: 'status.channel.annu' };
    case 'SERVICE_TAXI':
      return { id: 'status.channel.taxi' };
    case 'SERVICE_FLEURS':
      return { id: 'status.channel.fleurs' };
    case 'SERVICE_STAGE':
      return { id: 'status.channel.stage' };
    default:
      return SERVICE_NAME;
  }
}

/** What the service row prints when the Bureau refuses. */
export const REFUSAL: Readonly<Record<RefusalReason, TextRef>> = {
  UNITS: { id: 'status.refusal.units' },
  NO_SUCH_CASE: { id: 'status.refusal.unknownRef' },
  CASE_CLOSED: { id: 'status.refusal.caseClosed' },
  EMPTY: { id: 'status.refusal.empty' },
  ALREADY_ANNULLED: { id: 'status.refusal.alreadyAnnulled' },
};

/** What the service row prints when a key did nothing it could do. */
export const INERT: Readonly<Record<'REPEATED' | 'NO_EFFECT', TextRef>> = {
  REPEATED: { id: 'status.repeated' },
  NO_EFFECT: { id: 'status.noEffect' },
};

/** What each committed action calls itself. */
export const DONE: Readonly<
  Record<
    | 'MESSAGE'
    | 'CORRECTION'
    | 'ANNULATION'
    | 'INTERVENTION'
    | 'GUIDE'
    | 'JUNK_CLEARED'
    | 'SWEEPSTAKES'
    | 'ANNU'
    | 'TAXI'
    | 'FLEURS'
    | 'STAGE',
    TextRef
  >
> = {
  MESSAGE: { id: 'status.done.message' },
  CORRECTION: { id: 'status.done.correction' },
  ANNULATION: { id: 'status.done.annulation' },
  INTERVENTION: { id: 'status.done.intervention' },
  GUIDE: { id: 'status.done.guide' },
  JUNK_CLEARED: { id: 'status.done.junkCleared' },
  SWEEPSTAKES: { id: 'status.done.sweepstakes' },
  ANNU: { id: 'status.done.annu' },
  TAXI: { id: 'status.done.taxi' },
  FLEURS: { id: 'status.done.fleurs' },
  STAGE: { id: 'status.done.stage' },
};

/**
 * `WHAT  -N MN`: what happened and what it cost.
 *
 * The frame is a message in its own right with the deed nested inside it, so
 * a language that would put the price first can say so in its own catalog
 * instead of being handed a string already glued together in French order.
 */
export function charged(what: TextRef, cost: number): TextRef {
  return {
    id: 'status.charged',
    values: { what, amount: { id: 'unit.minutes', values: { count: cost } } },
  };
}

/** Opening a dossier, which is the one action named after its subject. */
export function consulted(caseId: string): TextRef {
  return { id: 'status.consulted', values: { ref: caseId } };
}

/** Closing the issue; `named` when a new page carries the subscriber's name. */
export function issueClosed(issue: number, named: boolean): TextRef {
  return {
    id: 'status.issueClosed',
    values: { issue, named: named ? 'yes' : 'no' },
  };
}

/**
 * Columns a message may use next to `right` without touching it.
 *
 * The kit prints `right` flush at column `39 - right.length` and keeps one
 * blank column before it; column 0 is left blank too. So the message gets
 * everything between — `40 - 2 - right.length` — and only when `left` is
 * empty, which is why {@link serviceRow} empties it. `right` is the *folded*
 * balance: those are the cells it occupies.
 */
export function messageWidth(right: string): number {
  return SCREEN.cols - SERVICE.MARGIN - right.length;
}

/** The three fields of the service row, ready for the kit's `StatusRow`. */
export interface ServiceRow {
  left: string;
  message: string;
  right: string;
}

export function serviceRow(
  message: TextRef | null,
  units: number,
  channel: TextRef = SERVICE_NAME,
): ServiceRow {
  const right = fold(minutes(units));
  const printed = message ? fold(text(message)) : '';
  return {
    left: printed ? '' : fold(text(channel)),
    message: fitWidth(printed, messageWidth(right)),
    right,
  };
}
