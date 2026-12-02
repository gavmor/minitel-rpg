/**
 * `<Zone>` — a Videotex input zone (`zone de saisie`).
 *
 * `src/ui/terminal/Zone.tsx` renders each field through `src/ui/Field.tsx`,
 * which is the kit's `InputField`; the kit puts the field's label on the
 * native `<input>` as `aria-label`. So a zone is reachable as a plain
 * textbox with an accessible name, and no `data-` hook is needed.
 *
 * The labels themselves come from the catalog (`aria.zone.*`), so a scenario
 * that boots in `en` asks for "Place code" and one that boots in `fr` asks
 * for "Code de lieu" — which is the behaviour under test, not an obstacle.
 * A scenario that runs in both names the zone by what it is for instead, and
 * `pages/vocabulary.ts` translates.
 *
 * Two of its readings are geometry rather than text, and they are here
 * because the phone defects they pin are geometry: {@link drawnRow} is which
 * grid row the zone is painted on (a zone below row 8 is typed blind behind a
 * soft keyboard) and {@link tapHeight} is how tall its invisible tap box
 * actually renders (a thumb needs 44 px; one grid row is a quarter of that).
 */
import { expect, type Locator, type Page as PwPage } from '@playwright/test';
import { composeText } from './rawInput';

/**
 * Highest grid row a form zone may be drawn on.
 *
 * `ROW.FORM_FIELD_LIMIT` in `src/ui/layout.ts`, restated: a phone keyboard
 * covers roughly the bottom half of a viewport that does not scroll, so a
 * zone below this row is a zone the reader types into without seeing it.
 */
export const FORM_FIELD_CEILING = 8;

/** What a thumb needs, in CSS pixels. The figure the app's own styles cap at. */
export const THUMB_TARGET_PX = 44;

export class Zone {
  readonly input: Locator;

  constructor(
    readonly page: PwPage,
    readonly label: string,
  ) {
    this.input = page.getByRole('textbox', { name: label });
  }

  /**
   * Type into the zone.
   *
   * `fill()` rather than `pressSequentially()`: the kit filters and re-renders
   * on every `onChange`, and a per-character type would race that render for
   * no gain. Characters the zone rejects (a digits-only zone, a value past
   * the zone's length) are the kit's business and are asserted by reading the
   * value back.
   */
  async type(value: string): Promise<void> {
    await this.input.fill(value);
  }

  /** Type into the zone and send the form with the keyboard's own Enter key. */
  async send(value: string): Promise<void> {
    await this.input.fill(value);
    await this.input.press('Enter');
  }

  /** Focus the zone the way a reader would: by tapping or clicking it. */
  async focus(): Promise<void> {
    await this.input.click();
  }

  /**
   * Begin composing a word into the zone on an input method, and stop before
   * accepting it.
   *
   * What a reader on a Japanese, Chinese, Korean or Vietnamese keyboard is
   * doing for most of the time they are typing: the characters are in the
   * zone and on the screen, but they are a *candidate* — not yet committed —
   * and the keystroke that commits them is Enter. So while this composition
   * is open, Enter means "yes, that word", and the terminal must not read it
   * as ENVOI and file the form out from under them.
   *
   * Leaves the composition open on purpose, so the scenario can press Enter
   * through the ordinary step and be pressing it in the state the reader is
   * actually in. See `pages/rawInput.ts`.
   */
  async compose(text: string): Promise<void> {
    await this.focus();
    await composeText(this.page, text);
    await this.expectValue(text);
  }

  /** What the zone currently holds. */
  async value(): Promise<string> {
    return this.input.inputValue();
  }

  /**
   * Which 0-based grid row the zone is painted on.
   *
   * The kit places every overlay with `gridArea()`, which is a CSS
   * `grid-row-start` one greater than the row the page function asked for
   * (CSS grid lines are 1-based, the Videotex page is 0-based).
   */
  async drawnRow(): Promise<number> {
    const start = await this.input.evaluate((el) => {
      // The placement is on whichever ancestor carries the grid area; the
      // input itself inherits the box but may not own the property.
      let node: Element | null = el;
      while (node) {
        const value = getComputedStyle(node).gridRowStart;
        if (value && value !== 'auto') return value;
        node = node.parentElement;
      }
      return 'auto';
    });
    const row = Number.parseInt(start, 10);
    if (Number.isNaN(row)) {
      throw new Error(
        `the "${this.label}" zone is not placed on the grid (grid-row-start: ${start})`,
      );
    }
    return row - 1;
  }

  /** How tall the zone's tap box renders, in CSS pixels. */
  async tapHeight(): Promise<number> {
    const box = await this.input.boundingBox();
    if (!box) throw new Error(`the "${this.label}" zone is not on screen`);
    return box.height;
  }

  async expectValue(value: string | RegExp): Promise<void> {
    await expect(this.input).toHaveValue(value);
  }

  async expectVisible(): Promise<void> {
    await expect(this.input).toBeVisible();
  }

  async expectFocused(): Promise<void> {
    await expect(this.input).toBeFocused();
  }
}
