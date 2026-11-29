/**
 * Page composition for 3615 PRECOG.
 *
 * Every screen is a 40x25 Videotex page built with videotex-ui's `PageBuilder`.
 * These functions are pure: they take a snapshot of the game state and return a
 * `Page`, so they can be tested without a DOM. Anything interactive (menus,
 * input zones, the service row, the function keys) is a kit component laid over
 * the page by src/App.tsx at the rows declared in {@link ROW}.
 */
import { COLS, LAST_ROW, type Page } from 'videotex-ui';

import type {
  AccessLogEntry,
  CaseViewPage,
  Game,
  Message,
  PageRef,
  PrecogCase,
  ResolutionReport,
} from '../game';
import {
  FoldingPageBuilder,
  STATUS_LABEL,
  column,
  pad,
  prose,
  verbatim,
} from './format';
import { DEFAULT_LOCALE, type Locale } from '../i18n/locale';

/**
 * Rows and columns shared by the page text and the overlaid components.
 *
 * Every form's input rows stay in the top third of the page (row <= 8 of 25):
 * a phone keyboard covers roughly the bottom half of the viewport, the screen
 * is one fixed block that does not scroll, and a zone below the fold is typed
 * blind. The explanation, the tariff and the public-trace warning go under the
 * zones, where the keyboard may hide them without costing anything.
 */
export const ROW = {
  HEADER: 1,
  SOMMAIRE_TITLE: 4,
  SOMMAIRE_MENU: 9,
  BULLETIN_FIRST: 5,
  BULLETIN_SPACING: 3,
  CASE_MENU: 21,
  MAILBOX_MENU: 21,
  MESSAGE_TO: 3,
  MESSAGE_BODY: 5,
  CORRECTION_FIELD: 4,
  INTERVENTION_NAME: 4,
  INTERVENTION_CODE: 6,
  /** Highest row a form zone may use. See the note above. */
  FORM_FIELD_LIMIT: 8,
  RULE: 23,
  HINT: 24,
} as const;

export const COL = {
  MENU: 0,
  /** Where a menu item's label starts: the kit prints " N " then " " then the label. */
  MENU_LABEL: 4,
  TEXT: 1,
  MESSAGE_TO: 15,
} as const;

/**
 * Rows a zone's tap box may grow into. Five rows, split around the drawn row.
 *
 * The kit draws a zone one grid row high — 10.7 px on a 375 px phone, against
 * the 44 px the function keys hold (QA `t_ea95c9aa`, D3). 44 px is 4.2 of
 * those rows, so a box that reaches it spans five.
 *
 * Centring those five rows on the zone is what was tried first and backed out:
 * two boxes centred on rows two apart overlap, the zone rendered second wins
 * the overlap, and the only way to separate them is to move the zones five
 * rows apart — which puts the intervention's second zone nine pixels from a
 * landscape keyboard, undoing D1.
 *
 * Growing *away from the neighbour* costs no rows at all. The upper zone of a
 * pair takes the gap row and the rows above it, the lower zone takes the page
 * below (on a form, only text), and a lone zone splits the five evenly. A
 * box's overhang on each side is at most the rows it claims there, so two
 * zones one row apart stay disjoint whatever the cell height is, and every
 * zone draws on exactly the row it drew on before.
 *
 * `src/ui/Field.tsx` turns each entry into the two custom properties the
 * stylesheet reads; `src/App.tsx` hands each zone its own.
 */
export const TOUCH_ROWS = 5;

export const TOUCH = {
  /** Row 3, so three rows above; the gap row 4 carries the `TEXTE:` label. */
  MESSAGE_TO: { touchUp: 3, touchDown: 1 },
  /** Last zone of its form: down over the hint row and the explanation. */
  MESSAGE_BODY: { touchUp: 0, touchDown: 4 },
  /** Alone on its form — nothing to collide with, so centred on its row. */
  CORRECTION_FIELD: { touchUp: 2, touchDown: 2 },
  /** Row 4; the gap row 5 carries the `CODE DE LIEU:` label. */
  INTERVENTION_NAME: { touchUp: 3, touchDown: 1 },
  /** Last zone of its form. */
  INTERVENTION_CODE: { touchUp: 0, touchDown: 4 },
} as const;

/**
 * Printed under the zones of every form that opens the phone keyboard.
 *
 * The on-screen ENVOI key lives below the screen, and a soft keyboard covers
 * it at every phone viewport measured: all eight keys at 375x812, four at
 * 412x915, six at 812x375 (QA t_ea95c9aa, D1). The form is still
 * submittable — the zones carry `enterKeyHint="send"` (src/ui/Field.tsx) and
 * the kit lets Enter through to `FunctionKeys` while a zone has the focus, so
 * the keyboard's own return key is ENVOI — but nothing on screen said so.
 * This line is that fix: the key is reachable, the page now admits which one.
 *
 * It goes directly under the last zone rather than on the hint row at the
 * bottom, because row 24 is itself behind the keyboard at 375x812 and well
 * behind it in landscape, where only about the first nine rows survive.
 */
export const KEYBOARD_HINT = 'ENVOI = TOUCHE ENTREE DU CLAVIER';

/** The hint, one row under the form's last input zone. */
function keyboardHint(b: FoldingPageBuilder, lastFieldRow: number): void {
  b.moveTo(lastFieldRow + 1, COL.TEXT).print(KEYBOARD_HINT, { fg: 'cyan' });
}

/** Widest a menu label may be before the kit clips it. */
const MENU_LABEL_WIDTH = COLS - COL.MENU_LABEL - 1;

/** The index menu. Indices are wired to actions in src/App.tsx. */
export const SOMMAIRE_ITEMS = [
  'BULLETIN DES PREVISIONS',
  'JOURNAL D ACCES',
  'BOITE AUX LETTRES',
  'DEPOSER UN MESSAGE (1 MN)',
  'CLORE L EDITION EN COURS',
  'GUIDE DU SERVICE (1 MN)',
] as const;

export const MAILBOX_ITEMS = ['DEPOSER UN MESSAGE (1 MN)'] as const;

/** Case actions that no function key reaches; empty once the dossier is closed. */
export function caseItems(c: PrecogCase | null): string[] {
  if (!c || c.status !== 'PENDING') return [];
  return ['DEMANDER UNE INTERVENTION (3 MN)'];
}

/** Bulletin rows, as the Menu component prints them. */
export function bulletinItems(
  cases: readonly PrecogCase[],
  locale: Locale = DEFAULT_LOCALE,
): string[] {
  return cases.map((c) =>
    verbatim(
      `${column(c.id, 7, locale)} ${column(c.name, 18, locale)} ${
        STATUS_LABEL[c.status]
      }`,
      locale,
      MENU_LABEL_WIDTH,
    ),
  );
}

/** Cases the bulletin has room for (6 rows of three lines each). */
export const BULLETIN_CAPACITY = 6;
/** Access-log lines the register page has room for (two rows each). */
const LOG_CAPACITY = 9;
/** Messages the mailbox page has room for (four rows each). */
const MAILBOX_CAPACITY = 4;
/** Dossiers the resolution page has room for (three rows each). */
const RESOLUTION_CAPACITY = 5;

/** Everything a page needs to draw itself. Built from the game signals. */
export interface ScreenModel {
  page: PageRef;
  issue: number;
  units: number;
  playerName: string;
  /** Cases published up to the current issue, clipped to what fits. */
  bulletin: PrecogCase[];
  /** Access log of the current issue, oldest first. */
  log: AccessLogEntry[];
  mailbox: Message[];
  currentCase: PrecogCase | null;
  /** SUITE-reachable screens of the case in view. */
  caseView: CaseViewPage[];
  resolution: ResolutionReport | null;
}

/** Snapshot the game signals. Called inside a computed, so it stays reactive. */
export function screenModel(game: Game): ScreenModel {
  const page = game.page.value;
  return {
    page,
    issue: game.issue.value,
    units: game.units.value,
    playerName: game.playerName,
    bulletin: game.bulletin.value.slice(0, BULLETIN_CAPACITY),
    log: game.currentLog.value,
    mailbox: game.mailbox.value,
    currentCase: game.currentCase.value,
    caseView: page.caseId ? game.caseView(page.caseId) : [],
    resolution: game.lastResolution.value,
  };
}

/** Changes the progressive reveal: navigation redraws, typing does not. */
export function revealKeyOf(game: Game): string {
  const p = game.page.value;
  return [
    p.id,
    p.caseId ?? '',
    p.index ?? 0,
    game.issue.value,
    game.repaints.value,
  ].join('|');
}

// --- chrome ----------------------------------------------------------------

function header(b: FoldingPageBuilder, title: string, right: string): void {
  b.fill(ROW.HEADER, 0, 1, COLS, { bg: 'blue' });
  b.moveTo(ROW.HEADER, 1).print(verbatim(title, b.locale, 28), {
    fg: 'white',
    bg: 'blue',
  });
  const tag = verbatim(right, b.locale, 9);
  b.moveTo(ROW.HEADER, COLS - 1 - tag.length).print(tag, {
    fg: 'yellow',
    bg: 'blue',
  });
}

function hint(b: FoldingPageBuilder, text: string): void {
  b.moveTo(ROW.RULE, 0).print('-'.repeat(COLS), { fg: 'blue' });
  b.moveTo(ROW.HINT, 0).print(verbatim(text, b.locale, COLS - 1), {
    fg: 'cyan',
  });
}

/** Prints lines from `top`, dropping anything that would fall off the page. */
function lines(
  b: FoldingPageBuilder,
  top: number,
  col: number,
  text: readonly string[],
  attrs?: Parameters<FoldingPageBuilder['print']>[1],
  limit = LAST_ROW,
): number {
  let row = top;
  for (const line of text) {
    if (row > limit) break;
    const printable = verbatim(line, b.locale, COLS - col);
    if (printable.length > 0) b.moveTo(row, col).print(printable, attrs);
    row += 1;
  }
  return row;
}

function caseSummary(b: FoldingPageBuilder, c: PrecogCase, top: number): void {
  b.moveTo(top, COL.TEXT).print(`REF.: ${b.fold(c.id)}`, { fg: 'yellow' });
  b.moveTo(top + 1, COL.TEXT).print(`SUJET: ${verbatim(c.name, b.locale, 30)}`);
  b.moveTo(top + 2, COL.TEXT).print(
    verbatim(
      `DATE: ${b.fold(c.datetime)}   LIEU: ${b.fold(c.place)}`,
      b.locale,
      COLS - COL.TEXT,
    ),
  );
  b.moveTo(top + 3, COL.TEXT).print(
    `ETAT: ${column(STATUS_LABEL[c.status], 9, b.locale)} VERSION ${c.version}`,
    { fg: 'green' },
  );
}

/** Printed where a case is expected but the reference is gone. */
function unknownCase(b: FoldingPageBuilder, title: string): Page {
  header(b, title, 'ERREUR');
  b.moveTo(5, COL.TEXT).print('REFERENCE INCONNUE.', { fg: 'red' });
  hint(b, 'SOMMAIRE=INDEX  RETOUR=PAGE PRECEDENTE');
  return b.build();
}

// --- pages -----------------------------------------------------------------

function sommaire(m: ScreenModel, b: FoldingPageBuilder): Page {
  header(b, '3615 PRECOG', `N.${m.issue}`);
  // Rows 3-4 carry the double-size Title component.
  b.moveTo(6, COL.TEXT).print('BUREAU DE PREVISION DES DELITS', { fg: 'cyan' });
  b.moveTo(7, COL.TEXT).print(`ABONNE: ${verbatim(m.playerName, b.locale, 16)}`);
  b.moveTo(7, 24).print(`SOLDE: ${pad(`${m.units} MN`, 7)}`, { fg: 'yellow' });
  // Rows 9-14 carry the Menu component.
  b.moveTo(16, COL.TEXT).print(
    `DOSSIERS AU BULLETIN: ${m.bulletin.length}`,
    { fg: 'green' },
  );
  b.moveTo(17, COL.TEXT).print(
    `JOURNAL D ACCES: ${m.log.length} LIGNE(S)`,
    { fg: 'green' },
  );
  b.moveTo(19, COL.TEXT).print('TOUTE CONSULTATION EST PORTEE AU', {
    fg: 'magenta',
  });
  b.moveTo(20, COL.TEXT).print('JOURNAL, VISIBLE PAR TOUS LES ABONNES.', {
    fg: 'magenta',
  });
  hint(b, 'ENVOI=BULLETIN  SUITE=PAGE SUIVANTE');
  return b.build();
}

function bulletin(m: ScreenModel, b: FoldingPageBuilder): Page {
  header(b, 'BULLETIN DES PREVISIONS', `N.${m.issue}`);
  if (m.bulletin.length === 0) {
    b.moveTo(5, COL.TEXT).print('AUCUNE PREVISION PUBLIEE.');
    hint(b, 'SOMMAIRE=INDEX  SUITE=JOURNAL D ACCES');
    return b.build();
  }
  b.moveTo(3, COL.MENU_LABEL).print(
    `${pad('REF.', 8)}${pad('SUJET', 19)}ETAT`,
    { fg: 'cyan' },
  );
  m.bulletin.forEach((c, i) => {
    // Row BULLETIN_FIRST + i * 3 is the Menu item itself.
    const row = ROW.BULLETIN_FIRST + i * ROW.BULLETIN_SPACING;
    b.moveTo(row + 1, COL.MENU_LABEL).print(`${c.datetime}  ${c.place}`, {
      fg: 'white',
    });
    b.moveTo(row + 2, COL.MENU_LABEL).print(
      `VERSION ${c.version}  AMENDEMENTS: ${c.amendments.length}`,
      { fg: c.amendments.length > 0 ? 'magenta' : 'green' },
    );
  });
  hint(b, 'ENVOI=LIRE (2 MN)  SUITE=JOURNAL');
  return b.build();
}

function casePage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const c = m.currentCase;
  if (!c) return unknownCase(b, 'DOSSIER');
  const index = Math.min(m.page.index ?? 0, Math.max(0, m.caseView.length - 1));
  const view = m.caseView[index];
  header(b, c.id, `${index + 1}/${Math.max(1, m.caseView.length)}`);
  if (!view) {
    b.moveTo(5, COL.TEXT).print('PAGE VIDE.');
    hint(b, 'RETOUR=PAGE PRECEDENTE');
    return b.build();
  }
  b.moveTo(3, COL.TEXT).print(verbatim(view.title, b.locale, COLS - 2), {
    fg: 'yellow',
  });
  lines(b, 5, 0, prose(view.body, b.locale, COLS), undefined, 18);
  b.moveTo(19, COL.TEXT).print(
    `ETAT: ${column(STATUS_LABEL[c.status], 9, b.locale)} V${c.version}  ${
      b.fold(c.datetime)
    }`,
    { fg: 'green' },
  );
  // Row CASE_MENU carries the Menu component when the dossier is open.
  hint(
    b,
    c.status === 'PENDING'
      ? 'SUITE=PAGE  CORRECTION=6MN  ANNUL.=1MN'
      : 'DOSSIER CLOS. SUITE=PAGE  RETOUR=LISTE',
  );
  return b.build();
}

function logPage(m: ScreenModel, b: FoldingPageBuilder): Page {
  header(b, 'JOURNAL D ACCES', `N.${m.issue}`);
  b.moveTo(3, COL.TEXT).print('REGISTRE PUBLIC DES CONSULTATIONS', {
    fg: 'cyan',
  });
  if (m.log.length === 0) {
    b.moveTo(5, COL.TEXT).print('AUCUNE LIGNE POUR CE NUMERO.');
    hint(b, 'SUITE=BOITE AUX LETTRES  RETOUR=LISTE');
    return b.build();
  }
  const shown = m.log.slice(-LOG_CAPACITY);
  shown.forEach((entry, i) => {
    const row = 5 + i * 2;
    b.moveTo(row, COL.TEXT).print(
      verbatim(
        `${b.fold(entry.timestamp)}  ${b.fold(entry.caseId ?? 'SERVICE')}`,
        b.locale,
        COLS - COL.TEXT,
      ),
      { fg: 'cyan' },
    );
    b.moveTo(row + 1, COL.TEXT + 1).print(
      verbatim(entry.text, b.locale, COLS - 3),
    );
  });
  hint(b, 'SUITE=BOITE AUX LETTRES  RETOUR=LISTE');
  return b.build();
}

function mailbox(m: ScreenModel, b: FoldingPageBuilder): Page {
  header(b, 'BOITE AUX LETTRES', `N.${m.issue}`);
  b.moveTo(3, COL.TEXT).print(`MESSAGES DEPOSES: ${m.mailbox.length}`, {
    fg: 'cyan',
  });
  if (m.mailbox.length === 0) {
    b.moveTo(5, COL.TEXT).print('AUCUN MESSAGE DEPOSE.');
  } else {
    m.mailbox.slice(-MAILBOX_CAPACITY).forEach((msg, i) => {
      const row = 5 + i * 4;
      b.moveTo(row, COL.TEXT).print(`A: ${verbatim(msg.to, b.locale, 20)}`, {
        fg: 'yellow',
      });
      b.moveTo(row, 27).print(b.fold(msg.timestamp), { fg: 'cyan' });
      lines(
        b,
        row + 1,
        COL.TEXT + 1,
        prose(msg.body, b.locale, COLS - 3).slice(0, 2),
      );
    });
  }
  // Row MAILBOX_MENU carries the Menu component.
  hint(b, 'SOMMAIRE=INDEX  RETOUR=JOURNAL D ACCES');
  return b.build();
}

function messageForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  header(b, 'DEPOT DE MESSAGE', `${m.units} MN`);
  // Rows MESSAGE_TO and MESSAGE_BODY carry the InputField components: first
  // on the page, so the phone keyboard cannot cover what is being typed.
  b.moveTo(ROW.MESSAGE_TO, COL.TEXT).print('DESTINATAIRE:');
  b.moveTo(ROW.MESSAGE_BODY - 1, COL.TEXT).print('TEXTE:');
  keyboardHint(b, ROW.MESSAGE_BODY);
  b.moveTo(8, COL.TEXT).print('LE MESSAGE EST DEPOSE SOUS VOTRE NOM.', {
    fg: 'cyan',
  });
  b.moveTo(10, COL.TEXT).print('COUT: 1 MN', { fg: 'yellow' });
  b.moveTo(12, COL.TEXT).print('LE DEPOT EST PORTE AU JOURNAL:', {
    fg: 'magenta',
  });
  b.moveTo(13, COL.TEXT).print(
    verbatim(
      `MESSAGE DEPOSE PAR ${b.fold(m.playerName)}.`,
      b.locale,
      COLS - 2,
    ),
    { fg: 'magenta' },
  );
  hint(b, 'ENVOI=DEPOSER   ANNULATION=RENONCER');
  return b.build();
}

function correctionForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const c = m.currentCase;
  if (!c) return unknownCase(b, 'CORRECTION DE PAGE');
  header(b, 'CORRECTION DE PAGE', c.id);
  // Row CORRECTION_FIELD carries the InputField component, above the summary
  // of the dossier so the phone keyboard cannot cover it.
  b.moveTo(ROW.CORRECTION_FIELD - 1, COL.TEXT).print('MOTIF DE LA CORRECTION:');
  keyboardHint(b, ROW.CORRECTION_FIELD);
  caseSummary(b, c, 7);
  b.moveTo(12, COL.TEXT).print('UNE CORRECTION EST PUBLIEE: LA PAGE', {
    fg: 'magenta',
  });
  b.moveTo(13, COL.TEXT).print('GAGNE UNE VERSION ET UN AMENDEMENT', {
    fg: 'magenta',
  });
  b.moveTo(14, COL.TEXT).print('VISIBLE PAR TOUS LES ABONNES.', {
    fg: 'magenta',
  });
  b.moveTo(16, COL.TEXT).print('COUT: 6 MN', { fg: 'yellow' });
  hint(b, 'ENVOI=DEPOSER   ANNULATION=RENONCER');
  return b.build();
}

function annulationForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const c = m.currentCase;
  if (!c) return unknownCase(b, 'ANNULATION DE PAGE');
  header(b, 'ANNULATION DE PAGE', c.id);
  caseSummary(b, c, 3);
  b.moveTo(9, COL.TEXT).print('CONFIRMEZ-VOUS L ANNULATION DE', { fg: 'white' });
  b.moveTo(10, COL.TEXT).print('CETTE PAGE ?', { fg: 'white' });
  b.moveTo(12, COL.TEXT).print('L ANNULATION EST PORTEE AU JOURNAL', {
    fg: 'magenta',
  });
  b.moveTo(13, COL.TEXT).print('D ACCES SOUS VOTRE NOM.', { fg: 'magenta' });
  b.moveTo(15, COL.TEXT).print('COUT: 1 MN', { fg: 'yellow' });
  hint(b, 'ENVOI=CONFIRMER  ANNULATION=RENONCER');
  return b.build();
}

function interventionForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const c = m.currentCase;
  if (!c) return unknownCase(b, 'DEMANDE D INTERVENTION');
  header(b, 'DEMANDE D INTERVENTION', c.id);
  // Rows INTERVENTION_NAME and INTERVENTION_CODE carry the InputFields, at the
  // top of the page so the phone keyboard cannot cover either zone.
  b.moveTo(ROW.INTERVENTION_NAME - 1, COL.TEXT).print('NOM DU SUJET:');
  b.moveTo(ROW.INTERVENTION_CODE - 1, COL.TEXT).print('CODE DE LIEU:');
  keyboardHint(b, ROW.INTERVENTION_CODE);
  b.moveTo(9, COL.TEXT).print(`REF.: ${c.id}`, { fg: 'yellow' });
  b.moveTo(11, COL.TEXT).print('LE BUREAU N ACCEPTE QUE LES DEMANDES', {
    fg: 'cyan',
  });
  b.moveTo(12, COL.TEXT).print('DONT LE NOM DU SUJET ET LE CODE DE', {
    fg: 'cyan',
  });
  b.moveTo(13, COL.TEXT).print('LIEU CONCORDENT AVEC LA PAGE.', { fg: 'cyan' });
  b.moveTo(15, COL.TEXT).print('COUT: 3 MN', { fg: 'yellow' });
  b.moveTo(17, COL.TEXT).print('LA DEMANDE EST PORTEE AU JOURNAL.', {
    fg: 'magenta',
  });
  hint(b, 'ENVOI=TRANSMETTRE  ANNULATION=RENONCER');
  return b.build();
}

function resolution(m: ScreenModel, b: FoldingPageBuilder): Page {
  const r = m.resolution;
  if (!r) {
    header(b, 'FIN D EDITION', '');
    b.moveTo(5, COL.TEXT).print('AUCUNE EDITION CLOSE.');
    hint(b, 'SOMMAIRE=INDEX');
    return b.build();
  }
  header(b, `FIN D EDITION N.${r.issue}`, `${m.units} MN`);
  b.moveTo(3, COL.TEXT).print('ETAT DES DOSSIERS APRES CLOTURE:', {
    fg: 'cyan',
  });
  r.changes.slice(0, RESOLUTION_CAPACITY).forEach((change, i) => {
    const row = 5 + i * 3;
    const moved = change.from !== change.to;
    b.moveTo(row, COL.TEXT).print(
      `${column(change.caseId, 8, b.locale)}${column(
        STATUS_LABEL[change.from],
        9,
        b.locale,
      )} -> ${b.fold(STATUS_LABEL[change.to])}`,
      { fg: moved ? 'yellow' : 'white' },
    );
    lines(
      b,
      row + 1,
      COL.TEXT + 1,
      prose(change.reason, b.locale, COLS - 3).slice(0, 2),
      { fg: 'green' },
      20,
    );
  });
  if (r.playerNamed) {
    b.moveTo(21, COL.TEXT).print('UNE PAGE A VOTRE NOM PARAIT AU', {
      fg: 'red',
      blink: true,
    });
    b.moveTo(22, COL.TEXT).print('NUMERO SUIVANT.', { fg: 'red', blink: true });
  } else {
    b.moveTo(21, COL.TEXT).print('AUCUNE PAGE NOUVELLE NE VOUS NOMME.', {
      fg: 'green',
    });
  }
  hint(b, 'ENVOI=BULLETIN DU NUMERO SUIVANT');
  return b.build();
}

const GUIDE_KEYS = [
  'SOMMAIRE ... INDEX DU SERVICE',
  'GUIDE ...... CETTE PAGE (1 MN)',
  'SUITE ...... PAGE SUIVANTE',
  'RETOUR ..... PAGE PRECEDENTE',
  'REPETITION . REAFFICHER LA PAGE',
  'CORRECTION . CORRIGER LA PAGE EN COURS',
  'ANNULATION . ANNULER LA PAGE EN COURS',
  'ENVOI ...... VALIDER / CONSULTER',
];

function guide(m: ScreenModel, b: FoldingPageBuilder): Page {
  header(b, 'GUIDE DU SERVICE', `${m.units} MN`);
  b.moveTo(3, COL.TEXT).print('TOUCHES DU MINITEL:', { fg: 'cyan' });
  lines(b, 5, COL.TEXT, GUIDE_KEYS);
  b.moveTo(14, COL.TEXT).print('TARIFS:', { fg: 'cyan' });
  b.moveTo(15, COL.TEXT).print('LECTURE 2 MN    MESSAGE 1 MN');
  b.moveTo(16, COL.TEXT).print('CORRECTION 6 MN ANNULATION 1 MN');
  b.moveTo(17, COL.TEXT).print('INTERVENTION 3 MN');
  b.moveTo(19, COL.TEXT).print('TOUTE CONSULTATION EST PORTEE AU', {
    fg: 'magenta',
  });
  b.moveTo(20, COL.TEXT).print('JOURNAL D ACCES, VISIBLE PAR TOUS.', {
    fg: 'magenta',
  });
  hint(b, 'RETOUR=PAGE PRECEDENTE  SOMMAIRE=INDEX');
  return b.build();
}

/**
 * Draw the page named by `model.page`.
 *
 * `locale` is the locale the page is *printed* in: it picks the upper-casing
 * rules of the render-boundary fold (see `src/ui/format.ts`). Page text is the
 * only thing folded — the page title and the ARIA labels in `src/App.tsx` are
 * written for a human and stay as the catalog wrote them.
 */
export function buildPage(
  model: ScreenModel,
  locale: Locale = DEFAULT_LOCALE,
): Page {
  const b = new FoldingPageBuilder(locale);
  switch (model.page.id) {
    case 'SOMMAIRE':
      return sommaire(model, b);
    case 'BULLETIN':
      return bulletin(model, b);
    case 'CASE':
      return casePage(model, b);
    case 'LOG':
      return logPage(model, b);
    case 'MAILBOX':
      return mailbox(model, b);
    case 'MESSAGE':
      return messageForm(model, b);
    case 'CORRECTION':
      return correctionForm(model, b);
    case 'ANNULATION':
      return annulationForm(model, b);
    case 'INTERVENTION':
      return interventionForm(model, b);
    case 'RESOLUTION':
      return resolution(model, b);
    case 'GUIDE':
      return guide(model, b);
  }
}
