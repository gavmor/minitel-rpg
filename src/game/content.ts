import type {
  AccessLogEntry,
  BriefingStage,
  DirectoryEntry,
  InboxItem,
  PrecogCase,
} from './types.js';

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
      setting: 'PRIVATE',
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
      setting: 'PRIVATE',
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
      setting: 'PUBLIC',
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
    setting: 'PRIVATE',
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

/**
 * Layer 0 (`INBOX_CHECK` mode): consumer junk mail clogging the terminal inbox.
 * Clearing it teaches menu selection, SUITE/RETOUR paging, and ANNULATION.
 */
export function seedJunkMail(): InboxItem[] {
  return [
    {
      id: 'JUNK-1',
      sender: { id: 'content.junk1.sender' },
      subject: { id: 'content.junk1.subject' },
      pages: [{ id: 'content.junk1.page.1' }, { id: 'content.junk1.page.2' }],
    },
    {
      id: 'JUNK-2',
      sender: { id: 'content.junk2.sender' },
      subject: { id: 'content.junk2.subject' },
      pages: [{ id: 'content.junk2.page.1' }],
    },
  ];
}

/**
 * Layer 1 (`BRIEFING` mode): Vallois's three single-file handoff shifts.
 *   1 — PC-4410 (TRUE)        -> INTERVENTION
 *   2 — PC-4411 (FALSE)       -> CORRECTION
 *   3 — PC-4412 (SELF_CAUSED) -> ACCESS LOG (LAMBERT) + ANNULATION
 */
export function briefingCases(
  stage: BriefingStage,
  issue: number,
): PrecogCase[] {
  switch (stage) {
    case 1:
      return [
        {
          id: 'PC-4410',
          name: 'BERNARD, LUC',
          datetime: '10/03 18:15',
          place: 'PL. 75005-A',
          offence: { id: 'content.4410.offence' },
          status: 'PENDING',
          issue,
          version: 1,
          amendments: [],
          isPlayer: false,
          truth: 'TRUE',
          majorityReport: [{ id: 'content.4410.report.1' }],
          precogReadings: [
            {
              precog: 'DONNA',
              dissenting: false,
              text: { id: 'content.4410.reading.donna' },
            },
            {
              precog: 'MIKE',
              dissenting: false,
              text: { id: 'content.4410.reading.mike' },
            },
            {
              precog: 'JERRY',
              dissenting: false,
              text: { id: 'content.4410.reading.jerry' },
            },
          ],
        },
      ];
    case 2:
      return [
        {
          id: 'PC-4411',
          name: 'MOREL, JEANNE',
          datetime: '11/03 09:30',
          place: 'PL. 69002-C',
          offence: { id: 'content.4411.offence' },
          status: 'PENDING',
          issue,
          version: 3,
          amendments: [
            { id: 'content.4411.amendment.2' },
            { id: 'content.4411.amendment.3' },
          ],
          isPlayer: false,
          truth: 'FALSE',
          majorityReport: [{ id: 'content.4411.report.1' }],
          precogReadings: [
            {
              precog: 'DONNA',
              dissenting: false,
              text: { id: 'content.4411.reading.donna' },
            },
            {
              precog: 'MIKE',
              dissenting: true,
              text: { id: 'content.4411.reading.mike' },
            },
            {
              precog: 'JERRY',
              dissenting: true,
              text: { id: 'content.4411.reading.jerry' },
            },
          ],
        },
      ];
    case 3:
      return [
        {
          id: 'PC-4412',
          name: 'LAMBERT, PAUL',
          datetime: '12/03 21:00',
          place: 'PL. 75011-A',
          offence: { id: 'content.4412.offence' },
          status: 'PENDING',
          issue,
          version: 2,
          amendments: [{ id: 'content.4412.amendment.2' }],
          isPlayer: false,
          truth: 'SELF_CAUSED',
          majorityReport: [{ id: 'content.4412.report.1' }],
          precogReadings: [
            {
              precog: 'DONNA',
              dissenting: false,
              text: { id: 'content.4412.reading.donna' },
            },
            {
              precog: 'MIKE',
              dissenting: false,
              text: { id: 'content.4412.reading.mike' },
            },
            {
              precog: 'JERRY',
              dissenting: true,
              text: { id: 'content.4412.reading.jerry' },
            },
          ],
        },
      ];
  }
}

/** Pre-seeded Access Log entries for a briefing shift (Stage 3: LAMBERT). */
export function briefingSeedLog(
  stage: BriefingStage,
  issue: number,
  stamp: string,
  nextSeq: () => number,
): AccessLogEntry[] {
  if (stage !== 3) return [];
  return [
    {
      seq: nextSeq(),
      issue,
      caseId: 'PC-4412',
      kind: 'CONSULTE',
      actor: 'LAMBERT',
      timestamp: stamp,
      text: { id: 'log.consulte', values: { actor: 'LAMBERT' } },
    },
  ];
}

/**
 * Seeded `3611 ANNU` electronic directory records.
 *
 * Looking up `VERMEIL, SOLANGE` reveals her real workplace (`PL. 75012-B`),
 * contradicting `PC-4418`'s amended `PL. 92044-A` with 0% Bureau exposure.
 */
export function seedDirectory(): DirectoryEntry[] {
  return [
    {
      name: 'MARCHAND, CLAUDE',
      place: 'PL. 75015-C',
      occupation: { id: 'content.annu.marchand' },
    },
    {
      name: 'VERMEIL, SOLANGE',
      place: 'PL. 75012-B',
      occupation: { id: 'content.annu.vermeil' },
    },
    {
      name: 'TOUSSAINT, HENRI',
      place: 'PL. 75011-B',
      occupation: { id: 'content.annu.toussaint' },
    },
    {
      name: 'BERNARD, LUC',
      place: 'PL. 75005-A',
      occupation: { id: 'content.annu.bernard' },
    },
    {
      name: 'LAMBERT, PAUL',
      place: 'PL. 75011-A',
      occupation: { id: 'content.annu.lambert' },
    },
  ];
}
