import { describe, expect, it } from 'vitest';

import { steppingClock } from './clock.js';
import { NO_ACTIVITY, resolveCase } from './resolution.js';
import { constantRng } from './rng.js';
import { createGame, STARTING_UNITS, UNITS_PER_ISSUE } from './store.js';
import type { CaseResolution, PrecogCase } from './types.js';

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

/** rng that never names the player, so resolution tests stay about the cases. */
const QUIET_BUREAU = constantRng(0.999);

const newGame = () => createGame({ clock: AT(), rng: QUIET_BUREAU });

const statusOf = (changes: CaseResolution[], id: string): CaseResolution => {
  const found = changes.find((c) => c.caseId === id);
  expect(found).toBeDefined();
  if (!found) throw new Error(`Missing resolution for ${id}`);
  return found;
};

const stubCase = (over: Partial<PrecogCase>): PrecogCase => ({
  id: 'PC-0001',
  name: 'TEST',
  datetime: '01/01 00:00',
  place: 'PL. 00000-A',
  status: 'PENDING',
  issue: 1,
  version: 1,
  amendments: [],
  offence: { id: 'content.4417.offence' },
  majorityReport: [{ id: 'content.4417.report.1' }],
  precogReadings: [],
  truth: 'TRUE',
  isPlayer: false,
  ...over,
});

describe('resolveCase against a TRUE prediction', () => {
  it('occurs when nobody intervenes', () => {
    const r = resolveCase(stubCase({ truth: 'TRUE' }), NO_ACTIVITY);
    expect(r.to).toBe('OCCURRED');
    expect(r.reason).toEqual({ id: 'prose.resolution.reason.noIntervention' });
  });

  it('is prevented by an intervention whose name and code match', () => {
    const r = resolveCase(stubCase({ truth: 'TRUE' }), {
      ...NO_ACTIVITY,
      intervention: true,
      validIntervention: true,
    });
    expect(r.to).toBe('PREVENTED');
  });

  it('still occurs when the player only files a correction', () => {
    const r = resolveCase(stubCase({ truth: 'TRUE' }), {
      ...NO_ACTIVITY,
      corrected: true,
    });
    expect(r.to).toBe('OCCURRED');
    expect(r.reason).toEqual({
      id: 'prose.resolution.reason.correctionRejected',
    });
  });
});

describe('resolveCase against a FALSE prediction', () => {
  it('becomes fact when nobody contests it', () => {
    const r = resolveCase(stubCase({ truth: 'FALSE' }), NO_ACTIVITY);
    expect(r.to).toBe('OCCURRED');
    expect(r.reason).toEqual({ id: 'prose.resolution.reason.uncontested' });
  });

  it('is withdrawn by a published correction', () => {
    const r = resolveCase(stubCase({ truth: 'FALSE' }), {
      ...NO_ACTIVITY,
      corrected: true,
    });
    expect(r.to).toBe('PREVENTED');
    expect(r.reason).toEqual({
      id: 'prose.resolution.reason.correctionPublished',
    });
  });
});

describe('resolveCase against a SELF_CAUSED prediction', () => {
  it('stays harmless while the page goes unread', () => {
    const r = resolveCase(stubCase({ truth: 'SELF_CAUSED' }), NO_ACTIVITY);
    expect(r.to).toBe('PREVENTED');
    expect(r.reason).toEqual({ id: 'prose.resolution.reason.unread' });
  });

  it('comes true once the page is consulted', () => {
    const r = resolveCase(stubCase({ truth: 'SELF_CAUSED' }), {
      ...NO_ACTIVITY,
      reads: 1,
    });
    expect(r.to).toBe('OCCURRED');
    expect(r.reason).toEqual({ id: 'prose.resolution.reason.read' });
  });

  it('is defused by annulling the page even after a read', () => {
    const r = resolveCase(stubCase({ truth: 'SELF_CAUSED' }), {
      ...NO_ACTIVITY,
      reads: 3,
      annulled: true,
    });
    expect(r.to).toBe('PREVENTED');
  });
});

describe('resolveCase on a closed dossier', () => {
  it('leaves it alone', () => {
    const r = resolveCase(
      stubCase({ status: 'PREVENTED', truth: 'TRUE' }),
      NO_ACTIVITY,
    );
    expect(r.to).toBe('PREVENTED');
    expect(r.from).toBe('PREVENTED');
    expect(r.reason).toEqual({ id: 'prose.resolution.reason.closed' });
  });
});

describe('resolveIssue over the seeded bulletin', () => {
  it('resolves all three hidden truths in one pass', () => {
    const game = newGame();

    // PC-4417 is TRUE: stop it with a matching intervention.
    game.requestIntervention('PC-4417', 'MARCHAND, CLAUDE', 'PL. 75015-C');
    // PC-4418 is FALSE: contest it publicly.
    game.fileCorrection(
      'PC-4418',
      'DEUX LECTURES SUR TROIS DISENT LE CONTRAIRE.',
    );
    // PC-4419 is SELF_CAUSED: leave it alone and it never happens.

    const report = game.resolveIssue();

    expect(statusOf(report.changes, 'PC-4417').to).toBe('PREVENTED');
    expect(statusOf(report.changes, 'PC-4418').to).toBe('PREVENTED');
    expect(statusOf(report.changes, 'PC-4419').to).toBe('PREVENTED');

    const statuses = Object.fromEntries(
      game.cases.value.map((c) => [c.id, c.status]),
    );
    expect(statuses).toEqual({
      'PC-4417': 'PREVENTED',
      'PC-4418': 'PREVENTED',
      'PC-4419': 'PREVENTED',
    });
  });

  it('turns curiosity into the thing it predicted', () => {
    const game = newGame();

    game.readCase('PC-4419'); // SELF_CAUSED: reading is the cause

    const report = game.resolveIssue();

    expect(statusOf(report.changes, 'PC-4419')).toMatchObject({
      truth: 'SELF_CAUSED',
      from: 'PENDING',
      to: 'OCCURRED',
      reason: { id: 'prose.resolution.reason.read' },
    });
    // The two the player never touched resolve on their own terms.
    expect(statusOf(report.changes, 'PC-4417').to).toBe('OCCURRED'); // TRUE
    expect(statusOf(report.changes, 'PC-4418').to).toBe('OCCURRED'); // FALSE
  });
});

describe('issue advance', () => {
  it('bumps the issue, grants units, and opens the resolution page', () => {
    const game = newGame();
    game.readCase('PC-4417');
    const spent = STARTING_UNITS - game.units.value;

    const report = game.resolveIssue();

    expect(report.issue).toBe(1);
    expect(game.issue.value).toBe(2);
    expect(game.units.value).toBe(STARTING_UNITS - spent + UNITS_PER_ISSUE);
    expect(game.page.value).toEqual({ id: 'RESOLUTION' });
    expect(game.lastResolution.value).toBe(report);
    expect(game.selectedCaseId.value).toBeNull();
  });

  it('shows which statuses changed and keeps the log of the closed issue', () => {
    const game = newGame();
    game.readCase('PC-4419');

    const report = game.resolveIssue();
    const changed = report.changes.filter((c) => c.from !== c.to);

    expect(changed).toHaveLength(3);
    expect(changed.every((c) => c.from === 'PENDING')).toBe(true);

    // The access log is public history; closing an issue does not erase it.
    expect(game.accessLog.value).toHaveLength(1);
    expect(game.accessLog.value[0]?.issue).toBe(1);
    expect(game.currentLog.value).toHaveLength(0); // issue 2 is clean so far
  });

  it('does not re-resolve a dossier closed in an earlier issue', () => {
    const game = newGame();
    game.resolveIssue();
    const first = Object.fromEntries(
      game.cases.value.map((c) => [c.id, c.status]),
    );

    const second = game.resolveIssue();

    expect(second.changes.every((c) => c.from === c.to)).toBe(true);
    expect(
      Object.fromEntries(game.cases.value.map((c) => [c.id, c.status])),
    ).toEqual(first);
    expect(game.issue.value).toBe(3);
  });
});
