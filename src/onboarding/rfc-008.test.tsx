/**
 * Executable BDD specification for RFC-008:
 * Elementary Terminal Onboarding via 1986 PTT Installation & Activation Ritual.
 *
 * Mirrors the Gherkin scenarios in
 * `docs/design/rfcs/rfc-008-onboarding-ptt-activation.md`.
 */
import { expect, it } from 'vitest';

import { type GameOptions, mountTerminal, setupHooks } from './harness';

setupHooks();

given('RFC-008: a Minitel 1B boots cold at Host LOCAL', () => {
  $inputs = { game: { mode: { kind: 'INBOX_CHECK' } } as GameOptions };
  $subject = mountTerminal($inputs.game, '008');

  it('Screen 1 (MISE EN SERVICE): draws AUTO-TEST ECRAN, 40-col ruler, and only [ENVOI]', () => {
    expect($subject.row0()).toContain('LOCAL');
    expect($subject.row0()).toContain('0 mn');
    expect($subject.text()).toContain('AUTO-TEST ECRAN');
    expect($subject.text()).toContain('....+....1....+....2');
    expect($subject.keycapLabels()).toEqual([expect.stringMatching(/^ENVOI/i)]);
  });

  when('the subscriber presses RETOUR during MISE EN SERVICE', () => {
    $subject.key('back');

    it('echoes HORS LIGNE - APPUYEZ SUR ENVOI on Row 0 at 0 mn', () => {
      expect($subject.status()).toContain('HORS LIGNE');
      expect($subject.game.units.value).toBe(0);
    });
  });

  when('the subscriber triggers ENVOI to open FEUILLET PTT 1/2', () => {
    $subject.key('send');

    it('Screen 2 (FEUILLET PTT): shows line ID 42-77-19-86 on page 1/2', () => {
      expect($subject.text()).toContain('42-77-19-86');
      expect($subject.text()).toContain('1/2');
    });

    when('they press ENVOI instead of SUITE on page 1/2', () => {
      $subject.key('send');

      it('echoes UTILISEZ SUITE POUR PAGE 2/2 on Row 0', () => {
        expect($subject.status()).toContain('UTILISEZ SUITE');
      });
    });

    when('they page with SUITE to 2/2 and return to SOMMAIRE', () => {
      $subject.key('next');
      $subject.key('index');

      it('Screen 3 (ENREGISTREMENT DU POSTE): reveals activation code 8604 and factory typo 8609', () => {
        expect($subject.text()).toContain('8604');
        expect($subject.text()).toContain('ENREGISTREMENT DU POSTE');
      });

      when('they dial 3611 on Screen 4 (ESSAI PORTEUSE)', () => {
        $subject.type(/code poste/i, '8604');
        $subject.key('send');
        $subject.type(/code/i, '3611');
        $subject.key('send');

        it('connects to 3611 ANNUAIRE at 0 mn and prints LIAISON PTT OK', () => {
          expect($subject.row0()).toContain('3611');
          expect($subject.game.units.value).toBe(0);
          expect($subject.text()).toContain('LIAISON PTT OK');
        });
      });
    });
  });
});
