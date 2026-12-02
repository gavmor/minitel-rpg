#!/usr/bin/env vite-node
/**
 * `pnpm run e2e:gaps` — which structure edges and regions has no scenario?
 *
 * Advisory: prints the gaps and always exits 0, so CI never fails on it.
 *
 * Scenarios claim what they exercise with tags, in the `.feature` files:
 *
 *   @region:<structure id>:<region id>      e.g. @region:live:spoke:bulletin
 *   @edge:<structure id>:<from>><to>        e.g. @edge:layer0-inbox-check:SOMMAIRE>MAILBOX
 *
 * An edge is identified by its endpoints; parallel edges between the same two
 * nodes (a choice, a key, ENVOI) count as one, since one scenario walking any
 * of them proves the pair connected. A tag on a Feature line applies to every
 * scenario beneath it. This file only reads tag tokens; it does not parse
 * Gherkin, and playwright-bdd does the real parsing when the suite runs.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { STRUCTURES } from '../src/game/structure';

const FEATURES = 'e2e/features';

const claimed = new Set<string>();
for (const file of readdirSync(FEATURES).filter((f) =>
  f.endsWith('.feature'),
)) {
  const text = readFileSync(join(FEATURES, file), 'utf8');
  for (const m of text.matchAll(/@((?:region|edge):\S+)/g)) {
    claimed.add(m[1] as string);
  }
}

let missing = 0;
let total = 0;
for (const s of STRUCTURES) {
  const regions = (s.regions ?? []).map((r) => `region:${s.id}:${r.id}`);
  const edges = [
    ...new Set(s.edges.map((e) => `edge:${s.id}:${e.from}>${e.to}`)),
  ];
  const gaps = [...regions, ...edges].filter((t) => !claimed.has(t));
  total += regions.length + edges.length;
  missing += gaps.length;
  console.log(
    `${s.id}: ${regions.length - gaps.filter((g) => g.startsWith('region:')).length}/${regions.length} regions, ` +
      `${edges.length - gaps.filter((g) => g.startsWith('edge:')).length}/${edges.length} edges`,
  );
  for (const g of gaps) console.log(`  no scenario: @${g}`);
}

const known = new Set(
  STRUCTURES.flatMap((s) => [
    ...(s.regions ?? []).map((r) => `region:${s.id}:${r.id}`),
    ...s.edges.map((e) => `edge:${s.id}:${e.from}>${e.to}`),
  ]),
);
for (const c of claimed) {
  if (!known.has(c)) console.log(`unknown tag (typo or stale): @${c}`);
}

console.log(`${total - missing}/${total} covered, ${missing} gaps (advisory)`);
process.exitCode = 0;
