import { beforeEach, describe, expect, it } from 'vitest';
import { COLS, ROWS, pageToPlainText, pageToText } from 'videotex-ui';

import {
  COSTS,
  constantRng,
  createGame,
  steppingClock,
  type Game,
  type PageId,
} from '../game';
import { DEFAULT_LOCALE, locale } from '../i18n';
import { ROW } from './layout';
import {
  buildInfoPage,
  buildPage,
  bulletinItems,
  keyboardHintText,
  screenModel,
} from './pages';

beforeEach(() => {
  locale.value = DEFAULT_LOCALE;
});

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);
const newGame = () => createGame({ clock: AT(), rng: constantRng(0.999) });

/** The page as 25 lines of text, which is what the screen actually shows. */
function textOf(game: Game): string {
  return pageToText(buildPage(screenModel(game)));
}

function linesOf(game: Game): string[] {
  return textOf(game).split('\n');
}

describe('page geometry', () => {
  const ALL: PageId[] = [
    'SOMMAIRE',
    'BULLETIN',
    'CASE',
    'LOG',
    'MAILBOX',
    'MESSAGE',
    'CORRECTION',
    'ANNULATION',
    'INTERVENTION',
    'RESOLUTION',
    'GUIDE',
  ];

  it('draws every page as a 40x25 Videotex page', () => {
    const game = newGame();
    for (const id of ALL) {
      game.page.value = { id, caseId: 'PC-4417', index: 0 };
      const page = buildPage(screenModel(game));
      expect(page.cells, id).toHaveLength(ROWS);
      for (const row of page.cells) expect(row, id).toHaveLength(COLS);
      // Nothing may spill past the right edge into the next row.
      for (const line of pageToText(page).split('\n')) {
        expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(COLS);
      }
    }
  });

  it('never prints the hidden truth of a case', () => {
    const game = newGame();
    for (const id of ALL) {
      for (let index = 0; index < 6; index += 1) {
        game.page.value = { id, caseId: 'PC-4419', index };
        const text = textOf(game);
        expect(text, id).not.toContain('SELF_CAUSED');
        expect(text, id).not.toContain('TRUE');
        expect(text, id).not.toContain('FALSE');
      }
    }
  });
});

describe('bulletin', () => {
  // The id / subject / status line of each case is a kit Menu item, so that
  // arrow keys, digit jump and the roving tabindex come for free; the page
  // under it carries the date, the place code and the amendment trail.
  it('lists id, subject and status as selectable rows', () => {
    const game = newGame();
    const items = bulletinItems(game.bulletin.value);
    expect(items).toHaveLength(3);
    expect(items[0]).toContain('PC-4417');
    expect(items[0]).toContain('MARCHAND, CLAUDE');
    expect(items[0]).toContain('EN COURS');
  });

  it('prints date, place code and the amendment trail under each row', () => {
    const game = newGame();
    game.page.value = { id: 'BULLETIN' };
    const text = textOf(game);
    expect(text).toContain('BULLETIN DES PREVISIONS');
    expect(text).toContain('12/03 19:40');
    expect(text).toContain('PL. 75015-C');
    // The amendment trail is the evidence the player reasons from.
    expect(text).toContain('VERSION 3  AMENDEMENTS: 2');
  });

  it('keeps every menu label inside the 40-column grid', () => {
    const game = newGame();
    for (const label of bulletinItems(game.bulletin.value)) {
      // " N " + " " + label must still fit on a row.
      expect(label.length + 4).toBeLessThanOrEqual(COLS);
    }
  });

  it('shows a status change after the issue resolves', () => {
    const game = newGame();
    game.readCase('PC-4419');
    game.resolveIssue();
    game.page.value = { id: 'BULLETIN' };
    expect(bulletinItems(game.bulletin.value).join('\n')).toContain('CONSTATE');
  });
});

describe('case pages', () => {
  it('pages the majority report, then the precog readings', () => {
    const game = newGame();
    game.readCase('PC-4418');
    const view = game.caseView('PC-4418');
    expect(view.length).toBeGreaterThan(3);

    game.page.value = { id: 'CASE', caseId: 'PC-4418', index: 0 };
    expect(textOf(game)).toContain('RAPPORT MAJORITAIRE  PC-4418  VERSION 3');
    expect(linesOf(game)[1]).toContain('1/' + view.length);

    const dissent = view.findIndex((p) => p.title.values?.dissenting === 'yes');
    expect(dissent).toBeGreaterThan(0);
    game.page.value = { id: 'CASE', caseId: 'PC-4418', index: dissent };
    expect(textOf(game)).toContain('(MINORITAIRE)');

    const amendments = view.findIndex((p) => p.kind === 'AMENDMENTS');
    game.page.value = { id: 'CASE', caseId: 'PC-4418', index: amendments };
    expect(textOf(game)).toContain('V3: LIEU PORTE DE PL. 75012-B');
  });

  it('answers an unknown reference instead of crashing', () => {
    const game = newGame();
    game.page.value = { id: 'CASE', caseId: 'PC-9999', index: 0 };
    expect(textOf(game)).toContain('REFERENCE INCONNUE');
  });
});

describe('access log', () => {
  it("prints 'CONSULTE PAR <abonne>' for a read", () => {
    const game = createGame({
      clock: AT(),
      rng: constantRng(0.999),
      playerName: 'DURAND',
    });
    game.readCase('PC-4417');
    game.page.value = { id: 'LOG' };
    const text = textOf(game);
    // The catalog spells the elision with a real apostrophe; the fold turns
    // the curly one into `'` rather than into the space the page used to use.
    expect(text).toContain("JOURNAL D'ACCES");
    expect(text).toContain('CONSULTE PAR DURAND');
    expect(text).toContain('PC-4417');
  });

  it('says so when the register is empty', () => {
    const game = newGame();
    game.page.value = { id: 'LOG' };
    expect(textOf(game)).toContain('AUCUNE LIGNE POUR CE NUMERO.');
  });
});

describe('mailbox and forms', () => {
  it('lists deposited messages', () => {
    const game = newGame();
    game.sendMessage('BUREAU', 'LA PAGE PC-4418 A CHANGE DEUX FOIS.');
    game.page.value = { id: 'MAILBOX' };
    const text = textOf(game);
    expect(text).toContain('A: BUREAU');
    expect(text).toContain('LA PAGE PC-4418 A CHANGE DEUX FOIS.');
  });

  it('prices every form and names the public trace', () => {
    const game = newGame();
    const at = (id: PageId) => {
      game.page.value = { id, caseId: 'PC-4417' };
      return textOf(game);
    };
    expect(at('MESSAGE')).toContain(`COUT: ${COSTS.MESSAGE} MN`);
    expect(at('MESSAGE')).toContain('MESSAGE DEPOSE PAR DURAND.');
    expect(at('CORRECTION')).toContain(`COUT: ${COSTS.CORRECTION} MN`);
    expect(at('ANNULATION')).toContain(`COUT: ${COSTS.ANNULATION} MN`);
    expect(at('ANNULATION')).toContain("CONFIRMEZ-VOUS L'ANNULATION");
    expect(at('INTERVENTION')).toContain(`COUT: ${COSTS.INTERVENTION} MN`);
  });

  it('does not give away the subject on the intervention form', () => {
    const game = newGame();
    game.page.value = { id: 'INTERVENTION', caseId: 'PC-4417' };
    const text = textOf(game);
    expect(text).toContain('PC-4417');
    expect(text).not.toContain('MARCHAND, CLAUDE');
    expect(text).not.toContain('PL. 75015-C');
  });

  /**
   * The phone keyboard covers the on-screen ENVOI key at every viewport QA
   * measured, and in landscape it covers everything below about row 9 of the
   * screen too. So the line that names the way out has to sit with the zones,
   * in the band that survives — and only forms with a zone need it, since no
   * keyboard opens on ANNULATION.
   */
  it('tells the player the keyboard key that is ENVOI, next to the zones', () => {
    const game = newGame();
    const WITH_ZONES: PageId[] = ['MESSAGE', 'CORRECTION', 'INTERVENTION'];
    const hint = keyboardHintText();

    for (const id of WITH_ZONES) {
      game.page.value = { id, caseId: 'PC-4417' };
      const lines = linesOf(game);
      const row = lines.findIndex((line) => line.includes(hint));
      expect(row, id).toBeGreaterThan(0);
      expect(
        row,
        `${id}: the hint is below the fold in landscape`,
      ).toBeLessThanOrEqual(ROW.FORM_FIELD_LIMIT + 1);
    }

    // ANNULATION opens no keyboard: it has no zone to focus.
    game.page.value = { id: 'ANNULATION', caseId: 'PC-4417' };
    expect(textOf(game)).not.toContain(hint);
  });
});

describe('resolution page', () => {
  it('shows the status each dossier moved to and why', () => {
    const game = newGame();
    game.readCase('PC-4419');
    game.resolveIssue();
    const text = textOf(game);
    expect(text).toContain("FIN D'EDITION N.1");
    expect(text).toContain('PC-4419');
    expect(text).toContain('EN COURS  -> CONSTATE');
    expect(text).toContain('PAGE CONSULTEE. PREVISION REALISEE.');
    expect(text).toContain('AUCUNE PAGE NOUVELLE NE VOUS NOMME.');
  });

  it('warns when the Bureau names the player', () => {
    const game = createGame({ clock: AT(), rng: constantRng(0) });
    game.readCase('PC-4417');
    game.resolveIssue();
    expect(textOf(game)).toContain('UNE PAGE A VOTRE NOM PARAIT AU');
  });
});

describe('guide', () => {
  it('documents all eight Minitel keys and the tariff', () => {
    const game = newGame();
    game.page.value = { id: 'GUIDE' };
    const text = textOf(game);
    for (const key of [
      'SOMMAIRE',
      'GUIDE',
      'SUITE',
      'RETOUR',
      'REPETITION',
      'CORRECTION',
      'ANNULATION',
      'ENVOI',
    ]) {
      expect(text, key).toContain(key);
    }
    expect(text).toContain('LECTURE 2 MN');
  });
});

describe('accessible text', () => {
  it('exposes the page to screen readers as plain lines', () => {
    const game = newGame();
    game.page.value = { id: 'SOMMAIRE' };
    const spoken = pageToPlainText(buildPage(screenModel(game)));
    expect(spoken.join(' ')).toContain('BUREAU DE PREVISION DES DELITS');
  });
});

describe('info page (?)', () => {
  it('draws a 40x25 Videotex page listing Minitel and terminal shortcuts in both locales', () => {
    for (const loc of ['fr', 'en'] as const) {
      locale.value = loc;
      const page = buildInfoPage(false);
      const rendered = pageToText(page).split('\n');
      expect(rendered).toHaveLength(ROWS);
      for (const line of rendered) {
        expect(line.length).toBeLessThanOrEqual(COLS);
      }
      const joined = rendered.join('\n');
      expect(joined).toContain('HOME/F6');
      expect(joined).toContain('ENTER/F1');
      expect(joined).toContain(loc === 'fr' ? 'RACCOURCIS CLAVIER' : 'KEYBOARD SHORTCUTS');
      expect(joined).toContain(loc === 'fr' ? 'FRANCAIS' : 'ENGLISH');
    }
  });
});
