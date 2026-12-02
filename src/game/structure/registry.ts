/**
 * The structure registry.
 *
 * Deliberately the same shape as {@link SERVICES} in `src/game/services.ts`:
 * a frozen array of declarative specs, plus lookups over it. Adding a
 * structure is adding one entry here.
 *
 * {@link STRUCTURES} holds one spec per operating mode, in the order the game
 * passes through them: Layer 0, the three briefing stages, then LIVE. That
 * order is the whole-game gauntlet `docs/design/narrative-structure.md`
 * describes — "a gauntlet of structures" — so reading the array top to bottom
 * is reading the progression.
 *
 * The store reads this registry: `createGame()` derives `capabilities` from
 * the active structure, opens on its entry node, and reports the edges open
 * from the current page. Getting a spec wrong is therefore a behaviour bug,
 * not a documentation one — which is what the conformance checks and the
 * capability parity test are for.
 */
import type { ServiceMode } from '../types.js';
import { BRIEFING_1, BRIEFING_2, BRIEFING_3 } from './briefing.js';
import { LAYER0 } from './layer0.js';
import { LIVE } from './live.js';
import type { StructureId, StructureSpec } from './types.js';

/**
 * A mode flattened to a string, so modes can key a lookup. `BRIEFING` carries
 * a stage, and each stage is its own structure.
 */
export type ModeKey =
  | 'INBOX_CHECK'
  | 'BRIEFING:1'
  | 'BRIEFING:2'
  | 'BRIEFING:3'
  | 'LIVE';

/** Flatten an operating mode to its registry key. */
export function modeKey(mode: ServiceMode): ModeKey {
  return mode.kind === 'BRIEFING'
    ? (`BRIEFING:${mode.stage}` as ModeKey)
    : mode.kind;
}

/**
 * Every registered structure, one per operating mode.
 *
 * A `Record` keyed by {@link ModeKey} rather than a lookup that may miss:
 * every mode the terminal can be in has a structure, and the type says so, so
 * forgetting one is a compile error rather than an `undefined` the store
 * would have to decide what to do about.
 */
export const STRUCTURE_BY_MODE = {
  INBOX_CHECK: LAYER0,
  'BRIEFING:1': BRIEFING_1,
  'BRIEFING:2': BRIEFING_2,
  'BRIEFING:3': BRIEFING_3,
  LIVE,
} as const satisfies Record<ModeKey, StructureSpec>;

/** Every registered structure, one per operating mode, in progression order. */
export const STRUCTURES: readonly StructureSpec[] = [
  LAYER0,
  BRIEFING_1,
  BRIEFING_2,
  BRIEFING_3,
  LIVE,
];

/** The structure with this id, or `undefined`. */
/* istanbul ignore next -- read only by `structure.test.ts`; no shipped caller reaches this lookup. One of the six hints decision 0002 revokes together with the `guards.ts` glob (amendment 1). */
export function structureById(id: StructureId): StructureSpec | undefined {
  return STRUCTURES.find((s) => s.id === id);
}

/** The structure describing this operating mode. Total: every mode has one. */
export function structureForMode(mode: ServiceMode): StructureSpec {
  return STRUCTURE_BY_MODE[modeKey(mode)];
}

/** Every registered structure claiming this pattern. */
/* istanbul ignore next -- read only by `structure.test.ts`; no shipped caller reaches this lookup. One of the six hints decision 0002 revokes together with the `guards.ts` glob (amendment 1). */
export function structuresByPattern(
  pattern: StructureSpec['pattern'],
): StructureSpec[] {
  return STRUCTURES.filter((s) => s.pattern === pattern);
}
