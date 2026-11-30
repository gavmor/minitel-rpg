import { describe, expect, it } from 'vitest';

import { steppingClock } from './clock.js';
import { COSTS, createGame, STARTING_UNITS } from './store.js';
import type { ActionResult } from './types.js';

/** Narrowing helper: the refusal reason, or undefined when the action passed. */
const refusalOf = (r: ActionResult<unknown>) => (r.ok ? undefined : r.reason);

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

const newGame = () => createGame({ clock: AT() });

describe('readCase', () => {
  it('costs minutes and appends a public CONSULTE entry', () => {
    const game = newGame();
    expect(game.units.value).toBe(STARTING_UNITS);

    const result = game.readCase('PC-4417');

    expect(result.ok).toBe(true);
    expect(result.cost).toBe(COSTS.READ_CASE);
    expect(game.units.value).toBe(STARTING_UNITS - COSTS.READ_CASE);
    expect(game.accessLog.value).toHaveLength(1);
    expect(game.accessLog.value[0]).toMatchObject({
      kind: 'CONSULTE',
      caseId: 'PC-4417',
      actor: 'DURAND',
      text: { id: 'log.consulte', values: { actor: 'DURAND' } },
      timestamp: '09/03 21:00',
      issue: 1,
    });
    expect(game.page.value).toEqual({
      id: 'CASE',
      caseId: 'PC-4417',
      index: 0,
    });
  });

  it('charges and logs again on every re-read', () => {
    const game = newGame();
    game.readCase('PC-4417');
    game.readCase('PC-4417');

    expect(game.units.value).toBe(STARTING_UNITS - 2 * COSTS.READ_CASE);
    // The log stores what happened, not a French sentence about it.
    expect(game.accessLog.value.map((e) => e.text)).toEqual([
      { id: 'log.consulte', values: { actor: 'DURAND' } },
      { id: 'log.consulte', values: { actor: 'DURAND' } },
    ]);
    expect(game.accessLog.value.map((e) => e.timestamp)).toEqual([
      '09/03 21:00',
      '09/03 21:01',
    ]);
  });

  it('refuses when the units are gone and leaves the log untouched', () => {
    const game = createGame({ clock: AT(), startingUnits: 1 });

    const result = game.readCase('PC-4417');

    expect(result).toEqual({ ok: false, reason: 'UNITS', cost: 0 });
    expect(game.units.value).toBe(1);
    expect(game.accessLog.value).toHaveLength(0);
  });

  it('refuses an unknown case', () => {
    const game = newGame();
    expect(game.readCase('PC-9999')).toEqual({
      ok: false,
      reason: 'NO_SUCH_CASE',
      cost: 0,
    });
  });
});

describe('fileCorrection', () => {
  it('costs more than a read, is published on the page, and is logged', () => {
    const game = newGame();

    const result = game.fileCorrection(
      'PC-4418',
      'LES LECTURES NE CONCORDENT PAS.',
    );

    expect(result.ok).toBe(true);
    expect(COSTS.CORRECTION).toBeGreaterThan(COSTS.READ_CASE);
    expect(game.units.value).toBe(STARTING_UNITS - COSTS.CORRECTION);

    expect(game.corrections.value).toHaveLength(1);
    expect(game.corrections.value[0]).toMatchObject({
      caseId: 'PC-4418',
      published: true,
      body: 'LES LECTURES NE CONCORDENT PAS.',
    });

    // Published means visible on the page itself: version bumped + amendment.
    const amended = game.getCase('PC-4418');
    expect(amended).toBeDefined();
    expect(amended?.version).toBe(4);
    expect(amended?.amendments.at(-1)).toEqual({
      id: 'content.amendment.correction',
      values: { version: 4, actor: 'DURAND' },
    });

    expect(game.accessLog.value.at(-1)).toMatchObject({
      kind: 'CORRECTION',
      caseId: 'PC-4418',
      text: { id: 'log.correction', values: { actor: 'DURAND' } },
    });
  });

  it('refuses an empty form and a closed dossier', () => {
    const game = newGame();
    expect(refusalOf(game.fileCorrection('PC-4418', '   '))).toBe('EMPTY');

    game.cases.value = game.cases.value.map((c) =>
      c.id === 'PC-4418' ? { ...c, status: 'OCCURRED' as const } : c,
    );
    expect(refusalOf(game.fileCorrection('PC-4418', 'TROP TARD'))).toBe(
      'CASE_CLOSED',
    );
  });
});

describe('annul', () => {
  it('is logged publicly and cannot be filed twice in one issue', () => {
    const game = newGame();

    const result = game.annul('PC-4419');

    expect(result.ok).toBe(true);
    expect(game.units.value).toBe(STARTING_UNITS - COSTS.ANNULATION);
    expect(game.annulments.value).toHaveLength(1);
    expect(game.accessLog.value.at(-1)).toMatchObject({
      kind: 'ANNULATION',
      caseId: 'PC-4419',
      text: { id: 'log.annulation', values: { actor: 'DURAND' } },
    });

    expect(refusalOf(game.annul('PC-4419'))).toBe('ALREADY_ANNULLED');
    expect(game.accessLog.value).toHaveLength(1);
  });
});

describe('sendMessage', () => {
  it('drops a message in the mailbox and leaves a log entry', () => {
    const game = newGame();

    const result = game.sendMessage(
      'vermeil',
      'VOTRE PAGE A CHANGE DEUX FOIS.',
    );

    expect(result.ok).toBe(true);
    expect(game.units.value).toBe(STARTING_UNITS - COSTS.MESSAGE);
    expect(game.mailbox.value[0]).toMatchObject({
      to: 'VERMEIL',
      body: 'VOTRE PAGE A CHANGE DEUX FOIS.',
    });
    expect(game.accessLog.value.at(-1)).toMatchObject({
      kind: 'MESSAGE',
      caseId: null,
      text: { id: 'log.message', values: { actor: 'DURAND' } },
    });
  });

  it('refuses an empty message', () => {
    const game = newGame();
    expect(refusalOf(game.sendMessage('VERMEIL', ''))).toBe('EMPTY');
    expect(game.mailbox.value).toHaveLength(0);
  });
});

describe('requestIntervention', () => {
  it('is valid only when name and place code both match the page', () => {
    const game = newGame();

    const good = game.requestIntervention(
      'PC-4417',
      'marchand, claude',
      'pl. 75015-c',
    );
    expect(good.ok && good.value.valid).toBe(true);

    const bad = game.requestIntervention(
      'PC-4417',
      'MARCHAND, CLAUDE',
      'PL. 75012-B',
    );
    expect(bad.ok && bad.value.valid).toBe(false);

    expect(game.units.value).toBe(STARTING_UNITS - 2 * COSTS.INTERVENTION);
    expect(
      game.accessLog.value.filter((e) => e.kind === 'INTERVENTION'),
    ).toHaveLength(2);
    expect(game.accessLog.value.at(-1)?.text).toEqual({
      id: 'log.intervention',
      values: { actor: 'DURAND' },
    });
  });
});

describe('openGuide', () => {
  it('costs a unit, as the premise requires', () => {
    const game = newGame();
    expect(game.openGuide().ok).toBe(true);
    expect(game.units.value).toBe(STARTING_UNITS - COSTS.GUIDE);
    expect(game.page.value.id).toBe('GUIDE');
  });
});
