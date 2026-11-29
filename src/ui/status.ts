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
 *    this module can build is long enough to trip it.
 */
import { COLS } from 'videotex-ui';

import type { RefusalReason } from '../game';
import { fit, minutes } from './format';

/** The service's own name, shown on row 0 whenever there is no message. */
export const SERVICE_NAME = '3615 PRECOG';

/** What the service row prints when the Bureau refuses. */
export const REFUSAL: Readonly<Record<RefusalReason, string>> = {
  UNITS: 'UNITES INSUFFISANTES',
  NO_SUCH_CASE: 'REFERENCE INCONNUE',
  CASE_CLOSED: 'DOSSIER CLOS',
  EMPTY: 'SAISIE INCOMPLETE',
  ALREADY_ANNULLED: 'PAGE DEJA ANNULEE',
};

/** What the service row prints when a key did nothing it could do. */
export const INERT = {
  REPEATED: 'PAGE REAFFICHEE',
  NO_EFFECT: 'TOUCHE SANS EFFET',
} as const;

/** What each committed action calls itself. */
export const DONE = {
  MESSAGE: 'MESSAGE DEPOSE',
  CORRECTION: 'CORRECTION DEPOSEE',
  ANNULATION: 'PAGE ANNULEE',
  INTERVENTION: 'DEMANDE TRANSMISE',
  GUIDE: 'GUIDE',
} as const;

/** `WHAT  -N MN`: what happened and what it cost. */
export function charged(what: string, cost: number): string {
  return `${what}  -${minutes(cost)}`;
}

/** Opening a dossier, which is the one action named after its subject. */
export function consulted(caseId: string): string {
  return `${caseId} CONSULTE`;
}

/** Closing the issue; `named` when a new page carries the subscriber's name. */
export function issueClosed(issue: number, named: boolean): string {
  return named ? `EDITION ${issue} CLOSE. AVIS.` : `EDITION ${issue} CLOSE.`;
}

/**
 * Columns a message may use next to `right` without touching it.
 *
 * The kit prints `right` flush at column `39 - right.length` and keeps one
 * blank column before it; column 0 is left blank too. So the message gets
 * everything between — `40 - 2 - right.length` — and only when `left` is
 * empty, which is why {@link serviceRow} empties it.
 */
export function messageWidth(right: string): number {
  return COLS - 2 - right.length;
}

/** The three fields of the service row, ready for the kit's `StatusRow`. */
export interface ServiceRow {
  left: string;
  message: string;
  right: string;
}

export function serviceRow(message: string, units: number): ServiceRow {
  const right = minutes(units);
  return {
    left: message ? '' : SERVICE_NAME,
    message: fit(message, messageWidth(right)),
    right,
  };
}
