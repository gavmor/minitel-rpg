/**
 * The language setting (src/ui/LocaleSetting.tsx).
 *
 * The policy it drives — precedence, normalisation, storage, `<html lang>` —
 * is pinned in src/i18n/locale.test.ts. What is asserted here is the control
 * itself: that a thumb and a keyboard reach it, that a press re-letters the
 * running terminal instead of reloading it, and that it costs the 40 x 25
 * frame nothing.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { App } from '../App';
import { constantRng, createGame, steppingClock } from '../game';
import { DEFAULT_LOCALE, LOCALE_KEY, initialLocale, locale } from '../i18n';
import { LocaleSetting, nextLocale } from './LocaleSetting';

/** What a phone needs: a tap target of at least 44 px (Apple HIG). */
const MIN_TOUCH_PX = 44;

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

/**
 * `locale` is one signal for the page, so a test that switches language has to
 * put it back — along with the two places it reads from at boot.
 */
function reset(): void {
  localStorage.clear();
  history.replaceState(null, '', '/');
  locale.value = DEFAULT_LOCALE;
}

beforeEach(reset);
afterEach(() => {
  cleanup();
  reset();
});

/** The control, found the way an assistive technology finds it. */
const switcher = () =>
  screen.getByRole('button', { name: /^(langue|language)\b/i });

const label = (button: HTMLElement) =>
  button.querySelector('span')?.textContent ?? '';

const value = (button: HTMLElement) =>
  button.querySelector('.app__setting-value')?.textContent ?? '';

function mount() {
  const game = createGame({ clock: AT(), rng: constantRng(0.999) });
  // baud=false skips the progressive reveal: a 1200-baud page takes ~8 s.
  const { container } = render(<App game={game} baud={false} />);
  const choose = (name: RegExp) =>
    fireEvent.click(screen.getByRole('button', { name }));
  return { game, container, choose };
}

describe('the language setting', () => {
  it('letters itself from the catalogs, French first', () => {
    render(<LocaleSetting />);
    const button = switcher();

    expect(label(button)).toBe('Langue');
    expect(value(button)).toBe('Français');
    // The accessible name repeats the visible text and adds what a press does.
    expect(button.getAttribute('aria-label')).toBe(
      'Langue : français. Choisir l’anglais.',
    );
  });

  it('names itself so speech input can say what it sees (WCAG 2.5.3)', () => {
    render(<LocaleSetting />);

    const spoken = () => switcher().getAttribute('aria-label')?.toLowerCase();
    expect(spoken()).toContain(label(switcher()).toLowerCase());
    expect(spoken()).toContain(value(switcher()).toLowerCase());

    fireEvent.click(switcher());
    expect(spoken()).toContain(label(switcher()).toLowerCase());
    expect(spoken()).toContain(value(switcher()).toLowerCase());
  });

  it('cycles to the next shipped locale, which with two is a toggle', () => {
    expect(nextLocale('fr')).toBe('en');
    expect(nextLocale('en')).toBe('fr');
  });

  it('re-letters the running terminal on a tap, without reloading it', () => {
    const t = mount();
    // Get the terminal into a state a reload would destroy: a page deep in the
    // service, units already spent.
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4417/);
    expect(t.game.page.value.id).toBe('CASE');
    expect(t.game.units.value).toBe(28);
    const frame = t.container.querySelector('.vtx-screen');

    fireEvent.click(switcher());

    // The control speaks English now...
    expect(locale.value).toBe('en');
    expect(label(switcher())).toBe('Language');
    expect(value(switcher())).toBe('English');
    expect(switcher().getAttribute('aria-label')).toBe(
      'Language: English. Choose French.',
    );
    expect(document.documentElement.lang).toBe('en');
    // ...and the terminal around it was re-rendered in place, not restarted:
    // the same screen element, on the same page, with the same units.
    expect(t.container.querySelector('.vtx-screen')).toBe(frame);
    expect(t.game.page.value).toEqual({
      id: 'CASE',
      caseId: 'PC-4417',
      index: 0,
    });
    expect(t.game.units.value).toBe(28);
  });

  it('remembers the choice for the next visit', () => {
    render(<LocaleSetting />);
    fireEvent.click(switcher());

    expect(localStorage.getItem(LOCALE_KEY)).toBe('en');
    // What the next boot would read, with no `?lang=` to override it.
    expect(initialLocale('')).toBe('en');
  });

  it('stops a shared link from overriding the choice, and spares ?baud', () => {
    // Arrived on `?lang=en`, which still wins at first load...
    history.replaceState(null, '', '/?lang=en&baud=off');
    localStorage.setItem(LOCALE_KEY, 'fr');
    expect(initialLocale(location.search)).toBe('en');
    locale.value = 'en';

    render(<LocaleSetting />);
    fireEvent.click(switcher());

    // ...but choosing for yourself is what the next reload honours.
    expect(locale.value).toBe('fr');
    expect(localStorage.getItem(LOCALE_KEY)).toBe('fr');
    expect(location.search).toBe('?baud=off');
    expect(initialLocale(location.search)).toBe('fr');
  });

  it('gives the thumb the same 44 px as the function keys', () => {
    mount();
    const button = switcher();
    // src/ui/terminal-keys.css, applied for real: vitest is configured with
    // css: true, so this is the stylesheet the browser would use.
    expect(getComputedStyle(button).minHeight).toBe(`${MIN_TOUCH_PX}px`);
    expect(getComputedStyle(button).touchAction).toBe('manipulation');
  });

  it('is a real button, so a keyboard presses it the way a thumb does', () => {
    const t = mount();
    const button = switcher() as HTMLButtonElement;

    // Native activation behaviour — Enter and Space — comes from the element
    // itself; jsdom does not synthesise it from a keydown, so what a test can
    // pin is that the element has it and is in the tab order.
    expect(button.tagName).toBe('BUTTON');
    expect(button.type).toBe('button');
    expect(button.disabled).toBe(false);
    expect(button.tabIndex).toBe(0);

    // What a keyboard press must NOT also do. Enter is the kit's ENVOI
    // shortcut, listened for on the window, and on the bulletin ENVOI is the
    // read: it charges. The kit stands its shortcuts down for Enter and Space
    // inside a button, so the press stays the switcher's.
    t.choose(/bulletin des previsions/i);
    button.focus();
    expect(document.activeElement).toBe(button);
    fireEvent.keyDown(button, { key: 'Enter' });

    expect(t.game.page.value.id).toBe('BULLETIN');
    expect(t.game.units.value).toBe(30);

    // And the shortcut really is live on this page — it is only the button
    // that spares it, so the assertion above is not passing because nothing
    // was listening.
    fireEvent.keyDown(window, { key: 'Enter' });
    expect(t.game.page.value.id).toBe('CASE');
    expect(t.game.units.value).toBe(28);
  });

  it('costs the 40 x 25 frame nothing: it is chrome, not a page row', () => {
    const t = mount();
    const button = switcher();
    const frame = t.container.querySelector('.vtx-screen');

    expect(frame).toBeTruthy();
    expect(frame?.contains(button)).toBe(false);
    expect(button.closest('.app__controls')).toBeTruthy();
  });
});
