/**
 * Pure graph queries over a {@link Structure}.
 *
 * Nothing here mutates, reads a signal, or knows what a page looks like. Every
 * function takes the structure (and, where the answer depends on it, an
 * already-read {@link StructureState}) and returns a fresh value.
 *
 * The `state` argument is optional throughout, and that is the point: with a
 * state, you get the edges actually open to the player right now; without one,
 * you get the declared graph with every guard ignored. The conformance checks
 * need the second reading ("is this node reachable at all?"), the store needs
 * the first ("what can be pressed here?").
 */
import type { PageRef } from '../types.js';
import type {
  NodeId,
  RegionId,
  Structure,
  StructureEdge,
  StructureNode,
  StructureState,
} from './types.js';

/** Every node id of the structure, in declaration order. */
export function nodeIds(structure: Structure): NodeId[] {
  return structure.nodes.map((n) => n.id);
}

/** The node with this id, or `undefined`. */
export function nodeById(
  structure: Structure,
  id: NodeId,
): StructureNode | undefined {
  return structure.nodes.find((n) => n.id === id);
}

/**
 * The node standing for this page of the service, or `undefined` when the
 * structure has no such page — which is how a structure says the page is not
 * part of this mode.
 *
 * Only `page.id` is matched: a {@link PageRef} also carries which case or
 * flyer it is about and how far into it the player has paged, and a node is
 * the page, not one visit to it. This is the lookup "what can be pressed
 * here?" starts with.
 */
export function nodeForPage(
  structure: Structure,
  page: PageRef,
): StructureNode | undefined {
  return structure.nodes.find(
    (n) => n.target.kind === 'page' && n.target.page.id === page.id,
  );
}

/** True when a guard is absent (always open) or its predicate passes. */
export function edgeIsOpen(
  edge: StructureEdge,
  state?: StructureState,
): boolean {
  if (!edge.guard) return true;
  if (!state) return true;
  return edge.guard.test(state);
}

/**
 * Edges leaving `from`. With a `state`, only the edges whose guard passes;
 * without one, every declared edge.
 */
export function edgesFrom(
  structure: Structure,
  from: NodeId,
  state?: StructureState,
): StructureEdge[] {
  return structure.edges.filter((e) => e.from === from && edgeIsOpen(e, state));
}

/** Edges arriving at `to`, under the same guard rule as {@link edgesFrom}. */
export function edgesTo(
  structure: Structure,
  to: NodeId,
  state?: StructureState,
): StructureEdge[] {
  return structure.edges.filter((e) => e.to === to && edgeIsOpen(e, state));
}

/**
 * Nodes reachable from `from`, breadth-first in edge declaration order, the
 * start node included (a node is reachable from itself).
 */
export function reachableFrom(
  structure: Structure,
  from: NodeId,
  state?: StructureState,
): NodeId[] {
  return [...distanceFrom(structure, from, state).keys()];
}

/**
 * Shortest edge-count distance from `from` to every node it reaches, the start
 * node at 0. Insertion order is breadth-first, so the map doubles as the
 * reachable set.
 *
 * This is what "every branch rejoins within a stated distance" is measured
 * with.
 */
export function distanceFrom(
  structure: Structure,
  from: NodeId,
  state?: StructureState,
): Map<NodeId, number> {
  const seen = new Map<NodeId, number>([[from, 0]]);
  const queue: NodeId[] = [from];
  while (queue.length > 0) {
    const current = queue.shift() as NodeId;
    const depth = seen.get(current) ?? 0;
    for (const edge of edgesFrom(structure, current, state)) {
      if (seen.has(edge.to)) continue;
      seen.set(edge.to, depth + 1);
      queue.push(edge.to);
    }
  }
  return seen;
}

/**
 * Nodes reachable from `from` when `excluded` nodes are deleted from the
 * graph. Empty when `from` is itself excluded.
 *
 * This is how "is there a trunk?" is asked: a node whose deletion strands
 * another node is a node everything downstream depends on, which is exactly
 * what a floating-modules structure must not have.
 */
export function reachableWithout(
  structure: Structure,
  from: NodeId,
  excluded: readonly NodeId[],
  state?: StructureState,
): NodeId[] {
  const skip = new Set(excluded);
  if (skip.has(from)) return [];
  const seen = new Set<NodeId>([from]);
  const queue: NodeId[] = [from];
  while (queue.length > 0) {
    const current = queue.shift() as NodeId;
    for (const edge of edgesFrom(structure, current, state)) {
      if (skip.has(edge.to) || seen.has(edge.to)) continue;
      seen.add(edge.to);
      queue.push(edge.to);
    }
  }
  return [...seen];
}

/** Ids of the regions this node belongs to (a node may be in none, or several). */
export function regionsOf(structure: Structure, node: NodeId): RegionId[] {
  return (structure.regions ?? [])
    .filter((r) => r.nodes.includes(node))
    .map((r) => r.id);
}

/** Nodes with no outgoing edge open under `state`. */
export function sinkNodes(
  structure: Structure,
  state?: StructureState,
): NodeId[] {
  return nodeIds(structure).filter(
    (id) => edgesFrom(structure, id, state).length === 0,
  );
}
