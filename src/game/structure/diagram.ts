/**
 * Static Mermaid diagram generator for {@link StructureSpec} graphs.
 *
 * Renders the game's declarative narrative structures as Mermaid flowcharts
 * inspired by Sam Kabo Ashwell's "Standard Patterns in Choice-Based Games"
 * (`docs/Standard Patterns in Choice-Based Games.md`): hubs, spokes,
 * gauntlets, main threads, state-guarded transitions, floating modules, and
 * mode handovers are derived directly from the typed structure data.
 *
 * Pure functions only — no UI, no signals, no filesystem I/O. The CLI in
 * `scripts/structure-diagrams.ts` is a thin wrapper over this module.
 */

import {
  MODULE_PREFIX,
  moduleRegions,
  SPOKE_PREFIX,
  spokeRegions,
} from './regions.js';
import { modeKey } from './registry.js';
import type {
  EdgeTrigger,
  NodeId,
  PatternKind,
  StateFacet,
  StructureEdge,
  StructureNode,
  StructureSpec,
} from './types.js';

export type DiagramDirection = 'LR' | 'TD';
export type DiagramDetail = 'topology' | 'full';

export interface DiagramOptions {
  /** Override the flowchart orientation. Defaults by pattern kind. */
  direction?: DiagramDirection;
  /**
   * `topology` (default) collapses parallel edges between the same endpoints
   * (separating guarded from unconditional transitions) for a clean,
   * Ashwell-style overview. `full` emits every declared edge individually.
   */
  detail?: DiagramDetail;
}

const RESERVED_MERMAID_IDS = new Set([
  'end',
  'subgraph',
  'classdef',
  'class',
  'style',
  'click',
  'direction',
  'linkstyle',
]);

/** Patterns whose natural reading direction is left-to-right. */
const LR_PATTERNS = new Set<PatternKind>([
  'gauntlet',
  'branch-and-bottleneck',
  'sorting-hat',
  'time-cave',
]);

/** Default orientation for a pattern: LR for linear/branching, TD for hubs/loops. */
export function defaultDirectionFor(pattern: PatternKind): DiagramDirection {
  return LR_PATTERNS.has(pattern) ? 'LR' : 'TD';
}

/**
 * Deterministic, collision-free Mermaid identifier allocator.
 *
 * Replaces characters Mermaid rejects in node/subgraph ids (such as `:` in
 * `MODE:BRIEFING:1` or `spoke:inbox`) and avoids reserved keywords like `end`.
 */
function createIdAllocator(): (raw: string) => string {
  const assigned = new Map<string, string>();
  const used = new Set<string>();

  return (raw: string): string => {
    const existing = assigned.get(raw);
    if (existing !== undefined) return existing;

    let base = raw.replace(/[^A-Za-z0-9_]/g, '_');
    if (
      base.length === 0 ||
      /^[0-9]/.test(base) ||
      RESERVED_MERMAID_IDS.has(base.toLowerCase())
    ) {
      base = `n_${base}`;
    }

    let candidate = base;
    let suffix = 2;
    while (used.has(candidate)) {
      candidate = `${base}_${suffix}`;
      suffix += 1;
    }

    assigned.set(raw, candidate);
    used.add(candidate);
    return candidate;
  };
}

/** Escape text for use inside Mermaid double-quoted node and edge labels. */
function escapeLabel(text: string): string {
  return text.replace(/"/g, '#quot;').replace(/\|/g, '#124;');
}

function formatTrigger(trigger: EdgeTrigger): string {
  return trigger.kind === 'key' ? trigger.key : trigger.choice;
}

function isGuarded(edge: StructureEdge): boolean {
  return edge.guard !== undefined && edge.guard.reads.length > 0;
}

function nodeLabel(node: StructureNode, spec: StructureSpec): string {
  if (node.target.kind === 'mode') {
    return `→ ${modeKey(node.target.mode)}`;
  }
  if (node.id === spec.hub && node.id === spec.entry) {
    return `${node.id} (entry / hub)`;
  }
  if (node.id === spec.entry) {
    return `${node.id} (entry)`;
  }
  return node.id;
}

function renderNodeDecl(
  id: string,
  node: StructureNode,
  spec: StructureSpec,
  terminals: ReadonlySet<NodeId>,
): string {
  const label = escapeLabel(nodeLabel(node, spec));
  if (node.id === spec.hub) {
    return `${id}{{"${label}"}}`;
  }
  if (node.target.kind === 'mode') {
    return `${id}[["${label}"]]`;
  }
  if (terminals.has(node.id) || node.id === spec.entry) {
    return `${id}(["${label}"])`;
  }
  return `${id}("${label}")`;
}

function mainThreadPairs(spec: StructureSpec): Set<string> {
  const pairs = new Set<string>();
  const thread = spec.checks.mainThread ?? [];
  for (let i = 0; i < thread.length - 1; i += 1) {
    pairs.add(`${thread[i]}->${thread[i + 1]}`);
  }
  return pairs;
}

interface CollapsedEdge {
  from: NodeId;
  to: NodeId;
  guarded: boolean;
  triggers: string[];
  facets: StateFacet[];
  costs: number[];
}

function collapseEdges(edges: readonly StructureEdge[]): CollapsedEdge[] {
  const byKey = new Map<string, CollapsedEdge>();
  const order: CollapsedEdge[] = [];

  for (const edge of edges) {
    const guarded = isGuarded(edge);
    const key = `${edge.from}\0${edge.to}\0${guarded ? '1' : '0'}`;
    let group = byKey.get(key);
    if (!group) {
      group = {
        from: edge.from,
        to: edge.to,
        guarded,
        triggers: [],
        facets: [],
        costs: [],
      };
      byKey.set(key, group);
      order.push(group);
    }

    const trig = formatTrigger(edge.trigger);
    if (!group.triggers.includes(trig)) {
      group.triggers.push(trig);
    }
    if (edge.guard) {
      for (const f of edge.guard.reads) {
        if (!group.facets.includes(f)) {
          group.facets.push(f);
        }
      }
    }
    if (edge.effect?.cost !== undefined && edge.effect.cost > 0) {
      if (!group.costs.includes(edge.effect.cost)) {
        group.costs.push(edge.effect.cost);
      }
    }
  }

  return order;
}

function formatCollapsedLabel(edge: CollapsedEdge): string {
  const parts: string[] = [edge.triggers.join(' / ')];
  if (edge.facets.length > 0) {
    parts.push(`[${edge.facets.join(', ')}]`);
  }
  if (edge.costs.length > 0) {
    parts.push(edge.costs.map((c) => `${c}m`).join('/'));
  }
  return escapeLabel(parts.join(' '));
}

function formatFullLabel(edge: StructureEdge): string {
  const parts: string[] = [formatTrigger(edge.trigger)];
  if (edge.guard && edge.guard.reads.length > 0) {
    parts.push(`[${edge.guard.reads.join(', ')}]`);
  }
  if (edge.effect) {
    const cost =
      edge.effect.cost !== undefined && edge.effect.cost > 0
        ? ` ${edge.effect.cost}m`
        : '';
    parts.push(`(${edge.effect.action}${cost})`);
  }
  return escapeLabel(parts.join(' '));
}

const CLASS_DEFS = [
  'classDef hub fill:#fef3c7,stroke:#b45309,stroke-width:3px,color:#1c1917',
  'classDef entry fill:#dbeafe,stroke:#1d4ed8,stroke-width:2px,color:#1e3a8a',
  'classDef mainThread fill:#ecfdf5,stroke:#047857,stroke-width:2.5px,color:#064e3b',
  'classDef module fill:#f5f3ff,stroke:#6d28d9,stroke-width:1.5px,stroke-dasharray:5 4,color:#2e1065',
  'classDef handover fill:#fee2e2,stroke:#b91c1c,stroke-width:2px,color:#7f1d1d',
  'classDef terminal fill:#f3f4f6,stroke:#374151,stroke-width:2px,color:#111827',
] as const;

/**
 * Render a single {@link StructureSpec} as a Mermaid `flowchart`.
 *
 * Regions (`spoke:*`, `module:*`, or other clusters) become Mermaid subgraphs
 * without ever duplicating a node across two subgraphs; nodes that belong to
 * both a spoke and a floating module stay in their spoke and receive the
 * dashed `module` class.
 */
export function renderStructureMermaid(
  spec: StructureSpec,
  options: DiagramOptions = {},
): string {
  const direction = options.direction ?? defaultDirectionFor(spec.pattern);
  const detail = options.detail ?? 'topology';
  const alloc = createIdAllocator();

  const nodeMap = new Map<NodeId, StructureNode>(
    spec.nodes.map((n) => [n.id, n]),
  );
  const terminals = new Set<NodeId>(spec.checks.terminals);
  const threadNodes = new Set<NodeId>(spec.checks.mainThread ?? []);
  const threadEdges = mainThreadPairs(spec);

  const moduleNodeIds = new Set<NodeId>();
  for (const reg of moduleRegions(spec)) {
    for (const id of reg.nodes) {
      if (nodeMap.has(id)) moduleNodeIds.add(id);
    }
  }

  // Allocate Mermaid IDs for every node up front in declaration order.
  const nodeMid = new Map<NodeId, string>();
  for (const node of spec.nodes) {
    nodeMid.set(node.id, alloc(node.id));
  }

  // Partition nodes into subgraphs cleanly: each node is declared in at most
  // one subgraph (spokes first, then other non-module regions, then standalone
  // floating modules). The hub and mode handovers always stay at top level.
  const placed = new Set<NodeId>();
  const subgraphs: { id: string; title: string; nodes: NodeId[] }[] = [];

  for (const reg of spokeRegions(spec)) {
    const members = reg.nodes.filter(
      (id) =>
        nodeMap.has(id) &&
        !placed.has(id) &&
        id !== spec.hub &&
        nodeMap.get(id)?.target.kind !== 'mode',
    );
    if (members.length === 0) continue;
    for (const id of members) placed.add(id);
    const shortName = reg.id.slice(SPOKE_PREFIX.length);
    subgraphs.push({
      id: alloc(`sg_${reg.id}`),
      title: `spoke: ${shortName}`,
      nodes: members,
    });
  }

  for (const reg of spec.regions ?? []) {
    if (reg.id.startsWith(SPOKE_PREFIX) || reg.id.startsWith(MODULE_PREFIX)) {
      continue;
    }
    const members = reg.nodes.filter(
      (id) =>
        nodeMap.has(id) &&
        !placed.has(id) &&
        id !== spec.hub &&
        nodeMap.get(id)?.target.kind !== 'mode',
    );
    if (members.length === 0) continue;
    for (const id of members) placed.add(id);
    subgraphs.push({
      id: alloc(`sg_${reg.id}`),
      title: reg.id,
      nodes: members,
    });
  }

  const standaloneModules = [...moduleNodeIds].filter(
    (id) =>
      !placed.has(id) &&
      id !== spec.hub &&
      nodeMap.get(id)?.target.kind !== 'mode',
  );
  if (standaloneModules.length > 0) {
    for (const id of standaloneModules) placed.add(id);
    subgraphs.push({
      id: alloc('sg_floating_modules'),
      title: 'floating modules',
      nodes: standaloneModules,
    });
  }

  const lines: string[] = [`flowchart ${direction}`];

  // Top-level nodes (hub, handovers, terminals, and any ungrouped nodes).
  for (const node of spec.nodes) {
    if (placed.has(node.id)) continue;
    const mid = nodeMid.get(node.id) as string;
    lines.push(`  ${renderNodeDecl(mid, node, spec, terminals)}`);
  }

  // Subgraphs for spokes, clusters, and standalone floating modules.
  for (const sg of subgraphs) {
    lines.push(`  subgraph ${sg.id}["${escapeLabel(sg.title)}"]`);
    for (const id of sg.nodes) {
      const node = nodeMap.get(id) as StructureNode;
      const mid = nodeMid.get(id) as string;
      lines.push(`    ${renderNodeDecl(mid, node, spec, terminals)}`);
    }
    lines.push('  end');
  }

  // Edges.
  if (detail === 'topology') {
    for (const edge of collapseEdges(spec.edges)) {
      const fromId = nodeMid.get(edge.from) ?? alloc(edge.from);
      const toId = nodeMid.get(edge.to) ?? alloc(edge.to);
      const onMain = threadEdges.has(`${edge.from}->${edge.to}`);
      const arrow = onMain ? '==>' : edge.guarded ? '-.->' : '-->';
      const label = formatCollapsedLabel(edge);
      lines.push(`  ${fromId} ${arrow}|"${label}"| ${toId}`);
    }
  } else {
    for (const edge of spec.edges) {
      const fromId = nodeMid.get(edge.from) ?? alloc(edge.from);
      const toId = nodeMid.get(edge.to) ?? alloc(edge.to);
      const onMain = threadEdges.has(`${edge.from}->${edge.to}`);
      const arrow = onMain ? '==>' : isGuarded(edge) ? '-.->' : '-->';
      const label = formatFullLabel(edge);
      lines.push(`  ${fromId} ${arrow}|"${label}"| ${toId}`);
    }
  }

  // Style classes.
  const usedClasses = new Set<string>();
  const classAssignments: string[] = [];

  for (const node of spec.nodes) {
    const mid = nodeMid.get(node.id) as string;
    let cls: string | undefined;
    if (node.id === spec.hub) {
      cls = 'hub';
    } else if (node.target.kind === 'mode') {
      cls = 'handover';
    } else if (terminals.has(node.id)) {
      cls = 'terminal';
    } else if (moduleNodeIds.has(node.id)) {
      cls = 'module';
    } else if (threadNodes.has(node.id)) {
      cls = 'mainThread';
    } else if (node.id === spec.entry) {
      cls = 'entry';
    }
    if (cls) {
      usedClasses.add(cls);
      classAssignments.push(`  class ${mid} ${cls}`);
    }
  }

  for (const def of CLASS_DEFS) {
    const name = def.split(' ')[1] as string;
    if (usedClasses.has(name)) {
      lines.push(`  ${def}`);
    }
  }
  lines.push(...classAssignments);

  return lines.join('\n');
}

/**
 * Render the whole-game progression ("gauntlet of structures") as a Mermaid
 * `flowchart LR`, derived statically from the mode-handover nodes of `specs`.
 */
export function renderProgressionMermaid(
  specs: readonly StructureSpec[],
): string {
  const alloc = createIdAllocator();
  const keyToSpec = new Map<string, StructureSpec>();
  const keyToMid = new Map<string, string>();
  const indexByKey = new Map<string, number>();

  for (let i = 0; i < specs.length; i += 1) {
    const spec = specs[i] as StructureSpec;
    const key = modeKey(spec.mode);
    keyToSpec.set(key, spec);
    keyToMid.set(key, alloc(key));
    indexByKey.set(key, i);
  }

  const lines: string[] = ['flowchart LR'];

  for (const spec of specs) {
    const key = modeKey(spec.mode);
    const mid = keyToMid.get(key) as string;
    const label = escapeLabel(`${key}<br/>${spec.pattern}`);
    if (spec.pattern === 'loop-and-grow') {
      lines.push(`  ${mid}{{"${label}"}}`);
    } else {
      lines.push(`  ${mid}["${label}"]`);
    }
  }

  for (let i = 0; i < specs.length; i += 1) {
    const spec = specs[i] as StructureSpec;
    const fromKey = modeKey(spec.mode);
    const fromMid = keyToMid.get(fromKey) as string;

    // Collect every mode handover target declared in this structure.
    const handovers = new Map<string, string[]>();
    for (const node of spec.nodes) {
      if (node.target.kind !== 'mode') continue;
      const toKey = modeKey(node.target.mode);
      const triggers: string[] = [];
      for (const edge of spec.edges) {
        if (edge.to !== node.id) continue;
        const trig = formatTrigger(edge.trigger);
        if (!triggers.includes(trig)) triggers.push(trig);
      }
      handovers.set(toKey, triggers);
    }

    for (const [toKey, triggers] of handovers) {
      const toMid = keyToMid.get(toKey) ?? alloc(toKey);
      const targetIndex = indexByKey.get(toKey);
      const isNextStep = targetIndex === i + 1;
      const arrow = isNextStep ? '==>' : '-.->';
      const label = escapeLabel(
        triggers.length > 0 ? triggers.join(' / ') : 'handover',
      );
      lines.push(`  ${fromMid} ${arrow}|"${label}"| ${toMid}`);
    }

    if (
      spec.pattern === 'loop-and-grow' &&
      spec.checks.terminals.length === 0
    ) {
      lines.push(`  ${fromMid} -->|"next issue (loop)"| ${fromMid}`);
    }
  }

  lines.push(
    '  classDef stage fill:#ecfdf5,stroke:#047857,stroke-width:2px,color:#064e3b',
    '  classDef loop fill:#fef3c7,stroke:#b45309,stroke-width:3px,color:#1c1917',
  );
  for (const spec of specs) {
    const mid = keyToMid.get(modeKey(spec.mode)) as string;
    const cls = spec.pattern === 'loop-and-grow' ? 'loop' : 'stage';
    lines.push(`  class ${mid} ${cls}`);
  }

  return lines.join('\n');
}

function metadataLine(spec: StructureSpec): string {
  const parts: string[] = [
    `**Mode:** \`${modeKey(spec.mode)}\``,
    `**Pattern:** \`${spec.pattern}\``,
    `**Entry:** \`${spec.entry}\``,
  ];
  if (spec.hub) {
    parts.push(`**Hub:** \`${spec.hub}\``);
  }
  const terminals =
    spec.checks.terminals.length > 0
      ? spec.checks.terminals.map((t) => `\`${t}\``).join(', ')
      : '_none (endless loop)_';
  parts.push(`**Terminals:** ${terminals}`);
  return parts.join(' · ');
}

/**
 * Render a complete Markdown document containing the whole-game progression
 * diagram and one Mermaid diagram per structure in `specs`.
 */
export function renderStructuresMarkdown(
  specs: readonly StructureSpec[],
  options: DiagramOptions = {},
): string {
  const sections: string[] = [
    '# Narrative Structure Diagrams',
    '',
    '> Statically generated from `src/game/structure/` after *Standard Patterns in Choice-Based Games*.',
    '> **Legend:** `{{hexagon}}` hub · `[[subroutine]]` mode handover · `([stadium])` entry/terminal · dashed border = floating module · `==>` main thread · `-.->` state-guarded edge · `-->` unconditional edge.',
  ];

  if (specs.length > 1) {
    sections.push(
      '',
      '## Whole-game progression',
      '',
      '```mermaid',
      renderProgressionMermaid(specs),
      '```',
    );
  }

  for (const spec of specs) {
    sections.push(
      '',
      `## \`${spec.id}\``,
      '',
      metadataLine(spec),
      '',
      '```mermaid',
      renderStructureMermaid(spec, options),
      '```',
    );
  }

  sections.push('');
  return sections.join('\n');
}
