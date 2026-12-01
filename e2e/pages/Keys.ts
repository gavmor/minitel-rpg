/**
 * The eight Minitel function keys, by both routes the terminal offers.
 *
 * `src/ui/terminal/KeycapBar.tsx` snaps a transparent `<button>` onto each
 * keycap painted on row 24 and names it `"<LEGEND>: <gloss>"` — the legend is
 * the word printed on a Minitel 1B keyboard (`ENVOI`, `SOMMAIRE`, `SUITE`...)
 * and the gloss after the colon is translated.
 *
 * The accessible name alone is not enough to address one, because the same
 * component also renders inline `<KeyPill>`s — the Home Terminal's dialer has
 * an `ENVOI` pill beside the code zone at the same moment row 24 prints
 * `ENVOI: ouvrir`, and a name match would find both. So the app carries two
 * stable hooks, `data-keycap` and `data-keypill`, which say *which* of the
 * two a scenario means and are the same word in every catalog.
 *
 * `src/ui/shortcuts.ts` binds the same eight verbs to physical keys. That
 * route exists only where there is a keyboard, which is why scenarios that
 * use `pressOnKeyboard()` are tagged `@desktop`.
 */
import { expect, type Locator, type Page as PwPage } from '@playwright/test';

/** As printed on the keyboard of a Minitel 1B, and on row 24. */
export type Legend =
  | 'SOMMAIRE'
  | 'GUIDE'
  | 'ANNULATION'
  | 'CORRECTION'
  | 'CORR.'
  | 'RETOUR'
  | 'SUITE'
  | 'REPETITION'
  | 'ENVOI'
  | '?';

/**
 * The physical key `src/ui/shortcuts.ts` binds each verb to. One per verb —
 * the function-key alias (F1-F8), because it is unambiguous and is the form
 * the bindings let through while an input zone has the focus.
 */
export const KEYBOARD: Readonly<Partial<Record<Legend, string>>> = {
  SOMMAIRE: 'F6',
  GUIDE: 'F4',
  ANNULATION: 'F5',
  CORRECTION: 'F7',
  'CORR.': 'F7',
  RETOUR: 'F2',
  SUITE: 'F8',
  REPETITION: 'F3',
  ENVOI: 'F1',
};

export class Keys {
  constructor(readonly page: PwPage) {}

  /** The row-24 keycap for a legend. */
  key(legend: Legend): Locator {
    return this.page.locator(`[data-keycap="${legend}"]`);
  }

  /** An inline key pill, such as the Home Terminal dialer's own ENVOI. */
  pill(legend: Legend): Locator {
    return this.page.locator(`[data-keypill="${legend}"]`);
  }

  /** Press a key the way a reader with a mouse or a thumb does. */
  async press(legend: Legend): Promise<void> {
    await this.key(legend).click();
  }

  /** Press an inline pill. */
  async pressPill(legend: Legend): Promise<void> {
    await this.pill(legend).click();
  }

  /** Press a key the way a reader with a keyboard does. Desktop only. */
  async pressOnKeyboard(legend: Legend): Promise<void> {
    const physical = KEYBOARD[legend];
    if (!physical) {
      throw new Error(`No keyboard shortcut is bound to ${legend}`);
    }
    await this.page.keyboard.press(physical);
  }

  /** Every legend row 24 currently offers, in screen order. */
  async offered(): Promise<string[]> {
    return this.page
      .locator('[data-keycap]')
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute('data-keycap') ?? ''),
      );
  }

  async expectOffered(legend: Legend): Promise<void> {
    await expect(this.key(legend)).toBeVisible();
  }

  async expectNotOffered(legend: Legend): Promise<void> {
    await expect(this.key(legend)).toHaveCount(0);
  }
}
