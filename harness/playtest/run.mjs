#!/usr/bin/env node
/**
 * Playtest harness: blank LLM player(s) play the built game through a text
 * terminal; a separate evaluator reads each transcript and scores the
 * experience. The mean score is the metric.
 *
 *   node harness/playtest/run.mjs
 *
 * Env: PLAYTHROUGHS (default 2), MAX_ACTIONS (default 75), LANG_TAG (en),
 *      SEED (1), PLAYER_MODEL and JUDGE_MODEL (both GPT-Terra), SKIP_BUILD=1.
 * Artifacts: harness/out/playtest/<run>/{player-N.jsonl,transcript-N.txt,eval-N.json,summary.json}
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const N = Number(process.env.PLAYTHROUGHS ?? 2);
const MAX_ACTIONS = Number(process.env.MAX_ACTIONS ?? 75);
const LANG_TAG = process.env.LANG_TAG ?? 'en';
const SEED = process.env.SEED ?? '1';
const PLAYER_MODEL = process.env.PLAYER_MODEL ?? 'openai-codex/gpt-6.1-terra';
const JUDGE_MODEL = process.env.JUDGE_MODEL ?? 'openai-codex/gpt-6.1-terra';
const PREVIEW_PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}/minitel-rpg/`;
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const outDir = join(root, 'harness/out/playtest', stamp);
mkdirSync(outDir, { recursive: true });

const children = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (m) => console.error(`[playtest] ${m}`);

function cleanup() {
  for (const c of children) {
    try {
      c.kill('SIGTERM');
    } catch {}
  }
}
process.on('exit', cleanup);
for (const sig of ['SIGINT', 'SIGTERM'])
  process.on(sig, () => process.exit(130));

async function waitFor(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      if (r.ok || r.status < 500) return;
    } catch {}
    await sleep(500);
  }
  throw new Error(`timed out waiting for ${url}`);
}

function run(cmd, args, opts = {}) {
  return new Promise((res) => {
    const p = spawn(cmd, args, { ...opts, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    p.stdout.on('data', (d) => {
      stdout += d;
      opts.onStdout?.(d);
    });
    p.stderr.on('data', (d) => (stderr += d));
    children.push(p);
    p.on('close', (code) => res({ code, stdout, stderr }));
  });
}

// ---------- prompts ----------

const PLAYER_SYSTEM =
  'You are a playtester sitting at a computer terminal. You know nothing about the program in front of you.';

const playerPrompt =
  () => `A strange terminal sits in front of you. You do not know what it is for. Your only way to use it is the shell command \`./play\`:

  ./play screen                 show the current screen
  ./play choose <n>             pick numbered menu entry n
  ./play key <NAME>             press a key from the KEYS list (e.g. ENVOI, SOMMAIRE, RETOUR, ?)
  ./play fill <n> <text>        type text into input field n
  ./play enter <n> <text>       type text into input field n and press Enter

Start with \`./play screen\`. Explore and play it the way a curious, reasonably patient person would: read what the screen says, form a guess about what is going on and what you are meant to be doing, try things, and follow what interests you. Nobody will tell you the rules; if the game does not teach you, say so.

Before each command, write one or two sentences of your honest thinking: what you understand, what you want, what you feel (curious, bored, lost, hooked...). You may stop at any time if you would genuinely quit; otherwise stop after about ${MAX_ACTIONS} commands. Do not use any other commands or tools.

When you stop, write a section starting with "FINAL REFLECTION:" covering: what you think this thing is, what you were trying to achieve, the best and worst moments, what confused you, and whether you would keep playing and why.`;

const RUBRIC = `You are evaluating one playtester's experience of an unknown text-terminal game. The playtester knew nothing in advance and could only use a small command interface. Below is their full transcript: their thoughts, each command, and each screen shown (40x25 grid).

Judge ONLY the experience evidenced in the transcript, not what the game might become. Be a tough, calibrated critic: 5 is mediocre, 8+ is rare and needs concrete evidence, 2 or less means the player was lost, stuck or bored. Scores are integers 0-10.

Dimensions:
- goal_clarity: by about the 5th command, could the player say what the game is and what they are meant to do?
- agency: did the player face real choices whose consequences they could foresee or learn from, rather than clicking through menus?
- feedback: did actions produce legible, satisfying, informative responses (state change, costs, outcomes the player understood)?
- progression: did the player feel they were advancing, learning, escalating; was there new content or insight across the session rather than repetition?
- engagement: curiosity, tension, desire to continue, as evidenced by the player's own words and behaviour (not politeness).
- atmosphere: distinctiveness of voice, setting, and coherence of theme and fiction.
- frictionless: 10 = no confusion about the interface, no dead ends, no misfired commands, no loops; 0 = constantly fighting the interface.

Also list the most important concrete problems and the moments of delight, each citing the screen or command involved, and give 1-3 specific, actionable design suggestions.

Respond with prose analysis if you wish, but the LAST thing in your reply must be a single JSON object, on one line or a fenced json block, exactly of this shape:
{"goal_clarity":0,"agency":0,"feedback":0,"progression":0,"engagement":0,"atmosphere":0,"frictionless":0,"problems":["..."],"delights":["..."],"suggestions":["..."]}`;

// ---------- transcript ----------

function buildTranscript(jsonl) {
  const lines = [];
  let actions = 0;
  let rejected = 0;
  const screens = new Set();
  let final = '';
  for (const raw of jsonl.split('\n')) {
    if (!raw.trim()) continue;
    let ev;
    try {
      ev = JSON.parse(raw);
    } catch {
      continue;
    }
    if (ev.type !== 'message_end') continue;
    if (ev.message?.role === 'assistant') {
      for (const part of ev.message.content ?? []) {
        if (part.type === 'text' && part.text.trim()) {
          lines.push(`PLAYER: ${part.text.trim()}`);
          final = part.text;
        } else if (part.type === 'toolCall') {
          const command = part.arguments?.command ?? '';
          if (
            part.name !== 'bash' ||
            !/^\.\/play(?:\s|$)/.test(command) ||
            /[;&|`\n]/.test(command)
          )
            throw new Error(
              `Player used a command outside the play interface: ${command}`,
            );
          actions++;
          lines.push(`COMMAND: ${command}`);
        }
      }
    } else if (ev.message?.role === 'toolResult') {
      const text = (ev.message.content ?? [])
        .map((c) => c.text ?? '')
        .join('\n');
      lines.push(`SCREEN:\n${text}`);
      const grid = text
        .split('\n')
        .filter((l) => l.startsWith('|'))
        .join('\n');
      if (grid) screens.add(createHash('md5').update(grid).digest('hex'));
      if (
        /is not on the keyboard bar|There is no (menu entry|input field)|Unknown command|did not respond|permission|not allowed/i.test(
          text,
        )
      )
        rejected++;
    }
  }
  return {
    text: lines.join('\n\n'),
    actions,
    rejected,
    distinctScreens: screens.size,
    final,
  };
}

function parseJudgement(text) {
  const matches = [
    ...text.matchAll(/\{[^{}]*"goal_clarity"[\s\S]*?\}(?=\s*(?:```|$))/g),
  ];
  for (const m of matches.reverse()) {
    try {
      return JSON.parse(m[0]);
    } catch {}
  }
  const start = text.lastIndexOf('{"goal_clarity"');
  if (start >= 0) {
    try {
      return JSON.parse(text.slice(start, text.lastIndexOf('}') + 1));
    } catch {}
  }
  return null;
}

// ---------- one playthrough ----------

async function playthrough(i, port) {
  const server = spawn(
    'pnpm',
    [
      'exec',
      'vite-node',
      'harness/playtest/server.ts',
      String(port),
      BASE_URL,
      LANG_TAG,
      SEED,
    ],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  children.push(server);
  let serverLog = '';
  server.stdout.on('data', (d) => (serverLog += d));
  server.stderr.on('data', (d) => (serverLog += d));
  await waitFor(`http://127.0.0.1:${port}/moves`, 90).catch((e) => {
    throw new Error(`${e.message}\n${serverLog}`);
  });

  const work = mkdtempSync(join(tmpdir(), 'playtest-'));
  copyFileSync(join(here, 'play'), join(work, 'play'));
  spawnSync('chmod', ['+x', join(work, 'play')]);

  log(`player ${i}: start (port ${port}, cwd ${work})`);
  const player = await run(
    'omp',
    [
      '-p',
      playerPrompt(),
      '--model',
      PLAYER_MODEL,
      '--system-prompt',
      PLAYER_SYSTEM,
      '--tools',
      'bash',
      '--no-tools',
      '--no-session',
      '--no-extensions',
      '--no-skills',
      '--no-rules',
      '--no-context-files',
      '--mode',
      'json',
      '--max-time',
      '15m',
    ],
    { cwd: work, env: { ...process.env, PLAY_PORT: String(port) } },
  );
  writeFileSync(join(outDir, `player-${i}.jsonl`), player.stdout);
  await fetch(`http://127.0.0.1:${port}/quit`).catch(() => {});

  const tr = buildTranscript(player.stdout);
  writeFileSync(join(outDir, `transcript-${i}.txt`), tr.text);
  if (tr.actions < 3)
    throw new Error(
      `player ${i} took only ${tr.actions} actions (exit ${player.code}): ${player.stderr.slice(0, 500)}`,
    );
  log(
    `player ${i}: ${tr.actions} actions, ${tr.distinctScreens} distinct screens, ${tr.rejected} rejected; judging`,
  );

  const judge = await run(
    'omp',
    [
      '-p',
      `${RUBRIC}\n\n===== TRANSCRIPT =====\n\n${tr.text}`,
      '--model',
      JUDGE_MODEL,
      '--no-tools',
      '--no-session',
      '--no-extensions',
      '--no-skills',
      '--no-rules',
      '--no-context-files',
      '--system-prompt',
      'You are a rigorous game-design critic and playtest analyst.',
    ],
    { cwd: tmpdir() },
  );
  writeFileSync(join(outDir, `eval-${i}.txt`), judge.stdout);
  const j = parseJudgement(judge.stdout);
  if (!j)
    throw new Error(
      `could not parse judgement ${i}: ${judge.stdout.slice(-400)} ${judge.stderr.slice(0, 300)}`,
    );
  writeFileSync(join(outDir, `eval-${i}.json`), JSON.stringify(j, null, 2));
  return { j, tr };
}

// ---------- main ----------

if (!process.env.SKIP_BUILD) {
  log('building');
  const b = spawnSync('pnpm', ['run', 'build'], {
    cwd: root,
    encoding: 'utf8',
  });
  if (b.status !== 0) {
    console.error(b.stdout, b.stderr);
    process.exit(1);
  }
}
const preview = spawn(
  'pnpm',
  [
    'exec',
    'vite',
    'preview',
    '--host',
    '127.0.0.1',
    '--port',
    String(PREVIEW_PORT),
    '--strictPort',
  ],
  { cwd: root, stdio: 'ignore' },
);
children.push(preview);
await waitFor(BASE_URL);

const results = await Promise.allSettled(
  Array.from({ length: N }, (_, i) => playthrough(i + 1, 4780 + i)),
);
const ok = results.filter((r) => r.status === 'fulfilled').map((r) => r.value);
for (const r of results)
  if (r.status === 'rejected')
    console.error(`[playtest] FAILED: ${r.reason?.message ?? r.reason}`);
if (ok.length === 0) process.exit(1);

const DIMS = [
  'goal_clarity',
  'agency',
  'feedback',
  'progression',
  'engagement',
  'atmosphere',
  'frictionless',
];
const clamp = (x) => Math.max(0, Math.min(10, Number(x) || 0));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const dimMeans = Object.fromEntries(
  DIMS.map((d) => [d, mean(ok.map((r) => clamp(r.j[d])))]),
);
const score = mean(Object.values(dimMeans)) * 10;
const summary = {
  score,
  dimMeans,
  playthroughs: ok.length,
  actions: mean(ok.map((r) => r.tr.actions)),
  distinctScreens: mean(ok.map((r) => r.tr.distinctScreens)),
  rejected: mean(ok.map((r) => r.tr.rejected)),
  problems: ok.flatMap((r) => r.j.problems ?? []),
  delights: ok.flatMap((r) => r.j.delights ?? []),
  suggestions: ok.flatMap((r) => r.j.suggestions ?? []),
};
writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
writeFileSync(join(root, 'harness/out/playtest/latest'), stamp);

console.log(`\n== Playtest findings (${outDir}) ==`);
for (const k of ['problems', 'delights', 'suggestions']) {
  console.log(`-- ${k}`);
  for (const p of summary[k]) console.log(`  * ${p}`);
}
console.log(`METRIC experience_score=${score.toFixed(2)}`);
for (const d of DIMS) console.log(`METRIC ${d}=${dimMeans[d].toFixed(2)}`);
console.log(`METRIC actions=${summary.actions.toFixed(1)}`);
console.log(`METRIC distinct_screens=${summary.distinctScreens.toFixed(1)}`);
console.log(`METRIC rejected_commands=${summary.rejected.toFixed(1)}`);
console.log(`METRIC valid_playthroughs=${ok.length}`);
cleanup();
process.exit(0);
