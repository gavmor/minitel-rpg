/**
 * What `capabilitiesForMode()` answered, frozen.
 *
 * This is the output of the hand-written table that used to live in
 * `src/game/navigation.ts`, dumped mode by mode at commit `e9fe55f` — the
 * last commit before `capabilitiesOf()` replaced it — and pasted here
 * verbatim. It is the parity anchor: `capabilities.test.ts` proves the
 * derivation answers exactly this for every mode, and `specs.test.ts` holds
 * the specs' node sets against it.
 *
 * Plain committed data on purpose. A generator would re-derive these numbers
 * from the thing under test, and a snapshot that regenerates itself proves
 * nothing; the point of this file is that it cannot change by accident.
 *
 * Test-only. Not re-exported from `index.ts`, so it never reaches a bundle.
 */
import type { Capabilities } from '../types.js';
import type { ModeKey } from './registry.js';

export const CAPABILITIES_BEFORE_DERIVATION: Record<ModeKey, Capabilities> = {
  INBOX_CHECK: {
    bulletin: false,
    log: false,
    mailbox: true,
    kiosque: false,
    guide: true,
    guideFree: true,
    intervention: false,
    correction: false,
    annulation: true,
    riskActive: false,
  },
  'BRIEFING:1': {
    bulletin: true,
    log: false,
    mailbox: false,
    kiosque: false,
    guide: true,
    guideFree: true,
    intervention: true,
    correction: false,
    annulation: false,
    riskActive: false,
  },
  'BRIEFING:2': {
    bulletin: true,
    log: false,
    mailbox: false,
    kiosque: false,
    guide: true,
    guideFree: true,
    intervention: true,
    correction: true,
    annulation: false,
    riskActive: false,
  },
  'BRIEFING:3': {
    bulletin: true,
    log: true,
    mailbox: false,
    kiosque: false,
    guide: true,
    guideFree: true,
    intervention: true,
    correction: true,
    annulation: true,
    riskActive: false,
  },
  LIVE: {
    bulletin: true,
    log: true,
    mailbox: true,
    kiosque: true,
    guide: true,
    guideFree: false,
    intervention: true,
    correction: true,
    annulation: true,
    riskActive: true,
  },
};
