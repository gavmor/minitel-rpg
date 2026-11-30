import type { TextRef } from '../i18n/ids';
import type { PrecogCase } from './types.js';

/**
 * One block of a case screen, and how it may be set.
 *
 * The distinction is the whole reason the migration could drop `join('\n')`:
 * `prose` is re-flowed by `wrap()` at the render boundary, `verbatim` and
 * `rule` keep the shape they were given. A translation that grows re-wraps its
 * paragraphs and leaves the rules and the column-aligned header alone.
 */
export type CaseViewBlock =
  | { mode: 'prose'; text: TextRef }
  | { mode: 'verbatim'; text: TextRef }
  | { mode: 'rule' }
  | { mode: 'blank' };

/** One SUITE-reachable screen inside a case. */
export interface CaseViewPage {
  kind: 'REPORT' | 'READING' | 'AMENDMENTS';
  title: TextRef;
  body: CaseViewBlock[];
}

/**
 * The SUITE-reachable screens of a case: the majority report first, then one
 * screen per precog reading, then the amendment trail if there is one.
 *
 * Every screen is a list of blocks rather than a block of text. The report's
 * heading, rule and SUJET / FAIT PREVU / DATE lines are built here from the
 * case's own fields, so they are the same three lines in both languages and
 * the narrative under them is the only part `wrap()` re-flows.
 */
export function caseView(c: PrecogCase | undefined): CaseViewPage[] {
  if (!c) return [];
  const total = c.majorityReport.length;
  const pages: CaseViewPage[] = c.majorityReport.map((body, i) => {
    const heading: TextRef =
      i === 0
        ? { id: 'report.heading', values: { ref: c.id, version: c.version } }
        : { id: 'report.heading.continued', values: { ref: c.id } };
    const blocks: CaseViewBlock[] = [
      { mode: 'verbatim', text: heading },
      { mode: 'rule' },
    ];
    if (i === 0) {
      blocks.push(
        {
          mode: 'prose',
          text: { id: 'report.subject', values: { name: c.name } },
        },
        {
          mode: 'prose',
          text: { id: 'report.offence', values: { offence: c.offence } },
        },
        {
          mode: 'verbatim',
          text: {
            id: 'report.when',
            values: { date: c.datetime, place: c.place },
          },
        },
      );
    }
    blocks.push({ mode: 'blank' }, { mode: 'prose', text: body });
    return {
      kind: 'REPORT',
      title: {
        id: 'row.case.reportTitle',
        values: { ref: c.id, page: i + 1, total },
      },
      body: blocks,
    };
  });
  for (const r of c.precogReadings) {
    pages.push({
      kind: 'READING',
      title: {
        id: 'row.case.readingTitle',
        values: {
          ref: c.id,
          precog: r.precog,
          dissenting: r.dissenting ? 'yes' : 'no',
        },
      },
      body: [{ mode: 'prose', text: r.text }],
    });
  }
  if (c.amendments.length > 0) {
    pages.push({
      kind: 'AMENDMENTS',
      title: {
        id: 'row.case.amendmentsTitle',
        values: { ref: c.id, version: c.version },
      },
      body: c.amendments.map((text) => ({ mode: 'prose' as const, text })),
    });
  }
  return pages;
}
