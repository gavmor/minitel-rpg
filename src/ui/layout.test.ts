import { describe, expect, it } from 'vitest';
import { COLS, ROWS } from 'videotex-ui';

import { createCatalogSchema, resolveConstraint } from '../i18n/schema';
import { GEOMETRY, SCREEN, WIDTH, widthsOf } from './layout';
import { messageWidth } from './status';

describe('layout', () => {
  it('takes the page size from the kit', () => {
    expect(SCREEN).toEqual({ cols: COLS, rows: ROWS });
  });

  it('derives the widths the renderer has always drawn at', () => {
    // Pinned so that moving a column is a decision with a diff, not a side
    // effect: these are the numbers `pages.ts` carried as `COLS - 3` and kin.
    expect(WIDTH).toMatchObject({
      TEXT: 39,
      TEXT_MARGIN: 38,
      INDENTED: 37,
      MENU_LABEL: 35,
      HEADER_TITLE: 28,
      HEADER_TAG: 9,
      TITLE_BANNER: 19,
      ZONE_LABEL: 13,
      MAILBOX_TO: 25,
      GUIDE_GLOSS: 26,
      TARIFF_CELL: 19,
      BULLETIN_REF: 8,
      BULLETIN_SUBJECT: 19,
      BULLETIN_STATE: 8,
      STATE_WORD: 9,
    });
  });

  it('is a pure function of the geometry', () => {
    const moved = widthsOf({
      ...GEOMETRY,
      col: { ...GEOMETRY.col, MENU_LABEL: 6 },
    });

    expect(moved.MENU_LABEL).toBe(WIDTH.MENU_LABEL - 2);
    expect(moved.TEXT).toBe(WIDTH.TEXT);
  });

  it('is what the manifest is built from, not a copy of it', () => {
    const moved = {
      ...GEOMETRY,
      col: { ...GEOMETRY.col, MENU_LABEL: 6 },
    };

    expect(resolveConstraint('menu.item.case.intervention').maxCols).toBe(
      WIDTH.MENU_LABEL,
    );
    expect(
      createCatalogSchema(moved)['menu.item.case.intervention'],
    ).toMatchObject({ maxCols: WIDTH.MENU_LABEL - 2 });
  });

  it('is what the service row is measured with', () => {
    expect(messageWidth('999 MIN')).toBe(WIDTH.SERVICE_MESSAGE);
  });
});
