# Scene Design Spec 05 — On-Hook LOCAL (0 mn) vs Free 3611 vs Metered 3615
#
# Replaces tariff lectures and warning prose during early play.
#
# Standard diegetic use: reading local terminal memory while on-hook, making a
# toll-free 3611 directory query, and opening a metered 3615 Kiosque host.
# Story-advancing use: experiencing the three billing states directly on Row 0
# teaches the subscriber what costs minutes and what is free before Bureau stakes begin.

@scene-design @billing-contrast @clock
Feature: Three-tier carrier economy shown through Row 0 rather than tariff prose

  As a subscriber operating a 1986 Minitel 1B
  I want to feel the difference between on-hook LOCAL, toll-free 3611, and metered 3615 on Row 0
  So that I understand the minute economy before entering high-stakes Bureau shifts

  # --- Standard Diegetic Use -------------------------------------------------

  Scenario: Attempting to transmit from LOCAL at 0 mn fails cleanly as off-line
    Given the terminal is at Host "LOCAL" with "0 mn" on Row 0
    When the subscriber attempts to transmit a cached local form with "ENVOI"
    Then no remote request is sent
    And Row 0 registers "HORS LIGNE — NON TRANSMIS" while holding "0 mn"
    And no narrator reassures the subscriber

  Scenario: Dialling 3611 connects to a live carrier while holding Row 0 at 0 mn
    Given the terminal is at Host "LOCAL" with "0 mn" on Row 0
    When the subscriber dials "3611" and triggers "ENVOI"
    Then Host changes to "3611 ANNU"
    And Row 0 displays "3611 ANNUAIRE" on the left and "0 mn" on the right
    And performing a directory search does not refuse for insufficient units

  # --- Story-Advancing Usage (Setup -> Friction -> Payoff) -------------------

  Scenario: Dialling 3615 PRECOG at 0 mn is refused diegetically until the line is credited
    Given the terminal is at Host "LOCAL" with "0 mn" on Row 0
    When the subscriber dials "3615 PRECOG" and triggers "ENVOI"
    Then Host remains "LOCAL"
    And Row 0 registers "UNITES INSUFFISANTES"

  Scenario: Once credited, 3615 PRECOG contrasts free ANNULATION against the first metered commit
    Given the subscriber's line is credited and connects to "3615 PRECOG"
    Then Row 0 displays "3615 PRECOG" and the active minute balance
    When the subscriber backs out of an action with "ANNULATION"
    Then Row 0 registers "ANNULE" and the minute balance does not decrease
    When the subscriber commits a metered action with "ENVOI"
    Then the minute balance on Row 0 visibly decrements by the action's cost
    And the subscriber has learned the billing rule entirely from Row 0
