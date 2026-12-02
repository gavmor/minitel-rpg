# Scene Design Spec 04 — Mandatory Attendance Register (3615 STAGE -> ALIBI)
#
# Replaces the patronizing crutch:
#   "Books a witnessed training session — establishes an alibi."
#
# Standard diegetic use: enrolling in a 1986 evening vocational training
# course with mandatory sign-in sheet and time-stamped certificate.
# Story-advancing use: paired with a dismissed precedent (and 3615 CIVIC-SHIELD's
# mention of stamped receipts), the subscriber deduces that a time-stamped
# third-party attendance certificate refutes a prediction naming them.

@scene-design @attendance-register @apparatus
Feature: 3615 STAGE mandatory attendance register and third-party alibi

  As a subscriber whose name may eventually appear on the Bureau bulletin
  I want 3615 STAGE to read like an ordinary French continuing-education host
  So that using its time-stamped attendance certificate as an alibi is my own inference

  # --- Standard Diegetic Use -------------------------------------------------

  Scenario: 3615 STAGE advertises mandatory sign-in and time-stamped certificates, never "alibis"
    Given the subscriber dials "3615 STAGE" from "3615 KIOSQUE"
    Then the header reads "3615 FORMATION"
    And the screen states only its administrative rule ("FEUILLE D'EMARGEMENT OBLIGATOIRE. ATTESTATION HORODATEE DELIVREE.")
    And the screen never uses the word "ALIBI" or mentions "3615 PRECOG"

  Scenario: Enrolling a participant at a given date and time deducts 4 mn off-log
    Given the subscriber is on "3615 STAGE" with 30 mn on the line
    When the subscriber enters participant "MOREAU" and time "14/03 21:00" and triggers "ENVOI"
    Then Row 0 confirms enrollment ("INSCRIPTION ENREGISTREE -4 MN")
    And the balance becomes "26 mn"
    And "JOURNAL D'ACCES" remains untouched

  # --- Story-Advancing Usage (Setup -> Friction -> Payoff) -------------------

  Scenario: Setup — a dismissed precedent and junk flyer plant the weight of stamped certificates
    Given the subscriber has seen the "3615 CIVIC-SHIELD" flyer referencing "TICKETS HORODATES"
    And an archived Bureau case notes closure via third-party proof ("DOSSIER CLASSE : ATTESTATION HORODATEE PRODUITE (TIERS).")
    Then neither artifact explicitly names "3615 STAGE"

  Scenario: Payoff — enrolling oneself at the predicted hour refutes a self-named prediction
    Given the subscriber "MOREAU" appears on a live Bureau prediction for "14/03 21:00"
    When "MOREAU" enrolls "MOREAU" on "3615 STAGE" for "14/03 21:00"
    And closes the issue in "3615 PRECOG"
    Then the prediction naming "MOREAU" resolves as "PREVENTED"
    And the resolution records a verified third-party certificate
    And "JOURNAL D'ACCES" records zero entries for the enrollment
