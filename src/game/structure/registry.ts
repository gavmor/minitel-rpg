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
 * Nothing in the running game reads this registry yet: the store still
 * derives capabilities from `capabilitiesForMode()` and still navigates with
 * `navigate()`. Registering the specs therefore changes no behaviour; it
 * gives the conformance checks something to be wrong about.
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

/** Every registered structure, one per operating mode, in progression order. */
export const STRUCTURES: readonly StructureSpec[] = [
  LAYER0,
  BRIEFING_1,
  BRIEFING_2,
  BRIEFING_3,
  LIVE,
];

/** The structure with this id, or `undefined`. */
export function structureById(id: StructureId): StructureSpec | undefined {
  return STRUCTURES.find((s) => s.id === id);
}

/** The structure describing this operating mode, or `undefined`. */
export function structureForMode(mode: ServiceMode): StructureSpec | undefined {
  const key = modeKey(mode);
  return STRUCTURES.find((s) => modeKey(s.mode) === key);
}

/** Every registered structure claiming this pattern. */
export function structuresByPattern(
  pattern: StructureSpec['pattern'],
): StructureSpec[] {
  return STRUCTURES.filter((s) => s.pattern === pattern);
}
