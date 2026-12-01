/**
 * The minute figures the guards compare against.
 *
 * Copies of `COSTS` / `SWEEPSTAKES_BONUS_MINUTES` in `src/game/store.ts`,
 * deliberately — the structure layer "imports no UI, no formatter and no
 * store" (`types.ts`), and the design doc's next step is the *store* reading
 * the structure registry, which would make an import in this direction a
 * cycle. The copy is kept honest by `specs.test.ts`, which imports both and
 * asserts every figure matches; a tariff change that forgets this file fails
 * the suite rather than quietly leaving a guard measuring the old price.
 */

/** Minutes a verb costs, mirroring `COSTS` in `src/game/store.ts`. */
export const MINUTE_COSTS = {
  READ_CASE: 2,
  MESSAGE: 1,
  CORRECTION: 6,
  ANNULATION: 1,
  INTERVENTION: 3,
  GUIDE: 1,
  ANNU: 1,
  TAXI: 5,
  FLEURS: 5,
  STAGE: 4,
} as const;

/**
 * Minutes the Layer 0 raffle coupon grants, mirroring
 * `SWEEPSTAKES_BONUS_MINUTES`. Layer 0 opens on a 0-minute line, so this is
 * also the figure every dialled Layer 0 service is measured against: see
 * `dialService()`, which refuses a non-toll-free code below it.
 */
export const SWEEPSTAKES_CREDIT = 5;
