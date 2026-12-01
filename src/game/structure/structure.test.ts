import { describe, expect, it } from 'vitest';
import {
  ALWAYS,
  atMode,
  atPage,
  distanceFrom,
  edgesFrom,
  edgesTo,
  guard,
  modeKey,
  nodeById,
  nodeIds,
  onKey,
  PATTERN_KINDS,
  reachableFrom,
  reachableWithout,
  regionsOf,
  STRUCTURE_BY_MODE,
  STRUCTURES,
  type StructureSpec,
  sinkNodes,
  structureById,
  structureForMode,
  structuresByPattern,
} from './index.js';

/**
 * A hand-built spoke-and-hub: SOMMAIRE is the hub, BULLETIN -> CASE is one
 * spoke, MAILBOX is a second spoke gated on a capability, and RESOLUTION is a
 * declared terminal. Small enough to reason about by eye, which is the only
 * reason a fixture is worth having.
 */
const hub: StructureSpec = {
  id: 'fixture-hub',
  pattern: 'spoke-and-hub',
  mode: { kind: 'LIVE' },
  entry: 'SOMMAIRE',
  hub: 'SOMMAIRE',
  nodes: [
    { id: 'SOMMAIRE', target: atPage({ id: 'SOMMAIRE' }) },
    { id: 'BULLETIN', target: atPage({ id: 'BULLETIN' }) },
    { id: 'CASE', target: atPage({ id: 'CASE' }) },
    { id: 'MAILBOX', target: atPage({ id: 'MAILBOX' }) },
    { id: 'RESOLUTION', target: atPage({ id: 'RESOLUTION' }) },
  ],
  edges: [
    { from: 'SOMMAIRE', to: 'BULLETIN', trigger: onKey('SUITE') },
    { from: 'BULLETIN', to: 'CASE', trigger: onKey('ENVOI') },
    { from: 'CASE', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
    {
      from: 'SOMMAIRE',
      to: 'MAILBOX',
      trigger: onKey('SUITE'),
      guard: guard(['capabilities'], (s) => s.capabilities?.mailbox === true),
    },
    { from: 'MAILBOX', to: 'SOMMAIRE', trigger: onKey('SOMMAIRE') },
    {
      from: 'CASE',
      to: 'RESOLUTION',
      trigger: onKey('ENVOI'),
      guard: guard(['units'], (s) => (s.units ?? 0) <= 0),
      effect: { action: 'resolveIssue' },
    },
  ],
  regions: [
    { id: 'bulletin-spoke', nodes: ['BULLETIN', 'CASE'] },
    { id: 'mailbox-spoke', nodes: ['MAILBOX'] },
  ],
  checks: { terminals: ['RESOLUTION'], maxBranchDistance: 2 },
};

describe('structure graph helpers', () => {
  it('lists and looks up nodes', () => {
    expect(nodeIds(hub)).toEqual([
      'SOMMAIRE',
      'BULLETIN',
      'CASE',
      'MAILBOX',
      'RESOLUTION',
    ]);
    expect(nodeById(hub, 'CASE')?.target).toEqual({
      kind: 'page',
      page: { id: 'CASE' },
    });
    expect(nodeById(hub, 'NOWHERE')).toBeUndefined();
  });

  it('ignores guards when no state is supplied', () => {
    expect(edgesFrom(hub, 'SOMMAIRE').map((e) => e.to)).toEqual([
      'BULLETIN',
      'MAILBOX',
    ]);
    expect(edgesTo(hub, 'SOMMAIRE').map((e) => e.from)).toEqual([
      'CASE',
      'MAILBOX',
    ]);
  });

  it('filters edges by guard once state is supplied', () => {
    const locked = { capabilities: { mailbox: false }, units: 30 };
    const unlocked = { capabilities: { mailbox: true }, units: 30 };
    expect(edgesFrom(hub, 'SOMMAIRE', locked).map((e) => e.to)).toEqual([
      'BULLETIN',
    ]);
    expect(edgesFrom(hub, 'SOMMAIRE', unlocked).map((e) => e.to)).toEqual([
      'BULLETIN',
      'MAILBOX',
    ]);
    expect(edgesFrom(hub, 'CASE', unlocked).map((e) => e.to)).toEqual([
      'SOMMAIRE',
    ]);
    expect(
      edgesFrom(hub, 'CASE', { ...unlocked, units: 0 }).map((e) => e.to),
    ).toEqual(['SOMMAIRE', 'RESOLUTION']);
  });

  it('walks reachability breadth-first, start node included', () => {
    expect(reachableFrom(hub, 'SOMMAIRE')).toEqual([
      'SOMMAIRE',
      'BULLETIN',
      'MAILBOX',
      'CASE',
      'RESOLUTION',
    ]);
    expect(reachableFrom(hub, 'RESOLUTION')).toEqual(['RESOLUTION']);
  });

  it('narrows reachability to what the state actually opens', () => {
    const broke = { capabilities: { mailbox: false }, units: 0 };
    expect(reachableFrom(hub, 'SOMMAIRE', broke)).toEqual([
      'SOMMAIRE',
      'BULLETIN',
      'CASE',
      'RESOLUTION',
    ]);
  });

  it('measures shortest distance, for branch-length rules', () => {
    const d = distanceFrom(hub, 'SOMMAIRE');
    expect(d.get('SOMMAIRE')).toBe(0);
    expect(d.get('BULLETIN')).toBe(1);
    expect(d.get('CASE')).toBe(2);
    expect(d.get('RESOLUTION')).toBe(3);
    expect(d.has('NOWHERE')).toBe(false);
  });

  it('reports what survives deleting a node', () => {
    expect(reachableWithout(hub, 'SOMMAIRE', ['CASE'])).toEqual([
      'SOMMAIRE',
      'BULLETIN',
      'MAILBOX',
    ]);
    expect(reachableWithout(hub, 'SOMMAIRE', ['SOMMAIRE'])).toEqual([]);
    expect(reachableWithout(hub, 'SOMMAIRE', [])).toEqual(
      reachableFrom(hub, 'SOMMAIRE'),
    );
  });

  it('reports regions and sinks', () => {
    expect(regionsOf(hub, 'CASE')).toEqual(['bulletin-spoke']);
    expect(regionsOf(hub, 'SOMMAIRE')).toEqual([]);
    expect(sinkNodes(hub)).toEqual(['RESOLUTION']);
    expect(hub.checks.terminals).toEqual(['RESOLUTION']);
  });

  it('treats a guardless edge and ALWAYS the same way', () => {
    expect(ALWAYS.test({})).toBe(true);
    expect(ALWAYS.reads).toEqual([]);
    const g = guard(['units'], (s) => (s.units ?? 0) > 0);
    expect(g.reads).toEqual(['units']);
    expect(g.test({ units: 1 })).toBe(true);
    expect(g.test({})).toBe(false);
  });
});

describe('structure registry', () => {
  it('holds one spec per operating mode, in progression order', () => {
    expect(STRUCTURES.map((s) => s.id)).toEqual([
      'layer0-inbox-check',
      'briefing-1',
      'briefing-2',
      'briefing-3',
      'live',
    ]);
    expect(STRUCTURES.map((s) => modeKey(s.mode))).toEqual([
      'INBOX_CHECK',
      'BRIEFING:1',
      'BRIEFING:2',
      'BRIEFING:3',
      'LIVE',
    ]);
  });

  it('looks a structure up by id, by mode and by pattern', () => {
    expect(structureById('live')?.pattern).toBe('loop-and-grow');
    expect(structureById('fixture-hub')).toBeUndefined();
    // By mode the lookup is total: every mode the terminal can be in has a
    // structure, which is what lets the store derive from it unconditionally.
    expect(structureForMode({ kind: 'LIVE' }).id).toBe('live');
    expect(structureForMode({ kind: 'BRIEFING', stage: 2 }).id).toBe(
      'briefing-2',
    );
    expect(STRUCTURES).toEqual(Object.values(STRUCTURE_BY_MODE));
    expect(structuresByPattern('loop-and-grow').map((s) => s.id)).toEqual([
      'live',
    ]);
    expect(structuresByPattern('gauntlet').map((s) => s.id)).toEqual([
      'briefing-1',
      'briefing-2',
      'briefing-3',
    ]);
    expect(structuresByPattern('time-cave')).toEqual([]);
  });

  it('keys every operating mode, stage by stage', () => {
    expect(modeKey({ kind: 'INBOX_CHECK' })).toBe('INBOX_CHECK');
    expect(modeKey({ kind: 'BRIEFING', stage: 1 })).toBe('BRIEFING:1');
    expect(modeKey({ kind: 'BRIEFING', stage: 3 })).toBe('BRIEFING:3');
    expect(modeKey({ kind: 'LIVE' })).toBe('LIVE');
  });

  it('names every pattern of the design vocabulary exactly once', () => {
    expect(new Set(PATTERN_KINDS).size).toBe(PATTERN_KINDS.length);
    expect(PATTERN_KINDS).toContain('loop-and-grow');
    expect(PATTERN_KINDS).toContain('spoke-and-hub');
    expect(PATTERN_KINDS).toContain('floating-modules');
  });

  it('can target a mode as well as a page', () => {
    expect(atMode({ kind: 'BRIEFING', stage: 2 })).toEqual({
      kind: 'mode',
      mode: { kind: 'BRIEFING', stage: 2 },
    });
  });
});
