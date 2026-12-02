# RFC-008: Elementary Terminal Onboarding via Diegetic 1986 PTT Installation & Activation Ritual

Author: Diegetic PTT Setup Designer
Status: Draft (Candidate)
Date: 2026-12-01

## 1. Summary

This RFC proposes a **5-screen, strictly diegetic 1986 French PTT Minitel 1B installation & activation ritual**. The player is never told they are in a tutorial; instead, they bring a newly delivered Minitel 1B from cold power-on (`AUTO-TEST ECRAN`) through line registration (`CODE POSTE : 8604`), a free `3611` carrier test, and into their first metered `3615 PRECOG` connection.

Every screen maps directly onto `src/ui/terminal/`:

```text
<Terminal> -> <Host id="LOCAL" | "3611 ANNU" | "3615 PRECOG"> -> <Rubrique> -> <Page> -> <Zone> | <Dialer> + <KeycapBar>
```

Key design constraints:
- **Row 0 as an active reflex:** Every input — especially wrong or inert keys — prints an immediate diegetic PTT echo on Row 0 so the player learns to read the service row by habit.
- **Target Minitel-only obscurities:** Never waste screens teaching generic typing; focus exclusively on unfamiliar 1986 concepts (`ENVOI` vs `SUITE`/`RETOUR`/`SOMMAIRE`, 1-char `CORRECTION` vs full-field `ANNULATION`, and offline `0 mn` vs metered `mn`).
- **Heuristic tariff discovery:** No tariff lecture table; the player experiences `3611` holding Row 0 at `0 mn (GRATUIT)` and then `3615 PRECOG` activating the live `mn` meter.
- **Zero-penalty experimentation:** Screens 1–4 run at `0 mn`; no minutes are deducted until the player is inside the Bureau service.

## 2. Design Grounding (Calibre `lib-of-al`)

1. ***Gameworld Interfaces*** (Kristine Jørgensen) — *"Gameworlds are governed not by a sense of fictional coherence, but by the logics of game mechanics."* Even a strictly diegetic UI must operate as an unmistakable information space with clear status-bar feedback and associative metaphors.
2. ***Practical Game Design*** (De Nucci & Kramarzewski) — Focus teaching on **innovative and obscure** mechanics, restrict negative consequences during learning, follow **Context -> Interaction -> Summary**, and support one-finger touch play.
3. ***UX Fundamentals for Non-UX Professionals*** (Edward Stull) — Mental models come from prior experience; modern players lack a schema for `SUITE` vs `ENVOI` or `LOCAL 0 mn`, so every keypress needs tangible terminal echo.
4. ***Every Game Is an Island*** (Riccardo Fassone, on *Papers, Please*) — Players heuristically discover institutional rules by engaging with affordances and constraints rather than reading manuals.
5. ***Characteristics of Games*** (Elias, Garfield & Gutschera) — Interface rhythm (1200-baud scanline draw, keycap response, carrier transition) is part of the game's conceit and signals machine state.

## 3. Sequence Specification

| # | Screen | `<Host>` | ONE Verb Taught | Row 24 `<KeycapBar>` | Safe Failure (Row 0) |
|---|---|---|---|---|---|
| 1 | `MISE EN SERVICE` | `LOCAL` (`0 mn`) | Read 40x25 CRT + 1200-baud + `ENVOI` | `[ENVOI]` | `HORS LIGNE - APPUYEZ SUR ENVOI` |
| 2 | `FEUILLET PTT 1/2 <-> 2/2` | `LOCAL` (`0 mn`) | `SUITE` / `RETOUR` / `SOMMAIRE` | `[SUITE]` `[RETOUR]` `[SOMMAIRE]` | `UTILISEZ SUITE POUR PAGE 2/2` / `DEBUT DE FEUILLET` |
| 3 | `ENREGISTREMENT DU POSTE` | `LOCAL` (`0 mn`) | `<Zone>` (`CORRECTION` vs `ANNULATION` vs `ENVOI`) | `[CORRECTION]` `[ANNULATION]` `[ENVOI]` | `CODE INCORRECT - UTILISEZ CORRECTION` / `SAISIE ANNULEE` |
| 4 | `ESSAI PORTEUSE : 3611` | `LOCAL` -> `3611 ANNU` (`0 mn`) | `<Dialer>` + free connected carrier (`0 mn`) | `[ENVOI]` -> `[SUITE]` | `NUMERO INCONNU - ESSAYEZ 3611` |
| 5 | `ACCES KIOSQUE : 3615 PRECOG` | `LOCAL` -> `3615 PRECOG` (`30 mn`) | Offline `0 mn` vs metered `3615` (`mn`) | `[ANNULATION]` `[ENVOI]` | `PRECISEZ LE CODE : 3615 PRECOG` |

### Screen Mockups (40x25)

```text
Screen 1: MISE EN SERVICE                Screen 2: FEUILLET PTT (1/2 -> 2/2)
LOCAL                              0 mn  LOCAL                              0 mn
                                         
PTT  MINITEL 1B - AUTO-TEST ECRAN        FEUILLET INSTALLATION PTT (1/2)
....+....1....+....2....+....3....+....4 LIGNE : 42-77-19-86
                                         PAGE SUIVANTE -> [SUITE]
AFFICHAGE LISIBLE ? APPUYEZ SUR [ENVOI]  (on 2/2: CODE POSTE : 8604)
                                         
[ENVOI]                                  [SUITE]  [RETOUR]  [SOMMAIRE]
```

```text
Screen 3: ENREGISTREMENT DU POSTE        Screen 4: ESSAI PORTEUSE
LOCAL                              0 mn  LOCAL                              0 mn
                                         
ENREGISTREMENT DU POSTE                  ESSAI LIGNE GRATUIT
VOTRE CODE : 8604                        COMPOSEZ 3611 PUIS [ENVOI]
CODE POSTE : [8609]                      CODE : ....
                                         
[CORRECTION]  [ANNULATION]  [ENVOI]      [ENVOI]
```

```text
Screen 5: ACCES KIOSQUE
LOCAL                              0 mn

SERVICE ASSIGNE : 3615 PRECOG
FORFAIT OUVERT  : 30 MN
CODE : ...........

[ANNULATION]  [ENVOI]
```

## 4. Acceptance Specification (Gherkin)

```gherkin
Feature: RFC-008 Elementary Terminal Onboarding via 1986 PTT Activation Ritual
  As a subscriber unboxing a PTT Minitel 1B in 1986
  I want to activate my terminal and test my telephone carrier in-world
  So that I learn every Minitel key without ever breaking diegetic immersion

  Background:
    Given the Minitel 1B boots cold at Host "LOCAL"
    And Row 0 displays "LOCAL" and "0 mn"

  # --- Screen 1: MISE EN SERVICE ---------------------------------------------

  Scenario: Auto-test screen teaches CRT legibility, Row 0 echo, and ENVOI
    Then the screen draws "MINITEL 1B - AUTO-TEST ECRAN" and the 40-column ruler at 1200 baud
    And Row 24 illuminates only "ENVOI"
    When the subscriber presses "RETOUR"
    Then Row 0 echoes "HORS LIGNE - APPUYEZ SUR ENVOI"
    And Row 0 still shows "0 mn"
    When the subscriber triggers "ENVOI"
    Then the terminal opens "FEUILLET PTT" page "1/2"

  # --- Screen 2: FEUILLET PTT ------------------------------------------------

  Scenario: Installation slip distinguishes SUITE and RETOUR from ENVOI
    Given the subscriber is on "FEUILLET PTT" page "1/2" showing "LIGNE : 42-77-19-86"
    When the subscriber presses "ENVOI"
    Then Row 0 echoes "UTILISEZ SUITE POUR PAGE 2/2"
    And the screen stays on page "1/2"
    When the subscriber presses "RETOUR"
    Then Row 0 echoes "DEBUT DE FEUILLET"
    When the subscriber triggers "SUITE"
    Then the screen shows page "2/2" with "CODE POSTE : 8604"
    When the subscriber triggers "SOMMAIRE"
    Then the local PTT setup menu opens with "ENREGISTREMENT DU POSTE" unlocked

  # --- Screen 3: ENREGISTREMENT DU POSTE -------------------------------------

  Scenario: Factory typo teaches CORRECTION vs ANNULATION inside a Zone
    Given the subscriber opens "ENREGISTREMENT DU POSTE"
    And the Zone is pre-filled with the factory test typo "8609" below "VOTRE CODE : 8604"
    When the subscriber triggers "ENVOI" without fixing the typo
    Then Row 0 echoes "CODE INCORRECT - UTILISEZ CORRECTION"
    And the cursor remains inside the Zone
    When the subscriber triggers "ANNULATION"
    Then the Zone clears to empty
    And Row 0 echoes "SAISIE ANNULEE"
    When the subscriber types "8609", triggers "CORRECTION", types "4", and triggers "ENVOI"
    Then Row 0 echoes "POSTE ACTIVE"
    And the terminal advances to "ESSAI PORTEUSE : 3611"

  # --- Screen 4: ESSAI PORTEUSE : 3611 ---------------------------------------

  Scenario: Free 3611 line test teaches Dialer and proves connected carriers can be 0 mn
    Given the subscriber is on "ESSAI PORTEUSE : 3611" at Host "LOCAL"
    When the subscriber dials "1234" and triggers "ENVOI"
    Then Row 0 echoes "NUMERO INCONNU - ESSAYEZ 3611"
    And the balance remains "0 mn"
    When the subscriber dials "3611" and triggers "ENVOI"
    Then Host changes to "3611 ANNU"
    And Row 0 shows "3611 ANNUAIRE" and "0 mn"
    And the screen prints "LIAISON PTT OK - SERVICE GRATUIT"
    When the subscriber triggers "SUITE"
    Then the terminal advances to "ACCES KIOSQUE : 3615 PRECOG"

  # --- Screen 5: ACCES KIOSQUE : 3615 PRECOG ---------------------------------

  Scenario: Dialing 3615 PRECOG flips Row 0 from offline 0 mn to metered Kiosque minutes
    Given the subscriber is on "ACCES KIOSQUE : 3615 PRECOG" at Host "LOCAL"
    When the subscriber dials "3615" without a service code and triggers "ENVOI"
    Then Row 0 echoes "PRECISEZ LE CODE : 3615 PRECOG"
    And no minutes are deducted
    When the subscriber dials "3615 PRECOG" and triggers "ENVOI"
    Then Host changes to "3615 PRECOG"
    And Row 0 flashes "COMPTEUR KIOSQUE ACTIF" and displays the active minute allowance
    And the terminal hands off seamlessly to "3615 PRECOG" with no "tutorial complete" banner

  # --- Expert Shortcut -------------------------------------------------------

  Scenario: A returning subscriber who dials 3615 PRECOG during the 3611 test skips ahead
    Given the subscriber is on "ESSAI PORTEUSE : 3611"
    When the subscriber dials "3615 PRECOG" directly and triggers "ENVOI"
    Then the terminal accepts the shortcut and connects to "3615 PRECOG"
```

## 5. Tradeoffs & Open Questions

- **Strengths:** Highest period authenticity (1986 PTT hardware feel), zero fourth-wall breaks, trains Row 0 reading as an automatic reflex, rewards returning players with a direct `3615 PRECOG` shortcut.
- **Risks:** More solemn/institutional tone right from second one — less tonal contrast before the Bureau's cold bureaucracy hits in `3615 PRECOG`.
- **Fit with existing Layer 0:** Naturally replaces or precedes the uncredited Home Terminal state, and pairs cleanly with `<Terminal>` -> `<Host id="LOCAL">` -> `<Host id="3611 ANNU">` -> `<Host id="3615 PRECOG">`.
