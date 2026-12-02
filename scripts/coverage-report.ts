#!/usr/bin/env vite-node
/**
 * `pnpm run e2e:coverage` — the uncovered half of the report.
 *
 * `nyc report --reporter=text` prints the per-file statements / branches /
 * functions / lines table and the uncovered **line** ranges, and that is the
 * summary. It cannot name an uncovered **branch**: Istanbul ships no text
 * reporter that does, and its own text reporter only falls back to listing
 * branch lines for a file whose lines are already 100%. The HTML report and
 * the `BRDA:` records in `lcov.info` carry the arms; this prints the same
 * data in the terminal, so `pnpm run e2e:coverage` answers "what has no
 * scenario yet" without opening a browser.
 *
 * No counting happens here. The numbers are Istanbul's, read back through
 * `istanbul-lib-coverage`'s own `CoverageMap` from the merged
 * `coverage/coverage-final.json` that `nyc report --reporter=json` just
 * wrote; this file only groups them and formats line runs as ranges.
 *
 * It closes by printing the **exclusion register** — how many files the globs
 * in `coverage.exclusions.ts` removed from the denominator and every
 * `istanbul ignore` hint in the remaining sources, each with the reason its
 * author wrote. A percentage is only as honest as what it is a percentage of,
 * so the two are printed together and never have to be looked up separately.
 *
 * Advisory in the same sense as `e2e:gaps`: it always exits 0. The suite
 * passing or failing is Playwright's verdict, not this script's.
 */
import { globSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { createCoverageMap } from 'istanbul-lib-coverage';
import { COVERAGE_EXCLUDE, COVERAGE_INCLUDE } from '../coverage.exclusions';
import { releaseRunLock } from '../coverage.lock';

const FINAL = 'coverage/coverage-final.json';

/** `[3, 4, 5, 9]` -> `['3-5', '9']`, the way Istanbul's text reporter does. */
function ranges(lines: number[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const last = out[out.length - 1];
    if (last?.endsWith(`${line - 1}`)) {
      out[out.length - 1] = `${last.split('-')[0]}-${line}`;
    } else {
      out.push(`${line}`);
    }
  }
  return out;
}

const map = createCoverageMap(JSON.parse(readFileSync(FINAL, 'utf8')));

/**
 * Istanbul's own vocabulary for an arm, made readable.
 *
 * `if` is the one that needs a name rather than an index: a two-armed `if`
 * is consequent then alternate, and an `if` with no `else` is recorded with
 * a single arm, so "1/1" would read as if the whole statement were missing
 * when only the body is. Everything else — `binary-expr` (`&&`, `||`, `??`),
 * `cond-expr` (`? :`), `switch`, `default-arg` — is positional, and the
 * position is what names it.
 */
function armName(type: string, arm: number, arms: number): string {
  if (type === 'if') {
    return arms === 1 ? 'if-path' : arm === 0 ? 'if-path' : 'else-path';
  }
  return `${type} arm ${arm + 1}/${arms}`;
}

let filesWithGaps = 0;
let missedBranches = 0;
let missedFunctions = 0;

for (const file of map.files().sort()) {
  const fc = map.fileCoverageFor(file);

  const uncoveredLines = Object.entries(fc.getLineCoverage())
    .filter(([, hits]) => !hits)
    .map(([line]) => Number(line))
    .sort((a, b) => a - b);

  const branches: { at: number; text: string }[] = [];
  for (const [id, meta] of Object.entries(fc.branchMap)) {
    const hits = fc.b[id] ?? [];
    hits.forEach((count, arm) => {
      if (count) return;
      const loc = meta.locations?.[arm] ?? meta.loc;
      const where = `${loc.start.line}:${loc.start.column}`;
      branches.push({
        at: loc.start.line,
        text: `${where} ${armName(meta.type, arm, hits.length)}`,
      });
    });
  }
  branches.sort((a, b) => a.at - b.at);

  const functions: { at: number; text: string }[] = [];
  for (const [id, meta] of Object.entries(fc.fnMap)) {
    if (fc.f[id]) continue;
    functions.push({
      at: meta.decl.start.line,
      text: `${meta.decl.start.line} ${meta.name}`,
    });
  }
  functions.sort((a, b) => a.at - b.at);

  if (!uncoveredLines.length && !branches.length && !functions.length) continue;

  filesWithGaps += 1;
  missedBranches += branches.length;
  missedFunctions += functions.length;

  console.log(`\n${relative(process.cwd(), file)}`);
  if (uncoveredLines.length) {
    console.log(`  lines     ${ranges(uncoveredLines).join(', ')}`);
  }
  for (const fn of functions) console.log(`  function  ${fn.text}`);
  for (const branch of branches) console.log(`  branch    ${branch.text}`);
}

console.log(
  filesWithGaps
    ? `\n${filesWithGaps} file(s) with gaps: ${missedFunctions} function(s) and ${missedBranches} branch arm(s) never taken.`
    : '\nNo gaps: every statement, branch arm and function was exercised.',
);

/**
 * The exclusion register, printed so the denominator is never taken on trust.
 *
 * Two mechanisms, because Istanbul offers two. A **file** leaves the
 * denominator through a glob in `coverage.exclusions.ts` — imported above, so
 * this is the list the instrumented build actually applied, not a restatement
 * of it. A **line or branch arm** can only leave through an `istanbul ignore`
 * hint at the site itself, which no config file can hold; those are found by
 * reading the sources that were instrumented and printed with the reason the
 * author wrote, so an exclusion with no justification cannot hide.
 */
const instrumented = COVERAGE_INCLUDE.flatMap((glob) => globSync(glob)).sort();

const fileExclusions = COVERAGE_EXCLUDE.map((glob) => ({
  glob,
  // Only the src-scoped globs can remove anything from the denominator:
  // `e2e/**`, `scripts/**` and friends are outside COVERAGE_INCLUDE already
  // and are declared for intent, so glob them against the included set rather
  // than against the whole tree.
  files: glob.startsWith('src/') ? globSync(glob).sort() : [],
}));
const excludedFiles = new Set(fileExclusions.flatMap((e) => e.files));

const HINT = /istanbul ignore (\w+)(?:\s*--\s*(.+?))?\s*\*\//;

const lineExclusions: { at: string; kind: string; reason: string }[] = [];
for (const file of instrumented) {
  if (excludedFiles.has(file)) continue;
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((text, index) => {
      const hit = HINT.exec(text);
      if (!hit) return;
      lineExclusions.push({
        at: `${file}:${index + 1}`,
        kind: hit[1],
        reason: hit[2] ?? '(no reason given)',
      });
    });
}

const exclusionCount = excludedFiles.size + lineExclusions.length;

console.log(
  `\nExclusions: ${exclusionCount} — ${excludedFiles.size} file(s) removed by ${COVERAGE_EXCLUDE.length} glob(s), ${lineExclusions.length} line hint(s). ${instrumented.length - excludedFiles.size} file(s) remain in the denominator.`,
);
for (const { glob, files } of fileExclusions) {
  console.log(`  file  ${glob.padEnd(24)} ${files.length} file(s)`);
}
for (const { at, kind, reason } of lineExclusions) {
  console.log(`  line  ${at} (ignore ${kind})\n          ${reason}`);
}

/**
 * Last thing in the chain, so the directory is released last.
 *
 * `globalSetup` claimed it on behalf of the shell running
 * `bddgen && playwright test && nyc report && this`, because `nyc` reads
 * `.nyc_output/` after the Playwright process is already gone: a lock
 * released in a Playwright teardown would leave the merge unguarded, which is
 * the window a wrong percentage comes out of. The owner check means a
 * hand-run of this script cannot release a measurement still in progress.
 */
releaseRunLock(process.cwd(), process.ppid);

process.exitCode = 0;
