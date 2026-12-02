/**
 * Display speed — a setting of the terminal, not state of the game.
 *
 * A Minitel drew its page at 1200 baud and that slowness is most of the
 * character of the thing; it is also eight seconds of waiting per page on a
 * phone. So the speed is a setting: persisted in `localStorage`, defaulted
 * from the reader's `prefers-reduced-motion` preference, and still overridable
 * per visit with `?baud=4800` or `?baud=off` for a quick play-through.
 *
 * Priority, highest first:
 *   1. `?baud=` in the URL (a deliberate, temporary override)
 *   2. the stored setting
 *   3. `prefers-reduced-motion: reduce` → skip the reveal
 *   4. 1200 baud
 *
 * On the kit side `Screen` already ends a progressive display immediately when
 * reduced motion is preferred (`dist/react/Screen.js` passes `0` instead of the
 * schedule duration to its `setTimeout`), and `videotex-ui.css` turns off the
 * per-cell reveal animation, the blink and the CRT flicker in the same media
 * query. Rule 3 above agrees with that instead of fighting it: with `baud`
 * false there is no `vtx-revealing` class at all, so the components laid over
 * the page (`.vtx-layer`, which the kit hides while a page is drawing) are
 * reachable from the first frame.
 */
import { computed, type ReadonlySignal, signal } from '@preact/signals';

/** What a Minitel 1B drew at. */
export const MINITEL_BAUD = 1200;

/** localStorage key: '1' skips the progressive reveal, '0' keeps it. */
export const SKIP_REVEAL_KEY = 'precog.skip-reveal';

/** The baud the URL asks for, or null when it asks for nothing. */
export function baudOverride(search: string): number | false | null {
  const value = new URLSearchParams(search).get('baud');
  if (value === null) return null;
  if (value === 'off' || value === '0') return false;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : MINITEL_BAUD;
}

/** The baud the URL asks for, or the Minitel's own 1200. */
export function baudFromLocation(search: string): number | false {
  return baudOverride(search) ?? MINITEL_BAUD;
}

/** True when the reader asked the OS for less motion. */
export function prefersReducedMotion(): boolean {
  return (
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * The stored setting, or null when it was never set — or when storage throws,
 * which it does in Safari's private mode.
 */
export function storedSkipReveal(): boolean | null {
  try {
    const raw = localStorage.getItem(SKIP_REVEAL_KEY);
    return raw === null ? null : raw === '1';
  } catch {
    /* istanbul ignore next -- `localStorage` throws only when the browser refuses storage (Safari private mode, blocked cookies), a state neither Playwright project can put Chromium or Pixel 7 into. */
    return null;
  }
}

export interface DisplaySetting {
  /** True when a page should appear at once instead of drawing at 1200 baud. */
  skipReveal: ReadonlySignal<boolean>;
  /** What to hand `Screen`'s `baud` prop. */
  baud: ReadonlySignal<number | false>;
  /** Flip the setting and remember it for the next visit. */
  setSkipReveal(next: boolean): void;
}

/** Created per App instance, so a test can mount an isolated terminal. */
export function createDisplaySetting(search = ''): DisplaySetting {
  const override = baudOverride(search);
  const skipReveal = signal(storedSkipReveal() ?? prefersReducedMotion());
  return {
    skipReveal,
    baud: computed(() => override ?? (skipReveal.value ? false : MINITEL_BAUD)),
    setSkipReveal(next: boolean): void {
      skipReveal.value = next;
      try {
        localStorage.setItem(SKIP_REVEAL_KEY, next ? '1' : '0');
      } catch {
        // Private mode: the setting still holds for this session.
      }
    },
  };
}
