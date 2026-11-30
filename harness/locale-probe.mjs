/**
 * Language-switcher probe for 3615 PRECOG — the served surface, not jsdom.
 *
 * Sibling of harness/probe.mjs and borrows its static server and launch: the
 * built dist/ is served under /minitel-rpg/ and driven at desktop and phone
 * viewports with real input (a mouse click on desktop, a touchscreen tap on a
 * phone, and the Tab/Enter a keyboard user has).
 *
 *   node harness/locale-probe.mjs
 *
 * What it answers, per viewport:
 *   - does the control fit its row at this width, or is its lettering clipped
 *   - is it 44 px and reachable without scrolling the document
 *   - does adding it change the 40x25 frame (row count, last row, overflow)
 *   - does a real tap and a real Enter switch the language
 *   - is it a switch or a reload (a sentinel on `window` must survive)
 *   - does Enter on the focused button ALSO fire the kit's ENVOI and charge
 *   - does a toggle persist and strip `?lang=` while keeping `?baud=`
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

/** Desktop and phone, including the landscape case the layout splits on. */
const VIEWPORTS = [
  { name: '1440x900 desktop', width: 1440, height: 900, dpr: 1, touch: false },
  { name: '1024x768 desktop small', width: 1024, height: 768, dpr: 1, touch: false },
  { name: '375x812 iphone portrait', width: 375, height: 812, dpr: 3, touch: true },
  { name: '412x915 pixel portrait', width: 412, height: 915, dpr: 2.625, touch: true },
  { name: '812x375 iphone landscape', width: 812, height: 375, dpr: 3, touch: true },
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
const ORIGIN = `http://127.0.0.1:${server.address().port}`;
const URL_ = `${ORIGIN}${BASE}?baud=off`;

/** The locale button is the setting without an aria-pressed state. */
const SWITCH = '.app__controls .app__setting:not([aria-pressed])';

/** The control itself: its box, its lettering, and whether either is cut. */
const CONTROL = `(() => {
  const el = document.querySelector('${SWITCH}');
  if (!el) return null;
  const b = el.getBoundingClientRect();
  const spans = [...el.querySelectorAll('span')];
  const clipped = (n) => n.scrollWidth > n.clientWidth + 0.5;
  const cs = getComputedStyle(el);
  return {
    label: spans[0]?.textContent ?? null,
    value: spans[1]?.textContent ?? null,
    accessibleName: el.getAttribute('aria-label'),
    box: { x: +b.x.toFixed(1), y: +b.y.toFixed(1), w: +b.width.toFixed(1), h: +b.height.toFixed(1) },
    minHeight: cs.minHeight,
    touchAction: cs.touchAction,
    fontSize: cs.fontSize,
    /** Lettering cut by the button or by either of its two spans. */
    clippedButton: clipped(el),
    clippedSpans: spans.map(clipped),
    /** The two spans on one line, with real space between them. */
    spanTops: spans.map((s) => +s.getBoundingClientRect().top.toFixed(1)),
    gapPx: spans.length === 2
      ? +(spans[1].getBoundingClientRect().left - spans[0].getBoundingClientRect().right).toFixed(1)
      : null,
    /** A real hit test at the centre: nothing is covering it. */
    hitsItself: document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === el
      || el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)),
    /** Reachable without scrolling? */
    insideViewport: b.top >= 0 && b.bottom <= innerHeight,
  };
})()`;

/** The frame: it must be the same 40x25 whatever the control is doing. */
const FRAME = `(() => {
  const de = document.documentElement;
  const screenEl = document.querySelector('.vtx-screen');
  const cells = [...screenEl.querySelectorAll('.vtx-grid > .vtx-cell')];
  const byTop = new Map();
  for (const c of cells) {
    const b = c.getBoundingClientRect();
    const top = Math.round(b.top);
    if (!byTop.has(top)) byTop.set(top, []);
    byTop.get(top).push([b.left, c.textContent === '' ? ' ' : c.textContent]);
  }
  const rows = [...byTop.entries()].sort((a, b) => a[0] - b[0])
    .map(([, cs]) => cs.sort((a, b) => a[0] - b[0]).map((c) => c[1]).join(''));
  const status = document.querySelector('[role="status"]')?.parentElement;
  return {
    rows: rows.length,
    cols: Math.max(...rows.map((r) => r.length)),
    overflowY: de.scrollHeight - de.clientHeight,
    overflowX: de.scrollWidth - de.clientWidth,
    htmlLang: de.lang,
    serviceRow: status
      ? [...status.querySelectorAll('.vtx-cells > .vtx-cell')]
          .map((c) => (c.textContent === '' ? ' ' : c.textContent)).join('')
      : null,
    /** Every row, so a layout change anywhere shows up as a text diff. */
    text: rows,
    /** Rows that carry anything outside printable ASCII. */
    nonAscii: rows.map((r, i) => [i, r]).filter(([, r]) => !/^[\\x20-\\x7E]*$/.test(r)),
  };
})()`;

const press = async (page, vp, selector) =>
  vp.touch ? page.tap(selector) : page.click(selector);

/** Tab from the top of the document until the control has the focus. */
async function tabTo(page, selector) {
  await page.evaluate('document.body.focus()');
  for (let i = 1; i <= 40; i += 1) {
    await page.keyboard.press('Tab');
    const there = await page.evaluate(
      `document.activeElement?.matches('${selector}') ?? false`,
    );
    if (there) return i;
  }
  return null;
}

const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--no-sandbox'],
});
const results = {};

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: vp.dpr,
    isMobile: vp.touch,
    hasTouch: vp.touch,
  });
  const page = await ctx.newPage();
  await page.goto(URL_, { waitUntil: 'load' });
  await page.waitForTimeout(250);

  const at = {};
  at.boot = { control: await page.evaluate(CONTROL), frame: await page.evaluate(FRAME) };

  // A value that only survives if the page is never reloaded.
  await page.evaluate("window.__alive = 'mark-' + performance.now()");
  const mark = await page.evaluate('window.__alive');

  // --- a real press, with the input that viewport has --------------------
  await press(page, vp, SWITCH);
  await page.waitForTimeout(200);
  at.afterPress = {
    control: await page.evaluate(CONTROL),
    frame: await page.evaluate(FRAME),
    sameDocument: (await page.evaluate('window.__alive ?? null')) === mark,
    stored: await page.evaluate("localStorage.getItem('precog.locale')"),
    search: await page.evaluate('location.search'),
  };

  // --- the keyboard, and what it must not also do ------------------------
  // On the bulletin, ENVOI is the read: it charges two units. Enter on the
  // focused button must switch the language and leave the balance alone.
  await press(page, vp, 'ol[aria-label="Sommaire"] li:nth-child(1) button');
  await page.waitForTimeout(250);
  const before = await page.evaluate(FRAME);
  const tabStops = await tabTo(page, SWITCH);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  const after = await page.evaluate(FRAME);
  at.keyboard = {
    tabStops,
    focusedBeforeEnter: tabStops !== null,
    localeBefore: before.htmlLang,
    localeAfter: after.htmlLang,
    switchedByEnter: before.htmlLang !== after.htmlLang,
    serviceRowBefore: before.serviceRow,
    serviceRowAfter: after.serviceRow,
    pageUnchanged: before.text.join('\\n') === after.text.join('\\n'),
    control: await page.evaluate(CONTROL),
  };

  // --- ?lang= still wins at first load, and a toggle clears it -----------
  await page.goto(`${ORIGIN}${BASE}?lang=en&baud=off`, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  const booted = await page.evaluate(CONTROL);
  await press(page, vp, SWITCH);
  await page.waitForTimeout(200);
  at.langParam = {
    bootedAs: await page.evaluate('document.documentElement.lang'),
    bootedControl: { label: booted.label, value: booted.value },
    afterToggleLang: await page.evaluate('document.documentElement.lang'),
    search: await page.evaluate('location.search'),
    stored: await page.evaluate("localStorage.getItem('precog.locale')"),
    control: await page.evaluate(CONTROL),
  };

  results[vp.name] = at;
  await ctx.close();
}

await browser.close();
server.close();
console.log(JSON.stringify(results, null, 1));
