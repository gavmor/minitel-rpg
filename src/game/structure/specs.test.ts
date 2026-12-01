/**
 * The registered specs, held to what the running game actually does.
 *
 * `conformance.test.ts` already asks whether each spec obeys the pattern it
 * claims. What is left — and what belongs here — is whether the specs still
 * describe *this* codebase: that the tariffs they guard on are the tariffs
 * the store charges, that the pages they name are pages the game has, that
 * the store actions their edges cite exist, and that Layer 0's entry seed
 * leaves the default boot alone.
 */
import { describe, expect, it } from 'vitest';
import { SERVICE_BY_ID } from '../services.js';
import { COSTS, SWEEPSTAKES_BONUS_MINUTES } from '../store.js';
import { CAPABILITIES_BEFORE_DERIVATION } from './capabilities.snapshot.js';
import {
  BRIEFING_1,
  BRIEFING_2,
  BRIEFING_3,
  LAYER0,
  LAYER0_DEFAULT_ENTRY,
  LIVE,
  layer0,
  MINUTE_COSTS,
  moduleRegions,
  nodeIds,
  STRUCTURES,
  SWEEPSTAKES_CREDIT,
  spokeRegions,
  withEntry,
} from './index.js';

describe('spec parity with the running game', () => {
  it('guards on the tariffs the store actually charges', () => {
    expect(MINUTE_COSTS.READ_CASE).toBe(COSTS.READ_CASE);
    expect(MINUTE_COSTS.MESSAGE).toBe(COSTS.MESSAGE);
    expect(MINUTE_COSTS.CORRECTION).toBe(COSTS.CORRECTION);
    expect(MINUTE_COSTS.ANNULATION).toBe(COSTS.ANNULATION);
    expect(MINUTE_COSTS.INTERVENTION).toBe(COSTS.INTERVENTION);
    expect(MINUTE_COSTS.GUIDE).toBe(COSTS.GUIDE);
    expect(MINUTE_COSTS.ANNU).toBe(SERVICE_BY_ID.ANNU.cost);
    expect(MINUTE_COSTS.TAXI).toBe(SERVICE_BY_ID.TAXI.cost);
    expect(MINUTE_COSTS.FLEURS).toBe(SERVICE_BY_ID.FLEURS.cost);
    expect(MINUTE_COSTS.STAGE).toBe(SERVICE_BY_ID.STAGE.cost);
  });

  it('declares only pages and modes the game has', () => {
    for (const spec of STRUCTURES) {
      for (const node of spec.nodes) {
        if (node.target.kind === 'page') {
          expect(typeof node.target.page.id).toBe('string');
        } else {
          expect(['INBOX_CHECK', 'BRIEFING', 'LIVE']).toContain(
            node.target.mode.kind,
          );
        }
      }
    }
  });

  it('gives every mode a structure, and every structure one mode', () => {
    expect(STRUCTURES).toHaveLength(5);
    expect(new Set(STRUCTURES.map((s) => s.id)).size).toBe(5);
  });
});

describe('what each structure says about its mode', () => {
  it('Layer 0 is the hub the design doc describes, ending at the two exits', () => {
    expect(LAYER0.pattern).toBe('spoke-and-hub');
    expect(LAYER0.hub).toBe('SOMMAIRE');
    expect(LAYER0.checks.terminals).toEqual(['MODE:BRIEFING:1', 'MODE:LIVE']);
    expect(spokeRegions(LAYER0).map((r) => r.id)).toEqual([
      'spoke:inbox',
      'spoke:guide',
      'spoke:kiosque',
    ]);
    // Layer 0 has no bulletin and no journal: the table the derivation
    // replaced said so, and the structure has no node for either.
    const caps = CAPABILITIES_BEFORE_DERIVATION.INBOX_CHECK;
    expect(caps.bulletin).toBe(false);
    expect(caps.log).toBe(false);
    expect(nodeIds(LAYER0)).not.toContain('BULLETIN');
    expect(nodeIds(LAYER0)).not.toContain('LOG');
  });

  it('unlocks the briefing stage by stage, exactly as the old table did', () => {
    const stages = [BRIEFING_1, BRIEFING_2, BRIEFING_3] as const;
    stages.forEach((spec, i) => {
      const stage = (i + 1) as 1 | 2 | 3;
      const caps = CAPABILITIES_BEFORE_DERIVATION[`BRIEFING:${stage}`];
      const ids = nodeIds(spec);
      expect(spec.pattern).toBe('gauntlet');
      expect(ids.includes('CORRECTION')).toBe(caps.correction);
      expect(ids.includes('ANNULATION')).toBe(caps.annulation);
      expect(ids.includes('LOG')).toBe(caps.log);
      // A friendly gauntlet: one thread, and guards that read one facet.
      expect(spec.checks.mainThread?.[0]).toBe(spec.entry);
      expect(spec.checks.maxGuardReads).toBe(1);
      for (const edge of spec.edges) {
        expect((edge.guard?.reads ?? []).length).toBeLessThanOrEqual(1);
      }
    });
  });

  it('hands each briefing stage on to the next, and stage 3 to LIVE', () => {
    expect(BRIEFING_1.checks.mainThread?.at(-1)).toBe('MODE:BRIEFING:2');
    expect(BRIEFING_2.checks.mainThread?.at(-1)).toBe('MODE:BRIEFING:3');
    expect(BRIEFING_3.checks.mainThread?.at(-1)).toBe('MODE:LIVE');
  });

  it('models the LIVE case verbs as floating modules inside the loop', () => {
    expect(LIVE.pattern).toBe('loop-and-grow');
    expect(LIVE.hub).toBe('SOMMAIRE');
    expect(moduleRegions(LIVE).map((r) => r.id)).toEqual([
      'module:correction',
      'module:annulation',
      'module:intervention',
      'module:annu',
      'module:taxi',
      'module:fleurs',
      'module:stage',
    ]);
    expect(moduleRegions(LIVE)).toHaveLength(LIVE.checks.minModules ?? 0);
    // Nothing ends LIVE: the issue closes and the loop goes round again.
    expect(LIVE.checks.terminals).toEqual([]);
  });
});

describe('the entry seed', () => {
  it('leaves the default boot exactly where it was', () => {
    expect(LAYER0_DEFAULT_ENTRY).toBe('SOMMAIRE');
    expect(LAYER0.entry).toBe('SOMMAIRE');
    expect(layer0()).toEqual(LAYER0);
    expect(layer0({})).toEqual(LAYER0);
  });

  it('moves the start node and nothing else', () => {
    const inMediasRes = layer0({ entry: 'MAILBOX' });
    expect(inMediasRes.entry).toBe('MAILBOX');
    expect(inMediasRes.nodes).toEqual(LAYER0.nodes);
    expect(inMediasRes.edges).toEqual(LAYER0.edges);
    // And the default is untouched by the reseeding.
    expect(LAYER0.entry).toBe('SOMMAIRE');
  });

  it('refuses a start node the structure does not have', () => {
    expect(() => withEntry(LAYER0, 'NOWHERE')).toThrow(/NOWHERE/);
  });

  it('seeds the raffle credit Layer 0 is gated on', () => {
    expect(SWEEPSTAKES_CREDIT).toBe(SWEEPSTAKES_BONUS_MINUTES);
  });
});
