/**
 * RFC-005 Apparatus model: mediation depth from the glass to the world.
 *
 * Five rungs ordered by mediation depth:
 * 1. TERMINAL    — Minitel & resident Home Terminal (works with line dead)
 * 2. NETWORK     — Teletel wire: prefixes, tariffs, Kiosque directory
 * 3. SERVICE     — Dialled host with its own pages (3615 PRECOG, FLEURS, ...)
 * 4. INSTITUTION — Body behind a host that keeps records (Bureau vs. florist)
 * 5. WORLD       — Case truth and real-world effects
 */
export const APPARATUS_RUNGS = {
  TERMINAL: { name: 'TERMINAL', depth: 1 },
  NETWORK: { name: 'NETWORK', depth: 2 },
  SERVICE: { name: 'SERVICE', depth: 3 },
  INSTITUTION: { name: 'INSTITUTION', depth: 4 },
  WORLD: { name: 'WORLD', depth: 5 },
} as const;

export type ApparatusRungName = keyof typeof APPARATUS_RUNGS;
export type ApparatusRung = (typeof APPARATUS_RUNGS)[ApparatusRungName];

/** A fictional body standing behind a dialled Teletel host. */
export interface Institution {
  readonly id: string;
  /** True only when consultations/actions through this body hit the Bureau's public access log. */
  readonly keepsAccessLog: boolean;
}

export function institution(
  id: string,
  opts: { keepsAccessLog: boolean },
): Institution {
  return Object.freeze({ id, ...opts });
}

export const INSTITUTIONS = Object.freeze({
  BUREAU: institution('BUREAU', { keepsAccessLog: true }),
  DIRECTORY: institution('DIRECTORY', { keepsAccessLog: false }),
  TAXI_FIRM: institution('TAXI_FIRM', { keepsAccessLog: false }),
  FLORIST: institution('FLORIST', { keepsAccessLog: false }),
  TRAINING_CENTER: institution('TRAINING_CENTER', { keepsAccessLog: false }),
});

/** Declares which institution an action passes through and which rung it reaches. */
export interface ApparatusReach {
  readonly home: ApparatusRungName;
  readonly via: Institution;
  readonly reaches: ApparatusRungName;
}

/**
 * RFC-005 mediation invariant: no effect may skip a rung between its home,
 * its mediating institution (depth 4), and the rung it reaches.
 */
export function isValidMediation(reach: ApparatusReach): boolean {
  const homeDepth = APPARATUS_RUNGS[reach.home].depth;
  const viaDepth = APPARATUS_RUNGS.INSTITUTION.depth;
  const reachesDepth = APPARATUS_RUNGS[reach.reaches].depth;
  return viaDepth <= homeDepth + 1 && reachesDepth <= viaDepth + 1;
}
