/**
 * Compare two `harness/probe.mjs` runs on the measurements a change must not
 * move: grid rows, overflow, key heights, what the keyboard covers, the
 * service row, and every zone's *drawn* row and font size.
 *
 *   node harness/compare.mjs harness/out/baseline.json harness/out/after.json
 *
 * The tap box itself is deliberately not compared — growing it is the point.
 */
import fs from 'node:fs';

const [a, b] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f)));
const diffs = [];
const same = (where, key, x, y) => {
  const [l, r] = [JSON.stringify(x), JSON.stringify(y)];
  if (l !== r) diffs.push(`${where} ${key}: ${l} -> ${r}`);
};

for (const vp of Object.keys(a)) {
  for (const step of Object.keys(a[vp])) {
    const [x, y] = [a[vp][step], b[vp]?.[step]];
    if (!y) {
      diffs.push(`${vp}/${step}: missing in the second run`);
      continue;
    }
    const where = `${vp}/${step}`;
    for (const key of [
      'overflowY',
      'overflowX',
      'gridRows',
      'lastRowBottom',
      'app',
      'screen',
      'controls',
      'keyBlock',
      'minKeyHeight',
      'settingHeight',
      'keysHiddenByKeyboard',
      'settingHiddenByKeyboard',
      'row0',
      'pageRows',
      'formText',
    ]) {
      same(where, key, x[key], y[key]);
    }
    // A zone may change size; where it is drawn and what it reads may not.
    same(
      where,
      'zones',
      x.zones.map((z) => [z.label, z.x, z.y, z.w, z.fontSize]),
      y.zones.map((z) => [z.label, z.x, z.drawnRow?.y ?? z.y, z.w, z.fontSize]),
    );
  }
}

console.log(diffs.length === 0 ? 'identical' : diffs.join('\n'));
process.exit(diffs.length === 0 ? 0 : 1);
