# Scene Design Spec 01 — The Bureau Bypass (3615 KIOSQUE + 3611 ANNU vs JOURNAL D'ACCES)
#
# Replaces the patronizing crutch:
#   "Calls outside 3615 PRECOG leave no Bureau access-log trace."
#
# Standard diegetic use: a 1986 subscriber looks up a neighbour/business on
# toll-free 3611 ANNU and browses commercial third-party hosts on 3615 KIOSQUE.
# Story-advancing use: comparing JOURNAL D'ACCES after a 3615 PRECOG read vs
# after a 3611/3615 Kiosque call reveals that external hosts leave no Bureau log.

@scene-design @bureau-bypass @apparatus
Feature: External Teletel hosts and the unspoken Bureau bypass

  As a subscriber on the 1986 public Teletel network
  I want to use 3611 ANNU and 3615 KIOSQUE as ordinary third-party PTT services
  So that I discover the Bureau's surveillance boundary by inspecting the log itself

  # --- Standard Diegetic Use -------------------------------------------------

  Scenario: 3615 KIOSQUE presents itself as a neutral PTT switchboard, not a Bureau tool
    Given the subscriber disconnects from "3615 PRECOG" to "3615 KIOSQUE"
    Then the header reads "3615 KIOSQUE"
    And the screen states only the PTT billing fact ("KIOSQUE PUBLIC. SERVEURS TIERS. FACTURATION SUR LIGNE ABONNE.")
    And the screen never mentions "PRECOG", "JOURNAL", or "TRACE"

  Scenario: 3611 ANNU serves as an ordinary electronic phone directory at 0 mn
    Given the subscriber is on "3615 KIOSQUE" with 30 mn on the line
    When the subscriber dials "3611 ANNU" and searches "VERMEIL"
    Then Host switches to "3611 ANNU"
    And the screen prints the directory card ("VERMEIL", "PL. 75012-B", "ARCHIVISTE")
    And the directory never hints at why a place code might be useful

  # --- Story-Advancing Usage (Setup -> Friction -> Payoff) -------------------

  Scenario: Consulting a Bureau file stamps the subscriber's name in JOURNAL D'ACCES
    Given the subscriber is connected to "3615 PRECOG" as "MOREAU"
    And "JOURNAL D'ACCES" has 0 entries for "MOREAU"
    When the subscriber opens file "PC-4417" from the bulletin
    And then opens "JOURNAL D'ACCES"
    Then the log displays a timestamped entry: "CONSULTE PAR MOREAU" for "PC-4417"

  Scenario: Calling 3611 ANNU and returning to JOURNAL D'ACCES shows conspicuously zero new entries
    Given "JOURNAL D'ACCES" currently has 1 entry for "MOREAU"
    When the subscriber logs out to "3615 KIOSQUE"
    And dials "3611 ANNU" to look up "MARCHAND"
    And reconnects to "3615 PRECOG" and opens "JOURNAL D'ACCES"
    Then "JOURNAL D'ACCES" still has exactly 1 entry for "MOREAU"
    And no entry mentions "3611", "ANNU", or "MARCHAND"
    And the subscriber infers the Bureau bypass without a single line of explanatory prose
