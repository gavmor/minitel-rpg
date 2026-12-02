# RFC-007: Elementary Terminal Onboarding via Silent Affordances

Author: Silent Affordance Onboarding Designer
Status: Draft (Candidate)
Date: 2026-12-01

## 1. Summary

This RFC proposes a **5-screen, near-zero-prose elementary onboarding sequence** modeled on *Super Mario Bros.* World 1-1 and *Portal*: each screen isolates **one** Minitel machine verb inside a safe, constrained 40x25 frame so the player learns the terminal by operating it rather than reading instructions.

Every screen uses the diegetic component ladder already in `src/ui/terminal/`:

```text
<Terminal> -> <Host id="LOCAL" | "3611 ANNU" | "3615 PRECOG"> -> <Rubrique> -> <Page> -> <Zone> | <Dialer> + <KeycapBar>
```

Key design constraints:
- **Sparse pages (<180 chars):** At 1200 baud, every screen finishes drawing in ~1–1.5s so experienced players fly through with zero drill-sergeant pauses.
- **Progressive Row 24 signifiers:** `<KeycapBar>` illuminates only the valid keycap pills for the current screen; inactive keys flash a gentle Row 0 redirect instead of silently failing.
- **`<Dialer>` before `<Zone>`:** Dialing `3611` first lets the player experience a live connected host that is still `0 MN`, then use `<Zone>` inside a real directory lookup for `PRECOG`.
- **Telegraphed first metered minute:** Before the player ever spends a minute, Screen 5 contrasts free `ANNULATION (0 MN)` directly against metered `ENVOI (-1 MN)`.

## 2. Design Grounding (Calibre `lib-of-al`)

1. ***Practical Game Design*** (Kramarzewski & De Nucci) — Ring-fenced tutorials work because progress waits on executing the verb, **provided** skilled players can breeze through without artificial pauses. Never spring a negative consequence (like metered minutes draining) without anticipation and clear feedback first. Follow **Context -> Interaction -> Unguided Use**, and keep touch controls operable with **one finger**.
2. ***Gameworld Interfaces*** (Kristine Jørgensen) — When a game relies on a few simple mechanisms, the world itself becomes an informational space where players discover affordances inside the machine's own grammar rather than non-diegetic overlays.
3. ***Games, Learning, and Society*** (Steinkuehler, Squire & Barab) — Effective scaffolding keeps the learner in the Zone of Proximal Development by constraining complexity and pairing every action with immediate *situated feedback*.
4. ***UX for XR*** (Cornel Hillmann, citing Don Norman) — Distinguish *affordance* (what the machine can do) from *signifier* (what makes it visible): here Row 0 carrier/minutes, the blinking cursor, dotted `<Zone>` fields, and Row 24 keycap pills.

## 3. Sequence Specification

| # | Screen | `<Host>` | ONE Verb Taught | Row 24 `<KeycapBar>` | Safe Failure (Row 0) |
|---|---|---|---|---|---|
| 1 | `MISE SOUS TENSION` | `LOCAL` (`0 MN`) | Read 40x25 CRT + `ENVOI` | `[ENVOI]` | `APPUYER ENVOI` (`0 MN`) |
| 2 | `FEUILLETAGE` (`1/2 <-> 2/2`) | `LOCAL` (`0 MN`) | `SUITE` / `RETOUR` + `SOMMAIRE` | `[SUITE]` -> `[RETOUR]` `[SOMMAIRE]` | `DEBUT DE PAGE` / `FIN DE PAGE` / `VOIR SUITE` |
| 3 | `COMPOSEUR` (`3611`) | `LOCAL` -> `3611 ANNU` (`0 MN`) | `<Dialer>` + `CORRECTION` + `ENVOI` | `[CORRECTION]` `[ENVOI]` | `NUMERO INCONNU  ESSAYER 3611` |
| 4 | `ZONE DE SAISIE` (`PRECOG`) | `3611 ANNU` (`0 MN`) | `<Zone>` text entry + `CORRECTION` / `ANNULATION` | `[CORRECTION]` `[ANNULATION]` `[ENVOI]` | `SAISIE VIDE` / `INCONNU  ESSAYER PRECOG` / `ZONE EFFACEE` |
| 5 | `COMPTEUR & ANNULATION` | `3615 PRECOG` (`10 MN` trial) | Free `ANNULATION (0 MN)` vs metered `ENVOI (-1 MN)` | `[ANNULATION]` `[ENVOI]` | `ANNULE  0 MN` (balance intact) |

### Screen Mockups (40x25)

```text
Screen 1: MISE SOUS TENSION              Screen 2: FEUILLETAGE (1/2 -> 2/2)
LOCAL                              0 MN  LOCAL  1/2                         0 MN
                                         
        MINITEL 1B                       ANNUAIRE GRATUIT -> ...
        +----------------+               
        | PRET. _        |               (on 2/2:)
        +----------------+               COMPOSER : 3611 (0 MN)
                                         
[ENVOI]                                  [RETOUR]  [SOMMAIRE]
```

```text
Screen 3: COMPOSEUR                      Screen 4: ZONE DE SAISIE
LOCAL                              0 MN  3611 ANNUAIRE                      0 MN
                                         
ANNUAIRE : 3611 (GRATUIT)                RECHERCHE : PRECOG
CODE : ....                              SERVICE : ......
                                         
[CORRECTION]  [ENVOI]                    [CORRECTION]  [ANNULATION]  [ENVOI]
```

```text
Screen 5: COMPTEUR & ANNULATION
3615 PRECOG                       10 MN

TEST LIGNE (-1 MN)
OU ANNULATION (0 MN)

[ANNULATION]  [ENVOI]
```

## 4. Acceptance Specification (Gherkin)

```gherkin
Feature: RFC-007 Elementary Terminal Onboarding via Silent Affordances
  As a first-time subscriber turning on a Minitel 1B
  I want to learn every elementary terminal verb through constrained single-verb screens
  So that I can operate the machine on desktop or touch without reading a manual

  Background:
    Given a new subscriber powers on the terminal at Host "LOCAL"
    And the Row 0 carrier shows "LOCAL" and "0 MN"

  # --- Screen 1: MISE SOUS TENSION -------------------------------------------

  Scenario: Power-on screen teaches ENVOI with a single lit keycap pill
    Then the 40x25 screen draws "MINITEL 1B" and "PRET." at 1200 baud
    And Row 24 shows only the interactive pill "ENVOI"
    When the subscriber presses "SUITE"
    Then the screen stays on "MISE SOUS TENSION"
    And Row 0 flashes "APPUYER ENVOI" with "0 MN" unchanged
    When the subscriber triggers "ENVOI"
    Then the terminal advances to "FEUILLETAGE" page "1/2"

  # --- Screen 2: FEUILLETAGE -------------------------------------------------

  Scenario: Two-page card teaches SUITE, RETOUR, and SOMMAIRE
    Given the subscriber is on "FEUILLETAGE" page "1/2"
    And Row 24 shows only the interactive pill "SUITE"
    When the subscriber presses "RETOUR"
    Then Row 0 flashes "DEBUT DE PAGE"
    When the subscriber presses "SOMMAIRE"
    Then Row 0 flashes "VOIR SUITE" and stays on page "1/2"
    When the subscriber triggers "SUITE"
    Then the screen shows page "2/2" revealing "COMPOSER : 3611"
    And Row 24 shows the interactive pills "RETOUR" and "SOMMAIRE"
    When the subscriber triggers "RETOUR"
    Then the screen returns to page "1/2"
    When the subscriber triggers "SUITE" and then triggers "SOMMAIRE"
    Then the terminal advances to "COMPOSEUR"

  # --- Screen 3: COMPOSEUR ---------------------------------------------------

  Scenario: Dialer teaches dialing 3611 and proves a live host can still cost 0 MN
    Given the subscriber is on "COMPOSEUR" with the Dialer focused
    And Row 24 shows "CORRECTION" and "ENVOI"
    When the subscriber dials "9999" and triggers "ENVOI"
    Then Row 0 flashes "NUMERO INCONNU  ESSAYER 3611"
    And the balance remains "0 MN"
    When the subscriber uses "CORRECTION" to clear and dials "3611"
    And triggers "ENVOI"
    Then Host changes to "3611 ANNU"
    And Row 0 shows "3611 ANNUAIRE" and "0 MN"
    And the terminal advances to "ZONE DE SAISIE"

  # --- Screen 4: ZONE DE SAISIE ----------------------------------------------

  Scenario: Directory search teaches Zone text entry, CORRECTION, and ANNULATION
    Given the subscriber is on "ZONE DE SAISIE" at Host "3611 ANNU"
    And Row 24 shows "CORRECTION", "ANNULATION", and "ENVOI"
    When the subscriber triggers "ENVOI" with an empty Zone
    Then Row 0 flashes "SAISIE VIDE"
    When the subscriber types "PRECOZ" into the Zone and triggers "ANNULATION"
    Then the Zone clears to empty
    And Row 0 flashes "ZONE EFFACEE"
    When the subscriber types "PRECOZ", triggers "CORRECTION", types "G", and triggers "ENVOI"
    Then the screen lists "3615 PRECOG — KIOSQUE (1 MN/ACTE)"
    And the Dialer opens for "3615 PRECOG"

  # --- Screen 5: COMPTEUR & ANNULATION ---------------------------------------

  Scenario: Metered gate contrasts free ANNULATION against a telegraphed -1 MN ENVOI
    Given the subscriber dials "3615 PRECOG" and enters "COMPTEUR & ANNULATION"
    Then Host changes to "3615 PRECOG"
    And Row 0 shows "3615 PRECOG" and "10 MN"
    And Row 24 shows "ANNULATION" and "ENVOI"
    When the subscriber triggers "ANNULATION"
    Then Row 0 flashes "ANNULE  0 MN"
    And the balance remains "10 MN"
    When the subscriber triggers "ENVOI"
    Then Row 0 flashes "LIGNE OK  -1 MN" and the balance ticks to "9 MN"
    And the terminal hands off cleanly to the live "3615 PRECOG" Sommaire

  # --- Touch Parity ----------------------------------------------------------

  Scenario: A touch-only subscriber completes all 5 screens without a hardware keyboard
    Given the subscriber has no hardware keyboard and interacts only via DOM taps and soft input
    When they tap "ENVOI" on "MISE SOUS TENSION"
    And they tap "SUITE" then "SOMMAIRE" on "FEUILLETAGE"
    And they enter "3611" in Dialer and tap "ENVOI"
    And they enter "PRECOG" in Zone and tap "ENVOI"
    And they enter "3615 PRECOG" in Dialer, tap "ENVOI", then tap "ENVOI" on the metered gate
    Then the subscriber reaches the live "3615 PRECOG" Sommaire
```

## 5. Tradeoffs & Open Questions

- **Strengths:** Fastest to play (~45–60s), zero text fatigue, strongest mobile ergonomics, cleanest mechanical contrast between `0 MN` and `-1 MN`.
- **Risks:** More clinical/minimalist than the comedic or bureaucratic alternatives; relies on Row 0 flashes being noticed immediately.
- **Fit with existing Layer 0:** Can either sit *before* `INBOX_CHECK` as a cold-boot hardware intro, or replace the mechanics-teaching burden of `INBOX_CHECK` while keeping the raffle twist as the narrative hook.
