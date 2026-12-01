import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/preact';
import { ROWS } from 'videotex-ui';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { App, baudFromLocation } from './App';
import { constantRng, createGame, type Game, steppingClock } from './game';
import { DEFAULT_LOCALE, locale } from './i18n';
import { SKIP_REVEAL_KEY } from './ui/display';
import { Field } from './ui/Field';
import { fold } from './ui/format';
import { ROW } from './ui/layout';
import { TOUCH, TOUCH_ROWS } from './ui/pages';

/*
 * The DOM journeys below are written with @michaelhelvey/vitest-bdd:
 *
 *   given(...)  `$inputs` are the game options, `$subject` the mounted App.
 *   when(...)   each statement naming `$subject` is a step the player takes;
 *               `$inputs.x = ...` changes the game before it is mounted.
 *   it(...)     replays every enclosing step on a fresh game, then asserts.
 *
 * Inside a when(), a statement that does not name `$subject` is NOT a step:
 * it runs once, while Vitest collects the file. Every interaction therefore
 * goes through the harness that `mount` returns.
 */

beforeEach(() => {
  locale.value = DEFAULT_LOCALE;
});
afterEach(cleanup);

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

type GameOptions = Parameters<typeof createGame>[0];

const KEY_EVENT: Record<
  string,
  { key: string; code: string; shiftKey?: boolean }
> = {
  index: { key: 'Home', code: 'Home' },
  guide: { key: 'g', code: 'KeyG' },
  next: { key: 'PageDown', code: 'PageDown' },
  back: { key: 'PageUp', code: 'PageUp' },
  repeat: { key: 'End', code: 'End' },
  correction: { key: 'Backspace', code: 'Backspace' },
  cancel: { key: 'Escape', code: 'Escape' },
  send: { key: 'Enter', code: 'Enter' },
};

function pressShortcut(
  target: Window | Element,
  init: { key: string; code: string; shiftKey?: boolean },
) {
  fireEvent.keyDown(target, { bubbles: true, ...init });
}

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

  /** Trigger one of the eight Minitel keys via its keyboard shortcut. */
  const key = (name: string) => {
    const init = KEY_EVENT[name];
    if (!init) throw new Error(`no function key "${name}"`);
    pressShortcut(window, init);
  };

  /** Press a raw keyboard key (navigation aliases, F1-F8, letter shortcuts). */
  const press = (key: string, code = key, shiftKey = false) =>
    pressShortcut(window, { key, code, shiftKey });

  const choose = (label: RegExp) =>
    fireEvent.click(screen.getByRole('button', { name: label }));

  const type = (label: string, value: string) =>
    fireEvent.input(screen.getByLabelText(label), { target: { value } });

  /** Fill a zone and commit with Enter from inside it, as a phone keyboard does. */
  const sendFromZone = (label: string, value: string) => {
    const zone = screen.getByLabelText(label);
    fireEvent.input(zone, { target: { value } });
    zone.focus();
    pressShortcut(zone, KEY_EVENT.send);
  };

  const status = () => screen.getByRole('status').textContent ?? '';

  const ariaLabels = () =>
    Array.from(container.querySelectorAll('[aria-label]')).map(
      (el) => el.getAttribute('aria-label') ?? '',
    );

  return {
    game,
    container,
    text,
    key,
    press,
    choose,
    type,
    sendFromZone,
    status,
    ariaLabels,
  };
}

/** The tap-box budget the App hands the zone labelled `label`. */
function touchBudget(label: string) {
  const wrapper = screen
    .getByLabelText(label)
    .closest<HTMLElement>('.vtx-field-on-screen');
  if (!wrapper) throw new Error(`no zone "${label}"`);
  return {
    rows: wrapper.style.getPropertyValue('--app-touch-rows'),
    bias: wrapper.style.getPropertyValue('--app-touch-bias'),
    // The kit still places the drawn zone on its own single row.
    gridRow: wrapper.style.gridRowStart,
  };
}

given('a subscriber on the 3615 PRECOG index', () => {
  $inputs = { game: {} as GameOptions };
  $subject = mount($inputs.game);

  it('is greeted by the Bureau', () => {
    expect($subject.text()).toContain('BUREAU DE PREVISION DES DELITS');
  });

  when('they open the bulletin', () => {
    $subject.choose(/bulletin des previsions/i);

    it('lists the cases as menu rows with their place codes', () => {
      expect($subject.game.page.value.id).toBe('BULLETIN');
      // The case rows are kit Menu items: id, subject and status are their labels.
      expect(
        screen.getByRole('button', {
          name: /PC-4417 MARCHAND, CLAUDE EN COURS/,
        }),
      ).toBeTruthy();
      expect($subject.text()).toContain('PL. 75015-C');
    });

    when('they read PC-4417', () => {
      $subject.choose(/PC-4417/);

      it('charges 2 units and publishes the majority report', () => {
        expect($subject.game.page.value).toEqual({
          id: 'CASE',
          caseId: 'PC-4417',
          index: 0,
        });
        expect($subject.game.units.value).toBe(28);
        expect($subject.status()).toContain('-2 MN');
        expect($subject.text()).toContain(
          'RAPPORT MAJORITAIRE PC-4417 VERSION 1',
        );
      });

      when('they page on with SUITE', () => {
        $subject.key('next');

        it('continues the majority report', () => {
          expect($subject.text()).toContain(
            'RAPPORT MAJORITAIRE PC-4417 SUITE',
          );
        });

        when('they page on again', () => {
          $subject.key('next');

          it('reaches the precog readings, for free', () => {
            expect($subject.text()).toContain('LECTURE DONNA');
            expect($subject.game.units.value).toBe(28);
          });
        });
      });

      when('they open the access log', () => {
        $subject.key('index');
        $subject.choose(/journal d'acces/i);

        it('already shows their reading', () => {
          expect($subject.text()).toContain('CONSULTE PAR DURAND');
        });
      });

      when('they open a correction on PC-4418', () => {
        $subject.key('index');
        $subject.choose(/bulletin des previsions/i);
        $subject.choose(/PC-4418/);
        $subject.key('correction');

        it('has charged for reading the case and shows the form', () => {
          expect($subject.game.units.value).toBe(26);
          expect($subject.game.page.value).toEqual({
            id: 'CORRECTION',
            caseId: 'PC-4418',
          });
        });

        when('they send a motive', () => {
          $subject.type(
            'Motif de la correction',
            'HEURE ET LIEU CHANGES DEUX FOIS.',
          );
          $subject.key('send');

          it('files it and versions the case in public', () => {
            expect($subject.game.corrections.value).toHaveLength(1);
            expect($subject.game.units.value).toBe(20);
            expect($subject.status()).toContain('CORRECTION DEPOSEE');
            expect($subject.game.page.value.id).toBe('CASE');
            expect($subject.game.getCase('PC-4418')?.version).toBe(4);
            expect($subject.text()).toContain('V4');
          });

          when('they request an intervention on PC-4417', () => {
            $subject.key('index');
            $subject.choose(/bulletin des previsions/i);
            $subject.choose(/PC-4417/);
            $subject.choose(/demander une intervention/i);

            it('charges for the second reading and shows the form', () => {
              expect($subject.game.units.value).toBe(18);
              expect($subject.game.page.value).toEqual({
                id: 'INTERVENTION',
                caseId: 'PC-4417',
              });
            });

            when('they name the subject and the place', () => {
              $subject.type('Nom du sujet', 'MARCHAND, CLAUDE');
              $subject.type('Code de lieu', 'PL. 75015-C');
              $subject.key('send');

              it('records a valid intervention', () => {
                expect($subject.game.interventions.value).toHaveLength(1);
                expect($subject.game.interventions.value[0]?.valid).toBe(true);
                expect($subject.game.units.value).toBe(15);
              });

              when('they close the issue', () => {
                $subject.key('index');
                $subject.choose(/clore l'edition/i);

                it('resolves each forecast by what was done about it', () => {
                  expect($subject.game.page.value.id).toBe('RESOLUTION');
                  const resolved = $subject.text().replace(/\s+/g, ' ');
                  expect(resolved).toContain("FIN D'EDITION N.1");
                  expect(resolved).toContain('PC-4417 EN COURS -> EMPECHE');
                  expect(resolved).toContain(
                    'INTERVENTION RETENUE. FAIT EMPECHE.',
                  );
                  expect(resolved).toContain(
                    'CORRECTION PUBLIEE. PREVISION RETIREE.',
                  );
                  expect(resolved).toContain(
                    'PAGE NON CONSULTEE. PREVISION SANS EFFET.',
                  );
                });

                when('they move on to the next issue', () => {
                  $subject.key('send');

                  it('shows the new statuses on its bulletin', () => {
                    expect($subject.game.page.value.id).toBe('BULLETIN');
                    expect($subject.game.issue.value).toBe(2);
                    expect($subject.text()).toContain('N.2');
                    const rows = screen
                      .getAllByRole('button')
                      .map((b) => b.textContent ?? '')
                      .filter((label) => label.includes('PC-44'));
                    expect(rows).toHaveLength(3);
                    expect(
                      rows.every((label) => label.includes('EMPECHE')),
                    ).toBe(true);
                  });
                });
              });
            });
          });
        });

        when('they abandon it with ANNULATION', () => {
          $subject.type('Motif de la correction', 'TEXTE ABANDONNE');
          $subject.key('cancel');

          it('returns to the case and keeps nothing', () => {
            expect($subject.game.page.value.id).toBe('CASE');
            expect($subject.game.corrections.value).toHaveLength(0);
            expect($subject.game.units.value).toBe(26);
          });

          when('they open the form again', () => {
            $subject.key('correction');

            it('finds the zone empty', () => {
              expect(
                (
                  screen.getByLabelText(
                    'Motif de la correction',
                  ) as HTMLInputElement
                ).value,
              ).toBe('');
            });
          });
        });
      });
    });
  });
});

given('the Minitel keys', () => {
  $inputs = { game: {} as GameOptions };
  $subject = mount($inputs.game);

  // Navigation keys (Home = SOMMAIRE, PageDown = SUITE, PageUp = RETOUR) and
  // their historical STUM 1B aliases (F6 = SOMMAIRE, F8 = SUITE, F2 = RETOUR,
  // F4 = GUIDE).
  for (const [keys, page] of [
    [['PageDown'], 'BULLETIN'],
    [['PageDown', 'PageDown'], 'LOG'],
    [['PageDown', 'PageDown', 'PageUp'], 'BULLETIN'],
    [['PageDown', 'Home'], 'SOMMAIRE'],
    [['F8'], 'BULLETIN'],
    [['F8', 'F2'], 'SOMMAIRE'],
    [['F4'], 'GUIDE'],
    [['F4', 'F6'], 'SOMMAIRE'],
  ] as const) {
    when(`they press ${keys.join(', ')}`, () => {
      for (const key of keys) $subject.press(key);

      it(`shows ${page}`, () => {
        expect($subject.game.page.value.id).toBe(page);
      });
    });
  }

  // REPETITION: End, or F3.
  for (const key of ['End', 'F3']) {
    when(`they press ${key}`, () => {
      $subject.press(key);

      it('repaints the page', () => {
        expect($subject.game.repaints.value).toBe(1);
        expect($subject.status()).toBe('PAGE REAFFICHEE');
      });
    });
  }

  when('they press GUIDE', () => {
    $subject.key('guide');

    it('charges a unit and documents the keys', () => {
      expect($subject.game.page.value.id).toBe('GUIDE');
      expect($subject.game.units.value).toBe(29);
      expect($subject.text()).toContain('REPETITION . REAFFICHER LA PAGE');
    });
  });

  when('they press CORRECTION with no case in view', () => {
    $subject.key('correction');

    it('beeps instead of acting', () => {
      expect($subject.game.page.value.id).toBe('SOMMAIRE');
      expect($subject.status()).toBe('TOUCHE SANS EFFET');
    });
  });

  when('the subscriber has a single unit left', () => {
    $inputs.game = { startingUnits: 1 };

    when('they press ENVOI on the bulletin', () => {
      $subject.choose(/bulletin des previsions/i);
      $subject.key('send');

      it('refuses an action they cannot pay for', () => {
        expect($subject.game.page.value.id).toBe('BULLETIN');
        expect($subject.game.units.value).toBe(1);
        expect($subject.status()).toBe('UNITES INSUFFISANTES');
      });
    });
  });
});

given('the terminal itself', () => {
  $inputs = { game: {} as GameOptions };
  $subject = mount($inputs.game);

  it('fills the screen without on-screen button chrome', () => {
    // Screen, Title, StatusRow and Menu all come from the kit; no FunctionKeys chrome.
    expect($subject.container.querySelector('.vtx-screen')).toBeTruthy();
    expect($subject.container.querySelector('.vtx-keys')).toBe(null);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      '3615 PRECOG',
    );
    expect(screen.getByRole('status')).toBeTruthy();
    expect($subject.text()).not.toContain('RACCOURCIS CLAVIER');
  });

  when('they press ?', () => {
    $subject.press('?', 'Slash', true);

    it('opens the info page inside the terminal, listing every shortcut', () => {
      expect(screen.queryByRole('dialog')).toBe(null);
      const body = $subject.text();
      expect(body).toContain('RACCOURCIS CLAVIER');
      for (const label of [
        'HOME/F6',
        'G/F4',
        'PGDN/F8',
        'PGUP/F2',
        'END/F3',
        'BKSP/F7',
        'ESC/F5',
        'ENTER/F1',
        '?',
        'L',
        'I',
      ]) {
        expect(body).toContain(label);
      }
      // Underlying SOMMAIRE menu is hidden while the info page is open.
      expect(screen.queryByRole('button', { name: /bulletin/i })).toBe(null);
    });

    when('they switch language', () => {
      $subject.press('l', 'KeyL');

      it('updates the info page in place', () => {
        expect($subject.text()).toContain('KEYBOARD SHORTCUTS');
        expect($subject.text()).toContain('LANGUAGE: ENGLISH');
      });

      when('they press Escape', () => {
        $subject.key('cancel');

        it('closes the info page without ANNULATION or a charge', () => {
          expect($subject.text()).not.toContain('KEYBOARD SHORTCUTS');
          expect($subject.game.page.value.id).toBe('SOMMAIRE');
          expect($subject.game.units.value).toBe(30);
        });
      });
    });
  });
});

describe('the baud rate', () => {
  it('is 1200 unless the URL asks otherwise', () => {
    expect(baudFromLocation('')).toBe(1200);
    expect(baudFromLocation('?baud=4800')).toBe(4800);
    expect(baudFromLocation('?baud=off')).toBe(false);
    expect(baudFromLocation('?baud=nonsense')).toBe(1200);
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
   * The pixels themselves are not measurable here (jsdom has no layout);
   * `harness/probe.mjs` reports the box, the reachable height and a real tap.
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

  it('leaves a zone that asks for nothing exactly as the kit draws it', () => {
    const { container } = render(
      <Field label="Code" size={4} value="" onChange={() => {}} />,
    );
    const input = container.querySelector('input');
    // Off a Screen the kit renders the bare input, so the budget lands there.
    expect(input?.style.getPropertyValue('--app-touch-rows')).toBe('1');
    expect(input?.style.getPropertyValue('--app-touch-bias')).toBe('0');
  });

  it('shows a numeric keypad on a digits zone', () => {
    const { container } = render(
      <Field label="Code" size={4} digits value="" onChange={() => {}} />,
    );
    const input = container.querySelector('input');
    expect(input?.getAttribute('inputmode')).toBe('numeric');
  });

  it('keeps each game instance independent', () => {
    const a: Game = createGame({ clock: AT(), rng: constantRng(0.5) });
    const b: Game = createGame({ clock: AT(), rng: constantRng(0.5) });
    a.readCase('PC-4417');
    expect(a.units.value).toBe(28);
    expect(b.units.value).toBe(30);
  });
});

given('a subscriber on a phone, reading PC-4417', () => {
  $inputs = { game: {} as GameOptions };
  $subject = mount($inputs.game);

  when('they open the intervention form', () => {
    $subject.choose(/bulletin des previsions/i);
    $subject.choose(/PC-4417/);
    $subject.choose(/demander une intervention/i);

    it('hands each zone its own tap box, and moves no zone to do it', () => {
      // The upper zone rises (bias 1 would be the bottom edge; 0.75 is three of
      // its four spare rows above), the lower one hangs down from its row.
      expect(touchBudget('Nom du sujet')).toEqual({
        rows: '5',
        bias: '0.75',
        gridRow: String(ROW.INTERVENTION_NAME + 1),
      });
      expect(touchBudget('Code de lieu')).toEqual({
        rows: '5',
        bias: '0',
        gridRow: String(ROW.INTERVENTION_CODE + 1),
      });
    });
  });

  when('they open the correction form', () => {
    $subject.choose(/bulletin des previsions/i);
    $subject.choose(/PC-4417/);
    $subject.key('correction');

    it('centres the tap box of a zone alone on its form', () => {
      // Nothing to collide with.
      expect(touchBudget('Motif de la correction')).toEqual({
        rows: '5',
        bias: '0.5',
        gridRow: String(ROW.CORRECTION_FIELD + 1),
      });
    });

    it('gives the zone the phone attributes', () => {
      const field = screen.getByLabelText('Motif de la correction');
      expect(field.getAttribute('autocapitalize')).toBe('characters');
      expect(field.getAttribute('enterkeyhint')).toBe('send');
      expect(field.getAttribute('inputmode')).toBe('text');
      expect(field.className).toContain('vtx-field-input');
      // The kit lets Enter through to the window from inside a zone only
      // because the zone carries data-vtx-field.
      expect(field.hasAttribute('data-vtx-field')).toBe(true);
      // Under 16 px, iOS zooms the whole page when the zone takes the focus.
      // The zone's text is invisible (the kit draws it as grid cells), so the
      // size costs nothing.
      expect(
        parseFloat(getComputedStyle(field).fontSize),
      ).toBeGreaterThanOrEqual(16);
    });

    /**
     * D1's fix is a line of page text telling the player that the keyboard's
     * own return key is ENVOI (src/ui/pages.ts, KEYBOARD_HINT). This is the
     * behaviour that line promises.
     */
    when("they type a motive and press the keyboard's send key", () => {
      $subject.sendFromZone('Motif de la correction', 'DATE ERRONEE');

      it('commits the form from the zone itself, as the page says', () => {
        expect($subject.game.corrections.value).toHaveLength(1);
        expect($subject.game.page.value.id).toBe('CASE');
        expect($subject.status()).toContain('CORRECTION DEPOSEE');
      });
    });
  });
});

/** The App as the player gets it: the reveal setting comes from storage. */
function mountWithStoredSettings() {
  const game = createGame({ clock: AT(), rng: constantRng(0.999) });
  let { container } = render(<App game={game} />);
  return {
    revealing: () => container.querySelector('.vtx-revealing') !== null,
    press: (key: string, code: string) => pressShortcut(window, { key, code }),
    revisit: () => {
      cleanup();
      ({ container } = render(<App game={game} />));
    },
  };
}

given('a subscriber who has never changed the reveal setting', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  $inputs = {};
  $subject = mountWithStoredSettings();

  it('draws each page at 1200 baud', () => {
    // The page is drawing, so the kit hides the overlay.
    expect($subject.revealing()).toBe(true);
  });

  when('they press I', () => {
    $subject.press('i', 'KeyI');

    it('skips the reveal and remembers it', () => {
      expect($subject.revealing()).toBe(false);
      expect(localStorage.getItem(SKIP_REVEAL_KEY)).toBe('1');
    });

    when('they come back later', () => {
      $subject.revisit();

      it('starts where they left it', () => {
        expect($subject.revealing()).toBe(false);
      });
    });
  });
});

/**
 * The teleprinter's upper-case unaccented ASCII is the voice of the *page*.
 * Everything written for a person rather than for the screen — the title of
 * the document, the ARIA labels a screen reader announces, the message on the
 * status row — stays as the catalog wrote it. `src/ui/format.ts` therefore
 * folds inside `FoldingPageBuilder` only, and these are the tests that say so.
 */
given('the Bureau voice stops at the page body', () => {
  const title = 'Bureau de prévision des délits';
  beforeEach(() => {
    document.title = title;
  });

  $inputs = { game: {} as GameOptions };
  $subject = mount($inputs.game);

  it('folds the page and leaves the document title alone', () => {
    expect($subject.text()).toContain('BUREAU DE PREVISION DES DELITS');
    expect(document.title).toBe(title);
  });

  it('names the index Sommaire for a screen reader', () => {
    // The bulletin under it prints SOMMAIRE=INDEX: same word, two voices.
    expect($subject.ariaLabels()).toContain('Sommaire');
  });

  when('they draw more pages', () => {
    $subject.choose(/bulletin des previsions/i);
    $subject.key('index');

    it('still leaves the document title alone', () => {
      expect(document.title).toBe(title);
    });
  });

  when('they open the bulletin', () => {
    $subject.choose(/bulletin des previsions/i);

    it('prints the header folded and announces it as the catalog wrote it', () => {
      expect($subject.ariaLabels()).toContain('Bulletin des prévisions');
      expect($subject.text()).toContain('BULLETIN DES PREVISIONS');
    });

    it('leaves every mixed-case ARIA label unfolded', () => {
      const mixed = $subject
        .ariaLabels()
        .filter((label: string) => /[a-z]/.test(label));
      expect(mixed.length).toBeGreaterThan(0);
      for (const label of mixed) expect(label).not.toBe(fold(label));
    });

    when('they open a correction on PC-4418', () => {
      $subject.choose(/PC-4418/);
      $subject.key('correction');

      it('leaves the label of the form zone unfolded', () => {
        // getByLabelText is exact: the zone is still labelled in sentence case.
        expect(screen.getByLabelText('Motif de la correction')).toBeTruthy();
        expect($subject.text()).toContain('MOTIF DE LA CORRECTION:');
      });
    });
  });
});

given('a new subscriber at their home terminal', () => {
  $inputs = { game: { mode: { kind: 'INBOX_CHECK' } } as GameOptions };
  $subject = mount($inputs.game);

  it('shows generic OS chrome: the dialer and three menu items, no Bureau', () => {
    // Mailbox, Free Guide, Skip; no Vallois, 0 min credit.
    expect($subject.text()).toContain('ACCUEIL');
    expect($subject.text()).toContain('SOMMAIRE');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'POSTE ABONNE',
    );
    expect($subject.text()).not.toContain('VALLOIS');
    expect($subject.text()).not.toContain('BUREAU DE PREVISION');
    expect(
      within(screen.getByRole('list', { name: 'Sommaire' })).getAllByRole(
        'button',
      ),
    ).toHaveLength(3);
  });

  when('they dial 3615 PRECOG with no credit', () => {
    $subject.type('Code service', '3615 PRECOG');
    $subject.key('send');

    it('is refused, diegetically', () => {
      expect($subject.game.mode.value).toEqual({ kind: 'INBOX_CHECK' });
      expect($subject.status()).toContain('UNITES INSUFFISANTES');
    });
  });

  when('they skip straight to the service', () => {
    $subject.choose(/acces direct au service/i);

    it('goes LIVE on issue 1', () => {
      expect($subject.game.mode.value).toEqual({ kind: 'LIVE' });
      expect(
        within(screen.getByRole('list', { name: 'Sommaire' })).getAllByRole(
          'button',
        ),
      ).toHaveLength(7);
      expect($subject.text()).toContain('N.1');
    });
  });

  when('they open their mailbox', () => {
    $subject.choose(/boite aux lettres/i);

    it('holds personal mail only', () => {
      expect(screen.queryByRole('button', { name: /precog/i })).toBeNull();
    });

    when('they read the coffee-maker ad to its end', () => {
      $subject.choose(/serenite/i);
      $subject.key('next');

      it('pages through it', () => {
        expect($subject.text()).toContain('2/2');
      });

      when('they clear it and redeem the free-minutes coupon', () => {
        $subject.key('cancel');
        $subject.choose(/5 mn gratuites/i);
        $subject.type('Votre nom', 'MOREAU');
        $subject.key('send');

        it('credits 5 minutes and surfaces the summons at home', () => {
          expect($subject.game.units.value).toBe(5);
          expect($subject.game.page.value.id).toBe('SOMMAIRE');
          expect(
            screen.getByRole('button', { name: /convocation/i }),
          ).toBeTruthy();
        });

        when('they dial 3615 PRECOG', () => {
          $subject.type('Code service', '3615 PRECOG');
          $subject.key('send');

          it('connects to briefing 1/3, which names them and introduces Vallois', () => {
            expect($subject.game.mode.value).toEqual({
              kind: 'BRIEFING',
              stage: 1,
            });
            expect($subject.text()).toContain('POSTE 1/3');
            expect($subject.text()).toContain('MOREAU');
            expect($subject.text()).toContain('VALLOIS');
            expect(
              within(
                screen.getByRole('list', { name: 'Sommaire' }),
              ).getAllByRole('button'),
            ).toHaveLength(4);
          });

          when('they stop PC-4410 with an intervention and close', () => {
            $subject.choose(/bulletin des previsions/i);
            $subject.choose(/PC-4410/);
            $subject.choose(/demander une intervention/i);
            $subject.type('Nom du sujet', 'BERNARD, LUC');
            $subject.type('Code de lieu', 'PL. 75005-A');
            $subject.key('send');
            $subject.key('index');
            $subject.choose(/clore/i);

            it('advances to briefing stage 2', () => {
              expect($subject.game.mode.value).toEqual({
                kind: 'BRIEFING',
                stage: 2,
              });
            });

            when('they move on', () => {
              $subject.key('send');

              it('shows briefing 2/3', () => {
                expect($subject.text()).toContain('POSTE 2/3');
              });

              when('they correct PC-4411 and close', () => {
                $subject.choose(/bulletin des previsions/i);
                $subject.choose(/PC-4411/);
                $subject.key('correction');
                $subject.type(
                  'Motif de la correction',
                  'Rapports minoritaires',
                );
                $subject.key('send');
                $subject.key('index');
                $subject.choose(/clore/i);

                it('advances to briefing stage 3', () => {
                  expect($subject.game.mode.value).toEqual({
                    kind: 'BRIEFING',
                    stage: 3,
                  });
                });

                when('they move on', () => {
                  $subject.key('send');

                  it('shows briefing 3/3 with the access log unlocked', () => {
                    expect($subject.text()).toContain('POSTE 3/3');
                    expect(
                      within(
                        screen.getByRole('list', { name: 'Sommaire' }),
                      ).getAllByRole('button'),
                    ).toHaveLength(5);
                  });

                  when('they open the access log', () => {
                    $subject.choose(/journal d'acces/i);

                    it('shows the LAMBERT entry', () => {
                      expect($subject.text()).toContain('LAMBERT');
                    });

                    when('they cancel PC-4412 and close', () => {
                      $subject.key('index');
                      $subject.choose(/bulletin des previsions/i);
                      $subject.choose(/PC-4412/);
                      $subject.key('cancel');
                      $subject.key('send');
                      $subject.key('index');
                      $subject.choose(/clore/i);

                      it('hands over to LIVE, with no forced dossier', () => {
                        expect($subject.game.mode.value).toEqual({
                          kind: 'LIVE',
                        });
                        expect($subject.text()).toContain(
                          'LE POSTE EST A VOUS',
                        );
                      });

                      when('they move on', () => {
                        $subject.key('send');

                        it("opens issue 1's bulletin, without the briefing cases", () => {
                          expect(
                            screen.getByRole('button', { name: /PC-4417/ }),
                          ).toBeTruthy();
                          expect(
                            screen.queryByRole('button', { name: /PC-4416/ }),
                          ).toBeNull();
                        });
                      });
                    });
                  });
                });
              });
            });
          });
        });
      });
    });
  });
});

given('a LIVE subscriber', () => {
  $inputs = { game: { mode: { kind: 'LIVE' } } as GameOptions };
  $subject = mount($inputs.game);

  when('they log out to 3615 Kiosque', () => {
    $subject.choose(/3615 kiosque/i);

    it('shows the kiosk', () => {
      expect($subject.text()).toContain('3615 KIOSQUE');
    });

    when('they look up VERMEIL in 3611 ANNU', () => {
      $subject.choose(/3611 annu/i);
      $subject.type('Recherche annuaire', 'VERMEIL');
      $subject.key('send');

      it('finds the place code', () => {
        expect($subject.text()).toContain('PL. 75012-B');
      });

      when("they order 3615 FLEURS to PC-4417's place and time", () => {
        $subject.key('cancel');
        $subject.choose(/3615 fleurs/i);
        $subject.type('Destinataire ou lieu', 'PL. 75015-C');
        $subject.type('Date et heure', '12/03 19:35');
        $subject.key('send');

        when('they return to 3615 PRECOG', () => {
          $subject.key('index');

          it('has left no trace in the access log', () => {
            expect($subject.game.accessLog.value).toEqual([]);
          });

          when('they close the issue', () => {
            $subject.choose(/clore/i);

            it('credits a witness on the spot', () => {
              expect($subject.text()).toContain('TEMOIN SUR PLACE');
            });
          });
        });
      });
    });
  });
});

given('a touch-only subscriber with no keyboard', () => {
  $inputs = { game: { mode: { kind: 'INBOX_CHECK' } } as GameOptions };
  $subject = mount($inputs.game);

  when(
    'they tap through the mailbox, ad, and raffle using only screen buttons',
    () => {
      $subject.choose(/boite aux lettres/i);
      $subject.choose(/serenite/i);
      $subject.choose(/^SUITE/i);
      $subject.choose(/^ANNUL\./i);
      $subject.choose(/5 mn gratuites/i);
      $subject.type('Votre nom', 'MOREAU');
      $subject.choose(/^ENVOI/i);

      it('surfaces the post-raffle 3615 PRECOG ENVOI pill at home', () => {
        expect($subject.game.units.value).toBe(5);
        expect(
          screen.getByRole('button', { name: /ENVOI: 3615 PRECOG/i }),
        ).toBeTruthy();
      });

      when(
        'they tap the row-24 ENVOI pill without retyping the dial code',
        () => {
          $subject.choose(/ENVOI: 3615 PRECOG/i);

          it('connects straight to briefing 1/3', () => {
            expect($subject.game.mode.value).toEqual({
              kind: 'BRIEFING',
              stage: 1,
            });
          });

          when(
            'they finish all three briefings by tapping keycap pills only',
            () => {
              // Stage 1: intervention
              $subject.choose(/bulletin des previsions/i);
              $subject.choose(/PC-4410/);
              $subject.choose(/demander une intervention/i);
              $subject.type('Nom du sujet', 'BERNARD, LUC');
              $subject.type('Code de lieu', 'PL. 75005-A');
              $subject.choose(/^ENVOI/i);
              $subject.choose(/^SOMMAIRE/i);
              $subject.choose(/clore/i);
              $subject.choose(/^ENVOI/i);

              // Stage 2: correction via tappable CORR. pill
              $subject.choose(/bulletin des previsions/i);
              $subject.choose(/PC-4411/);
              $subject.choose(/^CORR\./i);
              $subject.type('Motif de la correction', 'Rapports minoritaires');
              $subject.choose(/^ENVOI/i);
              $subject.choose(/^SOMMAIRE/i);
              $subject.choose(/clore/i);
              $subject.choose(/^ENVOI/i);

              // Stage 3: annulment via tappable ANNUL. pill
              $subject.choose(/bulletin des previsions/i);
              $subject.choose(/PC-4412/);
              $subject.choose(/^ANNUL\./i);
              $subject.choose(/^ENVOI/i);
              $subject.choose(/^SOMMAIRE/i);
              $subject.choose(/clore/i);
              $subject.choose(/^ENVOI/i);

              it('reaches LIVE issue 1 without a single hardware keypress', () => {
                expect($subject.game.mode.value).toEqual({ kind: 'LIVE' });
                expect(
                  screen.getByRole('button', { name: /PC-4417/ }),
                ).toBeTruthy();
              });
            },
          );
        },
      );
    },
  );
});
