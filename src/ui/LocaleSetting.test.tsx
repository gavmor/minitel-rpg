/**
 * Language switching via the `L` keyboard shortcut (`src/ui/shortcuts.ts`).
 *
 * The policy it drives — precedence, normalisation, storage, `<html lang>` —
 * is pinned in src/i18n/locale.test.ts. What is asserted here is that pressing
 * `L` re-letters the running terminal in place instead of reloading it, and
 * that typing `l` inside a form input does not trigger the shortcut.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { App } from '../App';
import { constantRng, createGame, steppingClock } from '../game';
import { DEFAULT_LOCALE, LOCALE_KEY, initialLocale, locale } from '../i18n';
import { nextLocale } from './shortcuts';

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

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

function mount() {
  const game = createGame({ clock: AT(), rng: constantRng(0.999) });
  const { container } = render(<App game={game} baud={false} />);
  const choose = (name: RegExp) =>
    fireEvent.click(screen.getByRole('button', { name }));
  return { game, container, choose };
}

function pressL(target: Window | Element = window) {
  fireEvent.keyDown(target, { key: 'l', code: 'KeyL', bubbles: true });
}

describe('the language shortcut', () => {
  it('cycles to the next shipped locale, which with two is a toggle', () => {
    expect(nextLocale('fr')).toBe('en');
    expect(nextLocale('en')).toBe('fr');
  });

  it('re-letters the running terminal on L, without reloading it', () => {
    const t = mount();
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4417/);
    expect(t.game.page.value.id).toBe('CASE');
    expect(t.game.units.value).toBe(28);
    const frame = t.container.querySelector('.vtx-screen');

    pressL();

    expect(locale.value).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(t.container.querySelector('.vtx-screen')).toBe(frame);
    expect(t.game.page.value).toEqual({
      id: 'CASE',
      caseId: 'PC-4417',
      index: 0,
    });
    expect(t.game.units.value).toBe(28);
  });

  it('remembers the choice for the next visit', () => {
    mount();
    pressL();

    expect(localStorage.getItem(LOCALE_KEY)).toBe('en');
    expect(initialLocale('')).toBe('en');
  });

  it('stops a shared link from overriding the choice, and spares ?baud', () => {
    history.replaceState(null, '', '/?lang=en&baud=off');
    localStorage.setItem(LOCALE_KEY, 'fr');
    expect(initialLocale(location.search)).toBe('en');
    locale.value = 'en';

    mount();
    pressL();

    expect(locale.value).toBe('fr');
    expect(localStorage.getItem(LOCALE_KEY)).toBe('fr');
    expect(location.search).toBe('?baud=off');
    expect(initialLocale(location.search)).toBe('fr');
  });

  it('does not switch language when typing l inside a form input', () => {
    const t = mount();
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4417/);
    fireEvent.keyDown(window, { key: 'Backspace', code: 'Backspace' });
    const field = screen.getByLabelText('Motif de la correction');
    field.focus();

    pressL(field);
    expect(locale.value).toBe('fr');
  });
});
