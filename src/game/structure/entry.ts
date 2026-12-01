/**
 * Where a structure starts.
 *
 * `StructureSpec.entry` is a field rather than a constant because of the
 * "Opening in medias res" section of `docs/design/narrative-structure.md`:
 * dropping the player mid-case instead of at the top of Layer 0 should be a
 * change of *one value*, not a change of the graph. {@link withEntry} is that
 * change, as a pure function returning a new spec.
 *
 * Nothing here alters the default: `layer0()` and the briefing/LIVE specs all
 * seed the entry today's store actually boots at, `SOMMAIRE`.
 */
import type { PageRef } from '../types.js';
import type { NodeId, StructureSpec } from './types.js';

/** Start-node seed. Omitting `entry` keeps the structure's own default. */
export interface EntryOptions {
  /** Node the structure starts at. Must be one of its declared nodes. */
  entry?: NodeId;
}

/**
 * The same structure, started somewhere else.
 *
 * Throws when the node is not declared: a spec pointing at a node that does
 * not exist is unreachable by construction, and failing at the point of the
 * mistake beats producing a graph whose entry is a dangling string.
 */
export function withEntry(spec: StructureSpec, entry: NodeId): StructureSpec {
  if (!spec.nodes.some((n) => n.id === entry)) {
    throw new Error(
      `structure ${spec.id}: entry '${entry}' is not one of its nodes`,
    );
  }
  return { ...spec, entry };
}

/** Apply an optional start-node seed, falling back to the spec's default. */
export function seedEntry(
  spec: StructureSpec,
  options: EntryOptions = {},
): StructureSpec {
  return options.entry === undefined ? spec : withEntry(spec, options.entry);
}

/**
 * The page the structure opens on: the target of its entry node.
 *
 * This is what makes the seed load-bearing rather than decorative — the store
 * boots on `entryPage(structureForMode(mode))` instead of a hard-coded
 * `{ id: 'SOMMAIRE' }`, so moving the entry moves the opening screen and
 * nothing else. Unseeded, every registered spec answers `SOMMAIRE`, which is
 * where `createGame()` has always opened.
 *
 * Throws when the entry is a mode node (`MODE:LIVE` and friends): those are
 * how a structure records that it *ends* by handing over to another mode, and
 * a terminal is not somewhere a terminal session can start.
 */
export function entryPage(spec: StructureSpec): PageRef {
  const node = spec.nodes.find((n) => n.id === spec.entry);
  if (!node) {
    throw new Error(
      `structure ${spec.id}: entry '${spec.entry}' is not one of its nodes`,
    );
  }
  if (node.target.kind !== 'page') {
    throw new Error(
      `structure ${spec.id}: entry '${spec.entry}' is a mode handover, not a page`,
    );
  }
  return node.target.page;
}
