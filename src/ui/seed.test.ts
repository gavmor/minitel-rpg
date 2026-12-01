import { afterEach, describe, expect, it } from 'vitest';

import { createGame } from '../game';
import { ONBOARDING_DONE_KEY } from './mode';
import {
  determinismFromLocation,
  gameOptionsFromLocation,
  SEED_EPOCH,
  startSeedFromLocation,
} from './seed';

afterEach(() => {
  localStorage.clear();
});

describe('the determinism a visit asks for', () => {
  it('says nothing when the URL says nothing', () => {
    expect(determinismFromLocation('')).toEqual({});
    expect(determinismFromLocation('?baud=off&lang=fr')).toEqual({});
  });

  it('pins the rng and the clock together, never one of the two', () => {
    const { rng, clock } = determinismFromLocation('?seed=1');
    expect(rng).toBeTypeOf('function');
    expect(clock).toBeTypeOf('function');
  });

  it('replays: the same seed yields the same rolls and the same stamps', () => {
    const a = determinismFromLocation('?seed=7');
    const b = determinismFromLocation('?seed=7');
    const rollsA = [a.rng?.(), a.rng?.(), a.rng?.()];
    const rollsB = [b.rng?.(), b.rng?.(), b.rng?.()];
    expect(rollsA).toEqual(rollsB);
    expect(a.clock?.()).toEqual(SEED_EPOCH);
    expect(b.clock?.()).toEqual(SEED_EPOCH);
  });

  it('separates: a different seed yields a different first roll', () => {
    expect(determinismFromLocation('?seed=1').rng?.()).not.toBe(
      determinismFromLocation('?seed=2').rng?.(),
    );
  });

  it('starts the clock at the epoch and steps it a minute at a time', () => {
    const { clock } = determinismFromLocation('?seed=0');
    expect(clock?.()).toEqual(SEED_EPOCH);
    expect(clock?.().getTime()).toBe(SEED_EPOCH.getTime() + 60_000);
  });

  it('treats 0 as a seed and a typo as no seed at all', () => {
    expect(determinismFromLocation('?seed=0').rng).toBeTypeOf('function');
    expect(determinismFromLocation('?seed=').rng).toBeUndefined();
    expect(determinismFromLocation('?seed=nonsense').rng).toBeUndefined();
  });
});

describe('the start a visit asks for', () => {
  it('is undefined when the URL asks for nothing', () => {
    expect(startSeedFromLocation('')).toBeUndefined();
    expect(startSeedFromLocation('?seed=1&mode=live')).toBeUndefined();
  });

  it('reads each field on its own', () => {
    expect(startSeedFromLocation('?units=12')).toEqual({ units: 12 });
    expect(startSeedFromLocation('?entry=BULLETIN')).toEqual({
      entry: 'BULLETIN',
    });
    expect(startSeedFromLocation('?case=P-4418')).toEqual({
      selectedCaseId: 'P-4418',
    });
  });

  it('ignores a blank or malformed value rather than failing the boot', () => {
    expect(startSeedFromLocation('?units=&entry=')).toBeUndefined();
    expect(startSeedFromLocation('?units=nonsense')).toBeUndefined();
  });
});

describe('the options the address bar hands createGame()', () => {
  it('defaults to the Layer 0 boot with nothing pinned', () => {
    const options = gameOptionsFromLocation('');
    expect(options.mode).toEqual({ kind: 'INBOX_CHECK' });
    expect(options.rng).toBeUndefined();
    expect(options.start).toBeUndefined();
  });

  it('still lets ?mode= choose the opening layer', () => {
    expect(gameOptionsFromLocation('?mode=live').mode).toEqual({
      kind: 'LIVE',
    });
    expect(gameOptionsFromLocation('?mode=briefing').mode).toEqual({
      kind: 'BRIEFING',
      stage: 1,
    });
  });

  it('still defers to the stored onboarding flag', () => {
    localStorage.setItem(ONBOARDING_DONE_KEY, '1');
    expect(gameOptionsFromLocation('').mode).toEqual({ kind: 'LIVE' });
  });

  /**
   * The point of the whole module: what comes out of the address bar has to
   * be something `createGame()` accepts, and two identical links have to
   * produce two identical terminals.
   */
  it('builds a game, and the same link builds the same game twice', () => {
    const search = '?mode=live&seed=1&units=12';
    const a = createGame(gameOptionsFromLocation(search));
    const b = createGame(gameOptionsFromLocation(search));
    expect(a.units.value).toBe(12);
    expect(b.units.value).toBe(12);
    expect(a.page.value).toEqual(b.page.value);
    expect(a.bulletin.value).toEqual(b.bulletin.value);
  });

  it('refuses a start the structure cannot honour, at boot', () => {
    expect(() =>
      createGame(gameOptionsFromLocation('?mode=live&case=NOT-A-CASE')),
    ).toThrow(/not on the opening bulletin/);
  });
});
