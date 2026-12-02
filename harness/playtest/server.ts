/**
 * Playtest server: one headless browser holding one game session, driven over
 * HTTP so a blank LLM player can act on it through the `play` CLI.
 *
 * It reuses e2e/pages/Terminal.ts to read the composited 40x25 screen, so what
 * the player sees is exactly what a reader sees on glass, as text.
 *
 *   vite-node harness/playtest/server.ts <port> <baseUrl> [lang] [seed]
 */
import { createServer } from 'node:http';
import { chromium } from '@playwright/test';
import { Terminal } from '../../e2e/pages/Terminal';

const [
  port = '4777',
  baseUrl = 'http://127.0.0.1:4173/minitel-rpg/',
  lang = 'en',
  seed = '1',
] = process.argv.slice(2);

const browser = await chromium.launch();
const context = await browser.newContext({
  baseURL: baseUrl,
  timezoneId: 'Europe/Paris',
  viewport: { width: 1000, height: 800 },
});
const page = await context.newPage();
const terminal = new Terminal(page, lang === 'fr' ? 'fr' : 'en');
await terminal.switchOn({ seed: Number(seed) });

let moves = 0;

async function menuEntries(): Promise<string[]> {
  return page
    .getByRole('list')
    .getByRole('button')
    .evaluateAll((els) =>
      els.map((el) => el.getAttribute('aria-label') ?? el.textContent ?? ''),
    );
}

async function fields(): Promise<{ label: string; value: string }[]> {
  return page.getByRole('textbox').evaluateAll((els) =>
    els.map((el) => ({
      label: el.getAttribute('aria-label') ?? '',
      value: (el as HTMLInputElement).value,
    })),
  );
}

async function render(note = ''): Promise<string> {
  const grid = await terminal.grid();
  const [menu, zones, keys] = await Promise.all([
    menuEntries(),
    fields(),
    terminal.keys.offered(),
  ]);
  const out: string[] = [];
  if (note) out.push(`>> ${note}`);
  out.push(`+${'-'.repeat(40)}+`);
  for (const row of grid) out.push(`|${row.padEnd(40)}|`);
  out.push(`+${'-'.repeat(40)}+`);
  if (menu.length) {
    out.push(`MENU: entries 1-${menu.length} (play choose <n>)`);
  }
  if (zones.length) {
    out.push('INPUT FIELDS (play fill <n> <text>, then maybe play key ENVOI):');
    for (const [i, z] of zones.entries())
      out.push(`  ${i + 1}. ${z.label} = "${z.value}"`);
  }
  if (keys.length) out.push(`KEYS (play key <NAME>): ${keys.join('  ')}`);
  return out.join('\n');
}

async function handle(cmd: string, args: string[]): Promise<string> {
  switch (cmd) {
    case 'screen':
      return render();
    case 'choose': {
      const n = Number(args[0]);
      const buttons = page.getByRole('list').getByRole('button');
      const count = await buttons.count();
      if (!Number.isInteger(n) || n < 1 || n > count)
        return render(`There is no menu entry ${args[0]} (menu has ${count}).`);
      await buttons.nth(n - 1).click();
      moves++;
      return render(`chose ${n}`);
    }
    case 'key': {
      const name = (args[0] ?? '').toUpperCase();
      const offered = await terminal.keys.offered();
      if (!offered.includes(name))
        return render(`Key ${name} is not on the keyboard bar right now.`);
      await page.locator(`[data-keycap="${name}"]`).click();
      moves++;
      return render(`pressed ${name}`);
    }
    case 'fill':
    case 'enter': {
      const n = Number(args[0]);
      const boxes = page.getByRole('textbox');
      const count = await boxes.count();
      if (!Number.isInteger(n) || n < 1 || n > count)
        return render(
          `There is no input field ${args[0]} (there are ${count}).`,
        );
      const box = boxes.nth(n - 1);
      await box.fill(args.slice(1).join(' '));
      if (cmd === 'enter') await box.press('Enter');
      moves++;
      return render(
        `${cmd === 'enter' ? 'typed and sent' : 'typed'} into field ${n}`,
      );
    }
    default:
      return `Unknown command "${cmd}". Commands: screen | choose <n> | key <NAME> | fill <n> <text> | enter <n> <text>`;
  }
}

// One action at a time, in order.
let queue: Promise<unknown> = Promise.resolve();

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/quit') {
    res.end('bye');
    void browser.close().then(() => process.exit(0));
    return;
  }
  if (url.pathname === '/moves') {
    res.end(String(moves));
    return;
  }
  const cmd = url.searchParams.get('cmd') ?? 'screen';
  const args = url.searchParams.getAll('a');
  queue = queue
    .then(() => handle(cmd, args))
    .then(
      (text) => res.end(text),
      (err) => {
        res.statusCode = 500;
        res.end(`The terminal did not respond: ${String(err).split('\n')[0]}`);
      },
    );
});
server.listen(Number(port), '127.0.0.1', () =>
  console.log(`playtest server ready on ${port}`),
);
