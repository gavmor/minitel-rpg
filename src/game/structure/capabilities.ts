/**
 * Capabilities, read off the structure instead of a table.
 *
 * `capabilitiesForMode(mode)` used to be a hand-written switch in
 * `src/game/navigation.ts`: ten booleans per mode, maintained by hand, with
 * nothing tying them to the pages the mode actually has. This file replaces
 * it. The structure already says which pages exist and what the keys do, so
 * the capability set is a *reading* of the graph, not a second declaration of
 * it — adding a page to a mode is now the whole of granting its capability.
 *
 * ## The rules, and why each one is the honest reading
 *
 * **Seven of the ten are "is the page there?"** — `bulletin`, `log`,
 * `mailbox`, `kiosque`, `guide`, `correction`, `intervention`. This is the
 * convention the specs are written in and the one stated at the top of
 * `layer0.ts`: a capability that is constant for a whole mode is expressed by
 * the presence or absence of a node and its edges, never by a guard. Layer 0
 * has no `BULLETIN` node because Layer 0 has no bulletin.
 *
 * Nodes are matched on their *target page*, not on the node id. The ids
 * happen to be page ids today, but the target is the fact; the id is a
 * convention.
 *
 * **`guideFree`** is a tariff, so it is read off the tariff the edges
 * declare: the guide is free exactly when every edge that opens it declares
 * `cost: 0`. Layer 0 and the three briefing stages open it for nothing; LIVE
 * charges `COSTS.GUIDE`, because even help costs minutes once the service is
 * real.
 *
 * **`annulation`** is the one that cannot be a single node test, because
 * Layer 0 has the capability and has no `ANNULATION` page: there, the key
 * deletes a junk-mail flyer. So the rule is the one `navigate()` itself
 * applies — the ANNULATION key is a *verb* here when it either opens the
 * annulment form or does something on its own, as opposed to merely backing
 * out of a form, which every mode's forms allow and which is not a
 * capability.
 *
 * **`riskActive`** is the pattern. The Bureau rolls against a record that
 * survived the turn, and only a loop carries one: a briefing stage is a
 * gauntlet that hands over and reseeds, Layer 0 keeps no log at all. So the
 * structure that claims `loop-and-grow` — the claim `conformance.ts` makes
 * falsifiable by demanding a cycle through the hub and a guard reading a
 * loop-carried facet — is exactly the structure the Bureau watches.
 *
 * Every rule is held to the output of the deleted table by
 * `capabilities.test.ts`, mode by mode, against a frozen snapshot of what it
 * answered.
 */
import type { Capabilities, PageId } from '../types.js';
import type { Structure, StructureEdge } from './types.js';

/** True when some node of the structure targets this page of the service. */
export function hasPage(structure: Structure, page: PageId): boolean {
  return structure.nodes.some(
    (n) => n.target.kind === 'page' && n.target.page.id === page,
  );
}

/** Edges declaring that traversing them performs this store action. */
function edgesDoing(
  structure: Structure,
  action: NonNullable<StructureEdge['effect']>['action'],
): StructureEdge[] {
  return structure.edges.filter((e) => e.effect?.action === action);
}

/**
 * The guide is free when the structure opens it and every edge that opens it
 * declares no tariff. A structure that never opens it is not "free": it has
 * no guide, and {@link capabilitiesOf} reports `guide: false` alongside.
 */
function guideIsFree(structure: Structure): boolean {
  const opens = edgesDoing(structure, 'openGuide');
  return opens.length > 0 && opens.every((e) => (e.effect?.cost ?? 0) === 0);
}

/**
 * The ANNULATION key is a verb in this structure: it opens the annulment
 * form, or it carries an effect of its own (Layer 0's flyer deletion). An
 * ANNULATION edge with neither — a form cancelling back to the page that
 * opened it — is not a capability; `navigate()` answers those before it ever
 * consults `capabilities.annulation`.
 */
function annulationIsAVerb(structure: Structure): boolean {
  if (hasPage(structure, 'ANNULATION')) return true;
  return structure.edges.some(
    (e) =>
      e.trigger.kind === 'key' &&
      e.trigger.key === 'ANNULATION' &&
      e.effect !== undefined,
  );
}

/**
 * The feature gates of the mode this structure describes.
 *
 * Pure, and total: any {@link Structure} can be read, including a hand-built
 * one in a test, which is how each rule above is falsified.
 */
export function capabilitiesOf(structure: Structure): Capabilities {
  return {
    bulletin: hasPage(structure, 'BULLETIN'),
    log: hasPage(structure, 'LOG'),
    mailbox: hasPage(structure, 'MAILBOX'),
    kiosque: hasPage(structure, 'KIOSQUE'),
    guide: hasPage(structure, 'GUIDE'),
    guideFree: guideIsFree(structure),
    intervention: hasPage(structure, 'INTERVENTION'),
    correction: hasPage(structure, 'CORRECTION'),
    annulation: annulationIsAVerb(structure),
    riskActive: structure.pattern === 'loop-and-grow',
  };
}
