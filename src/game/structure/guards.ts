/**
 * Every guard predicate in the structure layer, in one place.
 *
 * ## Why this file exists
 *
 * A {@link Guard} is a declaration, not behaviour. Its `test()` is evaluated
 * by exactly one function — `edgesFrom()` in `graph.ts` — whose only callers
 * are `conformance.ts`, the Vitest suites, and `store.ts`'s `reachableEdges`
 * computed, which nothing subscribes to. Signals compute lazily, so that last
 * one never runs. The predicates are therefore read by the checkers and by
 * nobody else, which is the same class decision 0001 recognised when it took
 * `conformance.ts` and `graph.ts` out of the Gherkin denominator.
 *
 * Collecting them here gives that class a single home with a single reason,
 * instead of 112 uncovered counters scattered through three spec files whose
 * other half — nodes, edges, effect costs — is live and load-bearing, read
 * every frame by `capabilitiesOf()`.
 *
 * ## What may live here
 *
 * Guards, and only guards. A spec file keeps its own nodes, edges, regions
 * and effect costs: those are what `capabilitiesOf()` reads, they *are*
 * exercised by the Gherkin suite, and moving them here would hide live code
 * behind this file's reason.
 *
 * ## Duplication this collapsed
 *
 * Seven inline `guard(['page'], …)` closures across the three specs were the
 * same two predicates written out repeatedly — "not on the first page of a
 * paginated article" and "on it". They are {@link onLaterPage} and
 * {@link onFirstPage} now. `affords` and `hasSelection` were each written
 * twice, in `live.ts` and `briefing.ts`, character for character.
 */
import { MINUTE_COSTS, SWEEPSTAKES_CREDIT } from './thresholds.js';
import {
  type Guard,
  guard,
  type StateFacet,
  type StructureState,
} from './types.js';

/** The unconditional guard: always open, reads nothing. */
export const ALWAYS: Guard = { reads: [], test: () => true };

// --- balance ---------------------------------------------------------------

/** The balance covers `cost` minutes. */
/*#__NO_SIDE_EFFECTS__*/
export function affords(cost: number): Guard {
  return guard(['units'], (s) => (s.units ?? 0) >= cost);
}

/** The line credit the raffle grants, and the floor every dialled code meets. */
export const credited: Guard = /* @__PURE__ */ affords(SWEEPSTAKES_CREDIT);

/** `connectPrecog()` needs the raffle entered (or the credit it granted). */
export const connectable: Guard = guard(
  ['sweepstakes', 'units'],
  (s) => s.sweepstakesEntered === true || (s.units ?? 0) >= SWEEPSTAKES_CREDIT,
);

// --- pagination ------------------------------------------------------------

/**
 * Past the first page of a paginated article, so RETOUR pages back within it
 * rather than leaving it.
 */
export const onLaterPage: Guard = guard(
  ['page'],
  (s) => (s.page?.index ?? 0) > 0,
);

/** On the first page, so RETOUR leaves the article. */
export const onFirstPage: Guard = guard(
  ['page'],
  (s) => (s.page?.index ?? 0) === 0,
);

// --- Layer 0 ---------------------------------------------------------------

/** The Home Terminal inbox has something left to open. */
export const hasInboxItems: Guard = guard(
  ['inboxItems'],
  (s) => (s.inboxItemCount ?? 0) > 0,
);

/** The raffle coupon has not been answered yet. */
export const sweepstakesUnanswered: Guard = guard(
  ['sweepstakes'],
  (s) => s.sweepstakesEntered !== true,
);

/** An inbox item is open, so DELETE has a subject. */
export const onInboxItem: Guard = guard(
  ['page'],
  (s) => s.page?.id === 'INBOX_ITEM',
);

// --- the dossier -----------------------------------------------------------

/** A case is selected at all, so CORRECTION / ANNULATION have a subject. */
export const hasSelection: Guard = guard(
  ['selectedCase'],
  (s) => s.selectedCaseId != null,
);

/** The selected dossier is still open, so a filing against it is accepted. */
export const selectedIsPending: Guard = guard(['cases', 'selectedCase'], (s) =>
  (s.cases ?? []).some(
    (c) => c.id === s.selectedCaseId && c.status === 'PENDING',
  ),
);

/** There is a dossier on the bulletin to open, and the minutes to open it. */
export const canRead: Guard = guard(
  ['cases', 'units'],
  (s) => (s.cases ?? []).length > 0 && (s.units ?? 0) >= MINUTE_COSTS.READ_CASE,
);

/**
 * Committing a filing: the balance covers the tariff and the dossier is open.
 *
 * `annul()` additionally refuses a page already annulled *this issue*, and
 * that one is not stated here: {@link StructureState} carries an annulment
 * count, not a per-case per-issue set, and a guard reading the count would
 * refuse a second case after the first had been annulled. The structure
 * declares what it can see; the store keeps the rest.
 */
/*#__NO_SIDE_EFFECTS__*/
export function canFile(cost: number): Guard {
  return guard(
    ['cases', 'selectedCase', 'units'],
    (s) => (s.units ?? 0) >= cost && selectedIsPending.test(s),
  );
}

// --- the briefing shifts ---------------------------------------------------

/** How many of a stage's verb have been filed, read off the snapshot. */
export type StageCount = (s: StructureState) => number | undefined;

/**
 * "The stage's verb has been used at least once", and its complement.
 *
 * Two functions rather than one returning a pair, because a pair would have
 * to be spread into the stage table, and an object spread is a side effect as
 * far as a bundler is concerned — it keeps the call alive in the production
 * bundle even after the table it fed has been shaken out.
 */
/*#__NO_SIDE_EFFECTS__*/
export function filed(facet: StateFacet, count: StageCount): Guard {
  return guard([facet], (s) => (count(s) ?? 0) > 0);
}

/*#__NO_SIDE_EFFECTS__*/
export function unfiled(facet: StateFacet, count: StageCount): Guard {
  return guard([facet], (s) => (count(s) ?? 0) === 0);
}

/**
 * The three counts the briefing stages pass to {@link filed} / {@link unfiled}.
 *
 * Field accessors, not logic — but they are invoked only from inside a guard
 * predicate, so they are evaluated exactly as often as one is: never, outside
 * the checkers. They live here for that reason and not because the briefing
 * stage table is otherwise unread; it is read every time a spec is built.
 */
export const interventionCount: StageCount = (s) => s.interventionCount;
export const correctionCount: StageCount = (s) => s.correctionCount;
export const annulmentCount: StageCount = (s) => s.annulmentCount;
