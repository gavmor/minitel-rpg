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

*Scene-design constraint: adheres strictly to [`scene-design.md`](../scene-design.md). Every screen stages an authentic 1986 domestic/commercial artifact whose friction reveals a rule — never a winking tutorial narrator commenting on the player's mistakes.*

| # | Screen | `<Host>` | ONE Verb Taught | Row 24 `<KeycapBar>` | Machine State on Row 0 |
|---|---|---|---|---|---|
| 1 | `NOTE LOCALE` (Concierge Slip) | `LOCAL` (`0 mn`) | Read 40x25 CRT + `ENVOI` | `[ENVOI]` | `SANS EFFET` |
| 2 | `REGLEMENT 1/2 <-> 2/2` (Syndicat) | `LOCAL` (`0 mn`) | `SUITE` & purposeful `RETOUR` | `[SUITE]` -> `[RETOUR]` `[ENVOI]` | `DEBUT` / `FIN` |
| 3 | `PENSE-BETE` (`CHAR` -> `CHAT`) | `LOCAL` (`0 mn`) | `<Zone>` + 1-char `CORRECTION` + `ENVOI` | `[CORRECTION]` `[ENVOI]` | `NON MODIFIE` |
| 4 | `TELE-ACHAT 86` (12 kg Choucroute) | `LOCAL` (`0 mn`) | `ANNULATION` (clear form) vs offline `ENVOI` | `[ANNULATION]` `[CORRECTION]` `[ENVOI]` | `HORS LIGNE — NON TRANSMIS` |
| 5 | `CONDITIONS 4/4` (Fine Print) | `LOCAL` (`0 mn`) | `SOMMAIRE` (root escape) + tariff table | `[SOMMAIRE]` `[RETOUR]` | Steps silently to `P. 3/4` |
| 6 | `3611` -> `3615 PRECOG` | `LOCAL` -> `3611 ANNU` (`0 mn`) | `<Dialer>` (`3611`) + `0 mn` vs `3615` (`0,98 F/mn`) | `[ENVOI]` | `NON ATTRIBUE` / `PORTEUSE OK` |

### Screen Mockups (40x25)

```text
Screen 1: NOTE LOCALE                    Screen 2: REGLEMENT (1/2 -> 2/2)
LOCAL                              0 mn  LOCAL  P. 1/2                      0 mn

NOTE LOCALE — LOGE MME PICHON            SYNDICAT IMMEUBLE (1/2)
COLIS N.14 : CHAUSSETTES THERMIQUES      CODE PORTE COUR : 42
ACCUSER RECEPTION                        ART. 1 : ASCENSEUR — PRODUITS...

[ENVOI]                                  [SUITE]
```

```text
Screen 3: PENSE-BETE                     Screen 4: TELE-ACHAT 86
LOCAL                              0 mn  LOCAL                              0 mn

PENSE-BETE LOCAL                         TELE-ACHAT 86 (MEMOIRE LOCALE)
1. POUBELLE ...................... OK    LOT 12 KG CHOUCROUTE EN BOITE
2. NOURRIR LE [CHAR_]                    DEST : [DUPONT........]

[CORRECTION]  [ENVOI]                    [ANNULATION]  [CORRECTION]  [ENVOI]
```

```text
Screen 5: ACCUEIL (after SOMMAIRE)       Screen 6: 3611 -> 3615 HANDOFF
LOCAL                              0 mn  3611 ANNUAIRE                      0 mn

MINITEL 1B — ACCUEIL                     BOULANGERIE RUE DES ECOLES
3611 ANNUAIRE ......... 0,00 F / MN      HORAIRE : FERMEE (20H00)
3615 KIOSQUE .......... 0,98 F / MN
                                         AVIS PTT EN ATTENTE :
                                         3615 PRECOG
[ENVOI]                                  [ENVOI]
```

## 4. Acceptance Specification (Environmental Storytelling Gherkin)

```gherkin
Feature: RFC-009 Environmental Storytelling Onboarding (1986 Apartment Artifacts)
  As a subscriber sitting at their home Minitel on a Tuesday night in October 1986
  I want to reconstruct ordinary domestic life through leftover local memory and 3611 lookups
  So that the mundane 1986 apartment contrasts sharply with the sudden 3615 PRECOG summons

  Background:
    Given the subscriber sits down at their home Minitel at Host "LOCAL"
    And Row 0 displays "LOCAL" and "0 mn"

  # --- Screen 1: Concierge Slip ----------------------------------------------

  Scenario: A dry parcel slip from the building concierge establishes home life and ENVOI
    Then the screen draws "LOGE MME PICHON" and "COLIS N.14 : CHAUSSETTES THERMIQUES" at 1200 baud
    And Row 24 illuminates only "ENVOI"
    When the subscriber presses "ANNULATION"
    Then Row 0 registers "SANS EFFET" without coaching
    And Row 0 remains "LOCAL" and "0 mn"
    When the subscriber triggers "ENVOI"
    Then the terminal advances to the building syndicat notice "REGLEMENT" page "1/2"

  # --- Screen 2: Building Co-op Rules ----------------------------------------

  Scenario: A petty two-page syndicat notice makes SUITE and RETOUR narratively purposeful
    Given the subscriber is on "REGLEMENT" page "1/2" containing "CODE PORTE COUR : 42"
    When the subscriber triggers "SUITE"
    Then page "2/2" completes the bylaw ("...ODORANTS INTERDITS (CAMEMBERT).")
    And ends with the dry reminder "RAPPEL CODE PORTE COUR ?"
    When the subscriber presses "SUITE" past the end of the notice
    Then Row 0 registers "FIN" with no hint text
    When the subscriber triggers "RETOUR" to check page "1/2" again
    Then "CODE PORTE COUR : 42" reappears and "ENVOI" illuminates
    When the subscriber triggers "ENVOI"
    Then the terminal advances to the subscriber's local "PENSE-BETE"

  # --- Screen 3: Local Pense-Bete (CHAR -> CHAT) -----------------------------

  Scenario: A hurried one-letter typo in the subscriber's own memo teaches CORRECTION
    Given the subscriber is on "PENSE-BETE" where item 1 is "POUBELLE OK" and item 2 is "NOURRIR LE [CHAR]"
    And Row 24 illuminates "CORRECTION" and "ENVOI"
    When the subscriber triggers "ENVOI" without altering "CHAR"
    Then Row 0 registers "NON MODIFIE" with no winking joke or hint
    When the subscriber triggers "CORRECTION", types "T", and triggers "ENVOI"
    Then the local memo saves "CHAT" and advances to a cached commercial screen "TELE-ACHAT 86"

  # --- Screen 4: 12 kg Sauerkraut Local Cache --------------------------------

  Scenario: A cached tele-shopping page lets the subscriber discover that LOCAL cannot transmit
    Given the subscriber is on "TELE-ACHAT 86 (MEMOIRE LOCALE)" showing "LOT 12 KG CHOUCROUTE" and "DEST : DUPONT"
    And Row 24 illuminates "ANNULATION", "CORRECTION", and "ENVOI"
    When the subscriber triggers "ENVOI"
    Then no order is placed and Row 0 registers "HORS LIGNE — NON TRANSMIS" at "0 mn"
    And the subscriber infers the offline boundary without any narrator reassurance
    When the subscriber triggers "ANNULATION"
    Then the Zone clears to empty and advances to "CONDITIONS GENERALES" page "4/4"

  # --- Screen 5: Fine Print 4/4 ----------------------------------------------

  Scenario: Bureaucratic fine print on page 4/4 invites SOMMAIRE without a tip banner
    Given the subscriber is on "CONDITIONS GENERALES" page "4/4" ("ART. 84")
    And Row 24 illuminates "SOMMAIRE" and "RETOUR"
    When the subscriber triggers "RETOUR"
    Then the screen steps quietly to page "3/4" ("ART. 83") with no coaching hint
    When the subscriber triggers "SOMMAIRE"
    Then the terminal jumps directly to "ACCUEIL"
    And displays only the raw PTT tariff table: "3611 ANNUAIRE (0,00 F/MN)" vs "3615 KIOSQUE (0,98 F/MN)"

  # --- Screen 6: Bakery Lookup -> 3615 PRECOG Handoff ------------------------

  Scenario: Checking the local bakery on 3611 turns up an unexplained PTT notice for 3615 PRECOG
    Given the subscriber opens the Dialer from "ACCUEIL"
    When the subscriber dials "0000" and triggers "ENVOI"
    Then Row 0 registers "NON ATTRIBUE" at "0 mn" without suggesting "3611"
    When the subscriber dials "3611" and triggers "ENVOI"
    Then Host changes to "3611 ANNU" at "0 mn"
    And the directory returns "BOULANGERIE RUE DES ECOLES — FERMEE (20H00)"
    And beneath a thin divider prints an unexplained carrier notice: "AVIS PTT EN ATTENTE : 3615 PRECOG"

  # --- Touch Parity ----------------------------------------------------------

  Scenario: One-hand touch play navigates all 6 domestic artifacts typing only 5 characters
    Given the subscriber uses only single-finger taps and soft input
    When they tap "ENVOI" on Mme Pichon's slip
    And they tap "SUITE", "RETOUR", and "ENVOI" on "REGLEMENT"
    And they tap "CORRECTION", type "T", and tap "ENVOI" on "PENSE-BETE"
    And they tap "ANNULATION" on "TELE-ACHAT 86"
    And they tap "SOMMAIRE" on "CONDITIONS GENERALES"
    And they enter "3611" in Dialer and tap "ENVOI"
    Then the subscriber arrives at the "3615 PRECOG" carrier notice having typed only 5 characters
```

## 5. Tradeoffs & Open Questions

- **Strengths:** Highest charm and memorability; best one-hand mobile ergonomics (only 5 characters typed across all 6 screens); strongest tonal contrast between cozy 1986 domestic life and the Bureau's cold precrime apparatus.
- **Risks:** Needs careful French/English localization for the puns (`CHAR`/`CHAT` -> e.g. `FEED THE [CAR_]` -> `CAT` in English); 6 screens is 1 screen longer than RFC-007/RFC-008.
- **Fit with existing Layer 0:** Evolves naturally into or directly enriches our existing `INBOX_CHECK` home-terminal loop (concierge note, flyer, raffle, `3615 PRECOG` summons).
