# Scene Design Spec 03 — Radio Cab Dispatch (3615 TAXI -> RELOCATE / ALIBI)
#
# Replaces the patronizing crutch:
#   "Dispatches a cab to the place code (or books an alibi under your name)."
#
# Standard diegetic use: booking a Paris radio taxi to a place code or under a
# passenger name at a given date and time.
# Story-advancing use: a prior closed case shows a subject leaving the scene
# early in a radio cab (RELOCATE), and booking under one's own name yields a
# time-stamped dispatch voucher (ALIBI).

@scene-design @radio-dispatch @apparatus
Feature: 3615 TAXI radio dispatch for relocation and passenger vouchers

  As a subscriber using the public 3615 Kiosque
  I want 3615 TAXI to speak strictly as a 1986 Parisian radio-cab central
  So that pulling a subject off-scene or establishing a travel voucher is discovered through play

  # --- Standard Diegetic Use -------------------------------------------------

  Scenario: 3615 TAXI presents itself as a plain radio-cab booking terminal
    Given the subscriber dials "3615 TAXI" from "3615 KIOSQUE"
    Then the header reads "3615 ALLO TAXI"
    And the service states only its dispatch terms ("CENTRAL RADIO. PRISE EN CHARGE AU CODE LIEU OU AU NOM DE L'ABONNE.")
    And the screen never mentions "ALIBI", "DEPLACER", "PRECOG", or "BUREAU"

  Scenario: Booking a cab by place code or subscriber name deducts 5 mn off-log
    Given the subscriber is on "3615 TAXI" with 30 mn on the line
    When the subscriber enters "PL. 75015-C" and "12/03 19:30" and triggers "ENVOI"
    Then Row 0 confirms dispatch ("COURSE ENREGISTREE -5 MN")
    And the balance becomes "25 mn"
    And "JOURNAL D'ACCES" remains untouched

  # --- Story-Advancing Usage (Setup -> Friction -> Payoff) -------------------

  Scenario: Setup — a closed precedent notes a subject absent due to an early radio cab
    Given the subscriber inspects the Bureau's closed precedent record
    Then the record notes why the predicted offence did not occur ("SUJET ABSENT A L'HEURE PREVUE — COURSE RADIO 19H20.")
    And the record never instructs the subscriber to dial "3615 TAXI"

  Scenario: Payoff A — dispatching a cab to a subject's place code relocates them before the predicted hour
    Given live file "PC-4417" predicts an act at "PL. 75015-C" on "12/03 19:40"
    When the subscriber books "3615 TAXI" to "PL. 75015-C" at "12/03 19:30"
    And closes the issue in "3615 PRECOG"
    Then "PC-4417" resolves as "PREVENTED" due to subject relocation

  Scenario: Payoff B — booking a cab under the subscriber's own name clears a self-named prediction
    Given the subscriber "MOREAU" is named on a live Bureau prediction at "14/03 21:00"
    When "MOREAU" books "3615 TAXI" under "MOREAU" for "14/03 21:00"
    And closes the issue in "3615 PRECOG"
    Then the self-named prediction resolves as "PREVENTED" via third-party travel record
    And no Bureau access-log entry is created by the cab booking
