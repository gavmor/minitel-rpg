/**
 * 3615 Kiosque & public Teletel world services (ANNU, TAXI, FLEURS, STAGE).
 */
import type { Page } from 'videotex-ui';

import {
  COSTS,
  type PageId,
  SERVICE_BY_ID,
  SERVICES,
  type WorldActionServiceId,
} from '../../game';
import { type TextRef, t, text } from '../../i18n';
import { dialerChrome } from '../chrome';
import { type FoldingPageBuilder, minutes, prose, verbatim } from '../format';
import { COL, ROW, WIDTH } from '../layout';
import {
  cost,
  header,
  hint,
  keyboardHint,
  keycapHint,
  lines,
  menuLabel,
  type ScreenModel,
} from './shared';

export interface KiosqueEntry {
  target: PageId;
  label: string;
}

/** Known Teletel services listed on the 3615 Kiosque screen, derived from {@link SERVICES}. */
export function kiosqueEntries(): KiosqueEntry[] {
  return SERVICES.map((spec) => {
    const ref: TextRef =
      spec.cost > 0
        ? { id: spec.i18n.menu, values: { cost: spec.cost } }
        : { id: spec.i18n.menu };
    return { target: spec.pageId, label: menuLabel(ref) };
  });
}

export function kiosquePage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.kiosque'), b.fold(minutes(m.units)));
  dialerChrome(
    b,
    ROW.CORRECTION_FIELD - 1,
    ROW.CORRECTION_FIELD,
    COL.TEXT,
    t('form.label.kiosque.code'),
    WIDTH.TEXT,
  );
  keyboardHint(b, ROW.CORRECTION_FIELD);
  b.moveTo(7, COL.TEXT).print(
    verbatim(t('row.kiosque.known'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  // Rows 9..13 carry the Kiosque Menu component.
  lines(
    b,
    16,
    COL.TEXT,
    prose(t('prose.kiosque.notice'), loc, WIDTH.TEXT),
    { fg: 'green' },
    19,
  );
  keycapHint(b, [
    { key: 'ENVOI', label: t('keycap.open'), bg: 'cyan' },
    { key: 'ANNUL.', label: t('keycap.back'), bg: 'white' },
  ]);
  return b.build();
}

export function serviceAnnuPage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.serviceAnnu'), b.fold(minutes(m.units)));
  b.moveTo(ROW.CORRECTION_FIELD - 1, COL.TEXT).print(
    verbatim(t('form.label.annu.query'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.CORRECTION_FIELD);
  cost(b, 7, COSTS.ANNU);
  if (m.lastDirectoryQuery !== null) {
    if (m.lastDirectoryResults.length === 0) {
      b.moveTo(9, COL.TEXT).print(
        verbatim(t('row.annu.empty'), loc, WIDTH.TEXT),
        { fg: 'yellow' },
      );
    } else {
      m.lastDirectoryResults.slice(0, 3).forEach((entry, i) => {
        const row = 9 + i * 4;
        b.moveTo(row, COL.TEXT).print(verbatim(entry.name, loc, WIDTH.TEXT), {
          fg: 'yellow',
        });
        b.moveTo(row + 1, COL.TEXT).print(
          verbatim(entry.place, loc, WIDTH.TEXT),
          { fg: 'cyan' },
        );
        b.moveTo(row + 2, COL.TEXT).print(
          verbatim(text(entry.occupation), loc, WIDTH.TEXT),
        );
      });
    }
  }
  hint(b, { id: 'footer.hint.formSend' });
  return b.build();
}

export function worldServicePage(
  service: WorldActionServiceId,
  m: ScreenModel,
  b: FoldingPageBuilder,
): Page {
  const loc = b.locale;
  const spec = SERVICE_BY_ID[service];

  header(b, t(spec.i18n.header), b.fold(minutes(m.units)));
  if (spec.i18n.targetLabel) {
    b.moveTo(ROW.INTERVENTION_NAME - 1, COL.TEXT).print(
      verbatim(t(spec.i18n.targetLabel), loc, WIDTH.TEXT),
    );
  }
  b.moveTo(ROW.INTERVENTION_CODE - 1, COL.TEXT).print(
    verbatim(t('form.label.service.when'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.INTERVENTION_CODE);
  if (spec.i18n.explain) {
    lines(
      b,
      10,
      COL.TEXT,
      prose(t(spec.i18n.explain), loc, WIDTH.TEXT),
      { fg: 'cyan' },
      13,
    );
  }
  cost(b, 15, spec.cost);
  lines(
    b,
    17,
    COL.TEXT,
    prose(t('prose.kiosque.notice'), loc, WIDTH.TEXT),
    { fg: 'green' },
    20,
  );
  hint(b, { id: 'footer.hint.formConfirm' });
  return b.build();
}
