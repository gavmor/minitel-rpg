/**
 * The store, wired to the structure layer.
 *
 * Two things are under test here, and they are the two halves of the same
 * claim — that `src/game/structure/` describes the running game rather than
 * sitting beside it:
 *
 * 1. the `structure` and `reachableEdges` computeds, which make the active
 *    graph and the edges open right now observable from a live `Game`;
 * 2. the seeded start, which opens a session mid-case — a balance already
 *    partly spent, a log that already says something happened — by moving
 *    the structure's entry node and nothing else.
 *
 * The default boot is held still throughout: `createGame()` with no `start`
 * must open exactly where it always did.
 */
import { describe, expect, it } from 'vitest';
import { steppingClock } from './clock.js';
import { PREDICTION } from './prediction.js';
import { createGame, STARTING_UNITS } from './store.js';

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

describe('the active structure, as a computed', () => {
  it('describes the mode the terminal is in, and follows it', () => {
    const game = createGame({ clock: AT() });
    expect(game.structure.value.id).toBe('live');
    expect(game.structure.value.pattern).toBe('loop-and-grow');

    game.setMode({ kind: 'BRIEFING', stage: 2 });
    expect(game.structure.value.id).toBe('briefing-2');
    expect(game.structure.value.pattern).toBe('gauntlet');

    game.setMode({ kind: 'INBOX_CHECK' });
    expect(game.structure.value.id).toBe('layer0-inbox-check');
    expect(game.structure.value.hub).toBe('SOMMAIRE');
  });

  it('is where capabilities now come from', () => {
    const game = createGame({ clock: AT() });
    expect(game.capabilities.value.kiosque).toBe(true);
    expect(game.capabilities.value.guideFree).toBe(false);

    game.setMode({ kind: 'INBOX_CHECK' });
    expect(game.capabilities.value.kiosque).toBe(false);
    expect(game.capabilities.value.mailbox).toBe(true);
    expect(game.capabilities.value.guideFree).toBe(true);
  });
});

describe('the reachable edges, as a computed', () => {
  /** Where the open edges lead, deduplicated: three triggers, one target. */
  const targets = (edges: readonly { to: string }[]) =>
    [...new Set(edges.map((e) => e.to))].sort();

  it('answers the index with every spoke of the LIVE hub', () => {
    const game = createGame({ clock: AT() });
    expect(targets(game.reachableEdges.value)).toEqual([
      'BULLETIN',
      'GUIDE',
      'KIOSQUE',
      'LOG',
      'MAILBOX',
      'MESSAGE',
      'RESOLUTION',
    ]);
  });

  it('closes the edges whose guard the balance no longer passes', () => {
    // The guide is the only tariffed exit from the LIVE index, so a line
    // with nothing left on it is the index minus the guide.
    const broke = createGame({ clock: AT(), startingUnits: 0 });
    expect(broke.units.value).toBe(0);
    expect(targets(broke.reachableEdges.value)).not.toContain('GUIDE');
    expect(targets(broke.reachableEdges.value)).toContain('BULLETIN');
  });

  it('reads the page, not only the mode', () => {
    const game = createGame({ clock: AT() });
    game.goto({ id: 'KIOSQUE' });
    expect(targets(game.reachableEdges.value)).toEqual([
      'SERVICE_ANNU',
      'SERVICE_FLEURS',
      'SERVICE_STAGE',
      'SERVICE_TAXI',
      'SOMMAIRE',
    ]);
  });

  it('is empty on a page this mode has no node for', () => {
    // There are no junk-mail flyers in LIVE: the structure says so by not
    // having the node, and the signal reports nothing rather than guessing.
    const game = createGame({ clock: AT() });
    game.goto({ id: 'INBOX_ITEM', inboxItemId: 'JUNK-1', index: 0 });
    expect(game.reachableEdges.value).toEqual([]);
  });
});

describe('a start seeded mid-case', () => {
  const midCase = () =>
    createGame({
      clock: AT(),
      start: {
        entry: 'CASE',
        units: 11,
        selectedCaseId: 'PC-4418',
        accessLog: [
          { kind: 'CONSULTE', caseId: 'PC-4417' },
          { kind: 'CONSULTE', caseId: 'PC-4418', actor: 'LAMBERT' },
        ],
      },
    });

  it('opens on the seeded node, with the balance already spent', () => {
    const game = midCase();
    expect(game.page.value).toEqual({ id: 'CASE', caseId: 'PC-4418' });
    expect(game.units.value).toBe(11);
    expect(game.selectedCaseId.value).toBe('PC-4418');
    expect(game.currentCase.value?.id).toBe('PC-4418');
  });

  it('walks in on a log that already says something happened', () => {
    const game = midCase();
    expect(
      game.currentLog.value.map((e) => [e.seq, e.actor, e.caseId, e.kind]),
    ).toEqual([
      [1, 'DURAND', 'PC-4417', 'CONSULTE'],
      [2, 'LAMBERT', 'PC-4418', 'CONSULTE'],
    ]);
    // Seeded entries are indistinguishable from ones the player caused, so
    // the Bureau is already reading them: base plus the player's one read.
    expect(game.risk.value).toBeCloseTo(
      PREDICTION.BASE + PREDICTION.PER_READ,
      10,
    );
  });

  it('plays on from there, charging the next read against what is left', () => {
    const game = midCase();
    game.press('SOMMAIRE');
    expect(game.page.value).toEqual({ id: 'SOMMAIRE' });
    expect(game.readCase('PC-4417')).toMatchObject({ ok: true, cost: 2 });
    expect(game.units.value).toBe(9);
    expect(game.accessLog.value.map((e) => e.seq)).toEqual([1, 2, 3]);
  });

  it('refuses a seed the structure cannot mean', () => {
    expect(() => createGame({ start: { entry: 'NOWHERE' } })).toThrow(
      /entry 'NOWHERE' is not one of its nodes/,
    );
    expect(() =>
      createGame({
        mode: { kind: 'BRIEFING', stage: 1 },
        start: { entry: 'MODE:BRIEFING:2' },
      }),
    ).toThrow(/is a mode handover, not a page/);
    expect(() => createGame({ start: { selectedCaseId: 'PC-0000' } })).toThrow(
      /is not on the opening bulletin/,
    );
  });

  it('leaves the default boot exactly where it was', () => {
    const plain = createGame({ clock: AT() });
    expect(plain.page.value).toEqual({ id: 'SOMMAIRE' });
    expect(plain.units.value).toBe(STARTING_UNITS);
    expect(plain.accessLog.value).toEqual([]);
    expect(plain.selectedCaseId.value).toBeNull();

    const layer0 = createGame({ clock: AT(), mode: { kind: 'INBOX_CHECK' } });
    expect(layer0.page.value).toEqual({ id: 'SOMMAIRE' });
    expect(layer0.units.value).toBe(0);

    // And a seeded session that changes mode restarts at that mode's own
    // entry: the seed opened this session, it does not follow it around.
    const seeded = midCase();
    seeded.setMode({ kind: 'LIVE' });
    expect(seeded.page.value).toEqual({ id: 'SOMMAIRE' });
    expect(seeded.units.value).toBe(STARTING_UNITS);
    expect(seeded.accessLog.value).toEqual([]);
  });
});
