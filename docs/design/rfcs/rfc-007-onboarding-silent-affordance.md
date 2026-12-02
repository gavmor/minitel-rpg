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

*Scene-design constraint: adheres strictly to [`scene-design.md`](../scene-design.md). Every screen plants an environmental affordance; Row 0 emits terse 1986 machine-state codes only — never instructional verbs ("APPUYER", "ESSAYER", "VOIR").*

| # | Screen | `<Host>` | ONE Verb Taught | Row 24 `<KeycapBar>` | Machine State on Row 0 |
|---|---|---|---|---|---|
| 1 | `MISE SOUS TENSION` | `LOCAL` (`0 mn`) | Read 40x25 CRT + `ENVOI` | `[ENVOI]` | `INACTIF` (`0 mn`) |
| 2 | `FEUILLETAGE` (`1/2 <-> 2/2`) | `LOCAL` (`0 mn`) | `SUITE` / `RETOUR` + `SOMMAIRE` | `[SUITE]` -> `[RETOUR]` `[SOMMAIRE]` | `DEBUT` / `FIN` / `INACTIF` |
| 3 | `COMPOSEUR` (`3611`) | `LOCAL` -> `3611 ANNU` (`0 mn`) | `<Dialer>` + `CORRECTION` + `ENVOI` | `[CORRECTION]` `[ENVOI]` | `NON ATTRIBUE` / `PORTEUSE OK` |
| 4 | `ZONE DE SAISIE` (`PRECOG`) | `3611 ANNU` (`0 mn`) | `<Zone>` text entry + `CORRECTION` / `ANNULATION` | `[CORRECTION]` `[ANNULATION]` `[ENVOI]` | `VIDE` / `AUCUN RESULTAT` / `EFFACE` |
| 5 | `COMPTEUR & ANNULATION` | `3615 PRECOG` (`10 mn` trial) | Free `ANNULATION (0 mn)` vs metered `ENVOI (-1 mn)` | `[ANNULATION]` `[ENVOI]` | `ANNULE` (`10 mn`) / `COMPTEUR -1 MN` (`9 mn`) |

### Screen Mockups (40x25)

```text
Screen 1: MISE SOUS TENSION              Screen 2: FEUILLETAGE (1/2 -> 2/2)
LOCAL                              0 mn  LOCAL  1/2                         0 mn
                                         
        MINITEL 1B                       ANNUAIRE ELECTRONIQUE ...
        +----------------+               
        | PRET. _        |               (on 2/2:)
        +----------------+               3611 ANNUAIRE : 0 F/MN
                                         
[ENVOI]                                  [RETOUR]  [SOMMAIRE]
```

```text
Screen 3: COMPOSEUR                      Screen 4: ZONE DE SAISIE
LOCAL                              0 mn  3611 ANNUAIRE                      0 mn
                                         
3611 : ANNUAIRE (0 F/MN)                 INDEX : PRECOG
CODE : ....                              NOM   : ......
                                         
[CORRECTION]  [ENVOI]                    [CORRECTION]  [ANNULATION]  [ENVOI]
```

```text
Screen 5: COMPTEUR & ANNULATION
3615 PRECOG                       10 mn

3615 PRECOG — 1 MN / ACTE
OUVERTURE DE SESSION

[ANNULATION]  [ENVOI]
```

## 4. Acceptance Specification (Environmental Storytelling Gherkin)

```gherkin
Feature: RFC-007 Environmental Storytelling Onboarding (Silent Hardware Affordances)
  As a subscriber powering on a 1986 Minitel 1B with no manual on the desk
  I want to infer every elementary verb from the machine's physical state and lit keycaps
  So that the hardware itself tells the story of how the network works, without explaining itself

  Background:
    Given the terminal powers on cold at Host "LOCAL"
    And Row 0 carries only the hardware state "LOCAL" and "0 mn"

  # --- Screen 1: MISE SOUS TENSION -------------------------------------------

  Scenario: An empty desk and a single lit keycap establish ENVOI without signage
    Then the 40x25 screen draws only the ROM banner "MINITEL 1B" and a blinking cursor at "PRET."
    And Row 24 illuminates only "ENVOI" — every other key is dark
    When the subscriber presses "SUITE"
    Then the screen does not advance and Row 0 shows "INACTIF"
    And nothing on the screen names which key to press
    When the subscriber triggers "ENVOI"
    Then the terminal advances to "FEUILLETAGE" page "1/2"

  # --- Screen 2: FEUILLETAGE -------------------------------------------------

  Scenario: A clipped continuation ellipsis and page counter imply SUITE, RETOUR, and SOMMAIRE
    Given the subscriber is on "FEUILLETAGE" page "1/2"
    And the body trails off with an ellipsis ("ANNUAIRE ELECTRONIQUE ...") while only "SUITE" is lit
    When the subscriber presses "RETOUR" at page "1/2"
    Then Row 0 registers the boundary "DEBUT" without prose
    When the subscriber triggers "SUITE"
    Then page "2/2" completes the card with "3611 ANNUAIRE : 0 F/MN"
    And Row 24 now illuminates "RETOUR" and "SOMMAIRE"
    When the subscriber triggers "RETOUR" and then "SUITE" and "SOMMAIRE"
    Then the terminal returns to the local composeur with the "3611" fact still in the subscriber's head

  # --- Screen 3: COMPOSEUR ---------------------------------------------------

  Scenario: Dialing 3611 reveals that a live telephone carrier can still cost 0 mn
    Given the subscriber is on "COMPOSEUR" where a printed sticker line reads "3611 : ANNUAIRE (0 F/MN)"
    And Row 24 illuminates "CORRECTION" and "ENVOI"
    When the subscriber dials an unassigned number "9999" and triggers "ENVOI"
    Then Row 0 registers "NON ATTRIBUE" without suggesting "3611"
    And Row 0 stays at "0 mn"
    When the subscriber erases with "CORRECTION", dials "3611", and triggers "ENVOI"
    Then the carrier switches from "LOCAL" to "3611 ANNUAIRE"
    And Row 0 visibly remains at "0 mn" — showing, without stating, that 3611 is unmetered

  # --- Screen 4: ZONE DE SAISIE ----------------------------------------------

  Scenario: A live 3611 directory query teaches Zone editing and surfaces 3615 PRECOG as an artifact
    Given the subscriber is on "ZONE DE SAISIE" inside Host "3611 ANNU"
    And Row 24 illuminates "CORRECTION", "ANNULATION", and "ENVOI"
    When the subscriber submits an empty Zone
    Then Row 0 registers "VIDE"
    When the subscriber types "PRECOZ" and triggers "ANNULATION"
    Then the dotted Zone clears completely and Row 0 registers "EFFACE"
    When the subscriber types "PRECOZ", triggers "CORRECTION", types "G", and triggers "ENVOI"
    Then the directory returns a bare commercial listing: "3615 PRECOG — 1 MN / ACTE"
    And nothing explains what PRECOG is; the listing itself is the sole invitation to dial

  # --- Screen 5: COMPTEUR & ANNULATION ---------------------------------------

  Scenario: The first metered tick contrasts free withdrawal against billed commitment
    Given the subscriber dials "3615 PRECOG" from the Dialer
    Then Host switches to "3615 PRECOG" and Row 0 displays "10 mn"
    And Row 24 illuminates "ANNULATION" and "ENVOI"
    When the subscriber triggers "ANNULATION"
    Then Row 0 registers "ANNULE" and "10 mn" does not move
    When the subscriber triggers "ENVOI"
    Then Row 0 ticks from "10 mn" to "9 mn" ("COMPTEUR -1 MN")
    And the terminal enters "3615 PRECOG" directly with no tutorial-complete message

  # --- Touch Parity ----------------------------------------------------------

  Scenario: A touch-only subscriber infers and completes all 5 screens without a keyboard
    Given the subscriber interacts solely via DOM taps and soft input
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
