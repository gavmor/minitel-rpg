/**
 * Which language the terminal speaks — a setting of the terminal, sitting in
 * the control block under the screen next to the display-speed setting
 * (src/ui/display.ts, rendered by src/ui/TerminalKeys.tsx) and built the same
 * way: one `.app__setting` button, 44 px tall, `touch-action: manipulation`.
 *
 * Deliberately a DOM control *outside* the `Screen`, not page text drawn on
 * the grid. The frame is 40 x 25 and every page is composed to fill it; a
 * switcher row inside it would cost a row on every page in every locale. Out
 * here it costs none, and it is reachable while a page is still drawing at
 * 1200 baud (the kit hides `.vtx-layer` during the reveal).
 *
 * All the policy already lives in `src/i18n/locale.ts` and this button holds
 * none of it: `setLocale` validates, writes `localStorage` and strips `?lang=`
 * from the address bar, and a module-scope effect keeps `<html lang>` in step.
 * What is left here is the label — read through `t()`, so the control
 * re-letters itself the moment the signal changes, with no reload — and the
 * question of which language the button moves to.
 *
 * Its text is NOT folded to the Bureau's ASCII (`fold()` in src/ui/format.ts).
 * Folding is what the teleprinter does to the page; this is chrome around the
 * page, like the kit's own key caps, and it reads "FRANÇAIS" with the cedilla
 * the browser font has.
 */
import { LOCALES, locale, setLocale, t, type Locale } from '../i18n';

/**
 * Where the button goes next: the following shipped locale, wrapping round.
 *
 * With the two we ship that is a toggle, which is what the control looks like;
 * writing it as a cycle means a third catalog needs no new control, only a
 * longer `LOCALES`.
 */
export function nextLocale(current: Locale): Locale {
  const index = LOCALES.indexOf(current);
  return LOCALES[(index + 1) % LOCALES.length];
}

export function LocaleSetting() {
  // Read inside render: this subscribes the component, so a switch anywhere —
  // this button, a test writing `locale.value`, a future deep link — re-letters
  // it along with everything else that reads `t()`.
  const current = locale.value;
  return (
    <button
      type="button"
      className="app__setting"
      /*
       * The visible text says the state ("LANGUE / FRANÇAIS", like the setting
       * above it); the accessible name repeats it and adds what pressing does,
       * which the visible text cannot. It contains the visible label, so a
       * speech-input user saying "langue" still hits it (WCAG 2.5.3).
       */
      aria-label={t('setting.language.control', { code: current })}
      onClick={() => setLocale(nextLocale(current))}
    >
      <span>{t('setting.language')}</span>
      <span className="app__setting-value">
        {t('setting.language.name', { code: current })}
      </span>
    </button>
  );
}
