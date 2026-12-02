/**
 * Executable BDD specification for RFC-009:
 * Elementary Terminal Onboarding via Comedic Domestic Micro-Errands at 0 mn.
 *
 * Mirrors the Gherkin scenarios in
 * `docs/design/rfcs/rfc-009-onboarding-domestic-errands.md`.
 */
import { expect, it } from 'vitest';

import { type GameOptions, mountTerminal, setupHooks } from './harness';

setupHooks();

given('RFC-009: a subscriber sits down at their home Minitel at 0 mn', () => {
  $inputs = { game: { mode: { kind: 'INBOX_CHECK' } } as GameOptions };
  $subject = mountTerminal($inputs.game, '009');

  it('Screen 1 (NOTE LOCALE): shows Mme Pichon thermal-socks memo and only [ENVOI]', () => {
    expect($subject.row0()).toContain('LOCAL');
    expect($subject.row0()).toContain('0 mn');
    expect($subject.text()).toContain('CHAUSSETTES THERMIQUES');
    expect($subject.keycapLabels()).toEqual([expect.stringMatching(/^ENVOI/i)]);
  });

  when('they clear Mme Pichon note with ENVOI', () => {
    $subject.key('send');

    it('Screen 2 (REGLEMENT 1/2): shows courtyard door code 42', () => {
      expect($subject.text()).toContain('CODE PORTE COUR: 42');
      expect($subject.text()).toContain('1/2');
    });

    when(
      'they page forward with SUITE, back with RETOUR, and confirm with ENVOI',
      () => {
        $subject.key('next');
        $subject.key('back');
        $subject.key('send');

        it('Screen 3 (PENSE-BETE): pre-fills NOURRIR LE CHAR for a 1-char CORRECTION fix', () => {
          expect($subject.text()).toContain('NOURRIR LE');
          expect($subject.text()).toContain('CHAR');
        });

        when('they fix CHAR -> CHAT and hit ENVOI', () => {
          $subject.type(/pense-bete|note|zone/i, 'CHAT');
          $subject.key('send');

          it('Screen 4 (TELE-PROMO 1986): shows the 12 kg sauerkraut trap', () => {
            expect($subject.text()).toContain('CHOUCROUTE');
          });

          when('they accidentally hit ENVOI on the sauerkraut demo', () => {
            $subject.key('send');

            it('fires the LOCAL 0 mn comedic safety net without placing an order', () => {
              expect($subject.text()).toContain('RIEN COMMANDE');
              expect($subject.game.units.value).toBe(0);
            });
          });

          when(
            'they clear it with ANNULATION and escape page 4/4 with SOMMAIRE',
            () => {
              $subject.key('cancel');
              $subject.key('index');

              it('Screen 5 (ACCUEIL): displays the 3611 GRATUIT vs 3615 tariff contrast', () => {
                expect($subject.text()).toContain('3611 ANNUAIRE');
                expect($subject.text()).toContain('0,98 F');
              });
            },
          );
        });
      },
    );
  });
});
