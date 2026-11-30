/**
 * 3615 Kiosque & public Teletel world services (ANNU, TAXI, FLEURS, STAGE).
 */
import type { Page } from 'videotex-ui';

import { COSTS, type PageId } from '../../game';
import { type TextRef, t, text } from '../../i18n';
import { dialerChrome } from '../chrome';
import { type FoldingPageBuilder, minutes, prose, verbatim } from '../format';
import { COL, ROW, WIDTH } from '../layout';
import {
  cost,
  header,
  hint,
  keyboardHint,
  lines,
  menuLabel,
  type ScreenModel,
} from './shared';

export interface KiosqueEntry {
  target: PageId;
  label: string;
}

/** Known Teletel services listed on the 3615 Kiosque screen. */
export function kiosqueEntries(): KiosqueEntry[] {
  const list: { target: PageId; ref: TextRef }[] = [
    {
      target: 'SERVICE_ANNU',
      ref: { id: 'menu.item.kiosque.annu', values: { cost: COSTS.ANNU } },
    },
    {
      target: 'SERVICE_TAXI',
      ref: { id: 'menu.item.kiosque.taxi', values: { cost: COSTS.TAXI } },
    },
    {
      target: 'SERVICE_FLEURS',
      ref: { id: 'menu.item.kiosque.fleurs', values: { cost: COSTS.FLEURS } },
    },
    {
      target: 'SERVICE_STAGE',
      ref: { id: 'menu.item.kiosque.stage', values: { cost: COSTS.STAGE } },
    },
    { target: 'SOMMAIRE', ref: { id: 'menu.item.kiosque.precog' } },
  ];
  return list.map(({ target, ref }) => ({ target, label: menuLabel(ref) }));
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
  hint(b, { id: 'footer.hint.kiosque' });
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
  service: 'TAXI' | 'FLEURS' | 'STAGE',
  m: ScreenModel,
  b: FoldingPageBuilder,
): Page {
  const loc = b.locale;
  const titleId =
    service === 'TAXI'
      ? 'header.title.serviceTaxi'
      : service === 'FLEURS'
        ? 'header.title.serviceFleurs'
        : 'header.title.serviceStage';
  const targetLabelId =
    service === 'TAXI'
      ? 'form.label.service.placeOrName'
      : service === 'FLEURS'
        ? 'form.label.service.place'
        : 'form.label.service.name';
  const explainId =
    service === 'TAXI'
      ? 'prose.service.taxi'
      : service === 'FLEURS'
        ? 'prose.service.fleurs'
        : 'prose.service.stage';

  header(b, t(titleId), b.fold(minutes(m.units)));
  b.moveTo(ROW.INTERVENTION_NAME - 1, COL.TEXT).print(
    verbatim(t(targetLabelId), loc, WIDTH.TEXT),
  );
  b.moveTo(ROW.INTERVENTION_CODE - 1, COL.TEXT).print(
    verbatim(t('form.label.service.when'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.INTERVENTION_CODE);
  lines(
    b,
    10,
    COL.TEXT,
    prose(t(explainId), loc, WIDTH.TEXT),
    { fg: 'cyan' },
    13,
  );
  cost(b, 15, COSTS[service]);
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
