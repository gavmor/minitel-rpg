import { describe, expect, it } from 'vitest';
import {
  floatingModulesTooFew,
  floatingModulesWithTrunk,
  floatingModulesWithUnguardedEntry,
  gauntletNotStartingAtEntry,
  gauntletWithBrokenMainThread,
  gauntletWithLongBranch,
  gauntletWithOrphanedBranch,
  gauntletWithoutMainThread,
  gauntletWithStatefulGuard,
  hubWithoutHubNode,
  hubWithoutSpokes,
  loopThatNeverGrows,
  loopThatNeverReturns,
  loopWithoutHub,
  questWithDeadEnd,
  questWithDeclaredOrphan,
  questWithMissingEntry,
  questWithOrphanNode,
  spokeNotReturningToHub,
  spokeNotStartingAtHub,
  validFloatingModules,
  validGauntlet,
  validLoopAndGrow,
  validQuest,
  validSpokeAndHub,
} from './fixtures.js';
import {
  CONFORMANCE_RULES,
  type ConformanceInput,
  type ConformanceRule,
  checkDeadEnds,
  checkFloatingModules,
  checkGauntlet,
  checkLoopAndGrow,
  checkReachability,
  checkSpec,
  checkSpokeAndHub,
  checkStructure,
  formatReport,
  inputForSpec,
  modulesOf,
  STRUCTURES,
  type StructureSpec,
  type Violation,
} from './index.js';

/**
 * Assert the input fails exactly `rule`, and hand back the messages so the
 * caller can say what the sentence has to contain. Asserting on the message
 * rather than on a boolean is the whole point of the exercise: a check that
 * fails without telling you which node is a check you will learn to ignore.
 */
function failures(input: ConformanceInput, rule: ConformanceRule): string[] {
  const report = checkStructure(input);
  expect(report.ok, `expected ${report.structure} to violate ${rule}`).toBe(
    false,
  );
  const matching = report.violations.filter((v) => v.rule === rule);
  expect(
    matching.length,
    `no ${rule} violation in:\n${formatReport(report)}`,
  ).toBeGreaterThan(0);
  return matching.map((v) => v.message);
}

/** The one message of the one violation of `rule`. */
function onlyFailure(input: ConformanceInput, rule: ConformanceRule): string {
  const messages = failures(input, rule);
  expect(messages).toHaveLength(1);
  return messages[0] as string;
}

function expectConforms(input: ConformanceInput): void {
  const report = checkStructure(input);
  expect(formatReport(report)).toBe(
    `${report.structure} (${report.pattern}): conforms${report.notes
      .map((n) => `\n  note: ${n}`)
      .join('')}`,
  );
  expect(report.violations).toEqual([]);
  expect(report.ok).toBe(true);
}

describe('conformance: structures that conform', () => {
  it('passes a small valid gauntlet', () => {
    expectConforms(validGauntlet);
  });

  it('passes a small valid spoke-and-hub', () => {
    expectConforms(validSpokeAndHub);
  });

  it('passes a small valid loop-and-grow', () => {
    expectConforms(validLoopAndGrow);
  });

  it('passes a small valid set of floating modules', () => {
    expectConforms(validFloatingModules);
  });

  it('passes a pattern with no clause of its own on the universal rules', () => {
    expectConforms(validQuest);
  });
});

describe('conformance: every node reachable (all patterns)', () => {
  it('names the orphan node and the entry it is not reachable from', () => {
    const message = onlyFailure(
      questWithOrphanNode,
      'structure-every-node-reachable',
    );
    expect(message).toContain('fixture-quest-orphan');
    expect(message).toContain('structure-every-node-reachable');
    expect(message).toContain('node "FLEURS"');
    expect(message).toContain('not reachable from the entry node "SOMMAIRE"');
  });

  it('accepts an orphan the structure declares unreachable by design', () => {
    expectConforms(questWithDeclaredOrphan);
  });

  it('refuses an entry node the structure does not have', () => {
    const message = onlyFailure(
      questWithMissingEntry,
      'structure-every-node-reachable',
    );
    expect(message).toContain('entry node "NOWHERE" is not a node');
  });

  it('reports reachability on its own, without the rest of the suite', () => {
    expect(checkReachability(validQuest)).toEqual([]);
    expect(checkReachability(questWithOrphanNode)).toHaveLength(1);
  });
});

describe('conformance: no dead ends outside declared terminals', () => {
  it('names the sink node and quotes the declared terminals', () => {
    const message = onlyFailure(
      questWithDeadEnd,
      'structure-no-undeclared-dead-end',
    );
    expect(message).toContain('fixture-quest-dead-end');
    expect(message).toContain('node "SWEEPSTAKES"');
    expect(message).toContain('no outgoing edge');
    expect(message).toContain('declared: none');
  });

  it('is quiet when the same sink is declared a terminal', () => {
    expect(checkDeadEnds(validQuest)).toEqual([]);
  });
});

describe('conformance: gauntlet', () => {
  it('asks for a main thread when none is declared', () => {
    const message = onlyFailure(
      gauntletWithoutMainThread,
      'gauntlet-one-main-thread',
    );
    expect(message).toContain('no main thread is declared');
    expect(message).toContain('checks.mainThread');
  });

  it('names the pair of nodes the thread jumps between', () => {
    const messages = failures(
      gauntletWithBrokenMainThread,
      'gauntlet-one-main-thread',
    );
    expect(messages.join('\n')).toContain(
      'the main thread is not a path: no edge joins node "STAGE_1" to node "STAGE_3"',
    );
  });

  it('names the mismatch when the thread does not start at the entry', () => {
    const messages = failures(
      gauntletNotStartingAtEntry,
      'gauntlet-one-main-thread',
    );
    expect(messages.join('\n')).toContain(
      'the main thread starts at node "STAGE_2" but the structure enters at node "STAGE_1"',
    );
  });

  it('measures a branch that takes too long to rejoin', () => {
    const message = onlyFailure(
      gauntletWithLongBranch,
      'gauntlet-branch-distance',
    );
    expect(message).toContain('fixture-gauntlet-long-branch');
    expect(message).toContain('branch node "DETOUR_1"');
    expect(message).toContain('takes 3 edges');
    expect(message).toContain('over the stated maximum of 2');
  });

  it('catches a branch that neither rejoins nor terminates', () => {
    const messages = failures(
      gauntletWithOrphanedBranch,
      'gauntlet-branch-distance',
    );
    expect(messages).toHaveLength(2);
    expect(messages.join('\n')).toContain(
      'branch node "LIMBO_A" never rejoins the main thread and never reaches a declared terminal',
    );
    expect(messages.join('\n')).toContain('branch node "LIMBO_B"');
  });

  it('names the state-heavy guard, its edge and the facets it reads', () => {
    const message = onlyFailure(
      gauntletWithStatefulGuard,
      'gauntlet-guards-read-little-state',
    );
    expect(message).toContain('edge STAGE_2 -> STAGE_3');
    expect(message).toContain('guarded on 3 state facets');
    expect(message).toContain('"units", "risk", "corrections"');
    expect(message).toContain('over the stated maximum of 1');
  });

  it('runs on its own against a conforming gauntlet', () => {
    expect(checkGauntlet(validGauntlet)).toEqual([]);
  });
});

describe('conformance: spoke-and-hub', () => {
  it('asks which node the hub is', () => {
    const message = onlyFailure(
      hubWithoutHubNode,
      'spoke-and-hub-hub-declared',
    );
    expect(message).toContain('fixture-hub-undeclared');
    expect(message).toContain('no hub is declared');
  });

  it('asks for spokes when the hub has none', () => {
    const message = onlyFailure(
      hubWithoutSpokes,
      'spoke-and-hub-spokes-declared',
    );
    expect(message).toContain('hub "SOMMAIRE" has no spokes');
    expect(message).toContain('as regions');
  });

  it('names a spoke you can enter only sideways', () => {
    const message = onlyFailure(
      spokeNotStartingAtHub,
      'spoke-and-hub-spoke-starts-and-ends-at-hub',
    );
    expect(message).toContain('spoke "log-spoke" ("LOG")');
    expect(message).toContain('does not start at the hub');
    expect(message).toContain('no edge leaves node "SOMMAIRE"');
  });

  it('names a spoke that never comes home', () => {
    const message = onlyFailure(
      spokeNotReturningToHub,
      'spoke-and-hub-spoke-starts-and-ends-at-hub',
    );
    expect(message).toContain('spoke "kiosque-spoke" ("KIOSQUE")');
    expect(message).toContain('never returns to the hub');
    expect(message).toContain('no edge arrives at node "SOMMAIRE"');
  });

  it('runs on its own against a conforming hub', () => {
    expect(checkSpokeAndHub(validSpokeAndHub)).toEqual([]);
  });
});

describe('conformance: loop-and-grow', () => {
  it('asks which node the loop closes on', () => {
    const message = onlyFailure(
      loopWithoutHub,
      'loop-and-grow-cycle-returns-to-hub',
    );
    expect(message).toContain('fixture-loop-no-hub');
    expect(message).toContain('no hub is declared');
  });

  it('names the hub nothing leads back to', () => {
    const message = onlyFailure(
      loopThatNeverReturns,
      'loop-and-grow-cycle-returns-to-hub',
    );
    expect(message).toContain('no cycle returns to the hub');
    expect(message).toContain('nothing reachable from node "SOMMAIRE"');
  });

  it('refuses a loop whose guards never read what earlier loops changed', () => {
    const message = onlyFailure(
      loopThatNeverGrows,
      'loop-and-grow-guard-reads-loop-state',
    );
    expect(message).toContain('fixture-loop-flat');
    expect(message).toContain('no guard reads state that earlier loops change');
    expect(message).toContain('"corrections"');
    expect(message).toContain('the loop never grows');
  });

  it('runs on its own against a conforming loop', () => {
    expect(checkLoopAndGrow(validLoopAndGrow)).toEqual([]);
  });
});

describe('conformance: floating modules', () => {
  it('reports the module count even when the structure conforms', () => {
    const report = checkStructure(validFloatingModules);
    expect(report.ok).toBe(true);
    expect(report.moduleCount).toBe(3);
    expect(report.notes).toEqual([
      'fixture-modules (floating-modules): 3 modules',
    ]);
    expect(formatReport(report)).toContain('note: fixture-modules');
    expect(formatReport(report)).toContain('3 modules');
  });

  it('counts a region as a module, and a bare node when there are none', () => {
    expect(modulesOf(validFloatingModules).map((m) => m.id)).toEqual([
      'case-a',
      'case-b',
      'case-c',
    ]);
    expect(modulesOf(validQuest).map((m) => m.id)).toEqual([
      'ANNU',
      'TAXI',
      'SWEEPSTAKES',
    ]);
  });

  it('names the trunk and what removing it strands', () => {
    const messages = failures(
      floatingModulesWithTrunk,
      'floating-modules-no-trunk',
    );
    expect(messages[0]).toContain('fixture-modules-trunk');
    expect(messages[0]).toContain('node "CASE_A" is a trunk');
    expect(messages[0]).toContain('strands "CASE_B", "CASE_C"');
    expect(messages.join('\n')).toContain('node "CASE_B" is a trunk');
  });

  it('names the unguarded corridor into a module', () => {
    const message = onlyFailure(
      floatingModulesWithUnguardedEntry,
      'floating-modules-guarded-access',
    );
    expect(message).toContain('edge KIOSQUE -> CASE_B');
    expect(message).toContain('enters module "case-b" without a guard');
  });

  it('refuses too few modules and says how few, quoting the minimum', () => {
    const message = onlyFailure(
      floatingModulesTooFew,
      'floating-modules-enough-modules',
    );
    expect(message).toContain('only 2 modules');
    expect(message).toContain('"case-a", "case-b"');
    expect(message).toContain('under the stated minimum of 3');
    expect(message).toContain('collapse the pattern into a linear system');
    expect(checkStructure(floatingModulesTooFew).moduleCount).toBe(2);
  });

  it('runs on its own against conforming modules', () => {
    expect(checkFloatingModules(validFloatingModules)).toEqual([]);
  });
});

describe('conformance: the report', () => {
  it('lists every violation under one verdict line', () => {
    const report = checkStructure(gauntletWithOrphanedBranch);
    const lines = formatReport(report).split('\n');
    expect(lines[0]).toBe(
      'fixture-gauntlet-orphan-branch (gauntlet): 2 violations',
    );
    expect(report.violations).toHaveLength(2);
    expect(lines.slice(1).every((l) => l.startsWith('  - '))).toBe(true);
    expect(lines).toHaveLength(report.violations.length + 1);
  });

  it('carries machine-readable context beside the sentence', () => {
    const report = checkStructure(gauntletWithStatefulGuard);
    const violation = report.violations.find(
      (v) => v.rule === 'gauntlet-guards-read-little-state',
    ) as Violation;
    expect(violation.structure).toBe('fixture-gauntlet-stateful-guard');
    expect(violation.pattern).toBe('gauntlet');
    expect(violation.node).toBe('STAGE_2');
    expect(violation.edge).toEqual({ from: 'STAGE_2', to: 'STAGE_3' });
  });

  it('names every rule exactly once', () => {
    expect(new Set(CONFORMANCE_RULES).size).toBe(CONFORMANCE_RULES.length);
  });

  it('has a fixture breaking every rule it declares', () => {
    const broken = new Set(
      [
        questWithOrphanNode,
        questWithDeadEnd,
        gauntletWithoutMainThread,
        gauntletWithLongBranch,
        gauntletWithStatefulGuard,
        hubWithoutHubNode,
        hubWithoutSpokes,
        spokeNotStartingAtHub,
        loopWithoutHub,
        loopThatNeverGrows,
        floatingModulesWithTrunk,
        floatingModulesWithUnguardedEntry,
        floatingModulesTooFew,
      ].flatMap((input) => checkStructure(input).violations.map((v) => v.rule)),
    );
    expect([...broken].sort()).toEqual([...CONFORMANCE_RULES].sort());
  });
});

describe('conformance: against the five registered specs', () => {
  it('takes a StructureSpec through inputForSpec, entry and checks included', () => {
    const spec: StructureSpec = {
      ...validSpokeAndHub.structure,
      id: 'fixture-hub-spec',
      mode: { kind: 'LIVE' },
      entry: validSpokeAndHub.entry,
      checks: validSpokeAndHub.checks,
    };
    expect(inputForSpec(spec)).toEqual({
      structure: spec,
      entry: 'SOMMAIRE',
      checks: spec.checks,
    });
    expect(checkSpec(spec).ok).toBe(true);
  });

  /**
   * The real specs, one test each, so a broken structure names itself
   * instead of hiding in a list. These are the modes the game actually runs:
   * Layer 0, the three briefing stages and LIVE. No exceptions are recorded
   * anywhere — every rule holds against every spec as written.
   */
  it.each(STRUCTURES.map((spec) => [spec.id, spec] as const))(
    '%s conforms to the pattern it claims',
    (_id, spec) => {
      const report = checkSpec(spec);
      expect(formatReport(report)).toContain('conforms');
      expect(report.violations).toEqual([]);
    },
  );

  it('holds every registered structure, and there are five of them', () => {
    const failing = STRUCTURES.map(checkSpec).filter((r) => !r.ok);
    expect(failing.map(formatReport).join('\n\n')).toBe('');
    expect(STRUCTURES).toHaveLength(5);
  });
});
