/**
 * Executable BDD specification for RFC-007:
 * Elementary Terminal Onboarding via Silent Affordances.
 *
 * Mirrors the Gherkin scenarios in
 * `docs/design/rfcs/rfc-007-onboarding-silent-affordance.md`.
 */
import { expect, it } from 'vitest';

import { type GameOptions, mountTerminal, setupHooks } from './harness';

setupHooks();

given('RFC-007: a new subscriber powers on the terminal at Host LOCAL', () => {
  $inputs = { game: { mode: { kind: 'INBOX_CHECK' } } as GameOptions };
  $subject = mountTerminal($inputs.game, '007');

  it('Screen 1 (MISE SOUS TENSION): shows MINITEL 1B, PRET., LOCAL 0 MN, and only [ENVOI] on Row 24', () => {
    expect($subject.row0()).toContain('LOCAL');
    expect($subject.row0()).toContain('0 mn');
    expect($subject.text()).toContain('MINITEL 1B');
    expect($subject.text()).toContain('PRET.');
    expect($subject.keycapLabels()).toEqual([expect.stringMatching(/^ENVOI/i)]);
  });

  when('they press SUITE on MISE SOUS TENSION', () => {
    $subject.key('next');

    it('stays on MISE SOUS TENSION and flashes APPUYER ENVOI on Row 0', () => {
      expect($subject.text()).toContain('MINITEL 1B');
      expect($subject.status()).toContain('APPUYER ENVOI');
      expect($subject.game.units.value).toBe(0);
    });
  });

  when('they trigger ENVOI to enter Screen 2 (FEUILLETAGE)', () => {
    $subject.key('send');

    it('shows FEUILLETAGE page 1/2 with only [SUITE] lit on Row 24', () => {
      expect($subject.text()).toContain('ANNUAIRE GRATUIT');
      expect($subject.text()).toContain('1/2');
      expect($subject.keycapLabels()).toEqual([
        expect.stringMatching(/^SUITE/i),
      ]);
    });

    when('they press SUITE to reach page 2/2 and then SOMMAIRE', () => {
      $subject.key('next');
      $subject.key('index');

      it('Screen 3 (COMPOSEUR): opens Dialer with 3611 hint and only CORRECTION + ENVOI', () => {
        expect($subject.text()).toContain('ANNUAIRE : 3611');
        expect($subject.keycapLabels()).toEqual([
          expect.stringMatching(/^CORR/i),
          expect.stringMatching(/^ENVOI/i),
        ]);
      });

      when('they dial 3611 and press ENVOI', () => {
        $subject.type(/code/i, '3611');
        $subject.key('send');

        it('Screen 4 (ZONE DE SAISIE): connects to 3611 ANNUAIRE at 0 MN with PRECOG hint', () => {
          expect($subject.row0()).toContain('3611');
          expect($subject.game.units.value).toBe(0);
          expect($subject.text()).toContain('RECHERCHE : PRECOG');
        });

        when(
          'they search PRECOG, dial 3615 PRECOG, and test ANNULATION vs ENVOI',
          () => {
            $subject.type(/service|recherche/i, 'PRECOG');
            $subject.key('send');
            $subject.type(/code/i, '3615 PRECOG');
            $subject.key('send');
            $subject.key('cancel');

            it('Screen 5 (COMPTEUR & ANNULATION): keeps trial balance intact on ANNULATION', () => {
              expect($subject.status()).toContain('ANNULE');
              expect($subject.text()).toContain('TEST LIGNE (-1 MN)');
            });
          },
        );
      });
    });
  });
});
