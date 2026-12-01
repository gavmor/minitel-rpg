/**
 * The structure registry.
 *
 * Deliberately the same shape as {@link SERVICES} in `src/game/services.ts`:
 * a frozen array of declarative specs, plus lookups over it. Adding a
 * structure is adding one entry here.
 *
 * {@link STRUCTURES} is empty on purpose at this commit. The types, the
 * registry and the graph helpers land first; the specs that describe Layer 0,
 * the three BRIEFING stages and LIVE are authored against them next. Nothing
 * in the running game reads this registry yet, so an empty one changes no
 * behaviour.
 */
import type { ServiceMode } from '../types.js';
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

/** Every registered structure, one per operating mode. */
export const STRUCTURES: readonly StructureSpec[] = [];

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
