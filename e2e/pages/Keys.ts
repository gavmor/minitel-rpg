/**
 * The Minitel's keys, by both routes the terminal offers.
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
 * Two of the legends are abbreviated where row 24 is crowded: a dossier
 * prints `CORR.` and `ANNUL.` rather than the full words, because five verbs
 * share forty columns. They are the same verbs, and the keyboard binds them
 * to the same keys, so {@link KEYBOARD} maps both spellings.
 *
 * `src/ui/shortcuts.ts` binds those verbs to physical keys, and binds three
 * more that have no keycap at all — `?`, `L` and `I`, the terminal's own
 * settings. {@link press} is the thumb's route and {@link pressOnKeyboard}
 * the desk's; {@link pressBinding} is for the scenarios that name a physical
 * key rather than a verb.
 */
import { expect, type Locator, type Page as PwPage } from '@playwright/test';
import { holdKey } from './rawInput';

/** As printed on the keyboard of a Minitel 1B, and on row 24. */
export type Legend =
  | 'SOMMAIRE'
  | 'GUIDE'
  | 'ANNULATION'
  | 'ANNUL.'
  | 'CORRECTION'
  | 'CORR.'
  | 'RETOUR'
  | 'SUITE'
  | 'REPETITION'
  | 'ENVOI'
  // The terminal's own three settings, which row 24 of the `?` page offers.
  // They are letters rather than words on purpose: that is what the page
  // prints in its key column, in every catalog.
  | '?'
  | 'L'
  | 'I';

/**
 * The physical key `src/ui/shortcuts.ts` binds each verb to. One per verb —
 * the function-key alias (F1-F8), because it is unambiguous and is the form
 * the bindings let through while an input zone has the focus.
 */
export const KEYBOARD: Readonly<Partial<Record<Legend, string>>> = {
  SOMMAIRE: 'F6',
  GUIDE: 'F4',
  ANNULATION: 'F5',
  'ANNUL.': 'F5',
  CORRECTION: 'F7',
  'CORR.': 'F7',
  RETOUR: 'F2',
  SUITE: 'F8',
  REPETITION: 'F3',
  ENVOI: 'F1',
};

/**
 * The abbreviation row 24 falls back to when the keycaps are crowded.
 *
 * A dossier offers five verbs on forty columns, so the bar prints `CORR.`
 * and `ANNUL.` instead of the full words. They are the same two verbs — the
 * keyboard binds each pair to one key — so a scenario may name either, and
 * {@link Keys.press} takes whichever one the page actually printed.
 */
const ABBREVIATED: Readonly<Partial<Record<Legend, Legend>>> = {
  CORRECTION: 'CORR.',
  'CORR.': 'CORRECTION',
  ANNULATION: 'ANNUL.',
  'ANNUL.': 'ANNULATION',
};

/**
 * Physical keys that need saying differently to Playwright than a scenario
 * says them.
 *
 * `?` is bound as `[Shift]+?` (`SHORTCUTS`, `src/ui/shortcuts.ts`), so the
 * event the terminal listens for carries the modifier; pressing the bare
 * character would not match the binding.
 */
const PHYSICAL: Readonly<Record<string, string>> = {
  '?': 'Shift+?',
  Esc: 'Escape',
};

export class Keys {
  constructor(readonly page: PwPage) {}

  /** The row-24 keycap for a legend. */
  key(legend: Legend): Locator {
    const spelling = ABBREVIATED[legend];
    const selector = spelling
      ? `[data-keycap="${legend}"], [data-keycap="${spelling}"]`
      : `[data-keycap="${legend}"]`;
    return this.page.locator(selector);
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

  /**
   * Put the keyboard focus on a keycap, the way the Tab key does.
   *
   * For the scenarios about what the keyboard must *not* do: a keycap is a
   * real `<button>`, so Enter and Space on a focused one are already the
   * button's own activation, and the `window` bindings have to keep their
   * hands off or the verb fires twice (`src/ui/shortcuts.ts`).
   */
  async focus(legend: Legend): Promise<void> {
    await this.key(legend).focus();
  }

  /** Press a key the way a reader with a keyboard does. Desktop only. */
  async pressOnKeyboard(legend: Legend): Promise<void> {
    const physical = KEYBOARD[legend];
    if (!physical) {
      throw new Error(`No keyboard shortcut is bound to ${legend}`);
    }
    await this.page.keyboard.press(physical);
  }

  /**
   * Hold a key down, the way a reader waiting for a page does. Desktop only.
   *
   * The difference from {@link pressOnKeyboard} is auto-repeat: the operating
   * system keeps sending `keydown` for as long as the key is down, and every
   * one after the first carries `event.repeat`. `src/ui/shortcuts.ts` drops
   * those, so a held SUITE turns one page rather than however many events the
   * reader's repeat rate managed to fit into the moment they held it — which
   * on this service is the difference between reading page 2 and shooting
   * past the end of the dossier.
   *
   * See `pages/rawInput.ts` for why this one press needs CDP when no other
   * does.
   */
  async holdOnKeyboard(legend: Legend): Promise<void> {
    const physical = KEYBOARD[legend];
    if (!physical) {
      throw new Error(`No keyboard shortcut is bound to ${legend}`);
    }
    await holdKey(this.page, physical);
  }

  /**
   * Press a physical key by its own name — `Home`, `PageDown`, `g`, `l`, `?`.
   *
   * The scenarios that use this are about the binding rather than the verb:
   * a reader is told the terminal answers `End` as well as `F3`, and that is
   * what is under test.
   */
  async pressBinding(binding: string): Promise<void> {
    await this.page.keyboard.press(PHYSICAL[binding] ?? binding);
  }

  /** Every legend row 24 currently offers, in screen order. */
  async offered(): Promise<string[]> {
    return this.page
      .locator('[data-keycap]')
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute('data-keycap') ?? ''),
      );
  }

  /**
   * How tall each row-24 keycap's tap box renders, in CSS pixels.
   *
   * Geometry rather than text, and here for the same reason `Zone.tapHeight`
   * is on the zone: the defect it pins is geometry. A keycap is painted one
   * grid row high — about 12 px on a Pixel 7 — and row 24 is the only route a
   * touch-only reader has to a Minitel verb, so what the box actually
   * measures is the whole of the claim.
   */
  async tapHeights(): Promise<number[]> {
    return this.page
      .locator('[data-keycap]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  }

  /** The same reading for the inline pills (`[ ENVOI ]` beside a dialer). */
  async pillTapHeights(): Promise<number[]> {
    return this.page
      .locator('[data-keypill]')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  }

  async expectOffered(legend: Legend): Promise<void> {
    await expect(this.key(legend)).toBeVisible();
  }

  async expectNotOffered(legend: Legend): Promise<void> {
    await expect(this.key(legend)).toHaveCount(0);
  }

  async expectPillOffered(legend: Legend): Promise<void> {
    await expect(this.pill(legend)).toBeVisible();
  }
}

/** Every legend the terminal can print, for the error when a scenario mistypes. */
const LEGENDS: readonly Legend[] = [
  'SOMMAIRE',
  'GUIDE',
  'ANNULATION',
  'ANNUL.',
  'CORRECTION',
  'CORR.',
  'RETOUR',
  'SUITE',
  'REPETITION',
  'ENVOI',
  '?',
  'L',
  'I',
];

export function asLegend(value: string): Legend {
  const legend = value.trim().toUpperCase() as Legend;
  if (!LEGENDS.includes(legend)) {
    throw new Error(
      `"${value}" is not a Minitel key. The terminal has: ${LEGENDS.join(', ')}`,
    );
  }
  return legend;
}
