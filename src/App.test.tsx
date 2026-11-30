import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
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

beforeEach(() => {
  locale.value = DEFAULT_LOCALE;
});
afterEach(cleanup);

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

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

function mount(overrides: Parameters<typeof createGame>[0] = {}) {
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

  const choose = (label: RegExp) =>
    fireEvent.click(screen.getByRole('button', { name: label }));

  const type = (label: string, value: string) =>
    fireEvent.input(screen.getByLabelText(label), { target: { value } });

  const status = () => screen.getByRole('status').textContent ?? '';

  return { game, container, text, key, choose, type, status };
}

describe('the playable path', () => {
  it('runs bulletin -> case -> log -> correction -> intervention -> clôture', () => {
    const t = mount();
    const { game } = t;

    // --- index -------------------------------------------------------------
    expect(t.text()).toContain('BUREAU DE PREVISION DES DELITS');
    t.choose(/bulletin des previsions/i);
    expect(game.page.value.id).toBe('BULLETIN');
    // The case rows are kit Menu items: id, subject and status are their labels.
    expect(
      screen.getByRole('button', { name: /PC-4417 MARCHAND, CLAUDE EN COURS/ }),
    ).toBeTruthy();
    expect(t.text()).toContain('PL. 75015-C');

    // --- reading a case costs units and is published -----------------------
    t.choose(/PC-4417/);
    expect(game.page.value).toEqual({
      id: 'CASE',
      caseId: 'PC-4417',
      index: 0,
    });
    expect(game.units.value).toBe(28);
    expect(t.status()).toContain('-2 MN');
    expect(t.text()).toContain('RAPPORT MAJORITAIRE PC-4417 VERSION 1');

    // SUITE pages the majority report, then the precog readings, for free.
    t.key('next');
    expect(t.text()).toContain('RAPPORT MAJORITAIRE PC-4417 SUITE');
    t.key('next');
    expect(t.text()).toContain('LECTURE DONNA');
    expect(game.units.value).toBe(28);

    // --- the access log has already changed --------------------------------
    t.key('index');
    t.choose(/journal d'acces/i);
    expect(t.text()).toContain('CONSULTE PAR DURAND');

    // --- filing a correction ----------------------------------------------
    t.key('index');
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4418/);
    expect(game.units.value).toBe(26);

    t.key('correction');
    expect(game.page.value).toEqual({ id: 'CORRECTION', caseId: 'PC-4418' });
    t.type('Motif de la correction', 'HEURE ET LIEU CHANGES DEUX FOIS.');
    t.key('send');

    expect(game.corrections.value).toHaveLength(1);
    expect(game.units.value).toBe(20);
    expect(t.status()).toContain('CORRECTION DEPOSEE');
    // Back on the case, which the correction has versioned in public.
    expect(game.page.value.id).toBe('CASE');
    expect(game.getCase('PC-4418')?.version).toBe(4);
    expect(t.text()).toContain('V4');

    // --- requesting an intervention ---------------------------------------
    t.key('index');
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4417/);
    expect(game.units.value).toBe(18);

    t.choose(/demander une intervention/i);
    expect(game.page.value).toEqual({ id: 'INTERVENTION', caseId: 'PC-4417' });
    t.type('Nom du sujet', 'MARCHAND, CLAUDE');
    t.type('Code de lieu', 'PL. 75015-C');
    t.key('send');

    expect(game.interventions.value).toHaveLength(1);
    expect(game.interventions.value[0]?.valid).toBe(true);
    expect(game.units.value).toBe(15);

    // --- closing the issue -------------------------------------------------
    t.key('index');
    t.choose(/clore l'edition/i);
    expect(game.page.value.id).toBe('RESOLUTION');

    const resolved = t.text().replace(/\s+/g, ' ');
    expect(resolved).toContain("FIN D'EDITION N.1");
    expect(resolved).toContain('PC-4417 EN COURS -> EMPECHE');
    expect(resolved).toContain('INTERVENTION RETENUE. FAIT EMPECHE.');
    expect(resolved).toContain('CORRECTION PUBLIEE. PREVISION RETIREE.');
    expect(resolved).toContain('PAGE NON CONSULTEE. PREVISION SANS EFFET.');

    // --- and the bulletin of the next issue shows the new statuses ---------
    t.key('send');
    expect(game.page.value.id).toBe('BULLETIN');
    expect(game.issue.value).toBe(2);
    expect(t.text()).toContain('N.2');
    const rows = screen
      .getAllByRole('button')
      .map((b) => b.textContent ?? '')
      .filter((label) => label.includes('PC-44'));
    expect(rows).toHaveLength(3);
    expect(rows.every((label) => label.includes('EMPECHE'))).toBe(true);
  });
});

describe('Minitel keys', () => {
  it('maps both navigation keys and historical F1-F8 Minitel keys', () => {
    const t = mount();
    // Navigation keys: Home = SOMMAIRE, PageDown = SUITE, PageUp = RETOUR, End = REPETITION.
    pressShortcut(window, { key: 'PageDown', code: 'PageDown' });
    expect(t.game.page.value.id).toBe('BULLETIN');
    pressShortcut(window, { key: 'PageDown', code: 'PageDown' });
    expect(t.game.page.value.id).toBe('LOG');
    pressShortcut(window, { key: 'PageUp', code: 'PageUp' });
    expect(t.game.page.value.id).toBe('BULLETIN');
    pressShortcut(window, { key: 'End', code: 'End' });
    expect(t.game.repaints.value).toBe(1);
    expect(t.status()).toBe('PAGE REAFFICHEE');
    pressShortcut(window, { key: 'Home', code: 'Home' });
    expect(t.game.page.value.id).toBe('SOMMAIRE');

    // Historical STUM 1B F1-F8 aliases: F8 = SUITE, F2 = RETOUR, F3 = REPETITION, F6 = SOMMAIRE, F4 = GUIDE.
    pressShortcut(window, { key: 'F8', code: 'F8' });
    expect(t.game.page.value.id).toBe('BULLETIN');
    pressShortcut(window, { key: 'F3', code: 'F3' });
    expect(t.game.repaints.value).toBe(2);
    pressShortcut(window, { key: 'F2', code: 'F2' });
    expect(t.game.page.value.id).toBe('SOMMAIRE');
    pressShortcut(window, { key: 'F4', code: 'F4' });
    expect(t.game.page.value.id).toBe('GUIDE');
    pressShortcut(window, { key: 'F6', code: 'F6' });
    expect(t.game.page.value.id).toBe('SOMMAIRE');
  });

  it('charges for GUIDE and documents the keys', () => {
    const t = mount();
    t.key('guide');
    expect(t.game.page.value.id).toBe('GUIDE');
    expect(t.game.units.value).toBe(29);
    expect(t.text()).toContain('REPETITION . REAFFICHER LA PAGE');
  });

  it('abandons a form with ANNULATION and keeps nothing', () => {
    const t = mount();
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4417/);
    t.key('correction');
    t.type('Motif de la correction', 'TEXTE ABANDONNE');
    t.key('cancel');

    expect(t.game.page.value.id).toBe('CASE');
    expect(t.game.corrections.value).toHaveLength(0);
    expect(t.game.units.value).toBe(28);

    // The zone is empty again on the next visit.
    t.key('correction');
    expect(
      (screen.getByLabelText('Motif de la correction') as HTMLInputElement)
        .value,
    ).toBe('');
  });

  it('beeps instead of acting when the key means nothing here', () => {
    const t = mount();
    t.key('correction'); // no case in view, nothing selected
    expect(t.game.page.value.id).toBe('SOMMAIRE');
    expect(t.status()).toBe('TOUCHE SANS EFFET');
  });

  it('refuses an action the subscriber cannot pay for', () => {
    const t = mount({ startingUnits: 1 });
    t.choose(/bulletin des previsions/i);
    t.key('send');
    expect(t.game.page.value.id).toBe('BULLETIN');
    expect(t.game.units.value).toBe(1);
    expect(t.status()).toBe('UNITES INSUFFISANTES');
  });
});

describe('the terminal itself', () => {
  it('renders the full-screen terminal without on-screen button chrome', () => {
    const t = mount();
    // Screen, Title, StatusRow and Menu all come from the kit; no FunctionKeys chrome.
    expect(t.container.querySelector('.vtx-screen')).toBeTruthy();
    expect(t.container.querySelector('.vtx-keys')).toBe(null);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      '3615 PRECOG',
    );
    expect(screen.getByRole('status')).toBeTruthy();
  });

  it('opens the info page with ? inside the terminal and lists every keyboard shortcut', () => {
    const t = mount();
    const unitsBefore = t.game.units.value;
    expect(t.text()).not.toContain('RACCOURCIS CLAVIER');

    pressShortcut(window, { key: '?', code: 'Slash', shiftKey: true });
    expect(screen.queryByRole('dialog')).toBe(null);
    const body = t.text();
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

    // Switching language updates the info page in place.
    pressShortcut(window, { key: 'l', code: 'KeyL' });
    expect(t.text()).toContain('KEYBOARD SHORTCUTS');
    expect(t.text()).toContain('LANGUAGE: ENGLISH');

    // Escape closes the info page without triggering ANNULATION or costing units.
    pressShortcut(window, { key: 'Escape', code: 'Escape' });
    expect(t.text()).not.toContain('KEYBOARD SHORTCUTS');
    expect(t.game.page.value.id).toBe('SOMMAIRE');
    expect(t.game.units.value).toBe(unitsBefore);
  });

  it('draws at 1200 baud unless the URL asks otherwise', () => {
    expect(baudFromLocation('')).toBe(1200);
    expect(baudFromLocation('?baud=4800')).toBe(4800);
    expect(baudFromLocation('?baud=off')).toBe(false);
    expect(baudFromLocation('?baud=nonsense')).toBe(1200);
  });
});

describe('touch controls', () => {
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

  it('hands each zone its own tap box, and moves no zone to do it', () => {
    const t = mount();
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4417/);
    t.choose(/demander une intervention/i);

    const budget = (label: string) => {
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
    };

    // The upper zone rises (bias 1 would be the bottom edge; 0.75 is three of
    // its four spare rows above), the lower one hangs down from its row.
    expect(budget('Nom du sujet')).toEqual({
      rows: '5',
      bias: '0.75',
      gridRow: String(ROW.INTERVENTION_NAME + 1),
    });
    expect(budget('Code de lieu')).toEqual({
      rows: '5',
      bias: '0',
      gridRow: String(ROW.INTERVENTION_CODE + 1),
    });

    cleanup();
    const c = mount();
    c.choose(/bulletin des previsions/i);
    c.choose(/PC-4417/);
    c.key('correction');
    // Alone on its form: centred, because there is nothing to collide with.
    expect(budget('Motif de la correction')).toEqual({
      rows: '5',
      bias: '0.5',
      gridRow: String(ROW.CORRECTION_FIELD + 1),
    });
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

  /**
   * D1's fix is a line of page text telling the player that the keyboard's own
   * return key is ENVOI (src/ui/pages.ts, KEYBOARD_HINT). This is the
   * behaviour that line promises: the kit lets Enter through to FunctionKeys
   * while a zone has the focus, so the form commits without the hidden button.
   */
  it('commits a form from the zone itself, as the page says it does', () => {
    const t = mount();
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4417/);
    t.key('correction');

    const zone = screen.getByLabelText('Motif de la correction');
    fireEvent.input(zone, { target: { value: 'DATE ERRONEE' } });
    zone.focus();
    // What a phone's "envoyer" key emits. The event has to reach the window
    // listener from inside the input, which the kit allows only because the
    // zone carries data-vtx-field.
    expect(zone.hasAttribute('data-vtx-field')).toBe(true);
    pressShortcut(zone, { key: 'Enter', code: 'Enter' });

    expect(t.game.corrections.value).toHaveLength(1);
    expect(t.game.page.value.id).toBe('CASE');
    expect(t.status()).toContain('CORRECTION DEPOSEE');
  });

  it('gives each zone the phone attributes', () => {
    const t = mount();
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4417/);
    t.key('correction');
    const field = screen.getByLabelText('Motif de la correction');
    expect(field.getAttribute('autocapitalize')).toBe('characters');
    expect(field.getAttribute('enterkeyhint')).toBe('send');
    expect(field.getAttribute('inputmode')).toBe('text');
    expect(field.className).toContain('vtx-field-input');
    // Under 16 px, iOS zooms the whole page when the zone takes the focus.
    // The zone's text is invisible (the kit draws it as grid cells), so the
    // size costs nothing.
    expect(parseFloat(getComputedStyle(field).fontSize)).toBeGreaterThanOrEqual(
      16,
    );
  });

  it('shows a numeric keypad on a digits zone', () => {
    const { container } = render(
      <Field label="Code" size={4} digits value="" onChange={() => {}} />,
    );
    const input = container.querySelector('input');
    expect(input?.getAttribute('inputmode')).toBe('numeric');
  });

  it('skips the 1200-baud reveal when toggled via the I shortcut, and remembers it', () => {
    localStorage.clear();
    const game = createGame({ clock: AT(), rng: constantRng(0.999) });
    // No `baud` prop: the App reads the setting.
    const { container } = render(<App game={game} />);

    // Off by default: the page is drawing, so the kit hides the overlay.
    expect(container.querySelector('.vtx-revealing')).toBeTruthy();

    pressShortcut(window, { key: 'i', code: 'KeyI' });
    expect(container.querySelector('.vtx-revealing')).toBe(null);
    expect(localStorage.getItem(SKIP_REVEAL_KEY)).toBe('1');

    // The next visit starts where the player left it.
    cleanup();
    const again = render(<App game={game} />);
    expect(again.container.querySelector('.vtx-revealing')).toBe(null);
    localStorage.clear();
  });

  it('keeps each game instance independent', () => {
    const a: Game = createGame({ clock: AT(), rng: constantRng(0.5) });
    const b: Game = createGame({ clock: AT(), rng: constantRng(0.5) });
    a.readCase('PC-4417');
    expect(a.units.value).toBe(28);
    expect(b.units.value).toBe(30);
  });
});

/**
 * The teleprinter's upper-case unaccented ASCII is the voice of the *page*.
 * Everything written for a person rather than for the screen — the title of
 * the document, the ARIA labels a screen reader announces, the message on the
 * status row — stays as the catalog wrote it. `src/ui/format.ts` therefore
 * folds inside `FoldingPageBuilder` only, and these are the tests that say so.
 */
describe('the Bureau voice stops at the page body', () => {
  it('folds the page and leaves the document title alone', () => {
    const title = 'Bureau de prévision des délits';
    document.title = title;

    const t = mount();
    expect(t.text()).toContain('BUREAU DE PREVISION DES DELITS');
    expect(document.title).toBe(title);

    // Drawing more pages does not change it either.
    t.choose(/bulletin des previsions/i);
    t.key('index');
    expect(document.title).toBe(title);
  });

  it('leaves ARIA labels in the case the catalog wrote them in', () => {
    const t = mount();
    const labelled = () =>
      Array.from(t.container.querySelectorAll('[aria-label]')).map(
        (el) => el.getAttribute('aria-label') ?? '',
      );

    // The index names itself 'Sommaire' for a screen reader; the bulletin
    // under it prints SOMMAIRE=INDEX: same word, two voices.
    expect(labelled()).toContain('Sommaire');

    t.choose(/bulletin des previsions/i);
    // The same words, in two voices: the header is printed on the page in the
    // teleprinter's unaccented capitals, and the label is announced to a
    // screen reader as the catalog wrote it, accents and all.
    expect(labelled()).toContain('Bulletin des prévisions');
    expect(t.text()).toContain('BULLETIN DES PREVISIONS');

    // None of the mixed-case labels has been through fold().
    const mixed = labelled().filter((label) => /[a-z]/.test(label));
    expect(mixed.length).toBeGreaterThan(0);
    for (const label of mixed) expect(label).not.toBe(fold(label));
  });

  it('leaves the labels of the form zones unfolded', () => {
    const t = mount();
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4418/);
    t.key('correction');

    // getByLabelText is exact: the zone is still labelled in sentence case.
    expect(screen.getByLabelText('Motif de la correction')).toBeTruthy();
    expect(t.text()).toContain('MOTIF DE LA CORRECTION:');
  });
});

describe('3-layer onboarding playthrough in the DOM', () => {
  it('plays INBOX_CHECK (junk + sweepstakes) -> BRIEFING 1..3 -> clean LIVE Issue 1 handoff', () => {
    const t = mount({ mode: { kind: 'INBOX_CHECK' } });
    const { game } = t;

    // Layer 0: Home Terminal has the `<Dialer />` input plus 3 menu items
    // (Mailbox, Free Guide, Skip) — generic OS chrome, no Vallois, 0 min credit.
    expect(t.text()).toContain('ACCUEIL');
    expect(t.text()).toContain('POSTE ABONNE');
    expect(t.text()).not.toContain('VALLOIS');
    expect(t.text()).not.toContain('BUREAU DE PREVISION');
    expect(screen.getAllByRole('button')).toHaveLength(3);

    // Dialing 3615 PRECOG via `<Dialer />` at 0 min is refused diegetically
    t.type('Code service', '3615 PRECOG');
    t.key('send');
    expect(game.mode.value).toEqual({ kind: 'INBOX_CHECK' });
    expect(screen.getByRole('status').textContent).toContain(
      'UNITES INSUFFISANTES',
    );

    // Open Mailbox (personal mail only — no work/Precog button in email),
    // optionally inspect/clear a junk ad, then redeem 5 free min coupon
    t.choose(/boite aux lettres/i);
    expect(screen.queryByRole('button', { name: /precog/i })).toBeNull();
    t.choose(/cafetiere/i);
    t.key('next');
    expect(t.text()).toContain('2/2');
    t.key('cancel'); // clears JUNK-1
    t.choose(/5 mn gratuites/i);
    t.type('Votre nom', 'MOREAU');
    t.key('send');

    // Redeeming returns to Home Terminal with +5 min; dialing 3615 PRECOG via
    // `<Dialer />` now connects to BRIEFING Stage 1
    expect(game.units.value).toBe(5);
    expect(game.page.value.id).toBe('SOMMAIRE');
    expect(screen.getByRole('button', { name: /convocation/i })).toBeTruthy();
    t.type('Code service', '3615 PRECOG');
    t.key('send');

    // Connects to BRIEFING Stage 1 with player's name and introduces Vallois
    expect(game.mode.value).toEqual({ kind: 'BRIEFING', stage: 1 });
    expect(t.text()).toContain('POSTE 1/3');
    expect(t.text()).toContain('MOREAU');
    expect(t.text()).toContain('VALLOIS');
    expect(screen.getAllByRole('button')).toHaveLength(4);

    // Stage 1: Read PC-4410 and submit valid intervention
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4410/);
    t.choose(/demander une intervention/i);
    t.type('Nom du sujet', 'BERNARD, LUC');
    t.type('Code de lieu', 'PL. 75005-A');
    t.key('send');
    t.key('index');
    t.choose(/clore/i);
    expect(game.mode.value).toEqual({ kind: 'BRIEFING', stage: 2 });

    // Stage 2: return to Sommaire, read PC-4411, file CORRECTION
    t.key('send');
    expect(t.text()).toContain('POSTE 2/3');
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4411/);
    t.key('correction');
    t.type('Motif de la correction', 'Rapports minoritaires');
    t.key('send');
    t.key('index');
    t.choose(/clore/i);
    expect(game.mode.value).toEqual({ kind: 'BRIEFING', stage: 3 });

    // Stage 3: Access Log is unlocked with LAMBERT entry; cancel PC-4412
    t.key('send');
    expect(t.text()).toContain('POSTE 3/3');
    expect(screen.getAllByRole('button')).toHaveLength(5);
    t.choose(/journal d'acces/i);
    expect(t.text()).toContain('LAMBERT');
    t.key('index');
    t.choose(/bulletin des previsions/i);
    t.choose(/PC-4412/);
    t.key('cancel');
    t.key('send');
    t.key('index');
    t.choose(/clore/i);

    // Clean handoff to LIVE Issue 1 sandbox (no forced player dossier)
    expect(game.mode.value).toEqual({ kind: 'LIVE' });
    expect(t.text()).toContain('LE POSTE EST A VOUS');
    t.key('send');
    expect(screen.getByRole('button', { name: /PC-4417/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /PC-4416/ })).toBeNull();
  });

  it('allows skipping onboarding directly to LIVE mode from Sommaire', () => {
    const t = mount({ mode: { kind: 'INBOX_CHECK' } });
    t.choose(/acces direct au service/i);
    expect(t.game.mode.value).toEqual({ kind: 'LIVE' });
    expect(screen.getAllByRole('button')).toHaveLength(7);
    expect(t.text()).toContain('N.1');
  });

  it('logs out to 3615 Kiosque, checks 3611 ANNU, and orders 3615 FLEURS off-log', () => {
    const t = mount({ mode: { kind: 'LIVE' } });
    t.choose(/3615 kiosque/i);
    expect(t.text()).toContain('3615 KIOSQUE');

    // Lookup VERMEIL in 3611 ANNU
    t.choose(/3611 annu/i);
    t.type('Recherche annuaire', 'VERMEIL');
    t.key('send');
    expect(t.text()).toContain('PL. 75012-B');
    t.key('cancel');

    // Order 3615 FLEURS to PC-4417's place & time
    t.choose(/3615 fleurs/i);
    t.type('Destinataire ou lieu', 'PL. 75015-C');
    t.type('Date et heure', '12/03 19:35');
    t.key('send');

    // Return to 3615 PRECOG and close Issue 1: PC-4417 prevented with 0 log entries
    t.key('index');
    expect(t.game.accessLog.value).toEqual([]);
    t.choose(/clore/i);
    expect(t.text()).toContain('TEMOIN SUR PLACE');
  });
});
