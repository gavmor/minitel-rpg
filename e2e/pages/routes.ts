/**
 * How a reader reaches each page of the service.
 *
 * A scenario that says *"the terminal is switched on showing the dossier"* is
 * stating where it starts, not how it got there — but **how** it got there is
 * load-bearing. Opening a dossier costs two minutes and writes a line into
 * the public access log; arriving at the access log through the bulletin
 * leaves RETOUR pointing at the bulletin, while arriving through the index
 * leaves it pointing at the index. A route that seeded `?entry=LOG` would
 * put the reader on the right page with the wrong balance, the wrong history
 * and an empty log, and every scenario that asserts on any of the three would
 * be asserting against a state no reader can be in.
 *
 * So every route below is *played*: boot into the right layer, then take the
 * menu entries and press the function keys a reader would. `?seed=` and
 * `?baud=off` (`pages/Terminal.ts`) are the only URL switches used, and they
 * pin the rng and turn off the 1200-baud reveal — neither changes what the
 * reader does.
 *
 * Each leg ends on a landmark assertion rather than a wait: the next leg
 * cannot act on a menu that is not drawn yet, and a route that silently lands
 * somewhere else fails here, naming the page, instead of three steps later in
 * the scenario that trusted it.
 */
import type { Locale, Terminal } from './Terminal';
import { type Bilingual, menuEntry } from './vocabulary';

/** Pages a scenario may ask to be shown, as the features name them. */
export type PageName =
  | 'home terminal'
  | 'mailbox'
  | 'junk mail'
  | 'raffle'
  | 'index'
  | 'bulletin'
  | 'dossier'
  | 'access log'
  | 'message form'
  | 'correction form'
  | 'cancellation form'
  | 'intervention form'
  | 'guide'
  | 'shortcuts'
  | 'kiosque'
  | '3611 annu'
  | '3615 taxi'
  | '3615 fleurs'
  | '3615 stage'
  | 'end of issue';

/**
 * The dossier every scenario that needs one opens.
 *
 * `PC-4417` is the issue-1 case whose hidden truth is `TRUE`, version 1 with
 * no amendments (`seedCases()`, `src/game/content.ts`) — the one a scenario
 * can quote a report line from without the amendment block moving it.
 */
export const DOSSIER = 'PC-4417';

/** Something the page prints that no other page does, in either catalog. */
const LANDMARK: Readonly<Record<PageName, Bilingual>> = {
  'home terminal': { fr: 'POSTE ABONNE', en: 'HOME TERMINAL' },
  mailbox: { fr: 'BOITE AUX LETTRES', en: 'MAILBOX' },
  'junk mail': { fr: 'MESSAGE PUBLICITAIRE', en: 'PROMOTIONAL MAIL' },
  raffle: { fr: 'GRAND TIRAGE 3615', en: '3615 SWEEPSTAKES' },
  index: { fr: 'BUREAU DE PREVISION', en: 'BUREAU OF OFFENCE PREDICTION' },
  bulletin: { fr: 'BULLETIN DES PREVISIONS', en: 'PREDICTION BULLETIN' },
  dossier: { fr: DOSSIER, en: DOSSIER },
  'access log': { fr: "JOURNAL D'ACCES", en: 'ACCESS LOG' },
  'message form': { fr: 'DEPOT DE MESSAGE', en: 'FILING A MESSAGE' },
  'correction form': { fr: 'CORRECTION DE PAGE', en: 'PAGE CORRECTION' },
  'cancellation form': { fr: 'ANNULATION DE PAGE', en: 'PAGE CANCELLATION' },
  'intervention form': {
    fr: "DEMANDE D'INTERVENTION",
    en: 'INTERVENTION REQUEST',
  },
  guide: { fr: 'GUIDE DU SERVICE', en: 'GUIDE TO THE SERVICE' },
  shortcuts: { fr: 'RACCOURCIS CLAVIER', en: 'KEYBOARD SHORTCUTS' },
  kiosque: { fr: '3615 KIOSQUE', en: '3615 KIOSQUE' },
  '3611 annu': { fr: '3611 ANNUAIRE', en: '3611 DIRECTORY' },
  '3615 taxi': { fr: '3615 ALLO TAXI', en: '3615 CALL A CAB' },
  '3615 fleurs': { fr: '3615 TELEFLEURS', en: '3615 FLOWERS' },
  '3615 stage': { fr: '3615 FORMATION', en: '3615 TRAINING' },
  'end of issue': { fr: "FIN D'EDITION", en: 'END OF ISSUE' },
};

/** The page each route starts from, so a route is never written twice. */
const VIA: Partial<Record<PageName, PageName>> = {
  mailbox: 'home terminal',
  'junk mail': 'mailbox',
  raffle: 'mailbox',
  bulletin: 'index',
  dossier: 'bulletin',
  'access log': 'bulletin',
  'message form': 'index',
  'correction form': 'dossier',
  'cancellation form': 'dossier',
  'intervention form': 'dossier',
  guide: 'index',
  shortcuts: 'index',
  kiosque: 'index',
  'end of issue': 'index',
  '3611 annu': 'kiosque',
  '3615 taxi': 'kiosque',
  '3615 fleurs': 'kiosque',
  '3615 stage': 'kiosque',
};

/** The Teletel code each userspace service answers on. */
const DIAL_CODE: Partial<Record<PageName, string>> = {
  '3611 annu': '3611 ANNU',
  '3615 taxi': '3615 TAXI',
  '3615 fleurs': '3615 FLEURS',
  '3615 stage': '3615 STAGE',
};

/** The last leg of each route: what the reader does on the page it comes from. */
async function arrive(terminal: Terminal, name: PageName): Promise<void> {
  const locale = terminal.locale;
  const choose = async (key: string) => {
    await chooseEntry(terminal, key);
  };

  switch (name) {
    // --- the two places a session can open on ------------------------------
    case 'home terminal':
      await terminal.switchOn({ mode: 'inbox' });
      return;
    case 'index':
      await terminal.switchOn({ mode: 'live' });
      return;

    // --- Layer 0 -----------------------------------------------------------
    case 'mailbox':
      await choose('MAILBOX');
      return;
    case 'junk mail':
      // The first flyer of the inbox: the mailbox lists its flyers in seed
      // order and puts the coupon last.
      await choose('JUNK-1');
      return;
    case 'raffle':
      await choose('SWEEPSTAKES');
      return;

    // --- the Bureau --------------------------------------------------------
    case 'bulletin':
      await choose('BULLETIN');
      return;
    case 'dossier':
      // Opening a dossier is a charged read, which is why it is done rather
      // than seeded: the two minutes and the access-log line are the state
      // the scenarios downstream assert on.
      await terminal.currentPage.choose(DOSSIER);
      return;
    case 'access log':
      // Through the bulletin, so RETOUR goes back to the bulletin.
      await terminal.keys.press('SUITE');
      return;
    case 'message form':
      await choose('MESSAGE');
      return;
    case 'correction form':
      await terminal.keys.press('CORR.');
      return;
    case 'cancellation form':
      await terminal.keys.press('ANNUL.');
      return;
    case 'intervention form':
      await choose('INTERVENTION');
      return;
    case 'guide':
      await choose('GUIDE');
      return;
    case 'end of issue':
      await choose('CLOSE');
      return;

    // --- the terminal's own pages ------------------------------------------
    case 'shortcuts':
      // The `?` keycap rather than the `?` key: row 24 offers it on the
      // index, so this route works on a phone as well as at a desk.
      await terminal.keys.press('?');
      return;

    // --- the Kiosque and the public network --------------------------------
    case 'kiosque':
      await choose('KIOSQUE');
      return;
    case '3611 annu':
    case '3615 taxi':
    case '3615 fleurs':
    case '3615 stage': {
      const code = DIAL_CODE[name];
      if (!code) throw new Error(`No Teletel code for ${name}`);
      await terminal.zone(serviceCodeZone(locale)).type(code);
      await terminal.keys.press('ENVOI');
      return;
    }
  }
}

/** The dialer's accessible name, which is the one zone a route types into. */
function serviceCodeZone(locale: Locale): string {
  return locale === 'fr' ? 'Code service' : 'Service code';
}

/** Choose a menu entry by what it is for, in whichever catalog is on screen. */
export async function chooseEntry(
  terminal: Terminal,
  key: string,
): Promise<void> {
  const target = menuEntry(key, terminal.locale);
  if (target.kind === 'position') {
    await terminal.currentPage.chooseNumber(target.index);
    return;
  }
  await terminal.currentPage.choose(target.label);
}

/**
 * Switch the terminal on and walk it to `name`, checking it arrives.
 *
 * Recursive on {@link VIA}: every page states the one page it is reached
 * from, so a route is written once and the chain to it is assembled here.
 */
export async function routeTo(
  terminal: Terminal,
  name: PageName,
): Promise<void> {
  const from = VIA[name];
  if (from) await routeTo(terminal, from);
  await arrive(terminal, name);
  await terminal.expectText(LANDMARK[name][terminal.locale]);
}

/** Every page name a scenario may use, for the error message when it mistypes. */
export const PAGE_NAMES = Object.keys(LANDMARK) as PageName[];

export function asPageName(value: string): PageName {
  const name = value.trim().toLowerCase() as PageName;
  if (!PAGE_NAMES.includes(name)) {
    throw new Error(
      `Unknown page "${value}". The service has: ${PAGE_NAMES.join(', ')}`,
    );
  }
  return name;
}
