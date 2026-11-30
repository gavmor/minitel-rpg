import { describe, expect, it } from 'vitest';
import {
  resolveDialCode,
  SERVICE_BY_ID,
  SERVICES,
  serviceByPageId,
} from './services.js';

describe('Teletel service registry', () => {
  it('resolves prefixed codes, short mnemonics, and aliases', () => {
    expect(resolveDialCode('3615 PRECOG')?.id).toBe('PRECOG');
    expect(resolveDialCode('  precog ')?.id).toBe('PRECOG');
    expect(resolveDialCode('3611')?.id).toBe('ANNU');
    expect(resolveDialCode('3611 ANNU')?.id).toBe('ANNU');
    expect(resolveDialCode('3615 FLEURS')?.id).toBe('FLEURS');
    expect(resolveDialCode('taxi')?.id).toBe('TAXI');
    expect(resolveDialCode('3615 stage')?.id).toBe('STAGE');
    expect(resolveDialCode('')).toBeUndefined();
    expect(resolveDialCode('3615 INCONNU')).toBeUndefined();
  });

  it('maps dedicated SERVICE_* page IDs back to their ServiceSpec', () => {
    expect(serviceByPageId('SERVICE_ANNU')?.id).toBe('ANNU');
    expect(serviceByPageId('SERVICE_TAXI')?.id).toBe('TAXI');
    expect(serviceByPageId('SERVICE_FLEURS')?.id).toBe('FLEURS');
    expect(serviceByPageId('SERVICE_STAGE')?.id).toBe('STAGE');
    expect(serviceByPageId('SOMMAIRE')).toBeUndefined();
    expect(serviceByPageId('BULLETIN')).toBeUndefined();
  });

  it('keeps SERVICE_BY_ID in sync with SERVICES', () => {
    for (const spec of SERVICES) {
      expect(SERVICE_BY_ID[spec.id]).toBe(spec);
    }
  });
});
