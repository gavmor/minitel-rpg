import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';

import { App, baudFromLocation } from './App';
import { constantRng, createGame, steppingClock, type Game } from './game';

afterEach(cleanup);

const AT = () => steppingClock(new Date(2026, 2, 9, 21, 0), 60_000);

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

  /** Click one of the eight Minitel keys. */
  const key = (name: string) => {
    const button = container.querySelector<HTMLButtonElement>(
      `[data-key="${name}"]`,
    );
    if (!button) throw new Error(`no function key "${name}"`);
    fireEvent.click(button);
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
    t.choose(/journal d acces/i);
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
    t.choose(/clore l edition/i);
    expect(game.page.value.id).toBe('RESOLUTION');

    const resolved = t.text().replace(/\s+/g, ' ');
    expect(resolved).toContain('FIN D EDITION N.1');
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
  it('maps the physical keyboard through the kit shortcuts', () => {
    const t = mount();
    // Home = SOMMAIRE, PageDown = SUITE, PageUp = RETOUR, End = REPETITION.
    fireEvent.keyDown(window, { key: 'PageDown' });
    expect(t.game.page.value.id).toBe('BULLETIN');
    fireEvent.keyDown(window, { key: 'PageDown' });
    expect(t.game.page.value.id).toBe('LOG');
    fireEvent.keyDown(window, { key: 'PageUp' });
    expect(t.game.page.value.id).toBe('BULLETIN');
    fireEvent.keyDown(window, { key: 'End' });
    expect(t.game.repaints.value).toBe(1);
    expect(t.status()).toBe('PAGE REAFFICHEE');
    fireEvent.keyDown(window, { key: 'Home' });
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
  it('renders the kit components under preact/compat', () => {
    const t = mount();
    // Screen, Title, StatusRow, Menu and FunctionKeys all come from the kit.
    expect(t.container.querySelector('.vtx-screen')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      '3615 PRECOG',
    );
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Envoi' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sommaire' })).toBeTruthy();
  });

  it('draws at 1200 baud unless the URL asks otherwise', () => {
    expect(baudFromLocation('')).toBe(1200);
    expect(baudFromLocation('?baud=4800')).toBe(4800);
    expect(baudFromLocation('?baud=off')).toBe(false);
    expect(baudFromLocation('?baud=nonsense')).toBe(1200);
  });

  it('keeps each game instance independent', () => {
    const a: Game = createGame({ clock: AT(), rng: constantRng(0.5) });
    const b: Game = createGame({ clock: AT(), rng: constantRng(0.5) });
    a.readCase('PC-4417');
    expect(a.units.value).toBe(28);
    expect(b.units.value).toBe(30);
  });
});
