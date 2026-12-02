/**
 * Region naming, so a structure can say which of its named node sets is a
 * spoke of the hub and which is a floating module.
 *
 * {@link Region} carries an id and a node list and nothing else, which is the
 * right shape — but two of the conformance rules in
 * `docs/design/narrative-structure.md` are about different *kinds* of region
 * ("every spoke starts and ends at the hub"; "report how many modules exist,
 * because few modules means collapse"), and a check cannot tell them apart
 * from a bare list. The kind therefore lives in the id, behind a prefix, and
 * these helpers are the only place that convention is spelled out.
 *
 * A node may belong to both: `SERVICE_TAXI` is part of the Kiosque spoke and
 * is itself a floating module, and {@link regionsOf} already allows that.
 *
 * Note that `conformance.ts` has a `modulesOf()` of its own, which answers a
 * different question — "what should the floating-modules rules be run
 * against?", and falls back to one module per node when a structure names no
 * regions. These two read the declared regions and nothing else.
 */
import type { Region, RegionId, Structure } from './types.js';

/** Prefix marking a region as a spoke of the structure's hub. */
export const SPOKE_PREFIX = 'spoke:';

/** Prefix marking a region as a floating module. */
export const MODULE_PREFIX = 'module:';

/** Region id for a spoke, e.g. `spoke('bulletin')` -> `'spoke:bulletin'`. */
/*#__NO_SIDE_EFFECTS__*/
export function spoke(name: string): RegionId {
  return `${SPOKE_PREFIX}${name}`;
}

/** Region id for a floating module, e.g. `'module:correction'`. */
/*#__NO_SIDE_EFFECTS__*/
export function floatingModule(name: string): RegionId {
  return `${MODULE_PREFIX}${name}`;
}

/** The structure's spoke regions, in declaration order. */
/* istanbul ignore next -- read only by `specs.test.ts`; no shipped caller reaches this lookup. One of the six hints decision 0002 revokes together with the `guards.ts` glob (amendment 1). */
export function spokeRegions(structure: Structure): Region[] {
  return (structure.regions ?? []).filter((r) => r.id.startsWith(SPOKE_PREFIX));
}

/** The structure's floating-module regions, in declaration order. */
/* istanbul ignore next -- read only by `specs.test.ts`; no shipped caller reaches this lookup. One of the six hints decision 0002 revokes together with the `guards.ts` glob (amendment 1). */
export function moduleRegions(structure: Structure): Region[] {
  return (structure.regions ?? []).filter((r) =>
    r.id.startsWith(MODULE_PREFIX),
  );
}
