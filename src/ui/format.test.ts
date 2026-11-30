import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { COLS, pageToText } from 'videotex-ui';

import {
  constantRng,
  createGame,
  steppingClock,
  type Game,
  type Message,
  type PageId,
  type PrecogCase,
} from '../game';
import {
  FOLD_MAP,
  FoldingPageBuilder,
  column,
  fold,
  prose,
  verbatim,
  wrap,
} from './format';
import {
  DEFAULT_LOCALE,
  LOCALES,
  catalogs,
  locale,
  type MessageId,
  type TextRef,
} from '../i18n';
import { buildPage, screenModel, type ScreenModel } from './pages';

/**
 * What a Videotex cell can hold once the Bureau has folded it: printable
 * ASCII, space to `~`. Rejects tabs, carriage returns and every accented or
 * typographic character — rows are split on `\n` first, so a newline is the
 * only control character a page may contain.
 */
const PRINTABLE_ASCII = /^[\x20-\x7E]*$/;

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);
const newGame = () => createGame({ clock: AT(), rng: constantRng(0.999) });

const ALL_PAGES: PageId[] = [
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

describe('fold', () => {
  it('spells out every character the teleprinter does not have', () => {
    for (const [char, expected] of Object.entries(FOLD_MAP)) {
      expect(fold(char), `U+${char.codePointAt(0)?.toString(16)}`).toBe(
        expected,
      );
    }
  });

  it('leaves every entry of the map printable ASCII', () => {
    for (const expected of Object.values(FOLD_MAP)) {
      expect(expected).toMatch(PRINTABLE_ASCII);
    }
  });

  it('folds accented French to unaccented upper-case ASCII', () => {
    expect(fold('Élodie Lefèvre-Châtelet')).toBe('ELODIE LEFEVRE-CHATELET');
    expect(fold('un vol à l’étalage')).toBe("UN VOL A L'ETALAGE");
    expect(fold('« cœur », dit-il…')).toBe('"COEUR", DIT-IL...');
    expect(fold('prévision démentie — rien')).toBe('PREVISION DEMENTIE - RIEN');
  });

  it('drops the spacing that French punctuation brings with it', () => {
    // A clean catalog quotes with no-break spaces inside the guillemets and a
    // narrow one before a high mark. Neither is worth a column here.
    expect(fold('«\u00A0cœur\u00A0»')).toBe('"COEUR"');
    expect(fold('urgence\u202F: oui\u202F!')).toBe('URGENCE: OUI!');
    expect(fold(`prix\u202F: 3\u00A0000\u202F€`)).toBe('PRIX: 3 000 EUR');
    // An ordinary space the writer typed is the writer's business.
    expect(fold('ETAT : EN COURS')).toBe('ETAT : EN COURS');
  });

  it('folds the spaces Intl emits into ordinary ones', () => {
    // fr groups thousands with U+202F and dates with U+00A0.
    const grouped = new Intl.NumberFormat('fr').format(12345);
    expect(grouped).not.toMatch(PRINTABLE_ASCII);
    expect(fold(grouped)).toBe('12 345');
    expect(fold('09/03\u00A021:00')).toBe('09/03 21:00');
  });

  it('folds an accented letter that has no entry of its own', () => {
    // No Ǎ in the map: the combining mark is stripped after the map runs.
    expect(FOLD_MAP['Ǎ']).toBeUndefined();
    expect(fold('Ǎ')).toBe('A');
    expect(fold('ē')).toBe('E');
    // A decomposed é (e + U+0301) folds like the precomposed one.
    expect(fold('e\u0301v\u00e9nement')).toBe('EVENEMENT');
  });

  it('is idempotent: folding folded text changes nothing', () => {
    const once = fold('Révision demandée : « urgence » — merci…');
    expect(fold(once)).toBe(once);
    expect(once).toMatch(PRINTABLE_ASCII);
  });

  it('upper-cases with the locale it is given', () => {
    expect(fold('message', 'en')).toBe('MESSAGE');
    expect(fold('message', 'fr')).toBe('MESSAGE');
    // Turkish upper-cases i as İ; the result is still ASCII after folding,
    // which shows the locale really reaches toLocaleUpperCase.
    expect(fold('i', 'tr')).toBe('I');
  });

  it('keeps anything that is neither mapped nor accented, so tests can see it', () => {
    // The render tests below are what makes this fail loudly.
    expect(fold('♥')).toBe('♥');
    expect(fold('♥')).not.toMatch(PRINTABLE_ASCII);
  });
});

describe('fold before measuring', () => {
  it('wraps on the folded width, not the raw one', () => {
    // 40 columns of raw UTF-8; 41 once Œ becomes OE.
    const raw = `${'MOT '.repeat(9)}CŒUR`;
    expect(raw).toHaveLength(COLS);
    expect(fold(raw)).toHaveLength(COLS + 1);

    // Wrapping the raw string would leave one row that overflows the screen.
    expect(wrap(raw, COLS)).toHaveLength(1);
    expect(fold(wrap(raw, COLS)[0]).length).toBeGreaterThan(COLS);

    // prose() folds first, so every row fits.
    const rows = prose(raw, 'fr', COLS);
    expect(rows).toHaveLength(2);
    expect(rows[rows.length - 1]).toBe('COEUR');
    for (const row of rows) expect(row.length).toBeLessThanOrEqual(COLS);
  });

  it('keeps explicit line breaks in prose', () => {
    expect(prose('UN\nDEUX', 'fr', COLS)).toEqual(['UN', 'DEUX']);
  });

  it('never re-flows a verbatim row, it cuts it', () => {
    const rule = 'SOMMAIRE ... INDEX DU SERVICE ET DES TARIFS DE 1986';
    expect(verbatim(rule, 'fr', COLS)).toHaveLength(COLS);
    expect(verbatim(rule, 'fr', COLS)).not.toContain('\n');
    // The ellipsis of a legend row survives as three dots, cut to width.
    expect(verbatim('GUIDE… PAGE', 'fr', COLS)).toBe('GUIDE... PAGE');
  });

  it('lines columns up on the folded text', () => {
    // pad() on the raw value would count Œ as one column and misalign the row.
    expect(column('CŒUR', 6)).toBe('COEUR ');
    expect(column('CŒUR', 6)).toHaveLength(6);
    expect(column('CŒURS', 5)).toBe('COEUR');
  });
});

describe('FoldingPageBuilder', () => {
  it('folds what it prints onto the page', () => {
    const page = new FoldingPageBuilder('fr')
      .moveTo(3, 0)
      .print('Évènement : «\u00A0cœur\u00A0» …')
      .build();
    expect(pageToText(page).split('\n')[3]).toBe('EVENEMENT : "COEUR" ...');
  });

  it('carries its locale for callers that must fold before padding', () => {
    const b = new FoldingPageBuilder('en');
    expect(b.locale).toBe('en');
    expect(b.fold('déjà vu')).toBe('DEJA VU');
  });
});

/** Accented, curly, Intl-spaced values in every field a page prints. */
function accentedModel(game: Game, id: PageId): ScreenModel {
  game.page.value = { id, caseId: 'PC-4417', index: 0 };
  const m = screenModel(game);
  const dirtyCase = (c: PrecogCase): PrecogCase => ({
    ...c,
    name: 'LEFÈVRE-CŒUR, ÉLODIE',
    place: 'PL. 75015\u2011C',
    datetime: '12/03\u00A019:40',
  });
  const dirtyMessage = (msg: Message): Message => ({
    ...msg,
    to: 'Commissariat du Châtelet',
    body: 'Révision demandée : « la prévision n’a pas tenu » — merci…',
  });
  return {
    ...m,
    playerName: 'Élodie Lefèvre',
    bulletin: m.bulletin.map(dirtyCase),
    currentCase: m.currentCase ? dirtyCase(m.currentCase) : null,
    caseView: m.caseView.map((v) => ({
      ...v,
      title: dirty('case.dirty.title'),
      body: [
        { mode: 'verbatim', text: dirty('case.dirty.title') },
        { mode: 'rule' },
        { mode: 'blank' },
        { mode: 'prose', text: dirty('case.dirty.body') },
      ],
    })),
    log: m.log,
    mailbox: m.mailbox.map(dirtyMessage),
    resolution: m.resolution
      ? {
          ...m.resolution,
          changes: m.resolution.changes.map((change) => ({
            ...change,
            reason: dirty('case.dirty.reason'),
          })),
        }
      : m.resolution,
  };
}

/**
 * Three catalog entries that exist only for these tests, carrying every kind
 * of character a clean UTF-8 catalog can hold: guillemets with no-break
 * spaces inside them, a curly apostrophe, an em dash, a degree sign and an
 * ellipsis. They are installed into the live catalogs rather than passed in
 * as plain strings, because what is under test is the path a *catalog* string
 * takes to the screen.
 */
const DIRTY = {
  'case.dirty.title': 'Rapport majoritaire — prévision n° 3',
  'case.dirty.body':
    'Le Bureau a prévu l’événement : « un vol à l’étalage », rue de l’Œuf, à 19 h 40… La prévision est ferme.',
  'case.dirty.reason': 'Prévision démentie — le sujet n’a rien fait…',
} as const;

/** The cast is the point: these ids are in the catalogs only while testing. */
const dirty = (id: keyof typeof DIRTY): TextRef => ({ id: id as MessageId });

beforeAll(() => {
  for (const shipped of LOCALES) {
    Object.assign(catalogs[shipped] as Record<string, string>, DIRTY);
  }
});

afterEach(() => {
  locale.value = DEFAULT_LOCALE;
});

describe('the page body is folded, whatever the catalog holds', () => {
  for (const where of LOCALES) {
    it(`prints every ${where} page as printable ASCII, 40 columns wide`, () => {
      const game = newGame();
      game.readCase('PC-4417');
      game.sendMessage('BUREAU', 'LA PAGE PC-4418 A CHANGE DEUX FOIS.');
      game.resolveIssue();

      locale.value = where;
      for (const id of ALL_PAGES) {
        const page = buildPage(accentedModel(game, id));
        const rows = pageToText(page).split('\n');
        expect(rows, id).toHaveLength(25);
        for (const [i, row] of rows.entries()) {
          expect(row, `${id} row ${i}: ${JSON.stringify(row)}`).toMatch(
            PRINTABLE_ASCII,
          );
          expect(row.length, `${id} row ${i}`).toBeLessThanOrEqual(COLS);
        }
      }
    });
  }

  it('really did transform the accented values it was given', () => {
    const game = newGame();
    const text = pageToText(buildPage(accentedModel(game, 'BULLETIN')));
    expect(text).toContain('12/03 19:40');
    expect(text).toContain('PL. 75015-C');
    expect(text).not.toContain('È');
    expect(text).not.toContain('\u00A0');
  });

  it('folds the prose of a case page without overflowing a row', () => {
    const game = newGame();
    game.readCase('PC-4417');
    const text = pageToText(buildPage(accentedModel(game, 'CASE')));
    expect(text).toContain("L'ETALAGE");
    expect(text).toContain('RAPPORT MAJORITAIRE - PREVISION N. 3');
    for (const row of text.split('\n')) {
      expect(row.length).toBeLessThanOrEqual(COLS);
    }
  });
});
