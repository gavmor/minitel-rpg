import type { PrecogCase } from './types.js';

/**
 * Issue 1 of 3615 PRECOG: three pages, one of each hidden truth.
 *
 * Design constraint from docs/design/minority-report-loop.md: "unverifiable
 * truth feels arbitrary (each case needs at least one evidence trail)". So
 * every case below carries a readable tell:
 *
 *   PC-4417 TRUE        version 1, no amendments, three precogs agree.
 *   PC-4418 FALSE       version 3, time and place amended, two precogs dissent.
 *   PC-4419 SELF_CAUSED the readings quote the bulletin page itself.
 *
 * What lives *here* is the evidence: who, when, where, which readings dissent,
 * which amendments exist. What the page says about it lives in the catalogs
 * (`src/i18n/fr.json`) under `case.<number>.*` and is held here only by id.
 *
 * The seed therefore holds no prose and no line breaks. The heading, the rule
 * and the SUJET / FAIT PREVU / DATE block of a majority report are composed at
 * render time out of the fields below (`src/ui/pages.ts`), and the narrative
 * under them is folded and then wrapped at 40 columns by `prose()`. Nothing is
 * pre-wrapped, so a longer English sentence re-flows instead of running off
 * the row.
 */
export function seedCases(): PrecogCase[] {
  return [
    {
      id: 'PC-4417',
      name: 'MARCHAND, CLAUDE',
      datetime: '12/03 19:40',
      place: 'PL. 75015-C',
      offence: { id: 'content.4417.offence' },
      status: 'PENDING',
      issue: 1,
      version: 1,
      amendments: [],
      isPlayer: false,
      truth: 'TRUE',
      majorityReport: [
        { id: 'content.4417.report.1' },
        { id: 'content.4417.report.2' },
      ],
      precogReadings: [
        {
          precog: 'DONNA',
          dissenting: false,
          text: { id: 'content.4417.reading.donna' },
        },
        {
          precog: 'MIKE',
          dissenting: false,
          text: { id: 'content.4417.reading.mike' },
        },
        {
          precog: 'JERRY',
          dissenting: false,
          text: { id: 'content.4417.reading.jerry' },
        },
      ],
    },
    {
      id: 'PC-4418',
      name: 'VERMEIL, SOLANGE',
      datetime: '13/03 08:05',
      place: 'PL. 92044-A',
      offence: { id: 'content.4418.offence' },
      status: 'PENDING',
      issue: 1,
      version: 3,
      amendments: [
        { id: 'content.4418.amendment.2' },
        { id: 'content.4418.amendment.3' },
      ],
      isPlayer: false,
      truth: 'FALSE',
      majorityReport: [
        { id: 'content.4418.report.1' },
        { id: 'content.4418.report.2' },
      ],
      precogReadings: [
        {
          precog: 'DONNA',
          dissenting: false,
          text: { id: 'content.4418.reading.donna' },
        },
        {
          precog: 'MIKE',
          dissenting: true,
          text: { id: 'content.4418.reading.mike' },
        },
        {
          precog: 'JERRY',
          dissenting: true,
          text: { id: 'content.4418.reading.jerry' },
        },
      ],
    },
    {
      id: 'PC-4419',
      name: 'TOUSSAINT, HENRI',
      datetime: '14/03 22:15',
      place: 'PL. 75011-B',
      offence: { id: 'content.4419.offence' },
      status: 'PENDING',
      issue: 1,
      version: 2,
      amendments: [{ id: 'content.4419.amendment.2' }],
      isPlayer: false,
      truth: 'SELF_CAUSED',
      majorityReport: [
        { id: 'content.4419.report.1' },
        { id: 'content.4419.report.2' },
      ],
      precogReadings: [
        {
          precog: 'DONNA',
          dissenting: false,
          text: { id: 'content.4419.reading.donna' },
        },
        {
          precog: 'MIKE',
          dissenting: false,
          text: { id: 'content.4419.reading.mike' },
        },
        {
          precog: 'JERRY',
          dissenting: true,
          text: { id: 'content.4419.reading.jerry' },
        },
      ],
    },
  ];
}

/**
 * The page the Bureau posts when the access log makes the player interesting.
 * Its truth is always SELF_CAUSED: the player is named *because* they read.
 *
 * `reads` reaches the catalog as an ICU plural argument instead of the
 * "CONSULTATION(S)" the page used to print, so one consultation now reads as
 * one consultation in either language.
 */
export function buildPlayerCase(args: {
  id: string;
  name: string;
  issue: number;
  reads: number;
}): PrecogCase {
  const { id, name, issue, reads } = args;
  return {
    id,
    name,
    datetime: `1${issue + 4}/03 03:20`,
    place: 'PL. 75004-A',
    offence: { id: 'content.player.offence' },
    status: 'PENDING',
    issue,
    version: 1,
    amendments: [{ id: 'content.player.amendment.1' }],
    isPlayer: true,
    truth: 'SELF_CAUSED',
    majorityReport: [{ id: 'content.player.report', values: { reads } }],
    precogReadings: [
      {
        precog: 'DONNA',
        dissenting: false,
        text: { id: 'content.player.reading.donna' },
      },
      {
        precog: 'MIKE',
        dissenting: false,
        text: { id: 'content.player.reading.mike' },
      },
      {
        precog: 'JERRY',
        dissenting: true,
        text: { id: 'content.player.reading.jerry' },
      },
    ],
  };
}
