import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  MINITEL_BAUD,
  SKIP_REVEAL_KEY,
  baudFromLocation,
  baudOverride,
  createDisplaySetting,
  prefersReducedMotion,
  storedSkipReveal,
} from './display';

afterEach(() => {
  // Unstub first: one test replaces localStorage with a thing that throws.
  vi.unstubAllGlobals();
  localStorage.clear();
});

/** jsdom answers every media query with `matches: false`; this says otherwise. */
function reduceMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: matches && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
}

describe('the baud of a visit', () => {
  it('reads the URL, and says nothing when the URL says nothing', () => {
    expect(baudOverride('')).toBe(null);
    expect(baudOverride('?baud=4800')).toBe(4800);
    expect(baudOverride('?baud=off')).toBe(false);
    expect(baudOverride('?baud=0')).toBe(false);
    expect(baudOverride('?baud=nonsense')).toBe(MINITEL_BAUD);
    // The documented default stays 1200.
    expect(baudFromLocation('')).toBe(MINITEL_BAUD);
  });
});

describe('the skip-reveal setting', () => {
  it('starts at 1200 baud and remembers being switched off', () => {
    reduceMotion(false);
    const display = createDisplaySetting();
    expect(display.skipReveal.value).toBe(false);
    expect(display.baud.value).toBe(MINITEL_BAUD);

    display.setSkipReveal(true);
    expect(display.baud.value).toBe(false);
    expect(localStorage.getItem(SKIP_REVEAL_KEY)).toBe('1');
    // A later visit finds the setting where it was left.
    expect(storedSkipReveal()).toBe(true);
    expect(createDisplaySetting().baud.value).toBe(false);

    display.setSkipReveal(false);
    expect(createDisplaySetting().baud.value).toBe(MINITEL_BAUD);
  });

  it('skips the reveal by default when the reader asked for less motion', () => {
    reduceMotion(true);
    expect(prefersReducedMotion()).toBe(true);
    expect(createDisplaySetting().baud.value).toBe(false);
  });

  it('lets a stored choice override the motion preference', () => {
    reduceMotion(true);
    localStorage.setItem(SKIP_REVEAL_KEY, '0');
    expect(createDisplaySetting().baud.value).toBe(MINITEL_BAUD);
  });

  it('keeps the URL override above the setting', () => {
    reduceMotion(false);
    const display = createDisplaySetting('?baud=4800');
    expect(display.baud.value).toBe(4800);
    display.setSkipReveal(true);
    expect(display.baud.value).toBe(4800);
  });

  it('survives storage that throws, as in private mode', () => {
    reduceMotion(false);
    const broken = {
      getItem() {
        throw new Error('denied');
      },
      setItem() {
        throw new Error('denied');
      },
    };
    vi.stubGlobal('localStorage', broken);
    expect(storedSkipReveal()).toBe(null);
    const display = createDisplaySetting();
    display.setSkipReveal(true);
    // Lost on the next visit, but the current session still obeys it.
    expect(display.baud.value).toBe(false);
  });
});
