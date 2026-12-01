/**
 * `<Page>` — one 40x25 Videotex page, the leaf of the diegetic ladder that
 * actually renders (`src/ui/terminal/Terminal.tsx`).
 *
 * A page is a header, a body and — where it has one — a numbered menu. The
 * kit draws the menu as a real `<ol>` of `<button>`s with accessible names,
 * so a scenario can choose an entry the way a reader would: by what it says.
 *
 * Menus are addressed by their accessible name, which comes from the catalog
 * (`aria.menu.*`) and is therefore translated. That is deliberate: a scenario
 * that runs in both `fr` and `en` should assert that the service speaks the
 * language it was asked for, not route around it. Where a scenario needs the
 * menu without naming it, `menu()` with no argument takes the only list on
 * the page.
 */
import { expect, type Locator, type Page as PwPage } from '@playwright/test';

export class Page {
  constructor(
    readonly page: PwPage,
    readonly screen: Locator,
  ) {}

  /** The page's menu: the named one, or the only one on screen. */
  menu(name?: string | RegExp): Locator {
    return name === undefined
      ? this.page.getByRole('list')
      : this.page.getByRole('list', { name });
  }

  /**
   * One menu entry, by the text printed next to its number.
   *
   * The kit names each item `"<n> <label>"`, so a substring match on the
   * label is enough and the scenario does not have to know the number.
   */
  entry(label: string | RegExp, menu?: string | RegExp): Locator {
    return this.menu(menu).getByRole('button', { name: label });
  }

  /** Choose a menu entry by what it says. */
  async choose(label: string | RegExp, menu?: string | RegExp): Promise<void> {
    await this.entry(label, menu).click();
  }

  /** Choose a menu entry by its printed number, 1-based as the screen shows it. */
  async chooseNumber(n: number, menu?: string | RegExp): Promise<void> {
    await this.menu(menu)
      .getByRole('button')
      .nth(n - 1)
      .click();
  }

  /** Every menu entry's accessible name, in screen order. */
  async entries(menu?: string | RegExp): Promise<string[]> {
    const names = await this.menu(menu)
      .getByRole('button')
      .evaluateAll((els) =>
        els.map((el) => el.getAttribute('aria-label') ?? ''),
      );
    return names;
  }

  /** Assert the page offers exactly these entries, in this order. */
  async expectEntries(
    labels: readonly (string | RegExp)[],
    menu?: string | RegExp,
  ): Promise<void> {
    const buttons = this.menu(menu).getByRole('button');
    await expect(buttons).toHaveCount(labels.length);
    for (const [i, label] of labels.entries()) {
      await expect(buttons.nth(i)).toHaveAccessibleName(
        label instanceof RegExp ? label : new RegExp(escapeRegExp(label)),
      );
    }
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
