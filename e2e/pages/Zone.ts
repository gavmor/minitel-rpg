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
 */
import { expect, type Locator, type Page as PwPage } from '@playwright/test';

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

  /** Focus the zone the way a reader would: by tapping or clicking it. */
  async focus(): Promise<void> {
    await this.input.click();
  }

  /** What the zone currently holds. */
  async value(): Promise<string> {
    return this.input.inputValue();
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
