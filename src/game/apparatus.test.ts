import { describe, expect, it } from 'vitest';
import {
  APPARATUS_RUNGS,
  INSTITUTIONS,
  isValidMediation,
} from './apparatus.js';
import { SERVICE_BY_ID, SERVICES } from './services.js';

describe('RFC-005 Apparatus & Institutions', () => {
  it('marks only the Bureau as keeping the public access log', () => {
    expect(INSTITUTIONS.BUREAU.keepsAccessLog).toBe(true);
    expect(INSTITUTIONS.DIRECTORY.keepsAccessLog).toBe(false);
    expect(INSTITUTIONS.TAXI_FIRM.keepsAccessLog).toBe(false);
    expect(INSTITUTIONS.FLORIST.keepsAccessLog).toBe(false);
    expect(INSTITUTIONS.TRAINING_CENTER.keepsAccessLog).toBe(false);
  });

  it('gives every dialled service a valid institution and mediation reach', () => {
    for (const spec of SERVICES) {
      expect(spec.institution).toBeDefined();
      expect(isValidMediation(spec.reach)).toBe(true);
    }
    // Non-Bureau world actions reach WORLD without touching the Bureau's access log
    expect(SERVICE_BY_ID.FLEURS.institution.keepsAccessLog).toBe(false);
    expect(SERVICE_BY_ID.FLEURS.reach.reaches).toBe('WORLD');
    expect(SERVICE_BY_ID.TAXI.reach.reaches).toBe('WORLD');
    expect(SERVICE_BY_ID.STAGE.reach.reaches).toBe('WORLD');
    // Directory reads institutional records without hitting Bureau log
    expect(SERVICE_BY_ID.ANNU.institution.keepsAccessLog).toBe(false);
    expect(SERVICE_BY_ID.ANNU.reach.reaches).toBe('INSTITUTION');
  });

  it('rejects effects that skip mediation rungs', () => {
    expect(APPARATUS_RUNGS.TERMINAL.depth).toBe(1);
    expect(
      isValidMediation({
        home: 'TERMINAL',
        via: INSTITUTIONS.BUREAU,
        reaches: 'WORLD',
      }),
    ).toBe(false);
  });
});
