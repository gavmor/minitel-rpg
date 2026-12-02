/**
 * Shared DOM harness for executable onboarding RFC specs (`rfc-007`, `rfc-008`, `rfc-009`).
 * Mounts the real `<App />` in jsdom at Layer 0 (`INBOX_CHECK`) with instant reveal.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, beforeEach } from 'vitest';

import { App } from '../App';
import { constantRng, createGame, steppingClock } from '../game';
import { DEFAULT_LOCALE, locale } from '../i18n';
import type { OnboardingTrackId } from './types';

export type GameOptions = Parameters<typeof createGame>[0];

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

const KEY_EVENT: Record<string, { key: string; code: string }> = {
  index: { key: 'Home', code: 'Home' },
  guide: { key: 'g', code: 'KeyG' },
  next: { key: 'PageDown', code: 'PageDown' },
  back: { key: 'PageUp', code: 'PageUp' },
  repeat: { key: 'End', code: 'End' },
  correction: { key: 'Backspace', code: 'Backspace' },
  cancel: { key: 'Escape', code: 'Escape' },
  send: { key: 'Enter', code: 'Enter' },
};

export function setupHooks() {
  beforeEach(() => {
    locale.value = DEFAULT_LOCALE;
  });
  afterEach(cleanup);
}

export function mountTerminal(
  overrides: GameOptions = {},
  onboarding?: OnboardingTrackId,
) {
  const game = createGame({
    clock: AT(),
    rng: constantRng(0.999),
    mode: { kind: 'INBOX_CHECK' },
    ...overrides,
  });
  const { container } = render(
    <App game={game} baud={false} onboarding={onboarding} />,
  );

  const text = () =>
    Array.from(container.querySelectorAll('.vtx-screen > .vtx-sr-only > p'))
      .map((p) => p.textContent ?? '')
      .join('\n');

  const status = () =>
    container.querySelector('[role="status"]')?.textContent ?? '';

  const row0 = () => {
    const row = container.querySelector('[role="status"]')?.parentElement;
    if (!row) return '';
    return Array.from(row.querySelectorAll('.vtx-cells > .vtx-cell'))
      .map((c) => (c.textContent === '' ? ' ' : c.textContent))
      .join('');
  };

  const keycapLabels = () =>
    Array.from(container.querySelectorAll('.app-keycap-btn')).map(
      (b) => b.getAttribute('aria-label') ?? '',
    );

  const key = (name: string) => {
    const init = KEY_EVENT[name];
    if (!init) throw new Error(`Unknown Minitel key: ${name}`);
    fireEvent.keyDown(window, { bubbles: true, ...init });
  };

  const tapKeycap = (pattern: RegExp) => {
    const btn = screen.getByRole('button', { name: pattern });
    fireEvent.click(btn);
  };

  const type = (label: string | RegExp, value: string) => {
    fireEvent.input(screen.getByLabelText(label), { target: { value } });
  };

  return { game, text, status, row0, keycapLabels, key, tapKeycap, type };
}
