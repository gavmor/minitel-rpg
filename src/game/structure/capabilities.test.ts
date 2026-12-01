/**
 * Capabilities, derived — held to the table that used to be written by hand.
 *
 * The parity suite is the whole justification for deleting
 * `capabilitiesForMode()`: every mode must come out of `capabilitiesOf()`
 * byte-for-byte as it came out of the table, or the deletion changed the
 * game. `capabilities.snapshot.ts` is that table's frozen output.
 *
 * The second half makes each derivation rule falsifiable the way
 * `conformance.test.ts` does: take a real structure, break exactly the thing
 * the rule reads, and watch the capability flip. A rule nothing can break is
 * a rule that is not being tested.
 */
import { describe, expect, it } from 'vitest';
import { ALL_CAPABILITIES } from '../navigation.js';
import type { ServiceMode } from '../types.js';
import { capabilitiesOf, hasPage } from './capabilities.js';
import { CAPABILITIES_BEFORE_DERIVATION } from './capabilities.snapshot.js';
import { BRIEFING_1, BRIEFING_3, LAYER0, LIVE } from './index.js';
import {
  type ModeKey,
  modeKey,
  STRUCTURES,
  structureForMode,
} from './registry.js';
import type { Structure } from './types.js';

const MODES: readonly ServiceMode[] = [
  { kind: 'INBOX_CHECK' },
  { kind: 'BRIEFING', stage: 1 },
  { kind: 'BRIEFING', stage: 2 },
  { kind: 'BRIEFING', stage: 3 },
  { kind: 'LIVE' },
];

describe('parity with the deleted capabilitiesForMode table', () => {
  it.each(MODES.map((mode) => [modeKey(mode), mode] as const))(
    '%s derives exactly what the table answered',
    (key: ModeKey, mode: ServiceMode) => {
      expect(capabilitiesOf(structureForMode(mode))).toEqual(
        CAPABILITIES_BEFORE_DERIVATION[key],
      );
    },
  );

  it('covers every mode the table covered, and no more', () => {
    expect(STRUCTURES.map((s) => modeKey(s.mode))).toEqual(
      Object.keys(CAPABILITIES_BEFORE_DERIVATION),
    );
  });

  it('answers the full-service set for LIVE, which navigate() assumes', () => {
    expect(capabilitiesOf(LIVE)).toEqual(ALL_CAPABILITIES);
  });
});

/** The same structure with one node removed, to break exactly one rule. */
function without(structure: Structure, node: string): Structure {
  return {
    ...structure,
    nodes: structure.nodes.filter((n) => n.id !== node),
  };
}

describe('each rule reads something that can be wrong', () => {
  it('loses a page capability when the structure loses the page', () => {
    expect(capabilitiesOf(LIVE).kiosque).toBe(true);
    expect(capabilitiesOf(without(LIVE, 'KIOSQUE')).kiosque).toBe(false);

    expect(capabilitiesOf(BRIEFING_3).log).toBe(true);
    expect(capabilitiesOf(without(BRIEFING_3, 'LOG')).log).toBe(false);
  });

  it('matches the page a node targets, not the name it was given', () => {
    const renamed: Structure = {
      ...LIVE,
      nodes: LIVE.nodes.map((n) =>
        n.id === 'MAILBOX' ? { ...n, id: 'COURRIER' } : n,
      ),
    };
    expect(hasPage(renamed, 'MAILBOX')).toBe(true);
    expect(capabilitiesOf(renamed).mailbox).toBe(true);
  });

  it('charges for the guide as soon as one edge opening it declares a tariff', () => {
    expect(capabilitiesOf(BRIEFING_1).guideFree).toBe(true);
    const charged: Structure = {
      ...BRIEFING_1,
      edges: BRIEFING_1.edges.map((e) =>
        e.effect?.action === 'openGuide'
          ? { ...e, effect: { ...e.effect, cost: 1 } }
          : e,
      ),
    };
    expect(capabilitiesOf(charged).guideFree).toBe(false);
    expect(capabilitiesOf(charged).guide).toBe(true);
  });

  it('reads Layer 0 annulation off the flyer deletion, not off a form', () => {
    // Layer 0 has the capability and no ANNULATION page: there the key
    // deletes a junk-mail flyer. Take that effect away and it has nothing.
    expect(hasPage(LAYER0, 'ANNULATION')).toBe(false);
    expect(capabilitiesOf(LAYER0).annulation).toBe(true);

    const inert: Structure = {
      ...LAYER0,
      edges: LAYER0.edges.map((e) =>
        e.effect?.action === 'deleteInboxItem'
          ? { from: e.from, to: e.to, trigger: e.trigger }
          : e,
      ),
    };
    expect(capabilitiesOf(inert).annulation).toBe(false);
  });

  it('does not mistake a form cancelling itself for an annulment', () => {
    // Briefing 1 and 2 are full of ANNULATION edges — every form cancels
    // with that key — and neither mode may annul.
    for (const spec of [
      BRIEFING_1,
      structureForMode({ kind: 'BRIEFING', stage: 2 }),
    ]) {
      const cancels = spec.edges.filter(
        (e) => e.trigger.kind === 'key' && e.trigger.key === 'ANNULATION',
      );
      expect(cancels.length).toBeGreaterThan(0);
      expect(capabilitiesOf(spec).annulation).toBe(false);
    }
  });

  it('switches the Bureau off with the loop it watches', () => {
    expect(capabilitiesOf(LIVE).riskActive).toBe(true);
    expect(capabilitiesOf({ ...LIVE, pattern: 'gauntlet' }).riskActive).toBe(
      false,
    );
  });
});
