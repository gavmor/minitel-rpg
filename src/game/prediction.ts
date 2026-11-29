import type { AccessLogEntry } from './types.js';

/**
 * Bureau prediction weights.
 *
 * "The Bureau predicts from the access log. Reading about a crime makes your
 * name likelier to appear beside it." — docs/design/minority-report-loop.md
 *
 * The risk is therefore derived from the *public log*, not from private
 * counters: anything the Bureau can see, the player can see too.
 */
export const PREDICTION = {
  /** Risk of being named even if you never touch the service. */
  BASE: 0.05,
  /** Per consultation logged against your name this issue. */
  PER_READ: 0.12,
  /** Corrections are published, so they are louder than a read. */
  PER_CORRECTION: 0.2,
  /** Intervention requests put your name next to a case by hand. */
  PER_INTERVENTION: 0.15,
  /** Annulation is quiet, but still an entry in the log. */
  PER_ANNULMENT: 0.05,
  /** Mailbox traffic is private-ish; it barely registers. */
  PER_MESSAGE: 0.02,
  /** The Bureau never claims certainty. */
  CEILING: 0.95,
} as const;

const WEIGHTS: Record<AccessLogEntry['kind'], number> = {
  CONSULTE: PREDICTION.PER_READ,
  CORRECTION: PREDICTION.PER_CORRECTION,
  INTERVENTION: PREDICTION.PER_INTERVENTION,
  ANNULATION: PREDICTION.PER_ANNULMENT,
  MESSAGE: PREDICTION.PER_MESSAGE,
};

/**
 * Chance that `actor` is named as a predicted case in the next issue,
 * computed from the entries this actor left in the current issue's log.
 * Monotonic: every additional entry can only raise it.
 */
export function predictionRisk(
  log: readonly AccessLogEntry[],
  issue: number,
  actor: string,
): number {
  let risk = PREDICTION.BASE;
  for (const entry of log) {
    if (entry.issue !== issue) continue;
    if (entry.actor !== actor) continue;
    risk += WEIGHTS[entry.kind];
  }
  return Math.min(risk, PREDICTION.CEILING);
}

/** Entries left by `actor` in `issue`, used for flavour on the resolution page. */
export function countActorEntries(
  log: readonly AccessLogEntry[],
  issue: number,
  actor: string,
  kind?: AccessLogEntry['kind'],
): number {
  return log.filter(
    (e) =>
      e.issue === issue &&
      e.actor === actor &&
      (kind === undefined || e.kind === kind),
  ).length;
}
