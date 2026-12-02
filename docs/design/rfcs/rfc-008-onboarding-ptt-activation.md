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

*Scene-design constraint: adheres strictly to [`scene-design.md`](../scene-design.md). Every screen plants an authentic 1986 PTT commissioning artifact; Row 0 emits terse administrative codes, never instructional imperatives.*

| # | Screen | `<Host>` | ONE Verb Taught | Row 24 `<KeycapBar>` | Machine State on Row 0 |
|---|---|---|---|---|---|
| 1 | `MISE EN SERVICE` | `LOCAL` (`0 mn`) | Read 40x25 CRT + 1200-baud + `ENVOI` | `[ENVOI]` | `HORS LIGNE` |
| 2 | `FEUILLET PTT 1/2 <-> 2/2` | `LOCAL` (`0 mn`) | `SUITE` / `RETOUR` / `SOMMAIRE` | `[SUITE]` `[RETOUR]` `[SOMMAIRE]` | `SANS EFFET` / `DEBUT` / `FIN` |
| 3 | `ENREGISTREMENT DU POSTE` | `LOCAL` (`0 mn`) | `<Zone>` (`CORRECTION` vs `ANNULATION` vs `ENVOI`) | `[CORRECTION]` `[ANNULATION]` `[ENVOI]` | `REFUSE` / `EFFACE` / `POSTE ACTIVE` |
| 4 | `ESSAI PORTEUSE : 3611` | `LOCAL` -> `3611 ANNU` (`0 mn`) | `<Dialer>` + free connected carrier (`0 mn`) | `[ENVOI]` -> `[SUITE]` | `NON ATTRIBUE` / `PORTEUSE OK` |
| 5 | `ACCES KIOSQUE : 3615 PRECOG` | `LOCAL` -> `3615 PRECOG` (`30 mn`) | Offline `0 mn` vs metered `3615` (`mn`) | `[ANNULATION]` `[ENVOI]` | `CODE INCOMPLET` / `COMPTEUR ACTIF` |

### Screen Mockups (40x25)

```text
Screen 1: MISE EN SERVICE                Screen 2: FEUILLET PTT (1/2 -> 2/2)
LOCAL                              0 mn  LOCAL                              0 mn
                                         
PTT  MINITEL 1B - AUTO-TEST ECRAN        FEUILLET PTT (1/2)
....+....1....+....2....+....3....+....4 LIGNE : 42-77-19-86
                                         (on 2/2: CODE POSTE : 8604)
ETAT : PRET                              
                                         
[ENVOI]                                  [SUITE]  [RETOUR]  [SOMMAIRE]
```

```text
Screen 3: ENREGISTREMENT DU POSTE        Screen 4: ESSAI PORTEUSE
LOCAL                              0 mn  LOCAL                              0 mn
                                         
ENREGISTREMENT DU POSTE                  ESSAI PORTEUSE — 3611 (0 F/MN)
REF. POSTE : 8604                        
CODE POSTE : [8609]                      CODE : ....
                                         
[CORRECTION]  [ANNULATION]  [ENVOI]      [ENVOI]
```

```text
Screen 5: ACCES KIOSQUE
LOCAL                              0 mn

AFFECTATION : 3615 PRECOG
FORFAIT     : 30 MN
CODE : ...........

[ANNULATION]  [ENVOI]
```

## 4. Acceptance Specification (Environmental Storytelling Gherkin)

```gherkin
Feature: RFC-008 Environmental Storytelling Onboarding (1986 PTT Commissioning Artifacts)
  As a subscriber handed a state-issued 1986 PTT Minitel 1B
  I want to encounter authentic commissioning records, factory defects, and line tests
  So that the institutional world reveals itself through the machine's own paperwork

  Background:
    Given the Minitel 1B boots cold from ROM at Host "LOCAL"
    And Row 0 displays "LOCAL" and "0 mn"

  # --- Screen 1: MISE EN SERVICE ---------------------------------------------

  Scenario: A factory 40-column alignment grid establishes the physical apparatus
    Then the CRT draws "PTT MINITEL 1B - AUTO-TEST ECRAN" and a 40-column ruler at 1200 baud
    And Row 24 illuminates only "ENVOI"
    When the subscriber presses "RETOUR"
    Then Row 0 reports only the hardware state "HORS LIGNE"
    And no text instructs the subscriber which key to press
    When the subscriber triggers "ENVOI"
    Then the terminal advances to the subscriber's installation slip "FEUILLET PTT" page "1/2"

  # --- Screen 2: FEUILLET PTT ------------------------------------------------

  Scenario: A two-sheet PTT work order reveals the subscriber's line and unit reference
    Given the subscriber is on "FEUILLET PTT" page "1/2" stamped with "LIGNE : 42-77-19-86"
    When the subscriber presses "ENVOI" on page "1/2"
    Then Row 0 reports "SANS EFFET" and does not leave page "1/2"
    When the subscriber triggers "SUITE"
    Then page "2/2" reveals the unit code "CODE POSTE : 8604"
    When the subscriber triggers "SOMMAIRE"
    Then the terminal opens "ENREGISTREMENT DU POSTE"

  # --- Screen 3: ENREGISTREMENT DU POSTE -------------------------------------

  Scenario: A one-digit factory misprint (8609 vs 8604) teaches CORRECTION and ANNULATION
    Given the subscriber is on "ENREGISTREMENT DU POSTE"
    And the Zone contains a leftover factory test entry "8609" directly beneath "REF. POSTE : 8604"
    When the subscriber triggers "ENVOI" without fixing the discrepancy
    Then Row 0 reports "REFUSE" without explaining how to edit the field
    When the subscriber triggers "ANNULATION"
    Then the entire Zone clears and Row 0 reports "EFFACE"
    When the subscriber enters "8609", corrects the last digit with "CORRECTION" to "8604", and triggers "ENVOI"
    Then Row 0 stamps "POSTE ACTIVE" and advances to "ESSAI PORTEUSE : 3611"

  # --- Screen 4: ESSAI PORTEUSE : 3611 ---------------------------------------

  Scenario: A toll-free 3611 carrier check demonstrates the difference between off-hook and billed
    Given the subscriber is on "ESSAI PORTEUSE : 3611" at Host "LOCAL"
    When the subscriber dials an unassigned number "1234" and triggers "ENVOI"
    Then Row 0 reports "NON ATTRIBUE" while holding "0 mn"
    When the subscriber dials "3611" and triggers "ENVOI"
    Then Host changes to "3611 ANNU" and Row 0 displays "3611 ANNUAIRE" at "0 mn"
    And the line-test card prints only "LIAISON PTT OK — 0 F/MN"
    When the subscriber triggers "SUITE"
    Then the terminal advances to the pre-assigned Kiosque slip "ACCES KIOSQUE : 3615 PRECOG"

  # --- Screen 5: ACCES KIOSQUE : 3615 PRECOG ---------------------------------

  Scenario: An unsolicited Kiosque assignment slip transitions silently into metered Bureau play
    Given the subscriber is on "ACCES KIOSQUE" where the PTT slip already names "AFFECTATION : 3615 PRECOG"
    And nothing explains why the subscriber's line was pre-assigned to 3615 PRECOG
    When the subscriber dials bare "3615" and triggers "ENVOI"
    Then Row 0 reports "CODE INCOMPLET" with no minutes deducted
    When the subscriber dials "3615 PRECOG" and triggers "ENVOI"
    Then Host changes to "3615 PRECOG"
    And Row 0 flips to "COMPTEUR ACTIF" with the allotted minutes
    And the Bureau service opens directly with no "tutorial complete" message

  # --- Expert Shortcut -------------------------------------------------------

  Scenario: A subscriber who already knows the code can dial 3615 PRECOG from the carrier test
    Given the subscriber is on "ESSAI PORTEUSE : 3611"
    When the subscriber dials "3615 PRECOG" directly and triggers "ENVOI"
    Then Host connects immediately to "3615 PRECOG"
```

## 5. Tradeoffs & Open Questions

- **Strengths:** Highest period authenticity (1986 PTT hardware feel), zero fourth-wall breaks, trains Row 0 reading as an automatic reflex, rewards returning players with a direct `3615 PRECOG` shortcut.
- **Risks:** More solemn/institutional tone right from second one — less tonal contrast before the Bureau's cold bureaucracy hits in `3615 PRECOG`.
- **Fit with existing Layer 0:** Naturally replaces or precedes the uncredited Home Terminal state, and pairs cleanly with `<Terminal>` -> `<Host id="LOCAL">` -> `<Host id="3611 ANNU">` -> `<Host id="3615 PRECOG">`.
