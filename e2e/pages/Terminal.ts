/**
 * `<Terminal>` — the physical Minitel on the desk.
 *
 * Mirrors the top of the diegetic ladder in `src/ui/terminal/Terminal.tsx`:
 * the terminal is the thing you switch on, and everything else (the host, the
 * issue, the rubrique, the page, its zones) is reached through it.
 *
 * Three things this class owns, and nothing else should:
 *
 * 1. **The boot URL.** Every switch the app reads from the address bar —
 *    `?lang=`, `?baud=`, `?mode=`, `?seed=`, `?units=`, `?entry=`, `?case=` —
 *    is built here, so a scenario says *what* it wants and never assembles a
 *    query string. `baud: 'off'` and a fixed `seed` are the defaults because
 *    a scenario that has to wait out a 1200-baud reveal is a scenario with a
 *    sleep in it. The one feature that overrides the first default is
 *    `features/display-speed.feature`, whose subject *is* the reveal. Two
 *    features instead drive the address verbatim, because the address is
 *    what they are about: `features/locale.feature` and
 *    `features/deep-link.feature`, through {@link Terminal.switchOnWithQuery}
 *    and {@link Terminal.followLink}.
 *
 * 2. **Reading the screen.** The 40x25 grid is drawn cell by cell and marked
 *    `aria-hidden`; what a screen reader (and therefore Playwright) sees is
 *    the kit's plain-text mirror, one `<p>` per row, inside `.vtx-sr-only`.
 *    So assertions go through {@link rows} / {@link row} / {@link expectText}
 *    and read real rendered text. There is no polling interval and no sleep
 *    here: every assertion retries until the text is there or the test times
 *    out.
 *
 * 3. **What the browser knew before the app booted.** The stored language and
 *    the browser's own preference are read once, at module load, by
 *    `src/i18n/locale.ts`. A scenario that sets either of them has to set it
 *    *before* the page's scripts run, which is what {@link rememberLanguage}
 *    and {@link preferLanguages} do — they install init scripts, so every
 *    later navigation and reload sees them too.
 */
import { expect, type Locator, type Page as PwPage } from '@playwright/test';
import { Keys } from './Keys';
import { Page } from './Page';
import { type PageName, routeTo } from './routes';
import { Zone } from './Zone';

/** The catalogs the service ships, as `?lang=` spells them. */
export type Locale = 'fr' | 'en';

/** Which layer a session opens on, as `?mode=` spells it. */
export type Mode = 'inbox' | 'briefing' | 'live';

export interface BootOptions {
  /** Catalog to boot in. Defaults to the fixture's locale. */
  lang?: Locale;
  /** Opening layer. Defaults to the app's own default (Layer 0, the inbox). */
  mode?: Mode;
  /**
   * Pins the rng and the clock (`src/ui/seed.ts`). Defaults to `DEFAULT_SEED`;
   * pass `null` to boot with the wall clock, which no scenario should want.
   */
  seed?: number | null;
  /**
   * Draw the page progressively, like a real Minitel. Off by default: the
   * reveal hides the interactive layer while it runs, so leaving it on would
   * make every scenario wait on an animation.
   *
   * Four readings, because four things can be said about `?baud=`:
   *
   *   - `false` (the default) — `?baud=off`, no reveal, the page complete on
   *     the first frame.
   *   - a number — `?baud=1200`, the override a reader types to watch a page
   *     draw at a speed of their choosing.
   *   - `null` — **no `?baud=` at all**. The reader who never touched the
   *     address bar, so the terminal falls back to its stored setting and
   *     then to the Minitel's own 1200 (`createDisplaySetting`,
   *     `src/ui/display.ts`). Spelled the way {@link seed} spells the same
   *     idea: `null` means *leave the parameter off*, not *pass nothing*.
   *   - a string — written through verbatim, for the scenarios whose subject
   *     is what the address bar accepts (`?baud=0`, `?baud=turbo`). The same
   *     exception {@link Terminal.switchOnWithQuery} makes for `?lang=`, kept
   *     narrow so a malformed value still goes through the one builder.
   */
  baud?: number | false | null | string;
  /** Minutes already spent off the balance (`StartSeed.units`). */
  units?: number;
  /** Structure node to open on (`StartSeed.entry`). */
  entry?: string;
  /** Case the session opens on (`StartSeed.selectedCaseId`). */
  case?: string;
}

/** Any seed will do; what matters is that it is the same one every run. */
export const DEFAULT_SEED = 1;

/** localStorage key `src/i18n/locale.ts` keeps the reader's choice under. */
export const LOCALE_KEY = 'precog.locale';

/**
 * Marks that a scenario's opening state has already been written, so it is
 * written once per tab rather than once per navigation. See
 * {@link Terminal.rememberLanguage}.
 */
export const SEEDED_KEY = 'e2e.seeded';

/**
 * The grid the service draws on, and the one thing every page must fit.
 * `videotex-ui`'s `COLS` / `ROWS`, restated here so the harness asserts the
 * contract rather than importing the number under test.
 */
export const GRID = { cols: 40, rows: 25 } as const;

/** Rows of the grid that carry fixed chrome, by their 0-based index. */
export const GRID_ROW = {
  /** The service line: channel or message on the left, balance on the right. */
  STATUS: 0,
  /** The blue header: page title on the left, issue tag on the right. */
  HEADER: 1,
  /** The footer hint, under the rule on row 23. */
  HINT: 24,
} as const;

/**
 * How long a scenario will wait for a page to finish drawing, in ms.
 *
 * A 1200-baud reveal is the slowness the setting exists to let a reader turn
 * off: the kit schedules one character every `10000 / baud` ms
 * (`revealSchedule`, `videotex-ui/core/reveal`), so a full page is several
 * seconds and Playwright's five-second default would be a coin toss. This is
 * a *bound* on a wait for rendered state and not a sleep — the assertion
 * returns on the frame the reveal ends, and the number only says how long a
 * stuck one is allowed to hang the scenario.
 */
export const REVEAL_TIMEOUT = 20_000;

/**
 * What the screen is doing at one instant: still drawing, and what it is
 * offering while it does.
 *
 * Read in a single `evaluate` on purpose. The claim these three settle is
 * that row 24 carries nothing *while the page is drawing*, and three
 * separate round trips could straddle the end of the reveal — "revealing"
 * from before it ended and "no keycaps" from after, which is two different
 * moments and no claim at all. One evaluate is one moment.
 */
export interface Drawing {
  /** True while the kit is still painting the page, character by character. */
  revealing: boolean;
  /** Row-24 keycaps in the DOM (`KeycapBar`). */
  keycaps: number;
  /** Inline key pills in the DOM, such as the dialer's ENVOI (`KeyPill`). */
  pills: number;
}

/** Collapse every run of whitespace, so a wrapped row reads as one sentence. */
export function flatten(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export class Terminal {
  readonly screen: Locator;
  readonly keys: Keys;

  /**
   * Minutes the line opens with, when a scenario says so.
   *
   * `null` leaves the layer's own credit alone — 30 mn on 3615 PRECOG, 0 on
   * the Home Terminal. A scenario sets it to put the reader on a line that is
   * already nearly spent, which is the only way to reach the refusals that
   * only a short balance produces.
   */
  startingUnits: number | null;

  /**
   * Everything the document threw while it was coming up, oldest first.
   *
   * `src/main.tsx` builds the one `Game` at module scope and renders it, with
   * no boundary around either, so a seed `createGame()` refuses — an entry
   * node the structure does not declare, a dossier that is not on the opening
   * bulletin — takes the whole boot down. That refusal is a *contract*
   * (`src/ui/seed.ts`: a bad link should fail loudly rather than quietly
   * render a page that is not there), and a contract has to be assertable, so
   * the reason is collected here rather than left in the browser console.
   *
   * Collected from the constructor, not from the step that expects one: the
   * throw happens during the first document's evaluation, which is before any
   * `When` could attach a listener.
   */
  readonly bootErrors: string[] = [];

  constructor(
    readonly page: PwPage,
    /**
     * Catalog this terminal boots in when a scenario does not say otherwise.
     * Mutable so a `Scenario Outline` over the language can set it from a
     * step; `?lang=` is the service's highest-priority locale switch, so
     * whatever this says is what the next boot speaks.
     */
    public locale: Locale = 'fr',
  ) {
    this.startingUnits = null;
    // `.app__screen` is the class `<Page>` already puts on the kit's
    // `<figure class="vtx-screen">`; the figure's accessible name is the
    // service name, which is translated, so the class is the locale-proof
    // handle and no new `data-` hook is needed for the screen itself.
    this.screen = page.locator('.app__screen');
    this.keys = new Keys(page);
    page.on('pageerror', (error) => {
      this.bootErrors.push(error.message);
    });
  }

  /** The query string a set of boot options comes to. Pure; easy to assert on. */
  static query(options: BootOptions, locale: Locale): string {
    const params = new URLSearchParams();
    params.set('lang', options.lang ?? locale);
    // `??` would fold `null` — "leave `?baud=` off" — into the default, and
    // the default is the opposite of what it asks for.
    const baud = options.baud === undefined ? false : options.baud;
    if (baud !== null) {
      params.set('baud', baud === false ? 'off' : String(baud));
    }
    const seed = options.seed === undefined ? DEFAULT_SEED : options.seed;
    if (seed !== null) params.set('seed', String(seed));
    if (options.mode) params.set('mode', options.mode);
    if (options.units !== undefined) params.set('units', String(options.units));
    if (options.entry) params.set('entry', options.entry);
    if (options.case) params.set('case', options.case);
    return `?${params.toString()}`;
  }

  /**
   * Switch the terminal on.
   *
   * Returns once the screen is in the DOM *and* has drawn at least one row,
   * which is the rendered-text equivalent of "the app booted" — not a sleep,
   * not a network idle guess.
   */
  async switchOn(options: BootOptions = {}): Promise<void> {
    const units = options.units ?? this.startingUnits ?? undefined;
    await this.open(Terminal.query({ ...options, units }, this.locale));
  }

  /**
   * Switch on with a literal query string.
   *
   * For the one feature whose subject *is* the address bar: the language
   * precedence rules are about what the URL says, so those scenarios must be
   * able to ask for a malformed `?lang=` that {@link query} would never build.
   */
  async switchOnWithQuery(query: string): Promise<void> {
    await this.followLink(query);
    await expect(this.rows().first()).toBeAttached();
  }

  /**
   * Follow a literal link and stop there — no wait for a screen.
   *
   * The same navigation {@link switchOnWithQuery} makes, minus its one
   * assertion, and the difference is the point: a deep link the service
   * refuses never produces a screen, so waiting for one would fail the
   * scenario on the step that was only supposed to open the address. What
   * the link did is then a `Then` — {@link expectRefused}, or any of the
   * ordinary screen assertions, all of which retry until the page is there.
   */
  async followLink(query: string): Promise<void> {
    const trimmed = query.replace(/^\?/, '');
    await this.page.goto(trimmed ? `?${trimmed}` : '');
  }

  private async open(query: string): Promise<void> {
    await this.followLink(query);
    await expect(this.rows().first()).toBeAttached();
  }

  /**
   * The terminal never came up, and this is what it said about why.
   *
   * Both halves are the claim. The reason alone would hold for a boot that
   * threw and then rendered anyway; a dark screen alone would hold for a
   * bundle that 404'd, which is not a contract about `?case=` at all. See
   * {@link bootErrors}.
   */
  async expectRefused(reason: string): Promise<void> {
    await expect
      .poll(() => this.bootErrors.join('\n'), {
        message: `the boot should have been refused with: ${reason}`,
      })
      .toContain(reason);
    await expect(this.screen).toHaveCount(0);
  }

  /** Reload the page the reader is on, address bar and storage unchanged. */
  async reload(): Promise<void> {
    await this.page.reload();
    await expect(this.rows().first()).toBeAttached();
  }

  /**
   * Walk to a named page the way a reader would: boot, then follow the menu
   * entries and function keys that lead there. See `pages/routes.ts` — the
   * route is deliberately played rather than seeded through `?entry=`, so the
   * balance, the page history and the access log are the ones a reader would
   * actually arrive with.
   */
  async goTo(name: PageName): Promise<void> {
    await routeTo(this, name);
  }

  /** The current page, as the Videotex ladder's `<Page>` sees it. */
  get currentPage(): Page {
    return new Page(this.page, this.screen);
  }

  /** An input zone (`<Zone>`), addressed by its accessible label. */
  zone(label: string): Zone {
    return new Zone(this.page, label);
  }

  /**
   * The kit's plain-text mirror of the page body: a `<div class="vtx-sr-only">`
   * that is a direct child of the screen, holding one `<p>` per **non-empty**
   * row of the page.
   *
   * Non-empty is the catch, and it is why nothing below reads the screen
   * through this: a blank row is not mirrored, so `<p>` number 3 is not grid
   * row 3. The mirror is still the right handle for one thing — how wide the
   * page's own rows are — because the kit writes each row of page text into
   * one `<p>` before the grid pads it out.
   *
   * Addressed as a direct child on purpose: the kit also puts `.vtx-sr-only`
   * on the status row's spans and on every menu item's label, and a
   * descendant match would find all of them and trip strict mode.
   */
  private get mirror(): Locator {
    return this.page.locator('.app__screen > .vtx-sr-only');
  }

  /** Each non-empty row of the page body, as the kit mirrors it. */
  rows(): Locator {
    return this.mirror.locator('p');
  }

  /**
   * Row 0 whole — the service line *and* the transient message, which the kit
   * draws as two spans of one row.
   *
   * A scenario that says "the status row shows" means the row, and the row
   * carries the channel, the balance and whatever the service last said. The
   * narrower reading — only the message — is {@link statusMessage}.
   */
  get statusRow(): Locator {
    return this.page.locator('.app__status');
  }

  /**
   * The transient message row 0 shows after an action ("CONSULTE -2 MN", a
   * refusal, a hint). It is the kit's `role="status"` live region, which is
   * separate from the service line beside it.
   */
  get statusMessage(): Locator {
    return this.page.getByRole('status');
  }

  /**
   * The screen as a reader sees it: twenty-five rows of forty columns.
   *
   * The page body is drawn as one `<span class="vtx-cell">` per character
   * into `.vtx-grid`, and everything interactive — the service row, the
   * double-size banner, every menu entry, every input zone — is a separate
   * block in `.vtx-layer`, each with its own cell sub-grid placed on the same
   * grid with `grid-area`. Neither half is the screen on its own: the body
   * has no menu on it, and the layer has no page under it.
   *
   * So this composites them, exactly as the browser does, and returns the
   * result. It is the only reading under which "the screen shows" means what
   * it says — the earlier one, the kit's plain-text mirror, holds the page
   * body alone and drops its blank rows, so it could see neither a menu entry
   * nor which row anything was on.
   *
   * Double-size characters (the index's banner) occupy two columns and two
   * rows each and are anchored in the bottom-left of that box; they are
   * written at their anchor, which is where the eye reads them.
   */
  async grid(): Promise<string[]> {
    return this.page.evaluate(
      ({ cols, rows }) => {
        const display = document.querySelector('.app__screen .vtx-display');
        if (!display) return [];

        const screen = Array.from({ length: rows }, () =>
          Array<string>(cols).fill(' '),
        );
        const put = (r: number, c: number, char: string) => {
          if (!Number.isInteger(r) || !Number.isInteger(c)) return;
          if (r < 0 || r >= rows || c < 0 || c >= cols) return;
          if (char.trim()) screen[r][c] = char;
        };

        const base = display.querySelector(':scope > .vtx-grid');
        if (base) {
          [...base.children].forEach((cell, i) => {
            put(Math.floor(i / cols), i % cols, cell.textContent ?? '');
          });
        }

        // Where a block sits on the grid: the nearest ancestor the kit gave a
        // `grid-area` to. A menu puts it on the `<li>`, two levels above the
        // cells themselves.
        const originOf = (el: Element): [number, number] | null => {
          for (
            let n: Element | null = el;
            n && n !== display;
            n = n.parentElement
          ) {
            const style = getComputedStyle(n);
            const r = Number.parseInt(style.gridRowStart, 10);
            const c = Number.parseInt(style.gridColumnStart, 10);
            if (Number.isInteger(r) && Number.isInteger(c))
              return [r - 1, c - 1];
          }
          return null;
        };

        for (const cells of display.querySelectorAll('.vtx-layer .vtx-cells')) {
          const origin = originOf(cells);
          if (!origin) continue;
          const [r0, c0] = origin;
          const template = (cells as HTMLElement).style.gridTemplateColumns;
          const width =
            Number(/repeat\((\d+)/.exec(template)?.[1]) ||
            cells.children.length;
          [...cells.children].forEach((cell, k) => {
            put(
              r0 + Math.floor(k / width),
              c0 + (k % width),
              cell.textContent ?? '',
            );
          });
        }

        return screen.map((row) => row.join('').replace(/\s+$/, ''));
      },
      { cols: GRID.cols, rows: GRID.rows },
    );
  }

  /**
   * Everything the screen's components announce: the banner, the service row
   * and every menu entry carry a `.vtx-sr-only` label beside their cells.
   *
   * Read alongside {@link grid} because of the banner: a double-size letter
   * is painted two columns wide, so `3615 PRECOG` reaches the cells as
   * `3 6 1 5   P R E C O G` and no scenario should have to quote it that way.
   * The label is the same string the cells were drawn from.
   */
  async labels(): Promise<string[]> {
    return this.page
      .locator('.app__screen .vtx-layer .vtx-sr-only')
      .allTextContents();
  }

  /**
   * The whole screen as one line.
   *
   * Rows are joined with a blank and every run of whitespace is collapsed, so
   * a sentence the 40-column grid wrapped across three rows reads back as the
   * sentence it is. That is the only reading under which a scenario can quote
   * what the page says without also quoting where the grid happened to break
   * it.
   */
  async text(): Promise<string> {
    const [grid, labels] = await Promise.all([this.grid(), this.labels()]);
    return flatten([...grid, ...labels].join(' '));
  }

  /** One row of the composited screen, 0-based from the top. */
  async rowText(index: number): Promise<string> {
    return flatten((await this.grid())[index] ?? '');
  }

  /**
   * Wait until the screen says this.
   *
   * `expect.poll` retries the read until the text is there or the test times
   * out — a web-first assertion on rendered text, with no sleep and no fixed
   * interval of its own.
   */
  async expectText(text: string): Promise<void> {
    await expect
      .poll(() => this.text(), { message: `screen should show ${text}` })
      .toContain(flatten(text));
  }

  /** Wait until the screen no longer says this. */
  async expectNoText(text: string): Promise<void> {
    await expect
      .poll(() => this.text(), { message: `screen should not show ${text}` })
      .not.toContain(flatten(text));
  }

  /** Wait until one row of the screen says this. */
  async expectRowText(index: number, text: string): Promise<void> {
    await expect
      .poll(() => this.rowText(index), {
        message: `row ${index} should read ${text}`,
      })
      .toContain(flatten(text));
  }

  /** Wait until one row of the screen no longer says this. */
  async expectNoRowText(index: number, text: string): Promise<void> {
    await expect
      .poll(() => this.rowText(index), {
        message: `row ${index} should not mention ${text}`,
      })
      .not.toContain(flatten(text));
  }

  // --- how the page is drawn -------------------------------------------------

  /**
   * Whether the kit is still painting the page, and what row 24 holds while
   * it is. See {@link Drawing} for why all three come back together.
   *
   * `vtx-revealing` is the class the kit puts on the screen for exactly as
   * long as it has a reveal schedule running, and it is the same condition
   * `KeycapBar` and `KeyPill` read out of the screen context to withhold
   * themselves — so this reads the cause and the effect in one pass.
   */
  async drawing(): Promise<Drawing> {
    return this.page.evaluate(() => ({
      revealing: !!document.querySelector('.app__screen.vtx-revealing'),
      keycaps: document.querySelectorAll('[data-keycap]').length,
      pills: document.querySelectorAll('[data-keypill]').length,
    }));
  }

  /**
   * Wait until the page is drawing, and assert that it offers no key while
   * it does.
   *
   * The kit hides the interactive layer for the length of the reveal, which
   * is the whole reason every other feature boots `?baud=off`. Stated as one
   * poll over one snapshot: it retries until the screen is drawing with a
   * bare row 24, so a terminal that drew instantly fails here rather than
   * passing an assertion about a moment that never happened.
   */
  async expectDrawing(): Promise<void> {
    await expect
      .poll(() => this.drawing(), {
        message: 'the page should be drawing, with no key offered yet',
      })
      .toEqual({ revealing: true, keycaps: 0, pills: 0 });
  }

  /** Wait until the page has finished drawing. */
  async expectDrawn(): Promise<void> {
    await expect(this.screen).not.toHaveClass(/\bvtx-revealing\b/, {
      timeout: REVEAL_TIMEOUT,
    });
  }

  /**
   * Assert the page never drew at all — it was complete on the first frame.
   *
   * Read once, not polled: "the page was already whole" is a claim about the
   * moment the terminal came up, and a poll would let a reveal run its course
   * and then report success.
   */
  async expectDrawnAtOnce(): Promise<void> {
    expect(await this.drawing()).toMatchObject({ revealing: false });
  }

  /**
   * What the page would have to be clipped to fit: how wide each row of page
   * text is, and whether any component was placed off the grid.
   *
   * The composited {@link grid} cannot answer this — it is forty by
   * twenty-five by construction, because that is the box the characters are
   * written into and anything past it is simply dropped. So the measurement
   * is taken before the clip: the kit's mirror holds one `<p>` per row of
   * page text at its full length, and every block in the layer declares the
   * box it asked for.
   */
  async overflow(): Promise<string[]> {
    return this.page.evaluate(
      ({ cols, rows }) => {
        const complaints: string[] = [];
        const screen = document.querySelector('.app__screen');
        if (!screen) return ['the screen is not on the page'];

        const base = screen.querySelector('.vtx-display > .vtx-grid');
        const cells = base?.children.length ?? 0;
        if (cells !== cols * rows) {
          complaints.push(`the grid is ${cells} cells, not ${cols}x${rows}`);
        }

        const mirror = screen.querySelector(':scope > .vtx-sr-only');
        for (const row of mirror?.querySelectorAll('p') ?? []) {
          const text = row.textContent ?? '';
          if (text.length > cols) {
            complaints.push(`a page row is ${text.length} columns: ${text}`);
          }
        }

        for (const block of screen.querySelectorAll(
          '.vtx-layer [style*="grid-area"]',
        )) {
          const style = getComputedStyle(block);
          const top = Number.parseInt(style.gridRowStart, 10);
          const left = Number.parseInt(style.gridColumnStart, 10);
          const height = Number.parseInt(style.gridRowEnd, 10) || 1;
          const width = Number.parseInt(style.gridColumnEnd, 10) || 1;
          if (!Number.isInteger(top) || !Number.isInteger(left)) continue;
          const name =
            block.getAttribute('aria-label') ??
            block.querySelector('.vtx-sr-only')?.textContent ??
            block.tagName.toLowerCase();
          if (top < 1 || top + height - 1 > rows) {
            complaints.push(`"${name}" is on rows ${top}-${top + height - 1}`);
          }
          if (left < 1 || left + width - 1 > cols) {
            complaints.push(
              `"${name}" is on columns ${left}-${left + width - 1}`,
            );
          }
        }

        return complaints;
      },
      { cols: GRID.cols, rows: GRID.rows },
    );
  }

  /**
   * How far the document overflows the viewport it is in, in CSS pixels.
   *
   * Different question from {@link overflow}, and the other half of the same
   * claim: that one asks whether the page fits the 40x25 frame, this one
   * whether the frame fits the phone. A terminal that scrolls has already
   * lost — row 24 is the verb bar, and a reader who has to scroll to reach
   * it cannot see the screen while they do. It was the first number
   * `harness/probe.mjs` printed.
   */
  async documentOverflow(): Promise<{ x: number; y: number }> {
    return this.page.evaluate(() => {
      const de = document.documentElement;
      return {
        x: de.scrollWidth - de.clientWidth,
        y: de.scrollHeight - de.clientHeight,
      };
    });
  }

  /** `<html lang>` — what assistive technology picks its voice from. */
  async documentLanguage(): Promise<string> {
    return this.page.evaluate(() => document.documentElement.lang);
  }

  /** The address bar's query, as the reader's browser currently holds it. */
  async addressParams(): Promise<URLSearchParams> {
    return new URLSearchParams(await this.addressQuery());
  }

  /**
   * The query exactly as it stands, `?` and all — `''` when there is none.
   *
   * Narrower than {@link addressParams} and not the same claim: a reader who
   * arrived on a link whose only parameter was `?lang=` should be left with a
   * bare address once the switcher has taken the language out of it, and
   * `addressParams()` cannot tell `?` from nothing at all.
   */
  async addressQuery(): Promise<string> {
    return this.page.evaluate(() => window.location.search);
  }

  /**
   * What `localStorage` holds for the language before the *first* boot.
   *
   * An init script rather than a `page.evaluate`, because `src/i18n/locale.ts`
   * reads storage at module load: writing it after the app has booted would
   * be writing it too late.
   *
   * It applies once per tab, not once per navigation, and that distinction is
   * the whole point. "No language is stored" is a statement about the state
   * the reader arrives in; re-applying it on the reload would wipe the choice
   * the reader just made with the switcher, and the scenario that checks the
   * choice survives a reload would be checking that it does not.
   */
  async rememberLanguage(value: string | null): Promise<void> {
    await this.page.addInitScript(
      ([key, stored, once]) => {
        try {
          if (sessionStorage.getItem(once)) return;
          sessionStorage.setItem(once, '1');
          if (stored === null) localStorage.removeItem(key);
          else localStorage.setItem(key, stored);
        } catch {
          // Private mode: the scenario is about the catalog, not about storage.
        }
      },
      [LOCALE_KEY, value, SEEDED_KEY] as const,
    );
  }

  /**
   * What the reader's browser claims to prefer, as `navigator.languages`.
   *
   * Playwright's own `locale` option is a context option and cannot change
   * part-way through a scenario, but the precedence rules under test are
   * exactly about a browser whose preference disagrees with the URL. Defining
   * the property in an init script is the one hook that runs early enough and
   * can be set per scenario.
   */
  async preferLanguages(tags: readonly string[]): Promise<void> {
    await this.page.addInitScript((languages) => {
      Object.defineProperty(navigator, 'languages', {
        configurable: true,
        get: () => languages,
      });
      Object.defineProperty(navigator, 'language', {
        configurable: true,
        get: () => languages[0] ?? '',
      });
    }, tags);
  }
}
