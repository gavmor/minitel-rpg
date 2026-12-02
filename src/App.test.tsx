import { act, cleanup, render, screen } from '@testing-library/preact';
import { ROWS } from 'videotex-ui';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { App } from './App';
import {
  constantRng,
  createGame,
  type Game,
  type PageRef,
  steppingClock,
} from './game';
import { DEFAULT_LOCALE, locale } from './i18n';
import { Field } from './ui/Field';
import { ROW } from './ui/layout';
import { TOUCH, TOUCH_ROWS } from './ui/pages';
import { KeyPill } from './ui/terminal';

/*
 * What is left here, and why.
 *
 * Every *journey* through the App — the bulletin, the forms, the briefing
 * shifts, the Kiosque, the touch-only play-through, the language switcher,
 * the shortcut page — is a Gherkin scenario under `e2e/features/`, run by
 * playwright-bdd in a real browser against the built app (`pnpm run e2e`).
 * A second copy under jsdom would assert the same claims against an engine
 * with no layout, and the two would drift.
 *
 * What stays is what a browser is the wrong instrument for:
 *
 *   - the arithmetic behind a layout rule, which holds for every zone rather
 *     than for the handful a scenario walks to;
 *   - a component's own contract, asserted on the component;
 *   - the shell's structural claims — what the App does *not* render — which
 *     have no sentence in the e2e vocabulary because they are about the DOM
 *     rather than about the screen.
 */

beforeEach(() => {
  locale.value = DEFAULT_LOCALE;
});
afterEach(cleanup);

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

type GameOptions = Parameters<typeof createGame>[0];

function mount(overrides: GameOptions = {}) {
  const game = createGame({
    clock: AT(),
    rng: constantRng(0.999),
    ...overrides,
  });
  // baud=false skips the progressive reveal: a 1200-baud page takes ~8 s.
  const { container } = render(<App game={game} baud={false} />);

  /**
   * What the screen shows, as the page's own plain-text version (the kit's
   * screen-reader rendering: mosaics dropped, runs of spaces collapsed).
   */
  const text = () =>
    Array.from(container.querySelectorAll('.vtx-screen > .vtx-sr-only > p'))
      .map((p) => p.textContent)
      .join('\n');

  /**
   * Put the terminal on a page, without walking a journey to it — the
   * journeys are in `e2e/features/`. Inside `act`, so Preact has flushed the
   * re-render the signal scheduled before anything reads the DOM back.
   */
  const show = (page: PageRef) => {
    act(() => {
      game.page.value = page;
    });
  };

  return { game, container, text, show };
}

/**
 * The terminal is the whole document: no kit chrome outside the 40x25 frame.
 *
 * This is a claim about what is *absent* from the DOM, so it has no Gherkin
 * sentence — "the screen shows" cannot see a button bar rendered beside the
 * screen, and `Then the screen fits the 40 by 25 grid` measures the grid, not
 * what sits next to it. The verbs live on row 24 inside the frame instead,
 * which `e2e/features/input.feature` covers from the thumb's side.
 */
describe('the terminal shell', () => {
  it('fills the screen without on-screen button chrome', () => {
    const t = mount();
    // Screen, Title, StatusRow and Menu all come from the kit; no FunctionKeys chrome.
    expect(t.container.querySelector('.vtx-screen')).toBeTruthy();
    expect(t.container.querySelector('.vtx-keys')).toBe(null);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      '3615 PRECOG',
    );
    expect(screen.getByRole('status')).toBeTruthy();
    // The terminal's own pages are opened, never left lying on the index.
    expect(t.text()).not.toContain('RACCOURCIS CLAVIER');
  });

  it('keeps each game instance independent', () => {
    const a: Game = createGame({ clock: AT(), rng: constantRng(0.5) });
    const b: Game = createGame({ clock: AT(), rng: constantRng(0.5) });
    a.readCase('PC-4417');
    expect(a.units.value).toBe(28);
    expect(b.units.value).toBe(30);
  });
});

describe('touch layout budgets', () => {
  /** What a phone needs: a tap target of at least 44 px (Apple HIG). */
  const MIN_TOUCH_PX = 44;

  it('keeps every form zone above the phone keyboard', () => {
    // A zone low on the page is typed blind: the keyboard covers it.
    for (const row of [
      ROW.MESSAGE_TO,
      ROW.MESSAGE_BODY,
      ROW.CORRECTION_FIELD,
      ROW.INTERVENTION_NAME,
      ROW.INTERVENTION_CODE,
    ]) {
      expect(row).toBeLessThanOrEqual(ROW.FORM_FIELD_LIMIT);
    }
    expect(ROW.FORM_FIELD_LIMIT).toBeLessThan(ROWS / 2);
  });

  /**
   * D3's fix: a zone's tap box grows out of its one grid row, away from the
   * zone next to it, so the thumb gets 44 px without a single row moving.
   *
   * These are the two budgets that make that safe. The box may claim only
   * rows that exist above it and only the free rows below it, because its
   * overhang on each side is at most the rows it claims — which is what keeps
   * two boxes disjoint at any cell height, and so keeps the forms off the
   * five-row spacing that would push a zone down towards the keyboard.
   *
   * The arithmetic holds for every zone in the table; the pixels it buys are
   * measured on the rendered page by the `@mobile` scenarios in
   * `e2e/features/input.feature`, which jsdom could not answer.
   */
  it('budgets five rows for a zone, out of rows it is allowed to claim', () => {
    // The smallest cell this layout draws is 10.7 px, at 375 px wide.
    expect(TOUCH_ROWS).toBe(Math.ceil(MIN_TOUCH_PX / 10.7));

    const gapBelow: Record<keyof typeof TOUCH, number> = {
      // Two rows apart, so one free row between the pair...
      MESSAGE_TO: ROW.MESSAGE_BODY - ROW.MESSAGE_TO - 1,
      INTERVENTION_NAME: ROW.INTERVENTION_CODE - ROW.INTERVENTION_NAME - 1,
      // ...and nothing but page text under the last zone of a form.
      MESSAGE_BODY: ROWS - 1 - ROW.MESSAGE_BODY,
      INTERVENTION_CODE: ROWS - 1 - ROW.INTERVENTION_CODE,
      CORRECTION_FIELD: ROWS - 1 - ROW.CORRECTION_FIELD,
    };
    const rowOf: Record<keyof typeof TOUCH, number> = {
      MESSAGE_TO: ROW.MESSAGE_TO,
      MESSAGE_BODY: ROW.MESSAGE_BODY,
      CORRECTION_FIELD: ROW.CORRECTION_FIELD,
      INTERVENTION_NAME: ROW.INTERVENTION_NAME,
      INTERVENTION_CODE: ROW.INTERVENTION_CODE,
    };

    for (const name of Object.keys(TOUCH) as (keyof typeof TOUCH)[]) {
      const { touchUp, touchDown } = TOUCH[name];
      expect(`${name}: ${1 + touchUp + touchDown} rows`).toBe(
        `${name}: ${TOUCH_ROWS} rows`,
      );
      expect(`${name} up`).toBe(
        touchUp <= rowOf[name] ? `${name} up` : `${name} up overruns the page`,
      );
      expect(`${name} down`).toBe(
        touchDown <= gapBelow[name]
          ? `${name} down`
          : `${name} down reaches the next zone`,
      );
    }
  });
});

/**
 * The zone component itself. Every form zone on the service is a `<Field>`,
 * so these hold everywhere at once, and they are attributes rather than
 * behaviour: a scenario would have to reach past the screen into the DOM to
 * read them back.
 */
describe('a form zone', () => {
  it('leaves a zone that asks for nothing exactly as the kit draws it', () => {
    const { container } = render(
      <Field label="Code" size={4} value="" onChange={() => {}} />,
    );
    const input = container.querySelector('input');
    // Off a Screen the kit renders the bare input, so the budget lands there.
    expect(input?.style.getPropertyValue('--app-touch-rows')).toBe('1');
    expect(input?.style.getPropertyValue('--app-touch-bias')).toBe('0');
  });

  it('turns a row budget into the two custom properties the stylesheet reads', () => {
    const { container } = render(
      <Field
        label="Nom du sujet"
        size={20}
        value=""
        onChange={() => {}}
        touchUp={3}
        touchDown={1}
      />,
    );
    const input = container.querySelector('input');
    expect(input?.style.getPropertyValue('--app-touch-rows')).toBe('5');
    expect(input?.style.getPropertyValue('--app-touch-bias')).toBe('0.75');
  });

  it('shows a numeric keypad on a digits zone', () => {
    const { container } = render(
      <Field label="Code" size={4} digits value="" onChange={() => {}} />,
    );
    const input = container.querySelector('input');
    expect(input?.getAttribute('inputmode')).toBe('numeric');
  });

  it('gives every zone the phone attributes', () => {
    // On a Screen, not bare: the kit only adds `.vtx-field-input` — and with
    // it the 16 px rule in src/ui/field.css — to a zone it is drawing into
    // the grid, which is the only form a reader ever meets.
    const t = mount();
    t.show({ id: 'CORRECTION', caseId: 'PC-4417' });
    const input = screen.getByLabelText(
      'Motif de la correction',
    ) as HTMLInputElement;
    expect(input.getAttribute('autocapitalize')).toBe('characters');
    expect(input.getAttribute('enterkeyhint')).toBe('send');
    expect(input.getAttribute('inputmode')).toBe('text');
    expect(input.className).toContain('vtx-field-input');
    // The kit lets Enter through to the window from inside a zone only
    // because the zone carries data-vtx-field. That is what makes the
    // keyboard's own return key ENVOI, which every form page promises in
    // print and `e2e/features/input.feature` checks on the screen.
    expect(input.hasAttribute('data-vtx-field')).toBe(true);
    // Under 16 px, iOS zooms the whole page when the zone takes the focus.
    // The zone's text is invisible (the kit draws it as grid cells), so the
    // size costs nothing. The rule is in src/ui/field.css; `css: true` in
    // vite.config.ts is what lets jsdom read it back.
    expect(parseFloat(getComputedStyle(input).fontSize)).toBeGreaterThanOrEqual(
      16,
    );
  });
});

/**
 * The two keycap components, for the half of their contract a browser is the
 * wrong instrument for: which tap budget each one declares.
 *
 * What the budget comes to in pixels is measured on the rendered page by the
 * `@mobile` scenarios in `e2e/features/input.feature` — jsdom has no layout,
 * so it can read the declaration and nothing else. That is the useful half
 * here, because the declaration is the thing that differs between the two:
 * row 24 is the last row and takes its 44 px out of the grid altogether,
 * while a pill takes rows the way a zone does.
 */
describe('a keycap', () => {
  it('hangs the row-24 bar below the last row, and only there', () => {
    const t = mount();
    const caps = Array.from(
      t.container.querySelectorAll<HTMLElement>('[data-keycap]'),
    );
    expect(caps.length).toBeGreaterThan(0);
    for (const cap of caps) {
      expect(cap.className).toContain('app-keycap-btn--bar');
      // `gridArea()` is 1-based; row 24 of the page is grid line 25.
      expect(cap.style.gridRowStart).toBe(String(ROW.HINT + 1));
    }
  });

  it('turns a pill row budget into the properties the stylesheet reads', () => {
    const { container } = render(
      <KeyPill
        row={8}
        col={19}
        width={7}
        label="ENVOI"
        touchUp={2}
        touchDown={2}
        onTrigger={() => {}}
      />,
    );
    const pill = container.querySelector('button');
    expect(pill?.style.getPropertyValue('--app-touch-rows')).toBe('5');
    expect(pill?.style.getPropertyValue('--app-touch-bias')).toBe('0.5');
    // The bar modifier is the row-24 bar's alone: a pill must not hang out
    // of the grid, because a pill has a page under it.
    expect(pill?.className).not.toContain('app-keycap-btn--bar');
  });

  it('leaves a pill that asks for nothing one row high', () => {
    const { container } = render(
      <KeyPill row={8} col={19} width={7} label="ENVOI" onTrigger={() => {}} />,
    );
    const pill = container.querySelector('button');
    expect(pill?.style.getPropertyValue('--app-touch-rows')).toBe('1');
    expect(pill?.style.getPropertyValue('--app-touch-bias')).toBe('0');
  });
});
