/**
 * Conformance checks: the pattern a {@link Structure} claims, made falsifiable.
 *
 * `docs/design/narrative-structure.md` says the patterns "become typed data
 * with conformance checks, the same way the 40-column rules are a manifest
 * checked at commit". This module is the check half. `pattern: 'gauntlet'` is
 * a claim about the shape of a graph; a claim nothing can contradict is
 * decoration, so every clause of the design doc's list is one rule here, and
 * every rule can fail.
 *
 * Three properties the rest of the layer depends on:
 *
 * 1. **Pure, and generic over {@link Structure}.** A check takes a
 *    {@link ConformanceInput} — a graph, the node it starts at, and the
 *    tolerances it states — and returns violations. It never reads the
 *    registry, a signal or a locale, so the same functions run against a
 *    four-node fixture in a test and against the real specs once those land.
 * 2. **Failures are sentences, not booleans.** Every {@link Violation}
 *    carries a message naming the structure, the pattern, the rule and the
 *    node or edge at fault, because the audience is whoever just broke it.
 *    These are developer diagnostics, not game text, which is why they are
 *    plain strings and not `TextRef`s: nothing here reaches a player.
 * 3. **Tolerances come from the structure.** `maxBranchDistance`,
 *    `maxGuardReads`, `minModules` and the terminal list live in
 *    {@link StructureChecks}, so a structure states its own limits and a
 *    failure can quote them back.
 */
import {
  distanceFrom,
  edgesFrom,
  edgesTo,
  nodeById,
  nodeIds,
  reachableFrom,
  reachableWithout,
  sinkNodes,
} from './graph.js';
import {
  LOOP_CARRIED_FACETS,
  type NodeId,
  type PatternKind,
  type RegionId,
  type StateFacet,
  type Structure,
  type StructureChecks,
  type StructureEdge,
  type StructureId,
  type StructureSpec,
} from './types.js';

/**
 * Every rule, as a stable id. The four pattern families each own their
 * clause of the design doc; the two `structure-` rules apply to every
 * pattern, including the ones with no family rules of their own.
 */
export type ConformanceRule =
  | 'structure-every-node-reachable'
  | 'structure-no-undeclared-dead-end'
  | 'gauntlet-one-main-thread'
  | 'gauntlet-branch-distance'
  | 'gauntlet-guards-read-little-state'
  | 'spoke-and-hub-hub-declared'
  | 'spoke-and-hub-spokes-declared'
  | 'spoke-and-hub-spoke-starts-and-ends-at-hub'
  | 'loop-and-grow-cycle-returns-to-hub'
  | 'loop-and-grow-guard-reads-loop-state'
  | 'floating-modules-no-trunk'
  | 'floating-modules-guarded-access'
  | 'floating-modules-enough-modules';

/** Every rule id, for exhaustiveness tests and for reports. */
export const CONFORMANCE_RULES = [
  'structure-every-node-reachable',
  'structure-no-undeclared-dead-end',
  'gauntlet-one-main-thread',
  'gauntlet-branch-distance',
  'gauntlet-guards-read-little-state',
  'spoke-and-hub-hub-declared',
  'spoke-and-hub-spokes-declared',
  'spoke-and-hub-spoke-starts-and-ends-at-hub',
  'loop-and-grow-cycle-returns-to-hub',
  'loop-and-grow-guard-reads-loop-state',
  'floating-modules-no-trunk',
  'floating-modules-guarded-access',
  'floating-modules-enough-modules',
] as const satisfies readonly ConformanceRule[];

/** One broken rule, with enough context to fix it without re-deriving it. */
export interface Violation {
  structure: StructureId;
  pattern: PatternKind;
  rule: ConformanceRule;
  /** The node at fault, when one node is. */
  node?: NodeId;
  /** The edge at fault, when one edge is. */
  edge?: { from: NodeId; to: NodeId };
  /** The region at fault, when one region is. */
  region?: RegionId;
  /** Readable, and the only thing a failing test needs to print. */
  message: string;
}

/**
 * What a check is run against: a graph, the node it starts at, and the
 * tolerances it states.
 *
 * Deliberately not a {@link StructureSpec}: `entry` and `checks` are the only
 * two things a spec adds that a check needs, so taking them separately keeps
 * the checks usable against a bare {@link Structure} built by hand in a test.
 * {@link inputForSpec} adapts a registered spec to this shape.
 */
export interface ConformanceInput {
  structure: Structure;
  entry: NodeId;
  checks: StructureChecks;
}

/** The verdict on one structure. */
export interface ConformanceReport {
  structure: StructureId;
  pattern: PatternKind;
  /** True when `violations` is empty. */
  ok: boolean;
  violations: readonly Violation[];
  /**
   * Counts a pattern asks to be stated even when nothing is wrong. The
   * source's warning about floating modules is about a number, not a shape,
   * so the number has to be reported rather than merely thresholded.
   */
  notes: readonly string[];
  /** floating-modules: how many modules the structure has. */
  moduleCount?: number;
}

/**
 * A module: a region if the structure names regions, otherwise a single
 * non-entry node. Exported because "how many modules are there?" is a
 * question about the structure, not about the check.
 */
export interface Module {
  id: RegionId;
  nodes: readonly NodeId[];
}

/** A gauntlet guard reading more facets than this is "state-heavy". */
export const DEFAULT_MAX_GUARD_READS = 1;

/** How far a gauntlet side branch may run before it must resolve. */
export const DEFAULT_MAX_BRANCH_DISTANCE = 3;

/** Below this, floating modules collapse into a linear system. */
export const DEFAULT_MIN_MODULES = 3;

/** Adapt a registered spec to the shape the checks take. */
export function inputForSpec(spec: StructureSpec): ConformanceInput {
  return { structure: spec, entry: spec.entry, checks: spec.checks };
}

function violation(
  input: ConformanceInput,
  rule: ConformanceRule,
  detail: string,
  where: Pick<Violation, 'node' | 'edge' | 'region'> = {},
): Violation {
  const { id, pattern } = input.structure;
  return {
    structure: id,
    pattern,
    rule,
    ...where,
    message: `${id} (${pattern}) ${rule}: ${detail}`,
  };
}

/** `SOMMAIRE -> CASE`, the way an edge is named in a message. */
function edgeName(edge: StructureEdge): string {
  return `${edge.from} -> ${edge.to}`;
}

function quoteList(items: readonly string[]): string {
  return items.map((i) => `"${i}"`).join(', ');
}

/** `1 module` / `2 modules`, because a report is read, not parsed. */
function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/**
 * Rule `structure-every-node-reachable`: from the entry, ignoring guards,
 * every declared node can be arrived at. Nodes listed in
 * `checks.unreachableByDesign` are exempt — stated exemptions are fine,
 * accidents are not.
 */
export function checkReachability(input: ConformanceInput): Violation[] {
  const { structure, entry, checks } = input;
  if (!nodeById(structure, entry)) {
    return [
      violation(
        input,
        'structure-every-node-reachable',
        `entry node "${entry}" is not a node of this structure`,
        { node: entry },
      ),
    ];
  }
  const reached = new Set(reachableFrom(structure, entry));
  const exempt = new Set(checks.unreachableByDesign ?? []);
  return nodeIds(structure)
    .filter((id) => !reached.has(id) && !exempt.has(id))
    .map((id) =>
      violation(
        input,
        'structure-every-node-reachable',
        `node "${id}" is not reachable from the entry node "${entry}"`,
        { node: id },
      ),
    );
}

/**
 * Rule `structure-no-undeclared-dead-end`: a node with no outgoing edge is a
 * place the player cannot leave, and that is only legal where the structure
 * says stopping is legal.
 */
export function checkDeadEnds(input: ConformanceInput): Violation[] {
  const { structure, checks } = input;
  const terminals = new Set(checks.terminals);
  return sinkNodes(structure)
    .filter((id) => !terminals.has(id))
    .map((id) =>
      violation(
        input,
        'structure-no-undeclared-dead-end',
        `node "${id}" has no outgoing edge and is not a declared terminal (declared: ${
          checks.terminals.length > 0 ? quoteList(checks.terminals) : 'none'
        })`,
        { node: id },
      ),
    );
}

/**
 * The gauntlet clause of the design doc, as three rules:
 *
 * - `gauntlet-one-main-thread` — one anointed thread is declared, and it is a
 *   real path: every id exists, consecutive ids are joined by an edge, it
 *   starts at the entry and ends at a declared terminal. "One" is enforced by
 *   construction (a structure declares a single sequence); a *second* route
 *   to the end shows up as a branch that never resolves, which the next rule
 *   catches.
 * - `gauntlet-branch-distance` — every node off the thread rejoins the thread
 *   or reaches a declared terminal within `maxBranchDistance` edges. That is
 *   the doc's "terminates, rejects, or rejoins" in one measurement.
 * - `gauntlet-guards-read-little-state` — no guard reads more than
 *   `maxGuardReads` facets. A gauntlet that leans on state is a
 *   branch-and-bottleneck wearing a gauntlet's label.
 */
export function checkGauntlet(input: ConformanceInput): Violation[] {
  const { structure, entry, checks } = input;
  const violations: Violation[] = [];
  const thread = checks.mainThread ?? [];
  const terminals = new Set(checks.terminals);

  if (thread.length === 0) {
    violations.push(
      violation(
        input,
        'gauntlet-one-main-thread',
        'no main thread is declared; a gauntlet is one anointed thread, so `checks.mainThread` must name it',
      ),
    );
  } else {
    for (const id of thread) {
      if (!nodeById(structure, id)) {
        violations.push(
          violation(
            input,
            'gauntlet-one-main-thread',
            `main thread names node "${id}", which this structure does not have`,
            { node: id },
          ),
        );
      }
    }
    for (let i = 0; i < thread.length - 1; i += 1) {
      const from = thread[i] as NodeId;
      const to = thread[i + 1] as NodeId;
      if (!edgesFrom(structure, from).some((e) => e.to === to)) {
        violations.push(
          violation(
            input,
            'gauntlet-one-main-thread',
            `the main thread is not a path: no edge joins node "${from}" to node "${to}"`,
            { node: from, edge: { from, to } },
          ),
        );
      }
    }
    const head = thread[0] as NodeId;
    const tail = thread[thread.length - 1] as NodeId;
    if (head !== entry) {
      violations.push(
        violation(
          input,
          'gauntlet-one-main-thread',
          `the main thread starts at node "${head}" but the structure enters at node "${entry}"`,
          { node: head },
        ),
      );
    }
    if (!terminals.has(tail)) {
      violations.push(
        violation(
          input,
          'gauntlet-one-main-thread',
          `the main thread ends at node "${tail}", which is not a declared terminal (declared: ${
            checks.terminals.length > 0 ? quoteList(checks.terminals) : 'none'
          })`,
          { node: tail },
        ),
      );
    }
  }

  const limit = checks.maxBranchDistance ?? DEFAULT_MAX_BRANCH_DISTANCE;
  const onThread = new Set(thread);
  const resolved = [...onThread, ...terminals];
  const reachable = reachableFrom(structure, entry);
  for (const id of reachable) {
    if (onThread.has(id) || terminals.has(id)) continue;
    const distances = distanceFrom(structure, id);
    let best = Number.POSITIVE_INFINITY;
    for (const target of resolved) {
      const d = distances.get(target);
      if (d !== undefined && d < best) best = d;
    }
    if (best === Number.POSITIVE_INFINITY) {
      violations.push(
        violation(
          input,
          'gauntlet-branch-distance',
          `branch node "${id}" never rejoins the main thread and never reaches a declared terminal`,
          { node: id },
        ),
      );
    } else if (best > limit) {
      violations.push(
        violation(
          input,
          'gauntlet-branch-distance',
          `branch node "${id}" takes ${plural(best, 'edge')} to rejoin the main thread or reach a declared terminal, over the stated maximum of ${limit}`,
          { node: id },
        ),
      );
    }
  }

  const maxReads = checks.maxGuardReads ?? DEFAULT_MAX_GUARD_READS;
  for (const edge of structure.edges) {
    const reads = edge.guard?.reads ?? [];
    if (reads.length > maxReads) {
      violations.push(
        violation(
          input,
          'gauntlet-guards-read-little-state',
          `edge ${edgeName(edge)} is guarded on ${reads.length} state facets (${quoteList(
            reads,
          )}), over the stated maximum of ${maxReads}`,
          { node: edge.from, edge: { from: edge.from, to: edge.to } },
        ),
      );
    }
  }

  return violations;
}

/**
 * The spoke-and-hub clause: every spoke starts and ends at the hub.
 *
 * A spoke is a region. "Starts at the hub" means some node of the region has
 * an edge in from the hub; "ends at the hub" means some node of the region
 * has an edge back out to it. A region failing either is a spoke the player
 * can only enter from somewhere else, or one they cannot get home from.
 */
export function checkSpokeAndHub(input: ConformanceInput): Violation[] {
  const { structure } = input;
  const violations: Violation[] = [];
  const hub = structure.hub;

  if (!hub) {
    violations.push(
      violation(
        input,
        'spoke-and-hub-hub-declared',
        'no hub is declared; a spoke-and-hub structure must name the node every spoke returns to',
      ),
    );
    return violations;
  }
  if (!nodeById(structure, hub)) {
    violations.push(
      violation(
        input,
        'spoke-and-hub-hub-declared',
        `the declared hub "${hub}" is not a node of this structure`,
        { node: hub },
      ),
    );
    return violations;
  }

  const regions = structure.regions ?? [];
  if (regions.length === 0) {
    violations.push(
      violation(
        input,
        'spoke-and-hub-spokes-declared',
        `hub "${hub}" has no spokes; a spoke-and-hub structure declares its spokes as regions`,
        { node: hub },
      ),
    );
    return violations;
  }

  for (const region of regions) {
    const members = new Set(region.nodes);
    const entered = edgesFrom(structure, hub).some((e) => members.has(e.to));
    const returned = edgesTo(structure, hub).some((e) => members.has(e.from));
    if (!entered) {
      violations.push(
        violation(
          input,
          'spoke-and-hub-spoke-starts-and-ends-at-hub',
          `spoke "${region.id}" (${quoteList([...region.nodes])}) does not start at the hub: no edge leaves node "${hub}" for it`,
          { region: region.id, node: hub },
        ),
      );
    }
    if (!returned) {
      violations.push(
        violation(
          input,
          'spoke-and-hub-spoke-starts-and-ends-at-hub',
          `spoke "${region.id}" (${quoteList([...region.nodes])}) never returns to the hub: no edge arrives at node "${hub}" from it`,
          { region: region.id, node: hub },
        ),
      );
    }
  }

  return violations;
}

/**
 * The loop-and-grow clause, as two rules:
 *
 * - `loop-and-grow-cycle-returns-to-hub` — the hub is on a cycle, so going
 *   round is possible at all.
 * - `loop-and-grow-guard-reads-loop-state` — at least one guard reads a facet
 *   in {@link LOOP_CARRIED_FACETS}. Without that the loop never grows, and an
 *   ungrowing loop is just a corridor the player walks twice.
 */
export function checkLoopAndGrow(input: ConformanceInput): Violation[] {
  const { structure } = input;
  const violations: Violation[] = [];
  const hub = structure.hub;

  if (!hub) {
    violations.push(
      violation(
        input,
        'loop-and-grow-cycle-returns-to-hub',
        'no hub is declared; a loop-and-grow structure must name the node its cycle returns to',
      ),
    );
  } else if (!nodeById(structure, hub)) {
    violations.push(
      violation(
        input,
        'loop-and-grow-cycle-returns-to-hub',
        `the declared hub "${hub}" is not a node of this structure`,
        { node: hub },
      ),
    );
  } else {
    const downstream = new Set(reachableFrom(structure, hub));
    const closes = edgesTo(structure, hub).some((e) => downstream.has(e.from));
    if (!closes) {
      violations.push(
        violation(
          input,
          'loop-and-grow-cycle-returns-to-hub',
          `no cycle returns to the hub: nothing reachable from node "${hub}" leads back to it`,
          { node: hub },
        ),
      );
    }
  }

  const carried = new Set<StateFacet>(LOOP_CARRIED_FACETS);
  const growing = structure.edges.filter((e) =>
    (e.guard?.reads ?? []).some((facet) => carried.has(facet)),
  );
  if (growing.length === 0) {
    violations.push(
      violation(
        input,
        'loop-and-grow-guard-reads-loop-state',
        `no guard reads state that earlier loops change (expected one of ${quoteList(
          [...LOOP_CARRIED_FACETS],
        )}), so the loop never grows`,
      ),
    );
  }

  return violations;
}

/**
 * The modules of a structure: its regions if it names any, otherwise every
 * node other than the entry.
 */
export function modulesOf(input: ConformanceInput): Module[] {
  const { structure, entry } = input;
  const regions = structure.regions ?? [];
  if (regions.length > 0) {
    return regions.map((r) => ({ id: r.id, nodes: r.nodes }));
  }
  return nodeIds(structure)
    .filter((id) => id !== entry)
    .map((id) => ({ id, nodes: [id] }));
}

/**
 * The floating-modules clause, as three rules:
 *
 * - `floating-modules-no-trunk` — no node other than the entry may be the
 *   only way to another module. Delete a candidate; if something that was
 *   reachable no longer is, that candidate is a trunk, and a trunk is what
 *   this pattern is defined by not having.
 * - `floating-modules-guarded-access` — every edge into a module from outside
 *   it carries a guard, because "encounters become available by state or
 *   chance" is the whole mechanism.
 * - `floating-modules-enough-modules` — at least `minModules` of them. The
 *   source's own warning is that too few collapses into a linear system, so
 *   the count is also reported on success; see {@link ConformanceReport}.
 */
export function checkFloatingModules(input: ConformanceInput): Violation[] {
  const { structure, entry, checks } = input;
  const violations: Violation[] = [];
  const modules = modulesOf(input);

  const minModules = checks.minModules ?? DEFAULT_MIN_MODULES;
  if (modules.length < minModules) {
    violations.push(
      violation(
        input,
        'floating-modules-enough-modules',
        `only ${plural(modules.length, 'module')} (${
          modules.length > 0 ? quoteList(modules.map((m) => m.id)) : 'none'
        }), under the stated minimum of ${minModules}; too few modules collapse the pattern into a linear system`,
      ),
    );
  }

  const memberOf = new Map<NodeId, string>();
  for (const module of modules) {
    for (const node of module.nodes) memberOf.set(node, module.id);
  }

  for (const edge of structure.edges) {
    const target = memberOf.get(edge.to);
    if (target === undefined) continue;
    if (memberOf.get(edge.from) === target) continue;
    if (edge.guard) continue;
    violations.push(
      violation(
        input,
        'floating-modules-guarded-access',
        `edge ${edgeName(edge)} enters module "${target}" without a guard; modules must open by state or chance, never by a plain corridor`,
        {
          node: edge.to,
          edge: { from: edge.from, to: edge.to },
          region: target,
        },
      ),
    );
  }

  const reachable = new Set(reachableFrom(structure, entry));
  for (const candidate of nodeIds(structure)) {
    if (candidate === entry || !reachable.has(candidate)) continue;
    const without = new Set(reachableWithout(structure, entry, [candidate]));
    // Stranding your own module-mates is a module's internal shape, not a
    // trunk: a trunk is a node *other* modules are reached through.
    const home = memberOf.get(candidate);
    const stranded = [...reachable].filter(
      (id) =>
        id !== candidate &&
        !without.has(id) &&
        (home === undefined || memberOf.get(id) !== home),
    );
    if (stranded.length > 0) {
      violations.push(
        violation(
          input,
          'floating-modules-no-trunk',
          `node "${candidate}" is a trunk: removing it strands ${quoteList(stranded)}, so those are reached through it rather than floating free`,
          { node: candidate },
        ),
      );
    }
  }

  return violations;
}

/**
 * The pattern-specific checks, by pattern. A pattern absent from this table
 * has no clause of its own in the design doc yet and is held only to the
 * `structure-` rules every pattern obeys — which is a real verdict, not a
 * skipped one.
 */
const PATTERN_CHECKS: Partial<
  Record<PatternKind, readonly ((input: ConformanceInput) => Violation[])[]>
> = {
  gauntlet: [checkGauntlet],
  'spoke-and-hub': [checkSpokeAndHub],
  'loop-and-grow': [checkLoopAndGrow],
  'floating-modules': [checkFloatingModules],
};

/**
 * Run every rule that applies to this structure: the two universal ones, plus
 * whichever clause its declared pattern signs it up for.
 */
export function checkStructure(input: ConformanceInput): ConformanceReport {
  const { structure } = input;
  const violations = [
    ...checkReachability(input),
    ...checkDeadEnds(input),
    ...(PATTERN_CHECKS[structure.pattern] ?? []).flatMap((check) =>
      check(input),
    ),
  ];

  const notes: string[] = [];
  let moduleCount: number | undefined;
  if (structure.pattern === 'floating-modules') {
    moduleCount = modulesOf(input).length;
    notes.push(
      `${structure.id} (floating-modules): ${plural(moduleCount, 'module')}`,
    );
  }

  return {
    structure: structure.id,
    pattern: structure.pattern,
    ok: violations.length === 0,
    violations,
    notes,
    ...(moduleCount === undefined ? {} : { moduleCount }),
  };
}

/** {@link checkStructure} against a registered spec. */
export function checkSpec(spec: StructureSpec): ConformanceReport {
  return checkStructure(inputForSpec(spec));
}

/**
 * The report as the paragraph a failing test or a commit hook should print:
 * the verdict line, then one line per note and one per violation.
 */
export function formatReport(report: ConformanceReport): string {
  const head = report.ok
    ? `${report.structure} (${report.pattern}): conforms`
    : `${report.structure} (${report.pattern}): ${plural(
        report.violations.length,
        'violation',
      )}`;
  return [
    head,
    ...report.notes.map((n) => `  note: ${n}`),
    ...report.violations.map((v) => `  - ${v.message}`),
  ].join('\n');
}
