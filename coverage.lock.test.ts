import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  acquireRunLock,
  assertNoRunInProgress,
  heldRunLock,
  LOCK_FILE,
  LOCK_MAX_AGE_MS,
  lockPath,
  type RunLock,
  readRunLock,
  releaseRunLock,
} from './coverage.lock.ts';

// The rules in coverage.lock.ts decide whether a second `pnpm run
// e2e:coverage` in a directory starts or refuses, and getting them wrong is
// expensive in both directions: too lax and a run silently reports a
// percentage taken from someone else's half-deleted counters, too strict and
// a leftover file from a killed run blocks the directory for good. Neither
// answer is observable from the suite itself, so they are pinned here.
//
// `alive` and `now` are injected rather than mocked: the question "is the
// owner still running" has exactly two answers and a second real process
// would only make them slower to arrange.

const dirs: string[] = [];

function scratch(): string {
  const dir = mkdtempSync(join(tmpdir(), 'coverage-lock-'));
  dirs.push(dir);
  return dir;
}

const DEAD = { alive: () => false };
const ALIVE = { alive: () => true };

function lock(over: Partial<RunLock> = {}): RunLock {
  return { owner: 4242, startedAt: Date.now(), port: null, ...over };
}

afterEach(() => {
  for (const dir of dirs.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

describe('claiming a working directory for a measured run', () => {
  it('writes a lock an empty directory had nothing to say about', () => {
    const dir = scratch();
    acquireRunLock(dir, lock({ owner: 7, startedAt: 1000, port: '4293' }));

    expect(readRunLock(dir)).toEqual({
      owner: 7,
      startedAt: 1000,
      port: '4293',
    });
    expect(lockPath(dir)).toBe(join(dir, LOCK_FILE));
  });

  it('refuses when a live run already holds the directory', () => {
    const dir = scratch();
    acquireRunLock(dir, lock({ owner: 7, port: '4293' }), ALIVE);

    expect(() => acquireRunLock(dir, lock({ owner: 8 }), ALIVE)).toThrow(
      /already owns/,
    );
    // And leaves the holder's own record untouched.
    expect(readRunLock(dir)?.owner).toBe(7);
  });

  it('names the holder, its port and the lock file, so the refusal is actionable', () => {
    const dir = scratch();
    acquireRunLock(dir, lock({ owner: 7, startedAt: 0, port: '4293' }), ALIVE);

    let message = '';
    try {
      assertNoRunInProgress(dir, { ...ALIVE, now: 1000 });
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message).toContain('pid 7');
    expect(message).toContain('E2E_PORT=4293');
    expect(message).toContain(lockPath(dir));
    expect(message).toContain('1970-01-01T00:00:00.000Z');
  });

  it('says "the default port" when the run did not set one', () => {
    const dir = scratch();
    acquireRunLock(dir, lock({ port: null }), ALIVE);

    expect(() => assertNoRunInProgress(dir, ALIVE)).toThrow(/the default port/);
  });

  it('takes over a lock whose owner is gone, in silence', () => {
    const dir = scratch();
    acquireRunLock(dir, lock({ owner: 7 }), ALIVE);

    acquireRunLock(dir, lock({ owner: 8 }), DEAD);

    expect(readRunLock(dir)?.owner).toBe(8);
  });

  it('takes over a lock older than an hour, whatever its pid claims', () => {
    const dir = scratch();
    const now = Date.now();
    acquireRunLock(
      dir,
      lock({ owner: 7, startedAt: now - LOCK_MAX_AGE_MS - 1 }),
    );

    acquireRunLock(dir, lock({ owner: 8 }), { ...ALIVE, now });

    expect(readRunLock(dir)?.owner).toBe(8);
  });

  it('still holds at the age limit itself', () => {
    const dir = scratch();
    const now = Date.now();
    acquireRunLock(dir, lock({ owner: 7, startedAt: now - LOCK_MAX_AGE_MS }));

    expect(heldRunLock(dir, { ...ALIVE, now })?.owner).toBe(7);
  });
});

describe('reading a lock that is not one', () => {
  it('reports no run when the directory has no lock at all', () => {
    const dir = scratch();

    expect(readRunLock(dir)).toBeNull();
    expect(heldRunLock(dir, ALIVE)).toBeNull();
    expect(() => assertNoRunInProgress(dir, ALIVE)).not.toThrow();
  });

  it('reports no run on a file that is not JSON, rather than failing the run', () => {
    const dir = scratch();
    writeFileSync(lockPath(dir), 'half a wri');

    expect(readRunLock(dir)).toBeNull();
    expect(() => assertNoRunInProgress(dir, ALIVE)).not.toThrow();
  });

  it('reports no run on JSON that is missing the fields it is believed for', () => {
    const dir = scratch();
    writeFileSync(lockPath(dir), JSON.stringify({ port: '4293' }));

    expect(readRunLock(dir)).toBeNull();
  });

  it('overwrites an unreadable lock instead of stalling on it', () => {
    const dir = scratch();
    writeFileSync(lockPath(dir), 'half a wri');

    acquireRunLock(dir, lock({ owner: 8 }), ALIVE);

    expect(readRunLock(dir)?.owner).toBe(8);
  });
});

describe('dropping the lock at the end of the chain', () => {
  it('removes our own lock and says it did', () => {
    const dir = scratch();
    acquireRunLock(dir, lock({ owner: 7 }));

    expect(releaseRunLock(dir, 7)).toBe(true);
    expect(readRunLock(dir)).toBeNull();
  });

  it("leaves another run's lock alone", () => {
    const dir = scratch();
    acquireRunLock(dir, lock({ owner: 7 }));

    expect(releaseRunLock(dir, 8)).toBe(false);
    expect(readRunLock(dir)?.owner).toBe(7);
  });

  it('is a no-op when there is nothing to drop', () => {
    const dir = scratch();

    expect(releaseRunLock(dir, 7)).toBe(false);
  });

  it('writes the record as readable JSON, for whoever finds it after a crash', () => {
    const dir = scratch();
    acquireRunLock(dir, lock({ owner: 7, startedAt: 1000, port: '4293' }));

    expect(readFileSync(lockPath(dir), 'utf8')).toBe(
      `{\n  "owner": 7,\n  "startedAt": 1000,\n  "port": "4293"\n}\n`,
    );
  });
});
