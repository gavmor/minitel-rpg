import { describe, expect, it } from 'vitest';

import { steppingClock } from './clock.js';
import { PREDICTION, predictionRisk } from './prediction.js';
import { constantRng, mulberry32, scriptedRng } from './rng.js';
import { createGame } from './store.js';
import type { AccessLogEntry } from './types.js';

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

const entry = (
  over: Partial<AccessLogEntry> & Pick<AccessLogEntry, 'kind' | 'actor'>,
): AccessLogEntry => ({
  seq: 1,
  issue: 1,
  caseId: 'PC-4417',
  timestamp: '09/03 21:00',
  text: { id: 'log.consulte', values: { actor: over.actor } },
  ...over,
});

describe('predictionRisk', () => {
  it('is the floor when the subscriber leaves no trace', () => {
    expect(predictionRisk([], 1, 'DURAND')).toBe(PREDICTION.BASE);
  });

  it('rises with every consultation and never falls', () => {
    const log: AccessLogEntry[] = [];
    let previous = predictionRisk(log, 1, 'DURAND');
    for (let i = 0; i < 5; i += 1) {
      log.push(entry({ kind: 'CONSULTE', actor: 'DURAND', seq: i }));
      const next = predictionRisk(log, 1, 'DURAND');
      expect(next).toBeGreaterThan(previous);
      previous = next;
    }
  });

  it('weighs a published correction more heavily than a read', () => {
    const read = predictionRisk(
      [entry({ kind: 'CONSULTE', actor: 'DURAND' })],
      1,
      'DURAND',
    );
    const correction = predictionRisk(
      [entry({ kind: 'CORRECTION', actor: 'DURAND' })],
      1,
      'DURAND',
    );
    expect(correction).toBeGreaterThan(read);
  });

  it('ignores other subscribers and older issues', () => {
    const log = [
      entry({ kind: 'CONSULTE', actor: 'VERMEIL' }),
      entry({ kind: 'CONSULTE', actor: 'DURAND', issue: 0 }),
    ];
    expect(predictionRisk(log, 1, 'DURAND')).toBe(PREDICTION.BASE);
  });

  it('is capped below certainty', () => {
    const log = Array.from({ length: 50 }, (_, i) =>
      entry({ kind: 'CORRECTION', actor: 'DURAND', seq: i }),
    );
    expect(predictionRisk(log, 1, 'DURAND')).toBe(PREDICTION.CEILING);
  });
});

describe('game risk signal', () => {
  it('rises as the player reads', () => {
    const game = createGame({ clock: AT() });
    const start = game.risk.value;

    game.readCase('PC-4417');
    const afterOne = game.risk.value;
    game.readCase('PC-4418');
    const afterTwo = game.risk.value;

    expect(afterOne).toBeGreaterThan(start);
    expect(afterTwo).toBeGreaterThan(afterOne);
    expect(afterTwo).toBeCloseTo(PREDICTION.BASE + 2 * PREDICTION.PER_READ, 10);
  });

  it('resets to the floor once the issue turns over', () => {
    const game = createGame({ clock: AT(), rng: constantRng(0.99) });
    game.readCase('PC-4417');
    expect(game.risk.value).toBeGreaterThan(PREDICTION.BASE);

    game.resolveIssue();

    expect(game.issue.value).toBe(2);
    expect(game.risk.value).toBe(PREDICTION.BASE);
  });
});

describe('the Bureau naming the player', () => {
  it('names the player when the roll falls under the risk', () => {
    const game = createGame({ clock: AT(), rng: scriptedRng([0.1]) });
    game.readCase('PC-4417'); // risk 0.17

    const report = game.resolveIssue();

    expect(report.risk).toBeCloseTo(0.17, 10);
    expect(report.roll).toBe(0.1);
    expect(report.playerNamed).toBe(true);
    expect(report.newCases).toHaveLength(1);

    const mine = report.newCases[0];
    expect(mine).toBeDefined();
    if (!mine) return;
    expect(mine).toMatchObject({
      name: 'DURAND',
      isPlayer: true,
      truth: 'SELF_CAUSED',
      status: 'PENDING',
      issue: 2,
    });
    // The page is built from the log, not from prose: it carries the count of
    // consultations as an ICU plural argument for the catalog to decline.
    expect(mine.majorityReport[0]).toEqual({
      id: 'content.player.report',
      values: { reads: 1 },
    });
    expect(game.bulletin.value.map((c) => c.id)).toContain(mine.id);
  });

  it('leaves the player unnamed when the roll clears the risk', () => {
    const game = createGame({ clock: AT(), rng: scriptedRng([0.9]) });
    game.readCase('PC-4417');

    const report = game.resolveIssue();

    expect(report.playerNamed).toBe(false);
    expect(report.newCases).toHaveLength(0);
    expect(game.bulletin.value.some((c) => c.isPlayer)).toBe(false);
  });

  it('is deterministic for a given seed, and reading makes naming likelier', () => {
    const namings = (reads: number) => {
      let named = 0;
      for (let seed = 0; seed < 200; seed += 1) {
        const game = createGame({ clock: AT(), rng: mulberry32(seed) });
        for (let i = 0; i < reads; i += 1) game.readCase('PC-4417');
        if (game.resolveIssue().playerNamed) named += 1;
      }
      return named;
    };

    const quiet = namings(0); // risk 0.05
    const curious = namings(3); // risk 0.41

    expect(curious).toBeGreaterThan(quiet);
    // The rolls are uniform, so the counts track the risk over 200 seeds.
    expect(quiet / 200).toBeCloseTo(0.05, 1);
    expect(curious / 200).toBeCloseTo(0.41, 1);
  });

  it('replays identically from the same seed', () => {
    const run = () => {
      const game = createGame({ clock: AT(), rng: mulberry32(1987) });
      game.readCase('PC-4417');
      game.readCase('PC-4419');
      return game.resolveIssue();
    };
    const a = run();
    const b = run();
    expect(a.roll).toBe(b.roll);
    expect(a.playerNamed).toBe(b.playerNamed);
    expect(a.changes).toEqual(b.changes);
  });
});
