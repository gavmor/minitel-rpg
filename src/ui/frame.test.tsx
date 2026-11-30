/**
 * The whole screen, measured the way the reader meets it.
 *
 * `src/ui/format.test.ts` measures the `Page` — the characters `PageBuilder`
 * draws. That is not the whole screen. The kit lays the interactive parts over
 * the page in a second layer (`.vtx-layer`): the service row, the double-size
 * title, every `Menu` item and every input zone are DOM regions placed on the
 * same 40 x 25 grid, and none of them is in the page the other suite reads.
 * A menu label one column too wide, or a region placed on row 26, is
 * therefore invisible to a page-level check and perfectly visible to a reader.
 *
 * So this file rebuilds the composed frame out of the DOM — base grid first,
 * then every overlay stamped onto it at the grid area the kit gave it — and
 * asserts the two things a Minitel cannot negotiate, in every shipped locale,
 * on every page, with worst-case values:
 *
 * 1. 25 rows of exactly 40 columns, overlays included. An overlay that fell
 *    off the frame would land outside the matrix, and {@link composeFrame}
 *    throws rather than quietly dropping it.
 * 2. Every row is printable ASCII — `/^[\x20-\x7E]*$/`, which also rejects
 *    `\t` and `\r`. The layer is where unfolded text would reach the grid:
 *    menu labels and the service row are drawn as cells like any page text,
 *    and `t()` hands out accented UTF-8 with U+202F in its numbers.
 *
 * The locale switcher is mounted throughout (it is part of `App`), so this is
 * also the assertion that adding it cost no page a row: it is chrome outside
 * the `Screen`, and the frame below is still 25 rows with it on the page.
 *
 * What is *not* checked here is a mosaic cell: a G1 glyph has no character to
 * read, and this app draws none. `src/ui/format.test.ts` reads the page
 * through the kit's own `pageToText`, which does see them.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COLS, PageBuilder, ROWS, Screen, Title } from 'videotex-ui';

import { App } from '../App';
import {
  constantRng,
  createGame,
  steppingClock,
  type AccessLogEntry,
  type Game,
  type Message,
  type PageRef,
  type PrecogCase,
} from '../game';
import {
  DEFAULT_LOCALE,
  LOCALES,
  catalogs,
  locale,
  missingTranslations,
  type Locale,
} from '../i18n';
import { resolveConstraint } from '../i18n/schema';
import { fold } from './format';
import { COL, ROW, TITLE_WIDTH, WIDTH } from './layout';

/** One row of a Videotex screen, once the Bureau has folded it. */
const PRINTABLE_ASCII = /^[\x20-\x7E]*$/;

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

/** Every page of the service, and what it needs to be on. */
const ALL_PAGES: readonly PageRef[] = [
  { id: 'SOMMAIRE' },
  { id: 'BULLETIN' },
  { id: 'CASE', caseId: 'PC-4417', index: 0 },
  { id: 'CASE', caseId: 'PC-4417', index: 2 },
  { id: 'LOG' },
  { id: 'MAILBOX' },
  { id: 'MESSAGE' },
  { id: 'CORRECTION', caseId: 'PC-4418' },
  { id: 'ANNULATION', caseId: 'PC-4418' },
  { id: 'INTERVENTION', caseId: 'PC-4418' },
  { id: 'RESOLUTION' },
  { id: 'GUIDE' },
];

const where = (page: PageRef) =>
  `${page.id}${page.caseId ? ` ${page.caseId}` : ''}${
    page.index ? `/${page.index}` : ''
  }`;

// --- reading the composed frame back out of the DOM ------------------------

/** The character a kit cell shows, or a blank. */
function charOf(cell: Element): string {
  return cell.querySelector('.vtx-char')?.textContent ?? ' ';
}

/** `gridRowStart: "3"` is the kit's 1-based row; the matrix is 0-based. */
const startOf = (value: string): number => Number.parseInt(value, 10) - 1;

/** `gridRowEnd: "span 2"`. */
function spanOf(value: string): number {
  const span = /span\s+(\d+)/.exec(value);
  return span ? Number(span[1]) : 1;
}

/** The ancestor the kit placed on the grid (`gridArea`, src/react/cells.js). */
function placed(cells: Element): HTMLElement {
  let node = cells.parentElement;
  while (node && !node.style.gridRowStart) node = node.parentElement;
  if (!node) throw new Error('a layer region is not placed on the grid');
  return node;
}

/**
 * The screen as 25 strings of 40 characters: the page, with every overlay
 * drawn over it where the kit put it.
 *
 * A cell of an overlay region may be transparent (`vtx-cell-empty`, a null
 * cell from `cropPage`), and those let the page below show through — which is
 * how the kit itself composes the two layers.
 */
function composeFrame(container: Element): string[] {
  const grid = container.querySelector('.vtx-grid');
  if (!grid) throw new Error('no .vtx-grid: the screen never rendered');
  const cells = Array.from(grid.children);
  if (cells.length !== ROWS * COLS) {
    throw new Error(
      `the frame is ${cells.length} cells, not ${ROWS} x ${COLS}`,
    );
  }
  const rows: string[][] = [];
  for (let row = 0; row < ROWS; row += 1) {
    rows.push(cells.slice(row * COLS, (row + 1) * COLS).map(charOf));
  }

  for (const region of container.querySelectorAll('.vtx-layer .vtx-cells')) {
    const box = placed(region);
    const top = startOf(box.style.gridRowStart);
    const left = startOf(box.style.gridColumnStart);
    const height = spanOf(box.style.gridRowEnd);
    const width = spanOf(box.style.gridColumnEnd);
    const painted = Array.from(region.children);
    for (let row = 0; row < height; row += 1) {
      for (let col = 0; col < width; col += 1) {
        const cell = painted[row * width + col];
        if (!cell || cell.classList.contains('vtx-cell-empty')) continue;
        const line = rows[top + row];
        if (!line || left + col >= COLS) {
          throw new Error(
            `an overlay reaches row ${top + row + 1}, column ${left + col + 1}, ` +
              `off a ${ROWS} x ${COLS} frame`,
          );
        }
        line[left + col] = charOf(cell);
      }
    }
  }

  return rows.map((line) => line.join(''));
}

// --- the worst values the pages can be asked to print ----------------------

/**
 * A date with the longest weekday and month either language has, as `Intl`
 * writes it: `mercredi 30 septembre` / `Wednesday, September 30`.
 *
 * Taken from the formatter rather than typed out, because what makes it a
 * worst case is not only its length: French date formatting puts U+00A0 and
 * U+202F in the result, and those are exactly the cells `FOLD_MAP` exists to
 * turn back into spaces.
 */
function longestDate(when: Locale): string {
  return new Intl.DateTimeFormat(when, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(2026, 8, 30, 19, 40));
}

/** The worst each field can hold, decided once. */
const WORST = {
  /** The 30 columns of the intervention form's name zone. */
  name: 'MARCHAND-TOUSSAINT, JEAN-LOUIS',
  /** The 20 columns of the message form's recipient zone. */
  recipient: 'COMMISSARIAT 75015-C',
  place: 'PL. 75015\u2011C',
  /** A four-figure tally, so a page has to print a grouped number. */
  tally: 1234,
  /** A balance no session reaches, grouped in both languages. */
  units: 9872,
  version: 99,
} as const;

/**
 * The service at its worst: a four-figure balance, four-figure tallies, names
 * and places at the width of the zones that capture them, accented and curly
 * and no-break-spaced throughout, and a dossier on its ninety-ninth version.
 */
function worstCaseGame(): Game {
  const game = createGame({ clock: AT(), rng: constantRng(0.999) });
  game.readCase('PC-4417');
  game.sendMessage('Commissariat du Châtelet', 'Révision demandée\u202f: oui');
  game.resolveIssue();

  const issue = game.issue.value;
  const dirty = (c: PrecogCase, i: number): PrecogCase => ({
    ...c,
    name: WORST.name,
    place: WORST.place,
    // One of each: a case written in French and one written in English, so
    // both months and both weekdays are on the bulletin in either locale.
    datetime: longestDate(i % 2 === 0 ? 'fr' : 'en'),
    version: WORST.version,
  });
  const entry = (_: unknown, i: number): AccessLogEntry => ({
    seq: i,
    issue,
    caseId: 'PC-4417',
    kind: 'CONSULTE',
    actor: WORST.name,
    timestamp: longestDate('fr'),
    text: { id: 'log.consulte', values: { actor: WORST.name } },
  });
  const message = (_: unknown, i: number): Message => ({
    seq: i,
    issue,
    to: WORST.recipient,
    body: 'Révision demandée\u202f: « la prévision n’a pas tenu » — merci…',
    timestamp: longestDate('en'),
  });

  game.units.value = WORST.units;
  game.cases.value = game.cases.value.map(dirty);
  // The pages slice these to what they have room for; the tally they print is
  // the whole length, which is what makes it four figures.
  game.accessLog.value = Array.from({ length: WORST.tally }, entry);
  game.mailbox.value = Array.from({ length: WORST.tally }, message);
  const resolved = game.lastResolution.value;
  // The loudest branch of the resolution page: the Bureau named the reader.
  if (resolved) game.lastResolution.value = { ...resolved, playerNamed: true };
  return game;
}

function mount() {
  const game = worstCaseGame();
  // baud=false skips the progressive reveal: a 1200-baud page takes ~8 s.
  const { container } = render(<App game={game} baud={false} />);
  /**
   * Put the terminal on a page. Inside `act`, so Preact has flushed the
   * re-render the signal scheduled before anything reads the DOM back —
   * without it a test measures the page before the one it asked for.
   */
  const show = (page: PageRef) => {
    act(() => {
      game.page.value = page;
    });
  };
  return { game, container, show };
}

/** Switch language the way a deep link would: the signal, flushed. */
function speak(when: Locale): void {
  act(() => {
    locale.value = when;
  });
}

/** The language switcher, found the way a reader's thumb finds it. */
const switcher = () =>
  screen.getByRole('button', { name: /^(langue|language)\b/i });

function reset(): void {
  localStorage.clear();
  history.replaceState(null, '', '/');
  locale.value = DEFAULT_LOCALE;
}

beforeEach(reset);
afterEach(() => {
  cleanup();
  reset();
});

describe('the composed 40 x 25 frame', () => {
  for (const when of LOCALES) {
    it(`fits every ${when} page, chrome and all, with the worst values`, () => {
      locale.value = when;
      const t = mount();
      // The switcher is on the page for every assertion below, and outside
      // the frame: that is the claim being tested, not an assumption.
      expect(switcher()).toBeTruthy();
      expect(
        t.container.querySelector('.vtx-screen')?.contains(switcher()),
      ).toBe(false);

      const drawn: string[] = [];
      for (const page of ALL_PAGES) {
        t.show(page);
        const frame = composeFrame(t.container);
        expect(frame, where(page)).toHaveLength(ROWS);
        for (const [row, line] of frame.entries()) {
          const at = `${when} ${where(page)} row ${row}`;
          expect(`${at}: ${line.length} columns`).toBe(
            `${at}: ${COLS} columns`,
          );
          expect(line, `${at}: ${JSON.stringify(line)}`).toMatch(
            PRINTABLE_ASCII,
          );
        }
        drawn.push(frame.join('\n'));
      }

      // Twelve different screens really were measured. Without this the sweep
      // would pass just as happily having drawn the first page twelve times,
      // which is exactly what it did before `show()` learnt to flush.
      expect(new Set(drawn).size).toBe(ALL_PAGES.length);
    });
  }

  it('really did draw the overlays it is measuring', () => {
    // Without this, a frame of 25 blank rows would satisfy the sweep above.
    const t = mount();
    t.show({ id: 'SOMMAIRE' });
    const frame = composeFrame(t.container);

    // The service row (StatusRow, row 0), the double-size title (Title, rows
    // 3-4) and the index menu (Menu, rows 9-14) are all layer regions, and
    // none of them is in the `Page` that src/ui/format.test.ts measures.
    expect(frame[0]).toContain('3615 PRECOG');
    expect(frame[4]).toContain('3 6 1 5   P R E C O G');
    expect(frame.slice(9, 15).join('\n')).toContain('BULLETIN DES PREVISIONS');
    // And the page under them is there too.
    expect(frame.join('\n')).toContain('BUREAU DE PREVISION DES DELITS');
  });

  it('prints the four-figure balance the worst case asks for', () => {
    const t = mount();
    t.show({ id: 'SOMMAIRE' });
    const french = composeFrame(t.container).join('\n');
    // 9872 grouped by French rules is `9 872` — a U+202F before folding.
    expect(french).toContain('9 872 MN');

    speak('en');
    const english = composeFrame(t.container).join('\n');
    expect(english).toContain('9,872 MIN');
  });

  it('leaves no page asking for a message its catalog has not got', () => {
    const t = mount();
    for (const when of LOCALES) {
      speak(when);
      for (const page of ALL_PAGES) {
        t.show(page);
        composeFrame(t.container);
      }
    }
    // `t()` falls back to French for an id the catalog is missing, so an
    // untranslated page looks like a working one; this is what says otherwise.
    expect(missingTranslations()).toEqual([]);
  });

  /**
   * The banner is the one slot on the screen whose columns are not its
   * characters, and the one whose overflow is not a clean cut.
   */
  it('cuts the banner at the characters it can draw, not the columns it covers', () => {
    const catalog = catalogs[DEFAULT_LOCALE] as Record<string, string>;
    const shipped = catalog['title.service'];
    catalog['title.service'] = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    try {
      const t = mount();
      t.show({ id: 'SOMMAIRE' });
      const frame = composeFrame(t.container);

      // Double height grows upwards, so the banner stands on row 4 and covers
      // row 3, with a blank cell between characters. Nineteen of them get
      // through and the rest are gone: `App` cut them before the kit could
      // wrap them onto row 5, where their double height would have erased the
      // start of the banner (see the test below).
      expect(frame[4].replace(/ /g, '')).toBe('ABCDEFGHIJKLMNOPQRS');
      expect(frame[3].trim()).toBe('');
      expect(frame[5].trim()).toBe('');
    } finally {
      catalog['title.service'] = shipped;
    }
  });

  it('states that budget where the width gate can read it', () => {
    // The manifest, `App` and the kit have to agree on one number, or a
    // translation passes `pnpm run check:i18n` and comes out half-drawn.
    expect(TITLE_WIDTH).toBe(19);
    expect(WIDTH.TITLE_BANNER).toBe(TITLE_WIDTH);
    expect(resolveConstraint('title.service').maxCols).toBe(TITLE_WIDTH);
  });

  it('would lose the start of the banner if the cut were left to the kit', () => {
    // Why the budget is a cut and not a warning. Handed more characters than
    // the banner holds, the kit wraps the overflow onto the row below — and a
    // double-height character covers the row above it, so the tail erases the
    // head: 26 characters printed `G H I J K L M` and nothing else when this
    // was written. `App` cuts at TITLE_WIDTH first, which is what keeps a long
    // translation to a short banner instead of a corrupted one.
    const { container } = render(
      <Screen page={new PageBuilder().build()} baud={false}>
        <Title level={1} row={ROW.SOMMAIRE_TITLE} col={COL.TITLE}>
          ABCDEFGHIJKLMNOPQRSTUVWXYZ
        </Title>
      </Screen>,
    );
    const banner = composeFrame(container)[4].replace(/ /g, '');

    expect(banner).not.toContain('A');
    expect(banner.length).toBeLessThan(TITLE_WIDTH);
  });
});

/**
 * The switch itself, end to end: the mechanism is pinned in
 * src/ui/LocaleSetting.test.tsx, but nothing until the catalog migration
 * could assert that the *page* changes language, because the page had no
 * catalog to change it with.
 */
describe('switching language at runtime', () => {
  it('re-letters the page in place, with no reload and no lost state', () => {
    const t = mount();
    t.show({ id: 'BULLETIN' });
    const frame = t.container.querySelector('.vtx-screen');
    const spent = t.game.units.value;
    const french = composeFrame(t.container).join('\n');
    expect(french).toContain('BULLETIN DES PREVISIONS');
    expect(french).toContain('SUJET');

    // The signal, not the button: a deep link or a test writes it directly.
    speak('en');

    const english = composeFrame(t.container).join('\n');
    expect(english).toContain('PREDICTION BULLETIN');
    expect(english).not.toContain('BULLETIN DES PREVISIONS');
    // The same screen element, re-rendered: nothing was remounted or reloaded.
    expect(t.container.querySelector('.vtx-screen')).toBe(frame);
    expect(t.game.page.value.id).toBe('BULLETIN');
    expect(t.game.units.value).toBe(spent);
  });

  it('re-letters the lines the game stored while it was French', () => {
    const t = mount();
    t.show({ id: 'LOG' });
    expect(composeFrame(t.container).join('\n')).toContain(
      'CONSULTE PAR MARCHAND',
    );

    speak('en');

    // The access log holds `{ id, values }`, not the French sentence, so the
    // entries written before the switch are in English afterwards.
    expect(composeFrame(t.container).join('\n')).toContain(
      'CONSULTED BY MARCHAND',
    );
  });

  it('follows the switcher as well as the signal, on the page itself', () => {
    const t = mount();
    t.show({ id: 'GUIDE' });
    expect(composeFrame(t.container).join('\n')).toContain('GUIDE DU SERVICE');

    fireEvent.click(switcher());

    expect(locale.value).toBe('en');
    expect(composeFrame(t.container).join('\n')).toContain(
      'GUIDE TO THE SERVICE',
    );
    expect(document.documentElement.lang).toBe('en');
  });

  /**
   * The other half of "the Bureau voice stops at the page body"
   * (src/App.test.tsx): that boundary has to hold in the second language too,
   * where every string on the screen came out of a different catalog.
   */
  it('changes the language of the chrome without giving it the page voice', () => {
    const title = 'Bureau de prévision des délits';
    document.title = title;
    const t = mount();
    t.show({ id: 'BULLETIN' });

    speak('en');

    const labelled = Array.from(
      t.container.querySelectorAll('[aria-label]'),
    ).map((element) => element.getAttribute('aria-label') ?? '');
    // Translated — and still written for a person, not for a teleprinter.
    expect(labelled).toContain('Prediction bulletin');
    const mixed = labelled.filter((label) => /[a-z]/.test(label));
    expect(mixed.length).toBeGreaterThan(0);
    for (const label of mixed) expect(label).not.toBe(fold(label));
    // The page under them is folded, and the document title is nobody's.
    expect(composeFrame(t.container).join('\n')).toContain(
      'PREDICTION BULLETIN',
    );
    expect(document.title).toBe(title);
  });
});
