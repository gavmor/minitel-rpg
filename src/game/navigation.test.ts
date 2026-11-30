import { describe, expect, it } from 'vitest';

import { steppingClock } from './clock.js';
import { constantRng } from './rng.js';
import { navigate } from './navigation.js';
import { COSTS, createGame, STARTING_UNITS } from './store.js';

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);
const newGame = () => createGame({ clock: AT(), rng: constantRng(0.999) });

const CTX = {
  caseIds: ['PC-4417', 'PC-4418'],
  selectedCaseId: null,
  caseViewLength: () => 5,
};

describe('navigate (pure key mapping)', () => {
  it('maps the index and help keys', () => {
    expect(
      navigate({ id: 'CASE', caseId: 'PC-4417' }, 'SOMMAIRE', CTX),
    ).toEqual({
      kind: 'page',
      page: { id: 'SOMMAIRE' },
    });
    expect(navigate({ id: 'BULLETIN' }, 'GUIDE', CTX)).toEqual({
      kind: 'page',
      page: { id: 'GUIDE' },
    });
    expect(navigate({ id: 'BULLETIN' }, 'REPETITION', CTX)).toEqual({
      kind: 'repeat',
    });
  });

  it('pages a case with SUITE and clamps at the last screen', () => {
    const at = (index: number) => ({
      id: 'CASE' as const,
      caseId: 'PC-4417',
      index,
    });
    expect(navigate(at(0), 'SUITE', CTX)).toEqual({
      kind: 'page',
      page: at(1),
    });
    expect(navigate(at(4), 'SUITE', CTX)).toEqual({
      kind: 'page',
      page: at(4),
    });
  });

  it('steps back inside a case before leaving it', () => {
    const at = (index: number) => ({
      id: 'CASE' as const,
      caseId: 'PC-4417',
      index,
    });
    expect(navigate(at(2), 'RETOUR', CTX)).toEqual({
      kind: 'page',
      page: at(1),
    });
    expect(navigate(at(0), 'RETOUR', CTX)).toEqual({ kind: 'back' });
  });

  it('treats ENVOI as commit on a form and as open elsewhere', () => {
    expect(
      navigate({ id: 'CORRECTION', caseId: 'PC-4418' }, 'ENVOI', CTX),
    ).toEqual({
      kind: 'commit',
      page: { id: 'CORRECTION', caseId: 'PC-4418' },
    });
    expect(
      navigate({ id: 'BULLETIN' }, 'ENVOI', {
        ...CTX,
        selectedCaseId: 'PC-4418',
      }),
    ).toEqual({
      kind: 'page',
      page: { id: 'CASE', caseId: 'PC-4418', index: 0 },
    });
  });

  it('uses ANNULATION to cancel a form but to withdraw a page from a case', () => {
    expect(
      navigate({ id: 'CORRECTION', caseId: 'PC-4418' }, 'ANNULATION', CTX),
    ).toEqual({ kind: 'back' });
    expect(
      navigate({ id: 'CASE', caseId: 'PC-4418' }, 'ANNULATION', CTX),
    ).toEqual({
      kind: 'page',
      page: { id: 'ANNULATION', caseId: 'PC-4418' },
    });
  });

  it('beeps (does nothing) when a key has no meaning on the page', () => {
    expect(navigate({ id: 'GUIDE' }, 'ENVOI', CTX)).toEqual({ kind: 'none' });
    expect(navigate({ id: 'BULLETIN' }, 'CORRECTION', CTX)).toEqual({
      kind: 'none',
    });
  });
});

describe('press (keys wired to the game)', () => {
  it('walks SOMMAIRE -> BULLETIN -> CASE, charging only the consultation', () => {
    const game = newGame();
    expect(game.page.value).toEqual({ id: 'SOMMAIRE' });

    game.press('ENVOI');
    expect(game.page.value).toEqual({ id: 'BULLETIN' });
    expect(game.units.value).toBe(STARTING_UNITS);

    game.select('PC-4417');
    game.press('ENVOI');

    expect(game.page.value).toEqual({
      id: 'CASE',
      caseId: 'PC-4417',
      index: 0,
    });
    expect(game.units.value).toBe(STARTING_UNITS - COSTS.READ_CASE);
    expect(game.accessLog.value.at(-1)!.text).toEqual({
      id: 'log.consulte',
      values: { actor: 'DURAND' },
    });
  });

  it('pages through report then precog readings for free', () => {
    const game = newGame();
    game.readCase('PC-4418');
    const view = game.caseView('PC-4418');
    expect(view.map((p) => p.kind)).toEqual([
      'REPORT',
      'REPORT',
      'READING',
      'READING',
      'READING',
      'AMENDMENTS',
    ]);

    const unitsAfterRead = game.units.value;
    for (let i = 0; i < 10; i += 1) game.press('SUITE');

    expect(game.page.value.index).toBe(view.length - 1);
    expect(game.units.value).toBe(unitsAfterRead);
    expect(game.accessLog.value).toHaveLength(1);
  });

  it('RETOUR steps back through the case and then out to the bulletin', () => {
    const game = newGame();
    game.press('ENVOI'); // BULLETIN
    game.select('PC-4417');
    game.press('ENVOI'); // CASE 0
    game.press('SUITE'); // CASE 1

    game.press('RETOUR');
    expect(game.page.value).toEqual({
      id: 'CASE',
      caseId: 'PC-4417',
      index: 0,
    });

    game.press('RETOUR');
    expect(game.page.value).toEqual({ id: 'BULLETIN' });
  });

  it('charges a unit for GUIDE, as the premise demands', () => {
    const game = newGame();
    game.press('GUIDE');
    expect(game.page.value).toEqual({ id: 'GUIDE' });
    expect(game.units.value).toBe(STARTING_UNITS - COSTS.GUIDE);

    game.press('SOMMAIRE');
    expect(game.page.value).toEqual({ id: 'SOMMAIRE' });
  });

  it('REPETITION redisplays without touching the game state', () => {
    const game = newGame();
    game.readCase('PC-4417');
    const units = game.units.value;
    const page = game.page.value;

    const outcome = game.press('REPETITION');

    expect(outcome).toEqual({ kind: 'repeat' });
    expect(game.repaints.value).toBe(1);
    expect(game.units.value).toBe(units);
    expect(game.page.value).toBe(page);
    expect(game.accessLog.value).toHaveLength(1);
  });

  it('refuses to open a case the player can no longer afford', () => {
    const game = createGame({ clock: AT(), startingUnits: 1 });
    game.press('ENVOI'); // BULLETIN
    game.select('PC-4417');

    const outcome = game.press('ENVOI');

    expect(outcome).toEqual({ kind: 'none' });
    expect(game.page.value).toEqual({ id: 'BULLETIN' });
    expect(game.units.value).toBe(1);
    expect(game.accessLog.value).toHaveLength(0);
  });

  it('CORRECTION opens the form for the case in view, ANNULATION cancels it', () => {
    const game = newGame();
    game.readCase('PC-4418');

    game.press('CORRECTION');
    expect(game.page.value).toEqual({ id: 'CORRECTION', caseId: 'PC-4418' });
    expect(game.press('ENVOI')).toEqual({
      kind: 'commit',
      page: { id: 'CORRECTION', caseId: 'PC-4418' },
    });

    game.press('ANNULATION');
    expect(game.page.value).toEqual({
      id: 'CASE',
      caseId: 'PC-4418',
      index: 0,
    });
  });

  it('ENVOI on the resolution page returns to the new bulletin', () => {
    const game = newGame();
    game.resolveIssue();
    expect(game.page.value).toEqual({ id: 'RESOLUTION' });

    game.press('ENVOI');
    expect(game.page.value).toEqual({ id: 'BULLETIN' });
  });
});
