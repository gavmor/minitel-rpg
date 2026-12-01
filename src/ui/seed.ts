/**
 * Deterministic boot — the URL hook an end-to-end run drives the game with.
 *
 * `src/game/` is already pure and injectable: `createGame()` takes an `rng`, a
 * `clock` and a `StartSeed`, and the Vitest suite passes them directly. A
 * browser cannot. `src/main.tsx` builds the one `Game` the page renders, so
 * anything a Playwright scenario needs to pin has to arrive in the URL, the
 * same way `?baud=`, `?lang=` and `?mode=` already do.
 *
 * Priority is the same as those three: the URL wins, and saying nothing boots
 * exactly as the game always has. Every parameter is optional and a malformed
 * value is treated as absent rather than as an error, because the address bar
 * is user input and a typo should not take the terminal down.
 *
 * What is *not* here is as important as what is. The hidden truth of each
 * prediction is not random — `seedCases()` in `src/game/content.ts` is a
 * literal, one case of each truth — and the store's default rng is already
 * `mulberry32(0x3615)`. So a default boot is reproducible except for one
 * thing: the wall clock, which stamps every access-log row. `?seed=` pins
 * both the rng and the clock, which is what makes a run repeatable.
 *
 *   ?seed=1          mulberry32(1) + a clock that starts at a fixed instant
 *                    and advances one minute per read
 *   ?units=12        minutes already spent off the balance
 *   ?entry=BULLETIN  structure node to open on (seedEntry validates it)
 *   ?case=P-4418     case the session opens on (must be on the bulletin)
 *
 * `?entry=` and `?case=` are the `StartSeed` deep link the store's own
 * documentation anticipates; the store throws on a node the structure does not
 * declare or a case that is not on the opening bulletin, so a bad link fails
 * loudly at boot rather than quietly rendering a page that is not there.
 *
 * Timestamps read from the local timezone (`formatStamp` uses `getDate()` and
 * `getHours()`), so a scenario that asserts on one has to pin the browser's
 * timezone too — `playwright.config.ts` sets `timezoneId: 'Europe/Paris'`.
 */
import {
  type GameOptions,
  mulberry32,
  type NodeId,
  type StartSeed,
  steppingClock,
} from '../game';
import { initialModeFromLocation } from './mode';

/** Pins the rng and the clock. Any finite number; 0 is a seed like any other. */
export const SEED_PARAM = 'seed';

/** The instant a seeded clock starts at: 17/03 09:00, Paris, the year of the service. */
export const SEED_EPOCH = new Date('1986-03-17T09:00:00+01:00');

/** How far a seeded clock moves per read. One minute, like a unit. */
export const SEED_CLOCK_STEP_MS = 60_000;

/** A finite number from the URL, or null for absent, blank or malformed. */
function numberParam(params: URLSearchParams, name: string): number | null {
  const raw = params.get(name);
  if (raw === null || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/** A non-blank string from the URL, or null. */
function textParam(params: URLSearchParams, name: string): string | null {
  const raw = params.get(name)?.trim();
  return raw ? raw : null;
}

/**
 * The `StartSeed` the URL asks for, or `undefined` when it asks for nothing.
 *
 * Deliberately not validated here: `createGame()` already rejects an entry
 * node the structure does not declare and a case that is not on the opening
 * bulletin, and one owner of that rule is better than two.
 */
export function startSeedFromLocation(search: string): StartSeed | undefined {
  const params = new URLSearchParams(search);
  const units = numberParam(params, 'units');
  const entry = textParam(params, 'entry');
  const selectedCaseId = textParam(params, 'case');

  const seed: StartSeed = {};
  if (units !== null) seed.units = units;
  if (entry !== null) seed.entry = entry as NodeId;
  if (selectedCaseId !== null) seed.selectedCaseId = selectedCaseId;
  return Object.keys(seed).length > 0 ? seed : undefined;
}

/**
 * The rng and clock the URL pins, or an empty object for a default boot.
 *
 * Both or neither: a run with a fixed rng and a drifting clock is not
 * reproducible, and `?seed=` is meant to be the single switch that makes a
 * session repeatable.
 */
export function determinismFromLocation(
  search: string,
): Pick<GameOptions, 'rng' | 'clock'> {
  const seed = numberParam(new URLSearchParams(search), SEED_PARAM);
  if (seed === null) return {};
  return {
    rng: mulberry32(seed),
    clock: steppingClock(SEED_EPOCH, SEED_CLOCK_STEP_MS),
  };
}

/** Everything the address bar has to say about how this session should boot. */
export function gameOptionsFromLocation(search = ''): GameOptions {
  return {
    mode: initialModeFromLocation(search),
    ...determinismFromLocation(search),
    start: startSeedFromLocation(search),
  };
}
