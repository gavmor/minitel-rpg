# Scene Design Spec 02 — Signed-Receipt Hand Delivery (3615 FLEURS -> WITNESS)
#
# Replaces the patronizing crutch:
#   "Sends a courier to the place code — puts a witness on scene."
#
# Standard diegetic use: ordering a 30-minute Paris bouquet delivery with a
# signed receipt on arrival.
# Story-advancing use: an archived precedent record + a PRIVATE crime reading
# allow the subscriber to deduce that a courier knocking at the predicted minute
# aborts an isolated offence without touching the Bureau's log.

@scene-design @witness-delivery @apparatus
Feature: 3615 FLEURS hand delivery and witness disruption

  As a subscriber browsing commercial Kiosque services
  I want 3615 FLEURS to behave like an indifferent 1986 Parisian florist
  So that using a delivery courier to disrupt a private crime is my own deduction

  # --- Standard Diegetic Use -------------------------------------------------

  Scenario: 3615 FLEURS describes a commercial courier service with signed receipt
    Given the subscriber dials "3615 FLEURS" from "3615 KIOSQUE"
    Then the header reads "3615 TELEFLEURS"
    And the service states only its commercial terms ("LIVRAISON EN MAIN PROPRE AU CODE LIEU. RECEPISSE SIGNE SUR PLACE.")
    And the screen never uses the words "TEMOIN", "WITNESS", "CRIME", or "BUREAU"

  Scenario: Ordering a bouquet requires a place code and delivery time and deducts 5 mn
    Given the subscriber is on "3615 FLEURS" with 30 mn on the line
    When the subscriber enters place code "PL. 75015-C" and time "12/03 19:35" and triggers "ENVOI"
    Then Row 0 confirms the commercial order ("COMMANDE ENREGISTREE -5 MN")
    And the balance becomes "25 mn"
    And no entry is written to the Bureau's "JOURNAL D'ACCES"

  # --- Story-Advancing Usage (Setup -> Friction -> Payoff) -------------------

  Scenario: Setup — an archived closed file records an offence aborted by a delivery courier
    Given the subscriber inspects the closed precedent record in the Bureau archive
    Then the precedent's amendment trail notes an aborted act ("INTERRUPTION 19H35 — LIVREUR PRESENT SUR PALIER (RECEPISSE SIGNE).")
    And the record never names "3615 FLEURS"

  Scenario: Payoff — sending flowers to a PRIVATE case's place and time averts the offence off-log
    Given live file "PC-4417" is a "PRIVATE" offence at "PL. 75015-C" on "12/03 19:40"
    And the precog readings emphasize isolation ("SEUL SUR LE PALIER")
    When the subscriber orders "3615 FLEURS" to "PL. 75015-C" at "12/03 19:35"
    And returns to "3615 PRECOG" and closes the issue
    Then "PC-4417" resolves as "PREVENTED"
    And the resolution cites the delivery witness ("LIVREUR SUR PLACE")
    And "JOURNAL D'ACCES" records zero entries for the subscriber's action
