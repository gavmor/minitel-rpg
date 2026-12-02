/**
 * Initial operating mode — browser persistence and URL override.
 *
 * Mirrors `src/ui/display.ts`: `src/game/` stays pure and headless, while the
 * browser layer decides whether a visitor starts at Layer 0 (`INBOX_CHECK`),
 * Layer 1 (`BRIEFING`), or straight in `LIVE` mode.
 *
 * Priority, highest first:
 *   1. `?mode=live|briefing|inbox` (or `?tutorial=off|on`) in the URL
 *   2. `localStorage` (`precog.onboarding-done === '1'` -> `LIVE`)
 *   3. Default: `{ kind: 'INBOX_CHECK' }`
 */
import type { ServiceMode } from '../game';

/** localStorage key: '1' marks onboarding (Layers 0 + 1) complete or skipped. */
export const ONBOARDING_DONE_KEY = 'precog.onboarding-done';

export function modeOverride(search: string): ServiceMode | null {
  const params = new URLSearchParams(search);
  const mode = params.get('mode');
  if (mode === 'live') return { kind: 'LIVE' };
  if (mode === 'briefing') return { kind: 'BRIEFING', stage: 1 };
  if (mode === 'inbox') return { kind: 'INBOX_CHECK' };

  const tut = params.get('tutorial');
  if (tut === 'off' || tut === '0') return { kind: 'LIVE' };
  if (tut === 'on' || tut === '1') return { kind: 'INBOX_CHECK' };
  return null;
}

export function storedOnboardingDone(): boolean {
  try {
    return (
      typeof localStorage !== 'undefined' &&
      localStorage.getItem(ONBOARDING_DONE_KEY) === '1'
    );
  } catch {
    /* istanbul ignore next -- `localStorage` throws only when the browser refuses storage (Safari private mode, blocked cookies), a state neither Playwright project can put Chromium or Pixel 7 into. */
    return false;
  }
}

export function markOnboardingDone(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ONBOARDING_DONE_KEY, '1');
    }
  } catch {
    // Private mode or headless environment.
  }
}

export function initialModeFromLocation(search = ''): ServiceMode {
  const override = modeOverride(search);
  if (override !== null) return override;
  return storedOnboardingDone() ? { kind: 'LIVE' } : { kind: 'INBOX_CHECK' };
}
