/**
 * 3615 PRECOG Bureau pages: Bulletin, Case dossiers, Access Log, Forms,
 * Resolution, and Guide.
 */
import { COLS, type Page } from 'videotex-ui';

import { COSTS, type PrecogCase } from '../../game';
import { locale, type TextRef, t, text } from '../../i18n';
import { dispatchLine, type KeycapItem } from '../chrome';
import {
  column,
  type FoldingPageBuilder,
  fold,
  minutes,
  prose,
  statusLabel,
  verbatim,
} from '../format';
import {
  BULLETIN,
  COL,
  GUIDE_GLOSS_COL,
  MENU_LABEL_WIDTH,
  RESOLUTION,
  ROW,
  STATE_COLS,
  TARIFF_PAD_MIN,
  WIDTH,
} from '../layout';
import {
  blockRows,
  caseSummary,
  cost,
  header,
  hint,
  issueTag,
  keyboardHint,
  keycapHint,
  lines,
  menuLabel,
  type ScreenModel,
  unknownCase,
} from './shared';

/** Access-log lines the register page has room for (two rows each). */
const LOG_CAPACITY = 9;
/** Dossiers the resolution page has room for (three rows each). */
const RESOLUTION_CAPACITY = 5;

/** Case actions that no function key reaches; empty once the dossier is closed. */
export function caseItems(c: PrecogCase | null): string[] {
  if (c?.status !== 'PENDING') return [];
  return [
    menuLabel({
      id: 'menu.item.case.intervention',
      values: { cost: COSTS.INTERVENTION },
    }),
  ];
}

/**
 * Bulletin rows, as the Menu component prints them.
 *
 * Three columns that have to line up down the page, so every field is folded
 * before it is padded: `Œ` is one character raw and two printed, and padding
 * the raw value would shift the column by one for that row alone.
 */
export function bulletinItems(cases: readonly PrecogCase[]): string[] {
  const loc = locale.value;
  return cases.map((c) =>
    verbatim(
      `${column(c.id, BULLETIN.REF, loc)} ${column(c.name, BULLETIN.NAME, loc)} ${statusLabel(
        c.status,
        'menu',
      )}`,
      loc,
      MENU_LABEL_WIDTH,
    ),
  );
}

export function bulletin(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.bulletin'), issueTag(m));
  if (m.bulletin.length === 0) {
    b.moveTo(5, COL.TEXT).print(
      verbatim(t('row.bulletin.empty'), loc, WIDTH.TEXT),
    );
    keycapHint(b, [{ key: 'SOMMAIRE', label: t('keycap.index'), bg: 'white' }]);
    return b.build();
  }
  b.moveTo(3, COL.MENU_LABEL).print(
    verbatim(
      `${column(t('menu.column.ref'), WIDTH.BULLETIN_REF, loc)}${column(t('menu.column.subject'), WIDTH.BULLETIN_SUBJECT, loc)}${t(
        'menu.column.state',
      )}`,
      loc,
      MENU_LABEL_WIDTH,
    ),
    { fg: 'cyan' },
  );
  m.bulletin.forEach((c, i) => {
    // Row BULLETIN_FIRST + i * 3 is the Menu item itself.
    const row = ROW.BULLETIN_FIRST + i * ROW.BULLETIN_SPACING;
    b.moveTo(row + 1, COL.MENU_LABEL).print(
      verbatim(`${c.datetime}  ${c.place}`, loc, MENU_LABEL_WIDTH),
      { fg: 'white' },
    );
    b.moveTo(row + 2, COL.MENU_LABEL).print(
      verbatim(
        text({
          id: 'row.bulletin.amendments',
          values: { version: c.version, count: c.amendments.length },
        }),
        loc,
        MENU_LABEL_WIDTH,
      ),
      { fg: c.amendments.length > 0 ? 'magenta' : 'green' },
    );
  });
  if (m.mode.kind !== 'LIVE' && !m.capabilities.log) {
    keycapHint(b, [
      { key: 'ENVOI', label: t('keycap.open'), bg: 'cyan' },
      { key: 'SOMMAIRE', label: t('keycap.index'), bg: 'white' },
      { key: '?', label: t('keycap.keys'), bg: 'yellow' },
    ]);
  } else {
    const suiteBg =
      m.mode.kind === 'BRIEFING' && m.mode.stage === 3 ? 'yellow' : 'cyan';
    keycapHint(b, [
      { key: 'ENVOI', label: t('keycap.open'), bg: 'cyan' },
      { key: 'SUITE', label: t('keycap.next'), bg: suiteBg },
      { key: 'SOMMAIRE', label: t('keycap.index'), bg: 'white' },
    ]);
  }
  return b.build();
}

export function casePage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const c = m.currentCase;
  if (!c) return unknownCase(b, { id: 'header.title.unknownCase' });
  const index = Math.min(m.page.index ?? 0, Math.max(0, m.caseView.length - 1));
  const view = m.caseView[index];
  header(b, c.id, `${index + 1}/${Math.max(1, m.caseView.length)}`);
  if (!view) {
    b.moveTo(5, COL.TEXT).print(verbatim(t('row.case.empty'), loc, WIDTH.TEXT));
    hint(b, { id: 'footer.hint.caseEmpty' });
    return b.build();
  }
  b.moveTo(3, COL.TEXT).print(
    verbatim(text(view.title), loc, WIDTH.TEXT_MARGIN),
    {
      fg: 'yellow',
    },
  );
  lines(b, 5, 0, blockRows(view.body, COLS), undefined, 18);
  b.moveTo(19, COL.TEXT).print(
    verbatim(
      text({
        id: 'row.case.state',
        values: {
          status: column(statusLabel(c.status, 'case'), STATE_COLS, loc),
          version: c.version,
          date: c.datetime,
        },
      }),
      loc,
      WIDTH.TEXT,
    ),
    { fg: 'green' },
  );
  if (c.status === 'PENDING' && m.caseActivity) {
    const a = m.caseActivity;
    const filed = a.annulled
      ? 'row.case.filed.annulation'
      : a.corrected
        ? 'row.case.filed.correction'
        : a.intervention
          ? 'row.case.filed.intervention'
          : null;
    if (filed) {
      b.moveTo(20, COL.TEXT).print(verbatim(t(filed), loc, WIDTH.TEXT), {
        fg: 'yellow',
      });
    }
  }
  // Row CASE_MENU carries the Menu component when the dossier is open.
  if (c.status !== 'PENDING') {
    hint(b, { id: 'footer.hint.caseClosed' });
  } else if (!m.capabilities.correction && !m.capabilities.annulation) {
    hint(b, { id: 'footer.hint.caseStage1' });
  } else if (m.capabilities.correction && !m.capabilities.annulation) {
    hint(
      b,
      {
        id: 'footer.hint.caseStage2',
        values: { correction: COSTS.CORRECTION },
      },
      'yellow',
    );
  } else {
    hint(
      b,
      {
        id: 'footer.hint.caseOpen',
        values: { correction: COSTS.CORRECTION, annul: COSTS.ANNULATION },
      },
      m.mode.kind === 'BRIEFING' && m.mode.stage === 3 ? 'yellow' : 'cyan',
    );
  }
  return b.build();
}

export function logPage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.journal'), issueTag(m));
  b.moveTo(3, COL.TEXT).print(
    verbatim(t('row.journal.subtitle'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  const logKeycaps: KeycapItem[] = m.capabilities.mailbox
    ? [
        { key: 'SUITE', label: t('keycap.next'), bg: 'cyan' },
        { key: 'RETOUR', label: t('keycap.back'), bg: 'white' },
        { key: 'SOMMAIRE', label: t('keycap.index'), bg: 'white' },
      ]
    : [
        { key: 'SOMMAIRE', label: t('keycap.index'), bg: 'white' },
        { key: 'RETOUR', label: t('keycap.back'), bg: 'cyan' },
      ];
  if (m.log.length === 0) {
    b.moveTo(5, COL.TEXT).print(
      verbatim(t('row.journal.empty'), loc, WIDTH.TEXT),
    );
    keycapHint(b, logKeycaps);
    return b.build();
  }
  const shown = m.log.slice(-LOG_CAPACITY);
  shown.forEach((entry, i) => {
    const row = 5 + i * 2;
    b.moveTo(row, COL.TEXT).print(
      verbatim(
        text({
          id: 'row.journal.entry',
          values: {
            time: entry.timestamp,
            ref: entry.caseId ?? t('row.journal.service'),
          },
        }),
        loc,
        WIDTH.TEXT,
      ),
      { fg: 'cyan' },
    );
    b.moveTo(row + 1, COL.TEXT + 1).print(
      verbatim(text(entry.text), loc, WIDTH.INDENTED),
    );
  });
  keycapHint(b, logKeycaps);
  return b.build();
}

export function messageForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.messageForm'), b.fold(minutes(m.units)));
  // Rows MESSAGE_TO and MESSAGE_BODY carry the InputField components: first
  // on the page, so the phone keyboard cannot cover what is being typed.
  b.moveTo(ROW.MESSAGE_TO, COL.TEXT).print(
    verbatim(
      t('form.label.message.recipient'),
      loc,
      COL.MESSAGE_TO - COL.TEXT - 1,
    ),
  );
  b.moveTo(ROW.MESSAGE_BODY - 1, COL.TEXT).print(
    verbatim(t('form.label.message.text'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.MESSAGE_BODY);
  lines(b, 8, COL.TEXT, prose(t('prose.message.explain'), loc, WIDTH.TEXT), {
    fg: 'cyan',
  });
  cost(b, 10, COSTS.MESSAGE);
  b.moveTo(12, COL.TEXT).print(
    verbatim(t('row.message.trace'), loc, WIDTH.TEXT),
    { fg: 'magenta' },
  );
  b.moveTo(13, COL.TEXT).print(
    verbatim(
      text({ id: 'row.message.traceLine', values: { name: m.playerName } }),
      loc,
      WIDTH.TEXT_MARGIN,
    ),
    { fg: 'magenta' },
  );
  hint(b, { id: 'footer.hint.formSend' });
  return b.build();
}

export function correctionForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const c = m.currentCase;
  if (!c) return unknownCase(b, { id: 'header.title.correctionForm' });
  header(b, t('header.title.correctionForm'), c.id);
  // Row CORRECTION_FIELD carries the InputField component, above the summary
  // of the dossier so the phone keyboard cannot cover it.
  b.moveTo(ROW.CORRECTION_FIELD - 1, COL.TEXT).print(
    verbatim(t('form.label.correction.reason'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.CORRECTION_FIELD);
  caseSummary(b, c, 7);
  lines(
    b,
    12,
    COL.TEXT,
    prose(t('prose.correction.explain'), loc, WIDTH.TEXT),
    { fg: 'magenta' },
    15,
  );
  cost(b, 16, COSTS.CORRECTION);
  hint(b, { id: 'footer.hint.formSend' });
  return b.build();
}

export function annulationForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const c = m.currentCase;
  if (!c) return unknownCase(b, { id: 'header.title.annulationForm' });
  header(b, t('header.title.annulationForm'), c.id);
  caseSummary(b, c, 3);
  lines(
    b,
    9,
    COL.TEXT,
    prose(t('prose.annulation.confirm'), loc, WIDTH.TEXT),
    { fg: 'white' },
    11,
  );
  lines(
    b,
    12,
    COL.TEXT,
    prose(t('prose.annulation.trace'), loc, WIDTH.TEXT),
    { fg: 'magenta' },
    14,
  );
  cost(b, 15, COSTS.ANNULATION);
  hint(b, { id: 'footer.hint.formConfirm' });
  return b.build();
}

export function interventionForm(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const c = m.currentCase;
  if (!c) return unknownCase(b, { id: 'header.title.interventionForm' });
  header(b, t('header.title.interventionForm'), c.id);
  // Rows INTERVENTION_NAME and INTERVENTION_CODE carry the InputFields, at the
  // top of the page so the phone keyboard cannot cover either zone.
  b.moveTo(ROW.INTERVENTION_NAME - 1, COL.TEXT).print(
    verbatim(t('form.label.intervention.name'), loc, WIDTH.TEXT),
  );
  b.moveTo(ROW.INTERVENTION_CODE - 1, COL.TEXT).print(
    verbatim(t('form.label.intervention.place'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.INTERVENTION_CODE);
  b.moveTo(9, COL.TEXT).print(
    verbatim(
      text({ id: 'row.summary.ref', values: { ref: c.id } }),
      loc,
      WIDTH.TEXT_MARGIN,
    ),
    { fg: 'yellow' },
  );
  lines(
    b,
    11,
    COL.TEXT,
    prose(t('prose.intervention.explain'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
    14,
  );
  cost(b, 15, COSTS.INTERVENTION);
  lines(
    b,
    17,
    COL.TEXT,
    prose(t('prose.intervention.trace'), loc, WIDTH.TEXT),
    { fg: 'magenta' },
    18,
  );
  hint(b, { id: 'footer.hint.formTransmit' });
  return b.build();
}

export function resolution(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const r = m.resolution;
  if (!r) {
    header(b, t('header.title.resolutionNone'), '');
    b.moveTo(5, COL.TEXT).print(
      verbatim(t('row.resolution.none'), loc, WIDTH.TEXT),
    );
    hint(b, { id: 'footer.hint.resolutionNone' });
    return b.build();
  }
  header(
    b,
    r.briefing
      ? text({
          id: 'header.title.resolutionTutorial',
          values: { stage: r.briefing.stage },
        })
      : text({ id: 'header.title.resolution', values: { issue: r.issue } }),
    b.fold(minutes(m.units)),
  );
  b.moveTo(3, COL.TEXT).print(
    verbatim(t('row.resolution.intro'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  r.changes.slice(0, RESOLUTION_CAPACITY).forEach((change, i) => {
    const row = 5 + i * 3;
    const moved = change.from !== change.to;
    b.moveTo(row, COL.TEXT).print(
      verbatim(
        `${column(change.caseId, RESOLUTION.REF, loc)}${column(
          statusLabel(change.from, 'resolution'),
          STATE_COLS,
          loc,
        )}${RESOLUTION.ARROW}${statusLabel(change.to, 'resolution')}`,
        loc,
        WIDTH.TEXT,
      ),
      { fg: moved ? 'yellow' : 'white' },
    );
    lines(
      b,
      row + 1,
      COL.TEXT + 1,
      prose(text(change.reason), loc, WIDTH.INDENTED).slice(0, 2),
      { fg: 'green' },
      20,
    );
  });
  if (r.playerNamed) {
    lines(
      b,
      21,
      COL.TEXT,
      prose(t('prose.resolution.named'), loc, WIDTH.TEXT),
      {
        fg: 'red',
        blink: true,
      },
    );
  } else if (r.briefing?.outcome === 'HANDOFF') {
    dispatchLine(
      b,
      21,
      COL.TEXT,
      t('badge.vallois'),
      t('prose.tutorial.handoff'),
      { badgeBg: 'green', bodyFg: 'green' },
    );
  } else if (r.briefing?.outcome === 'PASSED') {
    dispatchLine(
      b,
      21,
      COL.TEXT,
      t('badge.vallois'),
      t('prose.tutorial.passed'),
      { badgeBg: 'cyan', bodyFg: 'green' },
    );
  } else if (r.briefing?.outcome === 'RETRY') {
    dispatchLine(
      b,
      21,
      COL.TEXT,
      t('badge.vallois'),
      t('prose.tutorial.retry'),
      { badgeBg: 'yellow', bodyFg: 'yellow' },
    );
  } else {
    lines(
      b,
      21,
      COL.TEXT,
      prose(t('prose.resolution.notNamed'), loc, WIDTH.TEXT),
      { fg: 'green' },
    );
  }
  hint(
    b,
    r.briefing && r.briefing.outcome !== 'HANDOFF'
      ? { id: 'footer.hint.resolutionTutorial' }
      : { id: 'footer.hint.resolution' },
  );
  return b.build();
}

/**
 * The eight Minitel keys and what each does here.
 *
 * The key names are legends printed on a Minitel 1B keyboard, not words of
 * French, so they are the same in every language; only the gloss is
 * translated. The dots are drawn to a fixed column rather than typed into the
 * catalog, which is what keeps the legend aligned when the gloss changes.
 */
const GUIDE_KEYS: readonly { name: string; gloss: TextRef }[] = [
  { name: 'SOMMAIRE', gloss: { id: 'guide.key.sommaire' } },
  {
    name: 'GUIDE',
    gloss: { id: 'guide.key.guide', values: { cost: COSTS.GUIDE } },
  },
  { name: 'SUITE', gloss: { id: 'guide.key.suite' } },
  { name: 'RETOUR', gloss: { id: 'guide.key.retour' } },
  { name: 'REPETITION', gloss: { id: 'guide.key.repetition' } },
  { name: 'CORRECTION', gloss: { id: 'guide.key.correction' } },
  { name: 'ANNULATION', gloss: { id: 'guide.key.annulation' } },
  { name: 'ENVOI', gloss: { id: 'guide.key.envoi' } },
];

function guideKeyRows(): string[] {
  return GUIDE_KEYS.map(({ name, gloss }) => {
    const dots = '.'.repeat(Math.max(1, GUIDE_GLOSS_COL - 2 - name.length));
    return `${name} ${dots} ${text(gloss)}`;
  });
}

/**
 * The tariff table: two columns, so the first is padded rather than spaced.
 *
 * The width is the widest first cell plus a blank, floored at the 16
 * (`TARIFF_PAD_MIN`, src/ui/layout.ts) the
 * French table has always used. Hard-coding 16 was enough until
 * `CORRECTION 6 MIN` arrived and filled it exactly, leaving `CANCEL 1 MIN`
 * glued to it; a width derived from the cells cannot do that in any language.
 */
function tariffRows(): string[] {
  const loc = locale.value;
  const cell = (
    id:
      | 'guide.tariff.read'
      | 'guide.tariff.message'
      | 'guide.tariff.correction'
      | 'guide.tariff.annulation'
      | 'guide.tariff.intervention',
    units: number,
  ) => text({ id, values: { amount: minutes(units) } });

  const pairs: [string, string][] = [
    [
      cell('guide.tariff.read', COSTS.READ_CASE),
      cell('guide.tariff.message', COSTS.MESSAGE),
    ],
    [
      cell('guide.tariff.correction', COSTS.CORRECTION),
      cell('guide.tariff.annulation', COSTS.ANNULATION),
    ],
  ];
  const width = Math.max(
    TARIFF_PAD_MIN,
    ...pairs.map(([left]) => fold(left, loc).length + 1),
  );
  return [
    ...pairs.map(([left, right]) => `${column(left, width, loc)}${right}`),
    cell('guide.tariff.intervention', COSTS.INTERVENTION),
  ];
}

export function guide(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.guide'), b.fold(minutes(m.units)));
  b.moveTo(3, COL.TEXT).print(verbatim(t('row.guide.keys'), loc, WIDTH.TEXT), {
    fg: 'cyan',
  });
  lines(b, 5, COL.TEXT, guideKeyRows());
  b.moveTo(14, COL.TEXT).print(
    verbatim(t('row.guide.tariffs'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  lines(b, 15, COL.TEXT, tariffRows(), undefined, 17);
  lines(b, 19, COL.TEXT, prose(t('prose.guide.notice'), loc, WIDTH.TEXT), {
    fg: 'magenta',
  });
  keycapHint(b, [
    { key: 'RETOUR', label: t('keycap.back'), bg: 'cyan' },
    { key: 'SOMMAIRE', label: t('keycap.index'), bg: 'white' },
  ]);
  return b.build();
}
