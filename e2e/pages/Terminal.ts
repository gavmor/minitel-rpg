/**
 * `<Terminal>` — the physical Minitel on the desk.
 *
 * Mirrors the top of the diegetic ladder in `src/ui/terminal/Terminal.tsx`:
 * the terminal is the thing you switch on, and everything else (the host, the
 * issue, the rubrique, the page, its zones) is reached through it.
 *
 * Two things this class owns, and nothing else should:
 *
 * 1. **The boot URL.** Every switch the app reads from the address bar —
 *    `?lang=`, `?baud=`, `?mode=`, `?seed=`, `?units=`, `?entry=`, `?case=` —
 *    is built here, so a scenario says *what* it wants and never assembles a
 *    query string. `baud: 'off'` and a fixed `seed` are the defaults because
 *    a scenario that has to wait out a 1200-baud reveal is a scenario with a
 *    sleep in it.
 *
 * 2. **Reading the screen.** The 40x25 grid is drawn cell by cell and marked
 *    `aria-hidden`; what a screen reader (and therefore Playwright) sees is
 *    the kit's plain-text mirror, one `<p>` per row, inside `.vtx-sr-only`.
 *    So assertions go through `rows()` / `row(n)` / `expectText()` and read
 *    real rendered text. There is no polling and no timeout here: every
 *    locator is lazy and every assertion is a Playwright web-first assertion,
 *    which retries until the text is there or the test times out.
 */
import { expect, type Locator, type Page as PwPage } from '@playwright/test';
import { Keys } from './Keys';
import { Page } from './Page';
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
   */
  baud?: number | false;
  /** Minutes already spent off the balance (`StartSeed.units`). */
  units?: number;
  /** Structure node to open on (`StartSeed.entry`). */
  entry?: string;
  /** Case the session opens on (`StartSeed.selectedCaseId`). */
  case?: string;
}

/** Any seed will do; what matters is that it is the same one every run. */
export const DEFAULT_SEED = 1;

export class Terminal {
  readonly screen: Locator;
  readonly keys: Keys;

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
    // `.app__screen` is the class `<Page>` already puts on the kit's
    // `<figure class="vtx-screen">`; the figure's accessible name is the
    // service name, which is translated, so the class is the locale-proof
    // handle and no new `data-` hook is needed for the screen itself.
    this.screen = page.locator('.app__screen');
    this.keys = new Keys(page);
  }

  /** The query string a set of boot options comes to. Pure; easy to assert on. */
  static query(options: BootOptions, locale: Locale): string {
    const params = new URLSearchParams();
    params.set('lang', options.lang ?? locale);
    const baud = options.baud ?? false;
    params.set('baud', baud === false ? 'off' : String(baud));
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
    await this.page.goto(Terminal.query(options, this.locale));
    await expect(this.rows().first()).toBeAttached();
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
   * The kit's plain-text mirror of the whole grid: a `<div class="vtx-sr-only">`
   * that is a direct child of the screen, holding one `<p>` per row.
   *
   * Addressed as a direct child on purpose — the kit also puts `.vtx-sr-only`
   * on the status row's two spans and on every menu item's label, and a
   * descendant match would find all of them and trip strict mode.
   */
  private get mirror(): Locator {
    return this.page.locator('.app__screen > .vtx-sr-only');
  }

  /**
   * Every screen row as the accessibility tree sees it: the kit's plain-text
   * mirror of the grid, which is what `aria-hidden` leaves readable.
   */
  rows(): Locator {
    return this.mirror.locator('p');
  }

  /** One screen row, 0-based, counting from the top of the 25-row screen. */
  row(index: number): Locator {
    return this.rows().nth(index);
  }

  /**
   * Row 0 — the service line. Carries the service name on the left and the
   * balance on the right; the kit mirrors both into one screen-reader span,
   * which is what this reads.
   */
  get serviceLine(): Locator {
    return this.page.locator('.app__status .vtx-sr-only').first();
  }

  /**
   * The transient message row 0 shows after an action ("CONSULTE -2 MN", a
   * refusal, a hint). It is the kit's `role="status"` live region, which is
   * separate from the service line above.
   */
  get statusMessage(): Locator {
    return this.page.getByRole('status');
  }

  /** The whole screen as one string, with rows separated by newlines. */
  async text(): Promise<string> {
    return (await this.rows().allTextContents()).join('\n');
  }

  /**
   * Wait until the screen says this.
   *
   * `toContainText` on the row collection passes when *any* row contains the
   * text and retries until it does, so a scenario waits on rendered text and
   * never on a duration.
   */
  async expectText(text: string | RegExp): Promise<void> {
    await expect(this.mirror).toContainText(text);
  }

  /** Wait until the screen no longer says this. */
  async expectNoText(text: string | RegExp): Promise<void> {
    await expect(this.mirror).not.toContainText(text);
  }
}
