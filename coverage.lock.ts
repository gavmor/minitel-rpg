/**
 * One measured run's claim on one working directory.
 *
 * ## The failure this exists to make visible
 *
 * `pnpm run e2e:coverage` writes four things into the directory it is run
 * from, and every one of them is a fixed path: `dist/` (the instrumented
 * build `vite preview` serves), `.nyc_output/` (the raw flushes), `coverage/`
 * (the merged report) and `.features-gen/`. Two measured runs in the same
 * directory therefore do not interleave — they overwrite. The sharpest case
 * is `.nyc_output/`: `globalSetup` empties it so a run can never inherit the
 * last one's counters, which is right for one run and destroys the other's
 * evidence when there are two. The run whose bucket was emptied mid-flight
 * still **exits 0** and still prints a correct exclusion register, because
 * the register is derived from the glob list and not from the coverage data,
 * so the only trace is a percentage that is lower than it should be and
 * entirely plausible. One such reading — 60.96 / 41.47 / 68.49 / 61.94 where
 * the truth was 66.27 / 48.25 / 72.35 / 66.91 — was taken, written up and
 * only caught because it fell *below* the pre-change baseline.
 *
 * A number that is wrong and says nothing is worse than no number. So a
 * second run in a directory that already has one refuses to start, loudly,
 * naming the run that holds it.
 *
 * ## Why a lock and not a per-run bucket name
 *
 * Giving each run its own `.nyc_output-<port>` would stop that one wipe and
 * leave `dist/` — the instrumented bundle under the live `vite preview` —
 * still shared, so a second run's `vite build` would swap the assets out from
 * under the first mid-suite, and an ordinary `pnpm run e2e` would swap in an
 * *uninstrumented* bundle and take the measurement to near zero. Renaming the
 * bucket would hide the loudest symptom of a directory that is shared
 * regardless. Concurrency belongs one level up: a checkout per run.
 *
 *   git worktree add ../minitel-rpg-b && cd ../minitel-rpg-b && pnpm install
 *   E2E_PORT=4293 pnpm run e2e:coverage
 *
 * ## The lifetime, and why it is not a Playwright teardown
 *
 * `e2e:coverage` is a chain — `playwright test && nyc report && coverage-
 * report.ts` — and `nyc report` reads `.nyc_output/` *after* the Playwright
 * process has exited. A lock released in `globalTeardown` would leave exactly
 * the merge window unguarded. So the lock is taken by `globalSetup` and
 * dropped by `scripts/coverage-report.ts`, the last link in the chain, and it
 * records the pid of the **shell running the chain** (`process.ppid`), which
 * is the one process alive for all of it.
 *
 * That window is not a detail; it is the only moment a second run can reach
 * `globalSetup` at all. Playwright starts `webServer` *before* `globalSetup`,
 * so while a suite is actually running, an overlapping run is already turned
 * away twice — by `--strictPort` on the same port, and by Vite's own
 * `vite:command-lock`, which refuses a second `vite preview` for one project
 * directory on any port. Both are loud. It is once Playwright has exited and
 * the preview is down — with the merge still to come — that both of those go
 * quiet and this lock is the only thing left holding the directory.
 *
 * A run that dies between those two points leaves the file behind. That is
 * not a trap: a lock is only believed while its owner is alive and younger
 * than {@link LOCK_MAX_AGE_MS}, and a stale one is taken over in silence.
 */
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Git-ignored, and in the working directory whose run it describes. */
export const LOCK_FILE = '.coverage-run.lock';

/**
 * How long a lock is believed on its owner's word alone.
 *
 * The suite takes minutes, so an hour is far outside any honest run and is
 * only a backstop for the one case pid liveness cannot see: a pid reused by
 * an unrelated process after a hard kill.
 */
export const LOCK_MAX_AGE_MS = 60 * 60 * 1000;

export type RunLock = {
  /** pid of the shell running the whole `e2e:coverage` chain. */
  owner: number;
  /** `Date.now()` when the run claimed the directory. */
  startedAt: number;
  /** The run's `E2E_PORT`, or `null` when it took the default. */
  port: string | null;
};

export function lockPath(dir: string): string {
  return join(dir, LOCK_FILE);
}

/** Signal 0 asks the kernel whether the pid exists without disturbing it. */
function pidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Seams, so the rules above can be tested without a second live process. */
export type LockOptions = {
  now?: number;
  alive?: (pid: number) => boolean;
};

/**
 * The lock as written, or `null` when there is none or it cannot be read.
 *
 * A file we cannot parse is treated as no lock rather than as an error: it
 * can only be a leftover from an older shape of this record or a truncated
 * write, and neither is worth refusing a run over.
 */
export function readRunLock(dir: string): RunLock | null {
  let text: string;
  try {
    text = readFileSync(lockPath(dir), 'utf8');
  } catch {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { owner, startedAt, port } = parsed as Record<string, unknown>;
    if (typeof owner !== 'number' || typeof startedAt !== 'number') return null;
    return { owner, startedAt, port: typeof port === 'string' ? port : null };
  } catch {
    return null;
  }
}

/** The lock if a run really is in progress; `null` if it is stale or absent. */
export function heldRunLock(
  dir: string,
  { now = Date.now(), alive = pidAlive }: LockOptions = {},
): RunLock | null {
  const lock = readRunLock(dir);
  if (!lock) return null;
  if (now - lock.startedAt > LOCK_MAX_AGE_MS) return null;
  if (!alive(lock.owner)) return null;
  return lock;
}

/** What the refusal says. Everything the reader needs to act is in it. */
export function refusal(dir: string, lock: RunLock): string {
  const since = new Date(lock.startedAt).toISOString();
  const port = lock.port ? `E2E_PORT=${lock.port}` : 'the default port';
  return [
    `A COVERAGE=1 end-to-end run already owns ${dir}.`,
    '',
    `  owner  pid ${lock.owner}, started ${since}, on ${port}`,
    `  lock   ${lockPath(dir)}`,
    '',
    "That run owns this directory's dist/, .nyc_output/ and coverage/.",
    "A second run here would empty the first one's counters in globalSetup;",
    'the first would still exit 0 and still print a correct exclusion',
    'register, reporting a lower percentage with nothing to mark it wrong.',
    'Refusing is the only way that failure is visible.',
    '',
    'Two suites at once means a checkout each, and a port each:',
    '',
    '  git worktree add ../minitel-rpg-b && cd ../minitel-rpg-b && pnpm install',
    '  E2E_PORT=4293 pnpm run e2e:coverage',
    '',
    `If no such run is alive, the lock is stale and the next run takes it`,
    `over by itself; delete ${LOCK_FILE} to do it now.`,
  ].join('\n');
}

/** Throws {@link refusal} when a run is in progress; silent when none is. */
export function assertNoRunInProgress(
  dir: string,
  options: LockOptions = {},
): void {
  const held = heldRunLock(dir, options);
  if (held) throw new Error(refusal(dir, held));
}

/**
 * Claim the directory, or throw {@link refusal}.
 *
 * The first write is `wx` — create-or-fail, one syscall — so two runs racing
 * into an empty directory cannot both believe they won. Only once that has
 * failed is the existing lock read, and only a stale one is overwritten.
 */
export function acquireRunLock(
  dir: string,
  lock: RunLock,
  options: LockOptions = {},
): void {
  const payload = `${JSON.stringify(lock, null, 2)}\n`;
  try {
    writeFileSync(lockPath(dir), payload, { flag: 'wx' });
    return;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  assertNoRunInProgress(dir, options);
  writeFileSync(lockPath(dir), payload);
}

/**
 * Drop the lock, if it is ours.
 *
 * The owner check is what keeps a stray `vite-node scripts/coverage-report.ts`
 * from releasing a measured run that is still going.
 */
export function releaseRunLock(dir: string, owner: number): boolean {
  const lock = readRunLock(dir);
  if (!lock || lock.owner !== owner) return false;
  rmSync(lockPath(dir), { force: true });
  return true;
}
