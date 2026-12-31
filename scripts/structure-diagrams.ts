#!/usr/bin/env vite-node
/**
 * `pnpm run structure:diagrams` — statically generate Mermaid workflow DAG
 * diagrams for the game's narrative structures (`src/game/structure/`).
 *
 * Writes to stdout by default, or to a file with `--out <path>`. Nothing is
 * checked in automatically; run on demand whenever you want to inspect the
 * graph in Obsidian, GitHub, or any Mermaid viewer.
 *
 * Usage:
 *   pnpm run structure:diagrams
 *   pnpm run structure:diagrams -- --out /tmp/structures.md
 *   pnpm run structure:diagrams -- --structure live --format mmd
 *   pnpm run structure:diagrams -- --structure progression --format mmd
 *   pnpm run structure:diagrams -- --detail full --direction LR
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  type DiagramDetail,
  type DiagramDirection,
  renderProgressionMermaid,
  renderStructureMermaid,
  renderStructuresMarkdown,
  STRUCTURES,
  structureById,
} from '../src/game/structure';

interface CliOptions {
  out?: string;
  structure?: string;
  format: 'md' | 'mmd';
  detail: DiagramDetail;
  direction?: DiagramDirection;
  help: boolean;
}

const USAGE = `Usage: pnpm run structure:diagrams -- [options]

Options:
  -o, --out <path>         Write output to file instead of stdout
  -s, --structure <id>     Render one structure id (${STRUCTURES.map((s) => s.id).join(', ')}) or 'progression'
  -f, --format <md|mmd>    Output format: Markdown document (md, default) or raw Mermaid (mmd)
  -d, --detail <mode>      Edge detail: 'topology' (collapsed, default) or 'full' (every edge)
      --direction <LR|TD>  Override flowchart orientation
  -h, --help               Show this help message`;

function parseArgs(argv: readonly string[]): CliOptions {
  const opts: CliOptions = {
    format: 'md',
    detail: 'topology',
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    if (arg === '--') continue;

    const next = (): string => {
      const value = argv[i + 1];
      if (!value || value.startsWith('-')) {
        throw new Error(`Missing value for ${arg}`);
      }
      i += 1;
      return value;
    };

    switch (arg) {
      case '-h':
      case '--help':
        opts.help = true;
        break;
      case '-o':
      case '--out':
        opts.out = next();
        break;
      case '-s':
      case '--structure':
        opts.structure = next();
        break;
      case '-f':
      case '--format': {
        const value = next();
        if (value !== 'md' && value !== 'mmd') {
          throw new Error(
            `Invalid --format "${value}" (expected "md" or "mmd")`,
          );
        }
        opts.format = value;
        break;
      }
      case '-d':
      case '--detail': {
        const value = next();
        if (value !== 'topology' && value !== 'full') {
          throw new Error(
            `Invalid --detail "${value}" (expected "topology" or "full")`,
          );
        }
        opts.detail = value;
        break;
      }
      case '--direction': {
        const value = next();
        if (value !== 'LR' && value !== 'TD') {
          throw new Error(
            `Invalid --direction "${value}" (expected "LR" or "TD")`,
          );
        }
        opts.direction = value;
        break;
      }
      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }

  return opts;
}

function render(opts: CliOptions): string {
  const diagramOpts = {
    detail: opts.detail,
    ...(opts.direction ? { direction: opts.direction } : {}),
  };

  if (opts.structure === 'progression') {
    const mmd = renderProgressionMermaid(STRUCTURES);
    return opts.format === 'mmd'
      ? `${mmd}\n`
      : `# Whole-game progression\n\n\`\`\`mermaid\n${mmd}\n\`\`\`\n`;
  }

  if (opts.structure) {
    const spec = structureById(opts.structure);
    if (!spec) {
      const known = ['progression', ...STRUCTURES.map((s) => s.id)].join(', ');
      throw new Error(
        `Unknown structure "${opts.structure}". Available: ${known}`,
      );
    }
    if (opts.format === 'mmd') {
      return `${renderStructureMermaid(spec, diagramOpts)}\n`;
    }
    return renderStructuresMarkdown([spec], diagramOpts);
  }

  if (opts.format === 'mmd') {
    throw new Error(
      'Raw Mermaid (--format mmd) requires --structure <id|progression> because a single .mmd file holds one diagram.',
    );
  }

  return renderStructuresMarkdown(STRUCTURES, diagramOpts);
}

try {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(USAGE);
    process.exitCode = 0;
  } else {
    const output = render(opts);
    if (opts.out) {
      mkdirSync(dirname(opts.out), { recursive: true });
      writeFileSync(opts.out, output, 'utf8');
      console.error(`Wrote ${opts.out}`);
    } else {
      process.stdout.write(output);
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  console.error(`\n${USAGE}`);
  process.exitCode = 1;
}
