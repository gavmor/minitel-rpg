import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { afterEach, expect, test } from 'vitest';
import { COLS, ROWS, pageToPlainText, pageToText, revealSchedule } from 'videotex-ui';
import { App, page, status, lastKey } from './App';

afterEach(() => {
  cleanup();
  status.value = 'READY';
  lastKey.value = null;
});

test('the core is framework-free and already correct', () => {
  expect(page.cells).toHaveLength(ROWS);
  expect(page.cells[0]).toHaveLength(COLS);
  expect(pageToText(page).split('\n')).toHaveLength(ROWS);
  expect(pageToPlainText(page)).toContain('A red ball is cut. The name is yours.');

  // Progressive reveal at 1200 baud: 10 bits per character, empty cells are free.
  const schedule = revealSchedule(page, 1200);
  expect(schedule.delays).toHaveLength(ROWS * COLS);
  expect(schedule.duration).toBeGreaterThan(0);
});

test('videotex-ui React components render under preact/compat', () => {
  render(<App />);

  // Title, Menu and FunctionKeys all come from the kit.
  expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('PRECRIME');
  expect(screen.getByRole('button', { name: /precog chamber/i })).toBeTruthy();
  expect(screen.getByRole('button', { name: /index/i })).toBeTruthy();
});

test('hooks, context and state work across the compat boundary', () => {
  render(<App />);

  // Menu -> onSelect -> signal -> StatusRow (kit context + hooks + Preact signals).
  fireEvent.click(screen.getByRole('button', { name: /ball room/i }));
  expect(status.value).toBe('BALL ROOM');

  // FunctionKeys -> onKey.
  fireEvent.click(screen.getByRole('button', { name: /guide/i }));
  expect(lastKey.value).toBe('guide');
});
