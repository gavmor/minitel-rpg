import { describe, expect, it } from 'vitest';
import { initialModeFromLocation, modeOverride } from '../ui/mode.js';
import { COSTS, constantRng, createGame, STARTING_UNITS } from './index.js';

describe('OS operating modes (INBOX_CHECK -> BRIEFING -> LIVE)', () => {
  it('defaults to LIVE mode in createGame() so existing tests stay unaffected', () => {
    const g = createGame();
    expect(g.mode.value).toEqual({ kind: 'LIVE' });
    expect(g.modeNotice.value).toBeNull();
    expect(g.capabilities.value.bulletin).toBe(true);
    expect(g.capabilities.value.guideFree).toBe(false);
    expect(g.bulletin.value.map((c) => c.id)).toEqual([
      'PC-4417',
      'PC-4418',
      'PC-4419',
    ]);
  });

  it('Layer 0 (INBOX_CHECK): starts at 0 min, refuses connect until 5 free min raffle coupon is redeemed, allows optional ad cleanup, then connects to BRIEFING 1', () => {
    const g = createGame({ mode: { kind: 'INBOX_CHECK' } });
    expect(g.mode.value).toEqual({ kind: 'INBOX_CHECK' });
    expect(g.units.value).toBe(0);
    expect(g.capabilities.value.bulletin).toBe(false);
    expect(g.capabilities.value.mailbox).toBe(true);
    expect(g.inboxItems.value.map((x) => x.id)).toEqual(['JUNK-1', 'JUNK-2']);
    expect(g.sweepstakesEntered.value).toBe(false);

    // Trying to connect to 3615 PRECOG at 0 min is refused diegetically
    expect(g.connectPrecog()).toEqual({ ok: false, reason: 'UNITS', cost: 0 });
    expect(g.mode.value).toEqual({ kind: 'INBOX_CHECK' });

    // ENVOI from SOMMAIRE opens MAILBOX (since bulletin is locked in INBOX_CHECK)
    g.press('ENVOI');
    expect(g.page.value.id).toBe('MAILBOX');

    // Open 2-page JUNK-1, page forward/back, then clear with ANNULATION (optional tidying)
    g.goto({ id: 'INBOX_ITEM', inboxItemId: 'JUNK-1', index: 0 });
    g.press('SUITE');
    expect(g.page.value).toEqual({
      id: 'INBOX_ITEM',
      inboxItemId: 'JUNK-1',
      index: 1,
    });
    g.press('RETOUR');
    expect(g.page.value).toEqual({
      id: 'INBOX_ITEM',
      inboxItemId: 'JUNK-1',
      index: 0,
    });
    expect(g.press('ANNULATION')).toEqual({
      kind: 'commit',
      page: { id: 'INBOX_ITEM', inboxItemId: 'JUNK-1', index: 0 },
    });
    expect(g.deleteInboxItem('JUNK-1').ok).toBe(true);
    expect(g.inboxItems.value.map((x) => x.id)).toEqual(['JUNK-2']);
    expect(g.mode.value).toEqual({ kind: 'INBOX_CHECK' });

    // Empty sweepstakes entry is refused
    expect(g.enterSweepstakes('   ')).toEqual({
      ok: false,
      reason: 'EMPTY',
      cost: 0,
    });

    // Redeeming the 5 free min coupon updates subscriberName and credits +5 min
    const entry = g.enterSweepstakes(' Moreau ');
    expect(entry).toEqual({ ok: true, cost: 0, value: 'MOREAU' });
    expect(g.playerName).toBe('MOREAU');
    expect(g.subscriberName.value).toBe('MOREAU');
    expect(g.units.value).toBe(5);
    expect(g.mode.value).toEqual({ kind: 'INBOX_CHECK' });

    // Even without deleting JUNK-2, the player can now connect to 3615 PRECOG -> BRIEFING Stage 1
    expect(g.connectPrecog()).toEqual({ ok: true, cost: 0, value: undefined });
    expect(g.mode.value).toEqual({ kind: 'BRIEFING', stage: 1 });
    expect(g.units.value).toBe(STARTING_UNITS);
    expect(g.page.value).toEqual({ id: 'SOMMAIRE' });
    expect(g.bulletin.value.map((c) => c.id)).toEqual(['PC-4410']);
  });

  it('Layer 0 (INBOX_CHECK) dialer: refuses services at 0 min, opens advertised services at 5 min, and connects to BRIEFING 1 on 3615 PRECOG', () => {
    const g = createGame({ mode: { kind: 'INBOX_CHECK' } });
    expect(g.units.value).toBe(0);

    // At 0 min, dialing any paid service is refused with UNITS
    expect(g.dialService('3615 FLEURS')).toEqual({
      ok: false,
      reason: 'UNITS',
      cost: 0,
    });
    expect(g.dialService('3615 PRECOG')).toEqual({
      ok: false,
      reason: 'UNITS',
      cost: 0,
    });

    // Redeem the 5 free min coupon
    expect(g.enterSweepstakes('MOREAU')).toEqual({
      ok: true,
      cost: 0,
      value: 'MOREAU',
    });
    expect(g.units.value).toBe(5);

    // With 5 min credit, dialing 3615 FLEURS opens SERVICE_FLEURS (no false affordance)
    expect(g.dialService('3615 FLEURS')).toEqual({
      ok: true,
      cost: 0,
      value: 'SERVICE_FLEURS',
    });
    expect(g.page.value).toEqual({ id: 'SERVICE_FLEURS' });
    expect(g.mode.value).toEqual({ kind: 'INBOX_CHECK' });

    // SOMMAIRE returns to Home Terminal
    g.press('SOMMAIRE');
    expect(g.page.value).toEqual({ id: 'SOMMAIRE' });
    expect(g.mode.value).toEqual({ kind: 'INBOX_CHECK' });

    // Dialing 3615 PRECOG connects to BRIEFING Stage 1
    expect(g.dialService('3615 PRECOG')).toEqual({
      ok: true,
      cost: 0,
      value: 'SOMMAIRE',
    });
    expect(g.mode.value).toEqual({ kind: 'BRIEFING', stage: 1 });
    expect(g.page.value).toEqual({ id: 'SOMMAIRE' });
  });

  it('Layer 1 (BRIEFING 1->2->3): gates verbs, retries safely, and hands off cleanly to LIVE Issue 1 without forced naming', () => {
    const g = createGame({
      mode: { kind: 'BRIEFING', stage: 1 },
      playerName: 'MOREAU',
      rng: constantRng(0), // will trigger organic naming once LIVE
    });

    // Stage 1: GUIDE is free, LOG/CORRECTION/ANNULATION locked, risk paused
    expect(g.openGuide()).toEqual({ ok: true, cost: 0, value: undefined });
    expect(g.units.value).toBe(STARTING_UNITS);
    expect(g.risk.value).toBe(0);
    g.readCase('PC-4410');
    expect(g.press('CORRECTION')).toEqual({ kind: 'none' });
    expect(g.press('ANNULATION')).toEqual({ kind: 'none' });

    // Retry on fail
    const retry1 = g.resolveIssue();
    expect(retry1.briefing).toEqual({ stage: 1, outcome: 'RETRY' });
    expect(g.mode.value).toEqual({ kind: 'BRIEFING', stage: 1 });
    expect(g.units.value).toBe(STARTING_UNITS);
    g.press('ENVOI');
    expect(g.page.value.id).toBe('SOMMAIRE');

    // Pass Stage 1 -> Stage 2
    g.readCase('PC-4410');
    g.requestIntervention('PC-4410', 'BERNARD, LUC', 'PL. 75005-A');
    const pass1 = g.resolveIssue();
    expect(pass1.briefing).toEqual({ stage: 1, outcome: 'PASSED' });
    expect(g.mode.value).toEqual({ kind: 'BRIEFING', stage: 2 });

    // Stage 2: CORRECTION unlocked; pass -> Stage 3
    g.readCase('PC-4411');
    g.fileCorrection('PC-4411', 'Minority dissent');
    const pass2 = g.resolveIssue();
    expect(pass2.briefing).toEqual({ stage: 2, outcome: 'PASSED' });
    expect(g.mode.value).toEqual({ kind: 'BRIEFING', stage: 3 });

    // Stage 3: LOG pre-seeded with LAMBERT; leaving unread fails; ANNULATION hands off cleanly
    expect(g.currentLog.value).toHaveLength(1);
    expect(g.currentLog.value[0]?.actor).toBe('LAMBERT');
    const retry3 = g.resolveIssue();
    expect(retry3.briefing).toEqual({ stage: 3, outcome: 'RETRY' });
    expect(g.currentLog.value[0]?.actor).toBe('LAMBERT');

    g.readCase('PC-4412');
    g.annul('PC-4412');
    const handoff = g.resolveIssue();
    expect(handoff.briefing).toEqual({ stage: 3, outcome: 'HANDOFF' });
    expect(handoff.playerNamed).toBe(false);
    expect(g.mode.value).toEqual({ kind: 'LIVE' });
    expect(g.issue.value).toBe(1);
    expect(g.currentLog.value).toEqual([]);
    // Live Issue 1 sandbox: PC-4417..4419 only (no forced PC-4416)
    expect(g.bulletin.value.map((c) => c.id)).toEqual([
      'PC-4417',
      'PC-4418',
      'PC-4419',
    ]);

    // ENVOI from HANDOFF resolution opens Live Issue 1 BULLETIN
    g.press('ENVOI');
    expect(g.page.value.id).toBe('BULLETIN');

    // GUIDE now charges normal units in LIVE mode
    expect(g.openGuide()).toEqual({
      ok: true,
      cost: COSTS.GUIDE,
      value: undefined,
    });

    // Layer 2: Organic Call-to-Adventure in Issue 2 using player's entered name
    g.readCase('PC-4417');
    const liveClose = g.resolveIssue();
    expect(liveClose.playerNamed).toBe(true);
    expect(liveClose.newCases[0]?.name).toBe('MOREAU');
    expect(liveClose.newCases[0]?.isPlayer).toBe(true);
  });

  it('setMode({ kind: LIVE }) skips onboarding cleanly from any layer', () => {
    const g = createGame({ mode: { kind: 'INBOX_CHECK' } });
    g.setMode({ kind: 'LIVE' });
    expect(g.mode.value).toEqual({ kind: 'LIVE' });
    expect(g.inboxItems.value).toEqual([]);
    expect(g.bulletin.value.map((c) => c.id)).toEqual([
      'PC-4417',
      'PC-4418',
      'PC-4419',
    ]);
  });

  it('parses URL mode overrides cleanly', () => {
    expect(modeOverride('?mode=live')).toEqual({ kind: 'LIVE' });
    expect(modeOverride('?mode=briefing')).toEqual({
      kind: 'BRIEFING',
      stage: 1,
    });
    expect(modeOverride('?mode=inbox')).toEqual({ kind: 'INBOX_CHECK' });
    expect(modeOverride('?tutorial=off')).toEqual({ kind: 'LIVE' });
    expect(modeOverride('?tutorial=on')).toEqual({ kind: 'INBOX_CHECK' });
    expect(initialModeFromLocation('?mode=live')).toEqual({ kind: 'LIVE' });
  });
});

describe('3615 Kiosque userspace services (WorldAction hybrid)', () => {
  it('3611 ANNU looks up VERMEIL at PL. 75012-B with 0 Bureau access-log entries', () => {
    const g = createGame({ mode: { kind: 'LIVE' } });
    const baseRisk = g.risk.value;
    expect(g.dialService('3611 ANNU')).toEqual({
      ok: true,
      cost: 0,
      value: 'SERVICE_ANNU',
    });
    const res = g.lookupDirectory('vermeil');
    expect(res.ok).toBe(true);
    expect(res.ok && res.value[0]?.place).toBe('PL. 75012-B');
    expect(g.units.value).toBe(STARTING_UNITS - COSTS.ANNU);
    expect(g.accessLog.value).toEqual([]);
    expect(g.risk.value).toBe(baseRisk);
  });

  it('3615 FLEURS prevents PRIVATE TRUE crime (PC-4417) within ±30 min with 0% added Bureau risk', () => {
    const g = createGame({ mode: { kind: 'LIVE' }, rng: constantRng(0.999) });
    const baseRisk = g.risk.value;
    const res = g.submitWorldAction('FLEURS', '', 'PL. 75015-C', '12/03 19:35');
    expect(res.ok).toBe(true);
    expect(g.units.value).toBe(STARTING_UNITS - COSTS.FLEURS);
    expect(g.accessLog.value).toEqual([]);

    const report = g.resolveIssue();
    const marchand = report.changes.find((c) => c.caseId === 'PC-4417');
    expect(marchand?.to).toBe('PREVENTED');
    expect(marchand?.reason).toEqual({
      id: 'prose.resolution.reason.witnessed',
    });
    expect(report.risk).toBe(baseRisk);
  });

  it('3615 TAXI relocates a TRUE crime and 3615 STAGE creates an ALIBI for the player dossier', () => {
    const g = createGame({
      mode: { kind: 'LIVE' },
      playerName: 'MOREAU',
      rng: constantRng(0),
    });
    // Issue 1: use TAXI to relocate PC-4417, plus read PC-4418 to trigger player naming in Issue 2
    expect(g.submitWorldAction('TAXI', '', 'PL. 75015-C', '19:30').ok).toBe(
      true,
    );
    g.readCase('PC-4418');
    const r1 = g.resolveIssue();
    expect(r1.changes.find((c) => c.caseId === 'PC-4417')?.to).toBe(
      'PREVENTED',
    );
    expect(r1.changes.find((c) => c.caseId === 'PC-4417')?.reason).toEqual({
      id: 'prose.resolution.reason.relocated',
    });
    expect(r1.playerNamed).toBe(true);
    const playerCase = r1.newCases[0];
    expect(playerCase).toBeDefined();
    if (!playerCase) return;
    expect(playerCase.name).toBe('MOREAU');

    // Issue 2: read our own dossier, then establish an ALIBI via 3615 STAGE
    g.readCase(playerCase.id);
    expect(
      g.submitWorldAction('STAGE', 'MOREAU', '', playerCase.datetime).ok,
    ).toBe(true);
    const r2 = g.resolveIssue();
    const selfRes = r2.changes.find((c) => c.caseId === playerCase.id);
    expect(selfRes?.to).toBe('PREVENTED');
    expect(selfRes?.reason).toEqual({ id: 'prose.resolution.reason.alibi' });
  });
});
