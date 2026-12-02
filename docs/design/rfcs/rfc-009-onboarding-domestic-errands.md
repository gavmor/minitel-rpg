# RFC-009: Elementary Terminal Onboarding via Comedic Domestic Micro-Errands at `0 mn`

Author: Domestic Errand Onboarding Designer
Status: Draft (Candidate)
Date: 2026-12-01

## 1. Summary

This RFC proposes a **6-screen, playful Tuesday-evening-at-home sequence in October 1986** that teaches every elementary Minitel verb through absurd, low-stakes domestic errands at `0 mn` *before* any institutional stakes or `3615 PRECOG` summons appear.

Every screen maps onto `src/ui/terminal/`:

```text
<Terminal> -> <Host id="LOCAL" | "3611 ANNU" | "3615 PRECOG"> -> <Rubrique> -> <Page> -> <Zone> | <Dialer> + <KeycapBar>
```

Key design constraints:
- **Warm domestic contrast:** A light, tactile 1986 apartment evening (concierge thermal socks, elevator camembert rules, feeding the cat vs. a tank, 12 kg of canned sauerkraut, checking if the bakery is open) makes the sudden tonal drop into `3615 PRECOG` hit twice as hard.
- **1-character mobile-friendly `<Zone>` fix:** Instead of typing long strings on a phone keyboard, Screen 3 pre-fills `NOURRIR LE [CHAR_]` ("Feed the tank") so the player presses `CORRECTION`, types `T`, and hits `ENVOI` — 3 taps total.
- **Purposeful `RETOUR`:** Page 2 of the building rules asks for the courtyard door code printed on Page 1 (`42`), turning `RETOUR` into a real memory-check instead of an arbitrary button test.
- **Comedic `0 mn` safety net:** Pressing `ENVOI` on the 12 kg sauerkraut tele-promo triggers `OUF! VOUS ETES EN LOCAL (0 mn) — RIEN COMMANDE!`, teaching what `LOCAL · 0 mn` means through relief and humor.

## 2. Design Grounding (Calibre `lib-of-al`)

1. ***Practical Game Design*** (Kramarzewski & De Nucci) — *"Tell me and I forget, show me and I may remember, involve me and I learn."* Cut instructional text to 1-line setups, avoid binary stuck-puzzle cliffs, and optimize for **one-hand / one-finger** touch ergonomics.
2. ***UX for XR*** (Cornel Hillmann) — First-time users immediately ask *"Where am I?"*, *"What should I do next?"*, *"Is the task finished?"*, and *"How do controls map?"* Keep a steady spatial frame and progressively light up Row 24 affordances.
3. ***Flow*** (Mihaly Csikszentmihalyi) — Effortless absorption requires clear micro-goals, immediate feedback, and a felt sense of control.
4. ***Play to Learn*** (Sharon Boller & Karl Kapp) — Keep timers and resource pressure out of onboarding; advance only when the player actually executes the skill.
5. ***Characteristics of Games*** (Elias, Garfield & Gutschera) — Stripping UI affordances for "immersion" creates steep learning curves; bridge unfamiliar 1986 Minitel conventions with explicit visible pills.

## 3. Sequence Specification

| # | Screen | `<Host>` | ONE Verb Taught | Row 24 `<KeycapBar>` | Safe Failure |
|---|---|---|---|---|---|
| 1 | `NOTE LOCALE` (Thermal Socks) | `LOCAL` (`0 mn`) | Read 40x25 CRT + `ENVOI` | `[ENVOI]` | `TOUCHE INACTIVE — APPUYEZ SUR ENVOI` |
| 2 | `REGLEMENT 1/2 <-> 2/2` (Camembert) | `LOCAL` (`0 mn`) | `SUITE` & purposeful `RETOUR` | `[SUITE]` -> `[RETOUR]` `[ENVOI]` | `DEBUT DE PAGE` / `FIN DE PAGE` |
| 3 | `PENSE-BETE` (`CHAR` -> `CHAT`) | `LOCAL` (`0 mn`) | `<Zone>` + 1-char `CORRECTION` + `ENVOI` | `[CORRECTION]` `[ENVOI]` | `VOTRE BLINDE N'A PAS FAIM. ESSAYEZ CHAT.` |
| 4 | `TELE-PROMO` (12 kg Choucroute) | `LOCAL` (`0 mn`) | `ANNULATION` (clear form) vs `ENVOI` | `[ANNULATION]` `[CORRECTION]` `[ENVOI]` | `OUF! VOUS ETES EN LOCAL (0 mn) — RIEN COMMANDE!` |
| 5 | `CONDITIONS 4/4` (Fine Print) | `LOCAL` (`0 mn`) | `SOMMAIRE` (root escape) + tariff preview | `[SOMMAIRE]` `[RETOUR]` | Steps to `P. 3/4` with `ASTUCE: SOMMAIRE VA PLUS VITE!` |
| 6 | `BOULANGERIE` (`3611` -> `3615`) | `LOCAL` -> `3611 ANNU` (`0 mn`) | `<Dialer>` (`3611`) + `0 mn` vs `3615` (`0,98 F/mn`) | `[ENVOI]` | `NUMERO NON ATTRIBUE — ESSAYEZ 3611 (GRATUIT)` |

### Screen Mockups (40x25)

```text
Screen 1: NOTE LOCALE                    Screen 2: REGLEMENT (1/2 -> 2/2)
LOCAL                              0 mn  LOCAL  P. 1/2                      0 mn

=== NOTE LOCALE (HORS LIGNE) ===         SYNDICAT IMMEUBLE - REGLEMENT (1/2)
MME PICHON (LOGE):                       CODE PORTE COUR: 42
VOTRE COLIS "CHAUSSETTES THERMIQUES"     REGLE N.1: NE JAMAIS LAISSER DE...
EST ARRIVE. MERCI D'EFFACER CE MESSAGE.                          (LIRE LA SUITE)

[ENVOI]                                  [SUITE]
```

```text
Screen 3: PENSE-BETE                     Screen 4: TELE-PROMO 1986
LOCAL                              0 mn  LOCAL                              0 mn

PENSE-BETE DU SOIR (0 mn)                * TELE-PROMO 1986 (DEMO LOCALE) *
1. SORTIR POUBELLE .............. OK     OFFRE: 12 KG DE CHOUCROUTE EN BOITE!
2. NOURRIR LE [CHAR_]  <-- (UN CHAT!)    LIVRER A: [DUPONT........]
CORRIGEZ LA FAUTE, PUIS ENVOI.           (VIDEZ CE CHAMP POUR ANNULER!)

[CORRECTION]  [ENVOI]                    [ANNULATION]  [CORRECTION]  [ENVOI]
```

```text
Screen 5: ACCUEIL (after SOMMAIRE)       Screen 6: 3611 -> 3615 HANDOFF
LOCAL                              0 mn  3611 ANNUAIRE             0 mn GRATUIT

=== MINITEL 1B - ACCUEIL (0 mn) ===      BOULANGERIE DU COIN : FERMEE (20H00).
> 3611 ANNUAIRE ...... GRATUIT (3 mn)
> 3615 SERVICES ...... 0,98 F / mn       --- AVIS PTT (PRIORITAIRE) ---
                                         UN MESSAGE VOUS ATTEND SUR:
                                         >>> 3615 PRECOG (0,98 F/mn) <<<
[ENVOI]                                  [ENVOI]
```

## 4. Acceptance Specification (Gherkin)

```gherkin
Feature: RFC-009 Elementary Terminal Onboarding via Domestic Micro-Errands
  As a subscriber relaxing at home on a Tuesday evening in October 1986
  I want to clear small domestic notes and errands at 0 mn
  So that I master every Minitel verb effortlessly before dialing 3615 PRECOG

  Background:
    Given the subscriber sits down at their home Minitel at Host "LOCAL"
    And Row 0 displays "LOCAL" and "0 mn"

  # --- Screen 1: Concierge's Thermal Socks -----------------------------------

  Scenario: Clearing the concierge's local memo teaches ENVOI
    Then the screen draws Mme Pichon's memo about "CHAUSSETTES THERMIQUES" at 1200 baud
    And Row 24 illuminates only "ENVOI"
    When the subscriber presses "ANNULATION"
    Then Row 23 flashes "TOUCHE INACTIVE - APPUYEZ SUR ENVOI"
    And Row 0 remains "LOCAL" and "0 mn"
    When the subscriber triggers "ENVOI"
    Then the terminal advances to "REGLEMENT" page "1/2"

  # --- Screen 2: Elevator Cheese Rules ---------------------------------------

  Scenario: Building rules flyer teaches SUITE and purposeful RETOUR
    Given the subscriber is on "REGLEMENT" page "1/2" showing "CODE PORTE COUR: 42"
    When the subscriber triggers "SUITE"
    Then the screen shows page "2/2" finishing "...CAMEMBERT OUVERT DANS L'ASCENSEUR."
    And prompts the subscriber to go back to re-read the door code
    When the subscriber presses "SUITE" on page "2/2"
    Then the terminal stays on page "2/2" with feedback "FIN DE PAGE - ESSAYEZ RETOUR"
    When the subscriber triggers "RETOUR"
    Then the screen returns to page "1/2" confirming code "42" and unlocks "ENVOI"
    When the subscriber triggers "ENVOI"
    Then the terminal advances to "PENSE-BETE"

  # --- Screen 3: Feed the Tank -> Feed the Cat -------------------------------

  Scenario: One-character typo fix teaches Zone editing and CORRECTION
    Given the subscriber is on "PENSE-BETE" with the Zone pre-filled as "CHAR"
    And Row 24 shows "CORRECTION" and "ENVOI"
    When the subscriber triggers "ENVOI" without fixing "CHAR"
    Then the terminal stays on "PENSE-BETE" with feedback "VOTRE BLINDE N'A PAS FAIM. ESSAYEZ CHAT."
    When the subscriber triggers "CORRECTION", types "T", and triggers "ENVOI"
    Then the to-do item is accepted as "CHAT"
    And the terminal advances to "TELE-PROMO 1986"

  # --- Screen 4: 12 kg Sauerkraut Trap ---------------------------------------

  Scenario: Tele-shopping demo teaches ANNULATION and proves LOCAL 0 mn is harmless
    Given the subscriber is on "TELE-PROMO 1986" with "LIVRER A" pre-filled as "DUPONT"
    And Row 24 shows "ANNULATION", "CORRECTION", and "ENVOI"
    When the subscriber accidentally triggers "ENVOI"
    Then no order is placed
    And the terminal flashes "OUF! VOUS ETES EN LOCAL (0 mn) - RIEN COMMANDE!"
    When the subscriber triggers "ANNULATION"
    Then the Zone clears completely
    And the terminal advances to "CONDITIONS GENERALES" page "4/4"

  # --- Screen 5: Escaping the Fine Print -------------------------------------

  Scenario: Deep sub-page teaches SOMMAIRE as the root escape hatch
    Given the subscriber is on "CONDITIONS GENERALES" page "4/4"
    And Row 24 shows "SOMMAIRE" and "RETOUR"
    When the subscriber triggers "RETOUR"
    Then the screen steps back to page "3/4" with hint "ASTUCE: SOMMAIRE VA PLUS VITE!"
    When the subscriber triggers "SOMMAIRE"
    Then the terminal jumps directly to the "LOCAL" home menu
    And displays the tariff contrast "3611 ANNUAIRE (GRATUIT)" vs "3615 SERVICES (0,98 F/mn)"

  # --- Screen 6: Bakery Lookup -> 3615 PRECOG Handoff ------------------------

  Scenario: Dialing 3611 teaches Dialer and surfaces the metered 3615 PRECOG summons
    Given the subscriber opens the Dialer to check the neighborhood bakery
    When the subscriber dials "0000" and triggers "ENVOI"
    Then the terminal flashes "NUMERO NON ATTRIBUE - ESSAYEZ 3611 (GRATUIT)"
    And the balance remains "0 mn"
    When the subscriber dials "3611" and triggers "ENVOI"
    Then Host changes to "3611 ANNU"
    And Row 0 shows "3611 ANNUAIRE" and "0 mn"
    And the screen shows "BOULANGERIE DU COIN : FERMEE" followed by "UN MESSAGE VOUS ATTEND SUR: 3615 PRECOG"
    And the Dialer is ready for the subscriber's first metered 3615 call

  # --- Touch Parity ----------------------------------------------------------

  Scenario: One-hand touch play completes all 6 errands with minimal typing
    Given the subscriber uses only single-finger taps and soft input
    When they tap "ENVOI" on Mme Pichon's note
    And they tap "SUITE", "RETOUR", and "ENVOI" on the elevator rules
    And they tap "CORRECTION", type "T", and tap "ENVOI" on "PENSE-BETE"
    And they tap "ANNULATION" on the sauerkraut promo
    And they tap "SOMMAIRE" on the fine print
    And they enter "3611" in Dialer and tap "ENVOI"
    Then the subscriber arrives at the 3615 PRECOG handoff having typed only 5 characters total
```

## 5. Tradeoffs & Open Questions

- **Strengths:** Highest charm and memorability; best one-hand mobile ergonomics (only 5 characters typed across all 6 screens); strongest tonal contrast between cozy 1986 domestic life and the Bureau's cold precrime apparatus.
- **Risks:** Needs careful French/English localization for the puns (`CHAR`/`CHAT` -> e.g. `FEED THE [CAR_]` -> `CAT` in English); 6 screens is 1 screen longer than RFC-007/RFC-008.
- **Fit with existing Layer 0:** Evolves naturally into or directly enriches our existing `INBOX_CHECK` home-terminal loop (concierge note, flyer, raffle, `3615 PRECOG` summons).
