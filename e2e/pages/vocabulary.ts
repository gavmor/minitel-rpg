/**
 * The service's vocabulary, as a scenario is allowed to name it.
 *
 * A `Scenario Outline` that runs in both catalogs cannot name a menu entry or
 * an input zone by what the screen calls it without carrying the translation
 * in every Examples row. So a scenario names the *thing* — `BULLETIN`,
 * `SWEEPSTAKES_NAME` — and this file says what the thing is called in each
 * catalog.
 *
 * Deliberately a table in the harness and not an import from `src/i18n/`.
 * A test that asked the implementation what it calls something would pass
 * whatever the implementation renamed it to; these are the names the
 * scenarios were written against, stated independently, and a rename has to
 * be made here on purpose.
 *
 * Values are matched against what the screen *prints*, which is folded to
 * unaccented upper case (`fold`, `src/ui/format.ts`), so they are written
 * that way. A value is a substring, not a whole label: `BULLETIN DES
 * PREVISIONS` identifies the index entry whose accessible name is
 * `"1 BULLETIN DES PREVISIONS"`.
 */
import type { Locale } from './Terminal';

/** A name in each catalog the service ships. */
export type Bilingual = Readonly<Record<Locale, string>>;

function pick(table: Bilingual, locale: Locale): string {
  return table[locale];
}

// --- menu entries ----------------------------------------------------------

/**
 * Index entries, by the action they take (`SommaireAction`,
 * `src/ui/pages/terminal.ts`).
 */
export const MENU_ENTRY: Readonly<Record<string, Bilingual>> = {
  CONNECT: { fr: '3615 PRECOG - CONVOCATION', en: '3615 PRECOG - SUMMONS' },
  BULLETIN: { fr: 'BULLETIN DES PREVISIONS', en: 'PREDICTION BULLETIN' },
  LOG: { fr: "JOURNAL D'ACCES", en: 'ACCESS LOG' },
  MAILBOX: { fr: 'BOITE AUX LETTRES', en: 'MAILBOX' },
  MESSAGE: { fr: 'DEPOSER UN MESSAGE', en: 'FILE A MESSAGE' },
  CLOSE: { fr: "CLORE L'EDITION", en: 'CLOSE THE CURRENT ISSUE' },
  GUIDE: { fr: 'GUIDE DU SERVICE', en: 'GUIDE TO THE SERVICE' },
  KIOSQUE: { fr: '3615 KIOSQUE', en: '3615 KIOSQUE' },
  SKIP: { fr: 'ACCES DIRECT AU SERVICE', en: 'DIRECT TO LIVE SERVICE' },
  /** The Layer 0 mailbox's `5 MN GRATUITES` coupon. */
  SWEEPSTAKES: { fr: 'TIRAGE 3615', en: '3615 RAFFLE' },
  /** The one action a dossier offers that no function key reaches. */
  INTERVENTION: {
    fr: 'DEMANDER UNE INTERVENTION',
    en: 'REQUEST AN INTERVENTION',
  },
  /** The Kiosque's way back to the Bureau. */
  PRECOG: { fr: '3615 PRECOG - RECONNEXION', en: '3615 PRECOG - RECONNECT' },
  /**
   * The actions a Layer 0 flyer prints under itself (`inboxItemMenuEntries`,
   * `src/ui/pages/terminal.ts`) — the on-screen twins of SUITE, RETOUR and
   * ANNULATION, and the only route a thumb has to any of the three while a
   * flyer is open.
   *
   * NEXT and PREV are offered one at a time: a flyer on its first page offers
   * NEXT, on its last PREV, and a one-page flyer offers neither.
   */
  NEXT: { fr: 'PAGE SUIVANTE', en: 'NEXT PAGE' },
  PREV: { fr: 'PAGE PRECEDENTE', en: 'PREVIOUS PAGE' },
  DELETE: { fr: 'EFFACER CE MESSAGE', en: 'DELETE MESSAGE' },
  BACK: { fr: 'RETOUR A LA BOITE', en: 'BACK TO INBOX' },
};

/**
 * Junk-mail flyers are named by position, not by what they advertise: the
 * Layer 0 mailbox lists its flyers in seed order and the coupon last, so
 * `JUNK-1` is the first entry of that menu and `JUNK-2` the second.
 */
const JUNK = /^JUNK-(\d+)$/;

/** What a menu entry key means: a label to match, or a 1-based position. */
export type EntryTarget =
  | { kind: 'label'; label: string }
  | { kind: 'position'; index: number };

export function menuEntry(key: string, locale: Locale): EntryTarget {
  const junk = JUNK.exec(key.trim().toUpperCase());
  if (junk) return { kind: 'position', index: Number(junk[1]) };

  const entry = MENU_ENTRY[key.trim().toUpperCase()];
  if (!entry) {
    throw new Error(
      `Unknown menu entry "${key}". Known: ${Object.keys(MENU_ENTRY).join(', ')}, JUNK-<n>`,
    );
  }
  return { kind: 'label', label: pick(entry, locale) };
}

// --- input zones -----------------------------------------------------------

/**
 * Input zones, by what they are for. The values are the zones' accessible
 * names (`aria.zone.*`), which is what `getByRole('textbox', { name })` asks
 * for — and unlike the page text, an accessible name keeps its accents and
 * its case, because it is read to a person rather than printed on the grid.
 */
export const ZONE: Readonly<Record<string, Bilingual>> = {
  RECIPIENT: { fr: 'Destinataire', en: 'Recipient' },
  MESSAGE_BODY: { fr: 'Texte du message', en: 'Message text' },
  CORRECTION_REASON: {
    fr: 'Motif de la correction',
    en: 'Reason for the correction',
  },
  SUBJECT_NAME: { fr: 'Nom du sujet', en: 'Subject name' },
  PLACE_CODE: { fr: 'Code de lieu', en: 'Place code' },
  SWEEPSTAKES_NAME: { fr: 'Votre nom', en: 'Your name' },
  SERVICE_CODE: { fr: 'Code service', en: 'Service code' },
  ANNU_QUERY: { fr: 'Recherche annuaire', en: 'Directory query' },
  SERVICE_TARGET: { fr: 'Destinataire ou lieu', en: 'Recipient or place' },
  SERVICE_WHEN: { fr: 'Date et heure', en: 'Date and time' },
};

export function zoneLabel(key: string, locale: Locale): string {
  const zone = ZONE[key.trim().toUpperCase()];
  if (!zone) {
    throw new Error(
      `Unknown zone "${key}". Known: ${Object.keys(ZONE).join(', ')}`,
    );
  }
  return pick(zone, locale);
}

// --- the state of a dossier ------------------------------------------------

/**
 * A dossier's public status, as the four slots that print one spell it.
 *
 * One key, several printings: the bulletin row has eight columns for the word
 * and the dossier's own row has nine, so English says `AVERTED` on one and
 * `PREVENTED` on the other (`statusLabel`, `src/ui/format.ts`). A scenario
 * says `PREVENTED` and means the state, so the match is an alternation over
 * every word the service uses for it.
 */
export const CASE_STATE: Readonly<
  Record<string, Readonly<Record<Locale, readonly string[]>>>
> = {
  PENDING: { fr: ['EN COURS'], en: ['PENDING'] },
  PREVENTED: { fr: ['EMPECHE'], en: ['AVERTED', 'PREVENTED'] },
  OCCURRED: { fr: ['CONSTATE'], en: ['OCCURRED'] },
};

export function caseStateWords(key: string, locale: Locale): readonly string[] {
  const state = CASE_STATE[key.trim().toUpperCase()];
  if (!state) {
    throw new Error(
      `Unknown dossier state "${key}". Known: ${Object.keys(CASE_STATE).join(', ')}`,
    );
  }
  return state[locale];
}

// --- the balance -----------------------------------------------------------

/**
 * How the service writes a number of minutes (`unit.minutes`): `30 MN` in
 * French, `30 MIN` in English. A scenario says the number, so the match is
 * over both spellings and the step stays one sentence in either catalog.
 */
export function minutesPattern(count: number): RegExp {
  return new RegExp(`(^|\\D)${count}\\s+M(N|IN)\\b`);
}
