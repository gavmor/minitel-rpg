import { describe, expect, it } from 'vitest';
import { BRIEFING_1, BRIEFING_3 } from './briefing.js';
import {
  defaultDirectionFor,
  renderProgressionMermaid,
  renderStructureMermaid,
  renderStructuresMarkdown,
} from './diagram.js';
import { LAYER0 } from './layer0.js';
import { LIVE } from './live.js';
import { STRUCTURES } from './registry.js';
import {
  atMode,
  atPage,
  guard,
  onChoice,
  onKey,
  type StructureSpec,
} from './types.js';

describe('defaultDirectionFor', () => {
  it('uses LR for linear/branching patterns and TD for hub/loop patterns', () => {
    expect(defaultDirectionFor('gauntlet')).toBe('LR');
    expect(defaultDirectionFor('branch-and-bottleneck')).toBe('LR');
    expect(defaultDirectionFor('sorting-hat')).toBe('LR');
    expect(defaultDirectionFor('time-cave')).toBe('LR');
    expect(defaultDirectionFor('spoke-and-hub')).toBe('TD');
    expect(defaultDirectionFor('loop-and-grow')).toBe('TD');
    expect(defaultDirectionFor('floating-modules')).toBe('TD');
  });
});

describe('renderStructureMermaid', () => {
  it('renders a spoke-and-hub structure with hexagon hub, spoke subgraphs, and handovers', () => {
    const out = renderStructureMermaid(LAYER0);
    expect(out).toMatch(/^flowchart TD\n/);
    expect(out).toContain('SOMMAIRE{{"SOMMAIRE (entry / hub)"}}');
    expect(out).toContain('subgraph sg_spoke_inbox["spoke: inbox"]');
    expect(out).toContain('subgraph sg_spoke_kiosque["spoke: kiosque"]');
    expect(out).toContain('MODE_BRIEFING_1[["→ BRIEFING:1"]]');
    expect(out).toContain('MODE_LIVE[["→ LIVE"]]');
    // Parallel unconditional triggers collapsed onto one arrow.
    expect(out).toContain('SOMMAIRE -->|"MAILBOX / SUITE / ENVOI"| MAILBOX');
    // Guarded transitions use dashed arrows with facets.
    expect(out).toContain(
      '-.->|"CONNECT / 3615 PRECOG [sweepstakes, units]"| MODE_BRIEFING_1',
    );
  });

  it('renders a gauntlet with LR direction and thick main-thread arrows', () => {
    const out = renderStructureMermaid(BRIEFING_1);
    expect(out).toMatch(/^flowchart LR\n/);
    expect(out).toContain('SOMMAIRE ==>');
    expect(out).toContain('BULLETIN ==>');
    expect(out).toContain('CASE ==>');
    expect(out).toContain('INTERVENTION ==>');
    expect(out).toContain('MODE_BRIEFING_2[["→ BRIEFING:2"]]');
  });

  it('renders LIVE without duplicating nodes that belong to both a spoke and a floating module', () => {
    const out = renderStructureMermaid(LIVE);
    expect(out).toMatch(/^flowchart TD\n/);
    // Standalone floating modules live in their own subgraph.
    expect(out).toContain('subgraph sg_floating_modules["floating modules"]');
    expect(out).toContain('CORRECTION("CORRECTION")');
    expect(out).toContain('ANNULATION("ANNULATION")');
    expect(out).toContain('INTERVENTION("INTERVENTION")');
    // Dual-membership nodes (spoke:kiosque + module:*) appear exactly once as node declarations,
    // inside spoke:kiosque, and still get the dashed `module` class.
    const taxiDecls = out.match(/SERVICE_TAXI\("SERVICE_TAXI"\)/g) ?? [];
    expect(taxiDecls).toHaveLength(1);
    expect(out).toContain('class SERVICE_TAXI module');
  });

  it('supports detail: "full" to emit every individual edge without collapsing', () => {
    const topology = renderStructureMermaid(LAYER0, { detail: 'topology' });
    const full = renderStructureMermaid(LAYER0, { detail: 'full' });
    const countArrows = (s: string) =>
      s.split('\n').filter((l) => /(-->|-.->|==>)/.test(l)).length;
    expect(countArrows(full)).toBe(LAYER0.edges.length);
    expect(countArrows(topology)).toBeLessThan(countArrows(full));
  });

  it('allows overriding flowchart direction', () => {
    expect(renderStructureMermaid(LIVE, { direction: 'LR' })).toMatch(
      /^flowchart LR\n/,
    );
    expect(renderStructureMermaid(BRIEFING_3, { direction: 'TD' })).toMatch(
      /^flowchart TD\n/,
    );
  });

  it('sanitizes reserved Mermaid keywords like "end" and escapes quotes/pipes in labels', () => {
    const spec: StructureSpec = {
      id: 'edge-case',
      pattern: 'gauntlet',
      mode: { kind: 'LIVE' },
      entry: 'start',
      nodes: [
        { id: 'start', target: atPage({ id: 'SOMMAIRE' }) },
        { id: 'end', target: atPage({ id: 'RESOLUTION' }) },
        { id: 'MODE:LIVE', target: atMode({ kind: 'LIVE' }) },
      ],
      edges: [
        {
          from: 'start',
          to: 'end',
          trigger: onChoice('say "hi" | wave'),
          guard: guard(['units'], () => true),
        },
        { from: 'end', to: 'MODE:LIVE', trigger: onKey('ENVOI') },
      ],
      checks: { terminals: ['MODE:LIVE'], mainThread: ['start', 'end'] },
    };

    const out = renderStructureMermaid(spec);
    // Reserved keyword `end` must not be emitted as a bare node id.
    expect(out).toContain('n_end("end")');
    expect(out).not.toMatch(/^\s+end\(/m);
    // Quotes and pipes in labels must be escaped.
    expect(out).toContain('say #quot;hi#quot; #124; wave [units]');
  });

  it('produces balanced subgraphs and deterministic output for every registered structure', () => {
    for (const spec of STRUCTURES) {
      const first = renderStructureMermaid(spec);
      const second = renderStructureMermaid(spec);
      expect(first).toBe(second);

      const opens = first
        .split('\n')
        .filter((l) => l.trim().startsWith('subgraph ')).length;
      const closes = first.split('\n').filter((l) => l.trim() === 'end').length;
      expect(closes).toBe(opens);
    }
  });
});

describe('renderProgressionMermaid', () => {
  it('derives the whole-game gauntlet of structures and skip edges from STRUCTURES', () => {
    const out = renderProgressionMermaid(STRUCTURES);
    expect(out).toMatch(/^flowchart LR\n/);
    // Main progression uses thick arrows.
    expect(out).toContain(
      'INBOX_CHECK ==>|"CONNECT / 3615 PRECOG"| BRIEFING_1',
    );
    expect(out).toContain('BRIEFING_1 ==>|"CLOSE"| BRIEFING_2');
    expect(out).toContain('BRIEFING_2 ==>|"CLOSE"| BRIEFING_3');
    expect(out).toContain('BRIEFING_3 ==>|"SKIP / CLOSE"| LIVE');
    // Skip edges use dashed arrows.
    expect(out).toContain('INBOX_CHECK -.->|"SKIP"| LIVE');
    expect(out).toContain('BRIEFING_1 -.->|"SKIP"| LIVE');
    expect(out).toContain('BRIEFING_2 -.->|"SKIP"| LIVE');
    // Endless loop-and-grow structure has a self-loop.
    expect(out).toContain('LIVE -->|"next issue (loop)"| LIVE');
  });
});

describe('renderStructuresMarkdown', () => {
  it('emits a Markdown document with progression and one mermaid block per structure', () => {
    const md = renderStructuresMarkdown(STRUCTURES);
    expect(md).toContain('# Narrative Structure Diagrams');
    expect(md).toContain('## Whole-game progression');
    for (const spec of STRUCTURES) {
      expect(md).toContain(`## \`${spec.id}\``);
    }
    const fenceCount = (md.match(/```mermaid/g) ?? []).length;
    expect(fenceCount).toBe(STRUCTURES.length + 1);
  });
});
