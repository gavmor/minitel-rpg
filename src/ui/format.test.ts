import { COLS, pageToText } from 'videotex-ui';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import {
  type AccessLogEntry,
  constantRng,
  createGame,
  type Game,
  type Message,
  type PageId,
  type PrecogCase,
  steppingClock,
} from '../game';
import {
  catalogs,
  DEFAULT_LOCALE,
  LOCALES,
  type Locale,
  locale,
  type MessageId,
  type TextRef,
} from '../i18n';
import {
  column,
  FOLD_MAP,
  FoldingPageBuilder,
  fold,
  prose,
  verbatim,
  wrap,
} from './format';
import { buildPage, type ScreenModel, screenModel } from './pages';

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
    expect(FOLD_MAP.Ǎ).toBeUndefined();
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

/**
 * The longest values the service can be asked to print, as against the
 * dirtiest.
 *
 * `accentedModel` asks whether the folder copes with the *characters* a clean
 * UTF-8 catalog and `Intl` produce. This asks whether the pages cope with the
 * *lengths*: a four-figure tally (grouped with U+202F in French and a comma
 * in English), a subject name at the 30 columns the intervention zone
 * captures, and a date written out with the longest weekday and month either
 * language has — which is also the shape `Intl` fills with no-break spaces.
 *
 * The model is built per locale, because the worst case is not the same
 * string in both.
 */
const WORST = {
  /** The 30 columns of the intervention form's name zone. */
  name: 'MARCHAND-TOUSSAINT, JEAN-LOUIS',
  /** The 20 columns of the message form's recipient zone. */
  recipient: 'COMMISSARIAT 75015-C',
  place: 'PL. 92044\u2011A',
  /** Four figures: more than any page reaches, which is the point. */
  tally: 1234,
  /** A balance a long session could not reach, grouped in both languages. */
  units: 9999,
  version: 99,
} as const;

/** `mercredi 30 septembre à 19:40` / `Wednesday, September 30 at 07:40 PM`. */
function longestDate(when: Locale): string {
  return new Intl.DateTimeFormat(when, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(2026, 8, 30, 19, 40));
}

function worstCaseModel(game: Game, id: PageId, when: Locale): ScreenModel {
  const m = accentedModel(game, id);
  const stamp = longestDate(when);
  const stretch = (c: PrecogCase): PrecogCase => ({
    ...c,
    name: WORST.name,
    place: WORST.place,
    datetime: stamp,
    version: WORST.version,
  });
  const entry = (_: unknown, seq: number): AccessLogEntry => ({
    seq,
    issue: m.issue,
    caseId: 'PC-4417',
    kind: 'CONSULTE',
    actor: WORST.name,
    timestamp: stamp,
    text: { id: 'log.consulte', values: { actor: WORST.name } },
  });
  const message = (_: unknown, seq: number): Message => ({
    seq,
    issue: m.issue,
    to: WORST.recipient,
    body: 'Révision demandée\u202f: « la prévision n’a pas tenu » — merci…',
    timestamp: stamp,
  });
  return {
    ...m,
    units: WORST.units,
    playerName: WORST.name,
    bulletin: m.bulletin.map(stretch),
    currentCase: m.currentCase ? stretch(m.currentCase) : null,
    // The pages slice these to what they have room for; the tally they print
    // is the whole length, which is what makes it four figures.
    log: Array.from({ length: WORST.tally }, entry),
    mailbox: Array.from({ length: WORST.tally }, message),
  };
}

describe('the page under the longest values it can be given', () => {
  for (const where of LOCALES) {
    it(`fits every ${where} page with the longest dates, names and tallies`, () => {
      const game = newGame();
      game.readCase('PC-4417');
      game.resolveIssue();

      locale.value = where;
      for (const id of ALL_PAGES) {
        const page = buildPage(worstCaseModel(game, id, where));
        const rows = pageToText(page).split('\n');
        expect(rows, id).toHaveLength(25);
        for (const [i, row] of rows.entries()) {
          expect(
            row,
            `${where} ${id} row ${i}: ${JSON.stringify(row)}`,
          ).toMatch(PRINTABLE_ASCII);
          expect(row.length, `${where} ${id} row ${i}`).toBeLessThanOrEqual(
            COLS,
          );
        }
      }
    });
  }

  it('really did print a written-out date and a four-figure tally', () => {
    const game = newGame();
    game.readCase('PC-4417');

    locale.value = 'fr';
    const bulletin = pageToText(
      buildPage(worstCaseModel(game, 'BULLETIN', 'fr')),
    );
    // The longest weekday and month French has, folded to the Bureau's ASCII.
    expect(bulletin).toContain('MERCREDI 30 SEPTEMBRE');
    const index = pageToText(buildPage(worstCaseModel(game, 'SOMMAIRE', 'fr')));
    // 1234 grouped the French way is a narrow no-break space, folded to one.
    expect(index).toContain('1 234');
    expect(index).toContain('9 999 MN');

    locale.value = 'en';
    const english = pageToText(
      buildPage(worstCaseModel(game, 'SOMMAIRE', 'en')),
    );
    expect(english).toContain('1,234');
    expect(english).toContain('9,999 MIN');
  });
});
