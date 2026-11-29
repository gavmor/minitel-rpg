/**
 * Phone-fit probe for 3615 PRECOG — re-runnable against any build of dist/.
 *
 * Reproduces the measurements from QA card t_ea95c9aa so a fix can be checked
 * against the same numbers: grid rows, document overflow, 44 px keys, 16 px
 * zones, and what a nominal soft keyboard covers at each viewport.
 *
 *   node harness/probe.mjs            # the three QA viewports
 *   node harness/probe.mjs short      # short layout viewports (D4)
 *
 * Needs playwright-core and the ms-playwright Chromium 1248 binary.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const DIST = path.resolve(import.meta.dirname, '..', 'dist');
const CHROME =
  process.env.CHROME_PATH ??
  '/home/user/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome';
const BASE = '/minitel-rpg/';
const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** The three viewports QA played through, with its nominal keyboard heights. */
const VIEWPORTS = [
  { name: '375x812 iphone portrait', width: 375, height: 812, dpr: 3, keyboard: 365 },
  { name: '412x915 pixel portrait', width: 412, height: 915, dpr: 2.625, keyboard: 320 },
  { name: '812x375 iphone landscape', width: 812, height: 375, dpr: 3, keyboard: 225 },
];

/** Layout viewports short enough to expose the fit arithmetic (D4). */
const SHORT = [
  ...[400, 447, 450, 503, 560].map((height) => ({
    name: `375x${height} short`,
    width: 375,
    height,
    dpr: 2,
    keyboard: 0,
  })),
  // What `interactive-widget=resizes-content` would hand the landscape
  // layout once a 225 px keyboard opens on an 812x375 phone.
  { name: '812x150 landscape + keyboard', width: 812, height: 150, dpr: 3, keyboard: 0 },
];

const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url.startsWith(BASE)) url = url.slice(BASE.length - 1);
  if (url === '/' || url === '') url = '/index.html';
  const file = path.join(DIST, path.normalize(url));
  if (!file.startsWith(DIST) || !fs.existsSync(file)) {
    return res.writeHead(404).end('not found');
  }
  res.writeHead(200, {
    'content-type': MIME[path.extname(file)] ?? 'application/octet-stream',
  });
  res.end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const URL_ = `http://127.0.0.1:${server.address().port}${BASE}?baud=off`;

/** Everything measured in one pass, in the page. `KB` is the keyboard top. */
const MEASURE = (keyboardTop) => `(() => {
  const box = (el) => { const b = el.getBoundingClientRect();
    return { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1), bottom: +b.bottom.toFixed(1) }; };
  const de = document.documentElement;
  const screenEl = document.querySelector('.vtx-screen');
  const cells = [...screenEl.querySelectorAll('.vtx-cell')];
  const rowTops = [...new Set(cells.map((c) => Math.round(c.getBoundingClientRect().top)))].sort((a, b) => a - b);
  const keys = [...document.querySelectorAll('.app__keys .vtx-key')];
  const setting = document.querySelector('.app__setting');
  const controls = document.querySelector('.app__controls');
  const inputs = [...document.querySelectorAll('.vtx-field-input')];
  const KB = ${keyboardTop};
  const hidden = (b) => KB > 0 && b.bottom > KB;
  return {
    overflowY: de.scrollHeight - de.clientHeight,
    overflowX: de.scrollWidth - de.clientWidth,
    app: box(document.getElementById('app')),
    screen: box(screenEl),
    gridRows: rowTops.length,
    lastRowBottom: +(Math.max(...cells.map((c) => c.getBoundingClientRect().bottom))).toFixed(1),
    controls: controls ? box(controls) : null,
    keyBlock: keys.length ? { top: +Math.min(...keys.map((k) => k.getBoundingClientRect().top)).toFixed(1),
                              bottom: +Math.max(...keys.map((k) => k.getBoundingClientRect().bottom)).toFixed(1) } : null,
    minKeyHeight: keys.length ? +Math.min(...keys.map((k) => k.getBoundingClientRect().height)).toFixed(1) : null,
    settingHeight: setting ? +setting.getBoundingClientRect().height.toFixed(1) : null,
    keysHiddenByKeyboard: keys.filter((k) => hidden(k.getBoundingClientRect())).map((k) => k.dataset.key),
    settingHiddenByKeyboard: setting ? hidden(setting.getBoundingClientRect()) : null,
    zones: inputs.map((i) => ({
      label: i.getAttribute('aria-label'),
      ...box(i),
      fontSize: +parseFloat(getComputedStyle(i).fontSize).toFixed(1),
      hiddenByKeyboard: hidden(i.getBoundingClientRect()),
      hitsItself: (() => { const b = i.getBoundingClientRect();
        return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === i; })(),
      /**
       * The zone's drawn row — the cells the player sees — as opposed to the
       * transparent tap box above, which may be taller than its row.
       */
      drawnRow: (() => { const b = i.parentElement.getBoundingClientRect();
        return { y: +b.y.toFixed(1), h: +b.height.toFixed(1), bottom: +b.bottom.toFixed(1),
                 hiddenByKeyboard: hidden(b) }; })(),
      /**
       * What a thumb can actually reach: the tap box clipped to the display
       * (which is \`overflow: hidden\`) and to the keyboard, hit-tested at the
       * top and bottom edge so a box another element covers does not count.
       */
      tappable: (() => {
        const b = i.getBoundingClientRect();
        const clip = i.closest('.vtx-display').getBoundingClientRect();
        const top = Math.max(b.top, clip.top);
        const bottom = Math.min(b.bottom, clip.bottom, KB > 0 ? KB : Infinity);
        const x = b.x + b.width / 2;
        const at = (y) => document.elementFromPoint(x, y) === i;
        return {
          h: +Math.max(0, bottom - top).toFixed(1),
          topEdge: at(top + 1),
          bottomEdge: at(bottom - 1),
        };
      })(),
    })),
    row0: (() => {
      // The service row is the kit's StatusRow: its own CellGrid, which is
      // the element that carries role=status for the message.
      const status = document.querySelector('[role="status"]')?.parentElement;
      if (!status) return null;
      return [...status.querySelectorAll('.vtx-cells > .vtx-cell')]
        .map((c) => (c.textContent === '' ? ' ' : c.textContent))
        .join('');
    })(),
    /** Every grid row as text, with its geometry and what the keyboard hides. */
    pageRows: (() => {
      const byTop = new Map();
      for (const c of screenEl.querySelectorAll('.vtx-grid > .vtx-cell')) {
        const b = c.getBoundingClientRect();
        const top = Math.round(b.top);
        if (!byTop.has(top)) byTop.set(top, { top, bottom: b.bottom, cells: [] });
        byTop.get(top).cells.push([b.left, c.textContent === '' ? ' ' : c.textContent]);
      }
      return [...byTop.values()]
        .sort((a, b) => a.top - b.top)
        .map((r, i) => ({
          row: i,
          y: +r.top.toFixed(1),
          bottom: +r.bottom.toFixed(1),
          hiddenByKeyboard: KB > 0 && r.bottom > KB,
          text: r.cells.sort((a, b) => a[0] - b[0]).map((c) => c[1]).join(''),
        }));
    })(),
    formText: [...document.querySelectorAll('.vtx-screen > .vtx-sr-only > p')].map((p) => p.textContent),
  };
})()`;

/** Walk to the correction form, which is the single-zone case. */
async function toCorrectionForm(page) {
  await page.tap('ol[aria-label="Sommaire"] li:nth-child(1) button');
  await page.waitForTimeout(150);
  await page.tap('ol[aria-label="Bulletin des previsions"] li:nth-child(1) button');
  await page.waitForTimeout(150);
  await page.tap('.vtx-key[data-key="correction"]');
  await page.waitForTimeout(200);
}

/** Walk to the intervention form, which is the two-zone case. */
async function toInterventionForm(page) {
  await page.tap('.vtx-key[data-key="index"]');
  await page.waitForTimeout(150);
  await page.tap('ol[aria-label="Sommaire"] li:nth-child(1) button');
  await page.waitForTimeout(150);
  await page.tap('ol[aria-label="Bulletin des previsions"] li:nth-child(1) button');
  await page.waitForTimeout(150);
  await page.tap('ol[aria-label="Actions sur le dossier"] li:nth-child(1) button');
  await page.waitForTimeout(200);
}

const which = process.argv[2] === 'short' ? SHORT : VIEWPORTS;
const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--no-sandbox'],
});
const results = {};

for (const vp of which) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.dpr,
    isMobile: true,
    hasTouch: true,
  });
  const page = await ctx.newPage();
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  const keyboardTop = vp.keyboard ? vp.height - vp.keyboard : 0;

  const at = {};
  at.sommaire = await page.evaluate(MEASURE(keyboardTop));

  // The message form: reachable from the index, and the other two-zone page.
  await page.tap('ol[aria-label="Sommaire"] li:nth-child(4) button');
  await page.waitForTimeout(200);
  at.messageForm = await page.evaluate(MEASURE(keyboardTop));
  await page.tap('.vtx-key[data-key="cancel"]');
  await page.waitForTimeout(200);

  await toCorrectionForm(page);
  at.correctionForm = await page.evaluate(MEASURE(keyboardTop));

  // Submit with the keyboard's own return key, which is what the page tells
  // the player to do. insertText is what a soft keyboard emits.
  await page.tap('.vtx-field-input');
  await page.keyboard.insertText('DATE ERRONEE');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  at.afterEnterSubmit = await page.evaluate(MEASURE(keyboardTop));

  await toInterventionForm(page);
  at.interventionForm = await page.evaluate(MEASURE(keyboardTop));

  // D3: tap `CODE DE LIEU` where only the grown box reaches — two pixels off
  // the bottom edge, well below the row the kit draws — and check the zone
  // takes the focus. This is the thumb the card is about.
  const grown = await page.evaluate(`(() => {
    const i = [...document.querySelectorAll('.vtx-field-input')]
      .find((e) => e.getAttribute('aria-label') === 'Code de lieu');
    const b = i.getBoundingClientRect();
    const row = i.parentElement.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.bottom - 2, belowRowBy: +(b.bottom - 2 - row.bottom).toFixed(1) };
  })()`);
  await page.touchscreen.tap(grown.x, grown.y);
  await page.waitForTimeout(150);
  at.tapBelowCodeDeLieu = {
    ...grown,
    focused: await page.evaluate(
      `document.activeElement?.getAttribute('aria-label') ?? null`,
    ),
  };

  results[vp.name] = at;
  await ctx.close();
}

await browser.close();
server.close();
console.log(JSON.stringify(results, null, 1));
