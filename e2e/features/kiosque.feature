# 3615 Kiosque and the userspace Teletel services (3611 ANNU, 3615 TAXI,
# 3615 FLEURS, 3615 STAGE): dialling in, acting, coming back.
#
# Written on the step vocabulary of e2e/steps/*.steps.ts and the page objects
# in e2e/pages/. Expected strings are what the Minitel actually prints: folded
# to unaccented upper case (src/ui/format.ts `fold`).
#
# "the status row shows" reads row 0's service line (channel + balance);
# "the terminal reports" reads the transient message beside it.

@kiosque
Feature: The 3615 Kiosque and the userspace Teletel services

  As a subscriber of the public Teletel network
  I want to leave 3615 PRECOG for the Kiosque and call 3611 ANNU, 3615 TAXI,
  3615 FLEURS and 3615 STAGE
  So that I can act on the world without writing a line into the Bureau's
  public access log

  # --- reaching the Kiosque -------------------------------------------------

  @region:live:spoke:kiosque @edge:live:SOMMAIRE>KIOSQUE
  Scenario Outline: The index offers the Kiosque as the way off 3615 PRECOG
    Given the terminal is switched on in "<catalogue>" at the "service"
    Then the screen shows "<entry>"
    When the subscriber chooses "<entry>"
    Then the page header reads "3615 KIOSQUE"
    And the status row shows "KIOSQUE"
    And the status row shows "<balance>"

    Examples:
      | catalogue | entry                      | balance |
      | fr        | DECONNEXION - 3615 KIOSQUE | 30 MN   |
      | en        | LOG OUT - 3615 KIOSQUE     | 30 MIN  |

  Scenario Outline: The Kiosque lists every known service with its tariff
    Given the terminal is switched on in "<catalogue>" showing the "kiosque"
    Then the screen shows "<known>"
    And the screen shows "<annu>"
    And the screen shows "<taxi>"
    And the screen shows "<fleurs>"
    And the screen shows "<stage>"
    And the screen shows "<precog>"

    Examples: in French
      | catalogue | known           | annu                        | taxi                         | fleurs                          | stage                         | precog                    |
      | fr        | SERVICES CONNUS | 3611 ANNU - ANNUAIRE (1 MN) | 3615 TAXI - ALLO TAXI (5 MN) | 3615 FLEURS - TELEFLEURS (5 MN) | 3615 STAGE - FORMATION (4 MN) | 3615 PRECOG - RECONNEXION |

    Examples: in English
      | catalogue | known          | annu                          | taxi                           | fleurs                        | stage                         | precog                  |
      | en        | KNOWN SERVICES | 3611 ANNU - DIRECTORY (1 MIN) | 3615 TAXI - CALL A CAB (5 MIN) | 3615 FLEURS - FLOWERS (5 MIN) | 3615 STAGE - TRAINING (4 MIN) | 3615 PRECOG - RECONNECT |

  Scenario Outline: The Kiosque says plainly that its calls leave no Bureau trace
    Given the terminal is switched on in "<catalogue>" showing the "kiosque"
    Then the screen shows "<notice>"

    Examples:
      | catalogue | notice                                                            |
      | fr        | LES APPELS HORS 3615 PRECOG NE FIGURENT PAS AU JOURNAL DU BUREAU. |
      | en        | CALLS OUTSIDE 3615 PRECOG LEAVE NO BUREAU ACCESS-LOG TRACE.       |

  Scenario Outline: The Kiosque prompts for a code and names the key that sends it
    Given the terminal is switched on in "<catalogue>" showing the "kiosque"
    Then the screen shows "<prompt>"
    And the screen shows "<keyboardHint>"
    And the "<zone>" zone is ready for input
    And the "ENVOI" key is offered
    And the "ANNUL." key is offered

    Examples:
      | catalogue | prompt            | keyboardHint                     | zone         |
      | fr        | CODE 3615 / 3611: | ENVOI = TOUCHE ENTREE DU CLAVIER | Code service |
      | en        | 3615 / 3611 CODE: | ENVOI = THE KEYBOARD'S ENTER KEY | Service code |

  # --- dialling -------------------------------------------------------------

  Scenario Outline: Dialling a Teletel code opens that service and switches the channel
    Given the terminal is switched on in "fr" showing the "kiosque"
    When the subscriber dials "<code>"
    Then the page header reads "<header>"
    And the status row shows "<channel>"

    Examples: the full code
      | code        | header          | channel     |
      | 3611 ANNU   | 3611 ANNUAIRE   | 3611 ANNU   |
      | 3615 TAXI   | 3615 ALLO TAXI  | 3615 TAXI   |
      | 3615 FLEURS | 3615 TELEFLEURS | 3615 FLEURS |
      | 3615 STAGE  | 3615 FORMATION  | 3615 STAGE  |

    Examples: the mnemonic alone
      | code   | header          | channel     |
      | ANNU   | 3611 ANNUAIRE   | 3611 ANNU   |
      | TAXI   | 3615 ALLO TAXI  | 3615 TAXI   |
      | FLEURS | 3615 TELEFLEURS | 3615 FLEURS |
      | STAGE  | 3615 FORMATION  | 3615 STAGE  |

    Examples: the directory's bare prefix
      | code | header        | channel   |
      | 3611 | 3611 ANNUAIRE | 3611 ANNU |

  Scenario: Dialling is tolerant about case and spacing
    Given the terminal is switched on in "fr" showing the "kiosque"
    When the subscriber dials "  3615   fleurs  "
    Then the page header reads "3615 TELEFLEURS"

  Scenario Outline: An unknown Teletel code is refused and the Kiosque stays open
    Given the terminal is switched on in "<catalogue>" showing the "kiosque"
    When the subscriber dials "3615 MINERVE"
    Then the terminal reports "<refusal>"
    And the page header reads "3615 KIOSQUE"
    And the status row shows "<balance>"

    Examples:
      | catalogue | refusal            | balance |
      | fr        | REFERENCE INCONNUE | 30 MN   |
      | en        | UNKNOWN REFERENCE  | 30 MIN  |

  Scenario Outline: An empty dial is refused as an incomplete entry
    Given the terminal is switched on in "<catalogue>" showing the "kiosque"
    When the subscriber presses "ENVOI"
    Then the terminal reports "<refusal>"
    And the page header reads "3615 KIOSQUE"

    Examples:
      | catalogue | refusal           |
      | fr        | SAISIE INCOMPLETE |
      | en        | INCOMPLETE ENTRY  |

  Scenario Outline: Picking a service off the menu opens the page dialling it opens
    Given the terminal is switched on in "fr" showing the "kiosque"
    When the subscriber chooses "<entry>"
    Then the page header reads "<header>"

    Examples:
      | entry       | header          |
      | 3611 ANNU   | 3611 ANNUAIRE   |
      | 3615 TAXI   | 3615 ALLO TAXI  |
      | 3615 FLEURS | 3615 TELEFLEURS |
      | 3615 STAGE  | 3615 FORMATION  |

  Scenario: Reconnecting from the Kiosque returns to the Bureau index
    Given the terminal is switched on in "fr" showing the "kiosque"
    When the subscriber chooses "3615 PRECOG"
    Then the page header reads "SOMMAIRE"
    And the status row shows "3615 PRECOG"

  # --- 3611 ANNU: the electronic directory ----------------------------------

  Scenario Outline: The directory asks for a name or a place code and prints its tariff
    Given the terminal is switched on in "<catalogue>" showing the "3611 annu"
    Then the screen shows "<prompt>"
    And the screen shows "<cost>"
    And the screen shows "<footer>"
    And the "<zone>" zone is ready for input

    Examples:
      | catalogue | prompt              | cost        | footer          | zone                |
      | fr        | NOM OU CODE DE LIEU | COUT: 1 MN  | ENVOI=CHERCHER  | Recherche annuaire  |
      | en        | NAME OR PLACE CODE  | COST: 1 MIN | ENVOI=SEARCH    | Directory query     |

  @region:live:module:annu
  Scenario Outline: Searching the directory by name returns the record and charges a minute
    Given the terminal is switched on in "<catalogue>" showing the "3611 annu"
    When the subscriber types "MARCHAND" into the "<zone>" zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "<done>"
    And the screen shows "MARCHAND, CLAUDE"
    And the screen shows "PL. 75015-C"
    And the status row shows "<balance>"
    And the page header reads "<header>"

    Examples:
      | catalogue | zone               | done                      | balance | header         |
      | fr        | Recherche annuaire | ANNUAIRE CONSULTE  -1 MN  | 29 MN   | 3611 ANNUAIRE  |
      | en        | Directory query    | DIRECTORY CHECKED  -1 MIN | 29 MIN  | 3611 DIRECTORY |

  Scenario: Searching the directory by place code returns the subscriber at that address
    Given the terminal is switched on in "fr" showing the "3611 annu"
    When the subscriber types "PL. 75011-B" into the "Recherche annuaire" zone
    And the subscriber presses "ENVOI"
    Then the screen shows "TOUSSAINT, HENRI"

  Scenario Outline: A directory search with no match says so, and is still billed
    Given the terminal is switched on in "<catalogue>" showing the "3611 annu"
    When the subscriber types "MINERVE" into the "<zone>" zone
    And the subscriber presses "ENVOI"
    Then the screen shows "<empty>"
    And the status row shows "<balance>"

    Examples:
      | catalogue | zone               | empty                | balance |
      | fr        | Recherche annuaire | AUCUN ABONNE TROUVE. | 29 MN   |
      | en        | Directory query    | NO SUBSCRIBER FOUND. | 29 MIN  |

  Scenario: An empty directory search is refused and costs nothing
    Given the terminal is switched on in "fr" showing the "3611 annu"
    When the subscriber presses "ENVOI"
    Then the terminal reports "SAISIE INCOMPLETE"
    And the status row shows "30 MN"

  # --- 3615 TAXI / FLEURS / STAGE: booking a world action --------------------

  Scenario Outline: Each world service names its target, explains its effect and prints its tariff
    Given the terminal is switched on in "fr" showing the "<page>"
    Then the screen shows "<targetLabel>"
    And the screen shows "DATE ET HEURE (JJ/MM HH:MM):"
    And the screen shows "<explain>"
    And the screen shows "COUT: <cost> MN"
    And the screen shows "ENVOI=CONFIRMER"
    And the "Destinataire ou lieu" zone is ready for input
    And the "Date et heure" zone is ready for input

    Examples:
      | page        | targetLabel         | explain                            | cost |
      | 3615 taxi   | CODE DE LIEU OU NOM | UN TAXI EST ENVOYE AU LIEU INDIQUE | 5    |
      | 3615 fleurs | CODE DE LIEU        | UN LIVREUR SE PRESENTE AU LIEU     | 5    |
      | 3615 stage  | NOM DU PARTICIPANT  | INSCRIT UN PARTICIPANT A UNE       | 4    |

  @region:live:module:taxi @region:live:module:fleurs @region:live:module:stage
  Scenario Outline: Booking a world action is confirmed on the service row and billed
    Given the terminal is switched on in "<catalogue>" showing the "<page>"
    When the subscriber types "<target>" into the "<targetZone>" zone
    And the subscriber types "12/03 21:00" into the "<whenZone>" zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "<done>"
    And the status row shows "<balance>"

    Examples: in French
      | catalogue | page        | target           | targetZone           | whenZone      | done                       | balance |
      | fr        | 3615 taxi   | PL. 75015-C      | Destinataire ou lieu | Date et heure | TAXI COMMANDE  -5 MN       | 25 MN   |
      | fr        | 3615 fleurs | PL. 75012-B      | Destinataire ou lieu | Date et heure | LIVRAISON COMMANDEE  -5 MN | 25 MN   |
      | fr        | 3615 stage  | MARCHAND, CLAUDE | Destinataire ou lieu | Date et heure | STAGE RESERVE  -4 MN       | 26 MN   |

    Examples: in English
      | catalogue | page        | target           | targetZone        | whenZone      | done                    | balance |
      | en        | 3615 taxi   | PL. 75015-C      | Recipient or place | Date and time | CAB DISPATCHED  -5 MIN  | 25 MIN  |
      | en        | 3615 fleurs | PL. 75012-B      | Recipient or place | Date and time | FLOWERS ORDERED  -5 MIN | 25 MIN  |
      | en        | 3615 stage  | MARCHAND, CLAUDE | Recipient or place | Date and time | SESSION BOOKED  -4 MIN  | 26 MIN  |

  Scenario: Booking a cab under a name rather than a place books an alibi
    Given the terminal is switched on in "fr" showing the "3615 taxi"
    When the subscriber types "MARCHAND, CLAUDE" into the "Destinataire ou lieu" zone
    And the subscriber types "12/03 21:00" into the "Date et heure" zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "TAXI COMMANDE  -5 MN"
    And the status row shows "25 MN"

  Scenario Outline: A world action without a date is refused and costs nothing
    Given the terminal is switched on in "fr" showing the "<page>"
    When the subscriber types "PL. 75015-C" into the "Destinataire ou lieu" zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "SAISIE INCOMPLETE"
    And the status row shows "30 MN"

    Examples:
      | page        |
      | 3615 taxi   |
      | 3615 fleurs |

  # Every service refuses a form it cannot act on, and each refuses a
  # different emptiness: FLEURS wants a place, STAGE wants a name, and TAXI
  # takes either and so is only empty when it has neither
  # (`submitWorldAction`, src/game/store.ts).
  Scenario Outline: A world action with no one and nowhere to act on is refused
    Given the terminal is switched on in "fr" showing the "<page>"
    When the subscriber types "12/03 21:00" into the SERVICE_WHEN zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "SAISIE INCOMPLETE"
    And the status row shows "30 MN"
    And the page header reads "<header>"

    Examples:
      | page        | header          |
      | 3615 fleurs | 3615 TELEFLEURS |
      | 3615 stage  | 3615 FORMATION  |
      | 3615 taxi   | 3615 ALLO TAXI  |

  Scenario: A booked world action leaves the Bureau's public access log untouched
    Given the terminal is switched on in "fr" showing the "3615 fleurs"
    When the subscriber types "PL. 75012-B" into the "Destinataire ou lieu" zone
    And the subscriber types "12/03 21:00" into the "Date et heure" zone
    And the subscriber presses "ENVOI"
    # One ANNUL., not two: a booking that goes through already leaves its own
    # form (`leaveForm()`, src/App.tsx), so ENVOI has put the reader back on
    # the Kiosque and ANNUL. takes them out to the index that opened it. A
    # service page paints no SOMMAIRE keycap, so this is the way back a thumb
    # actually has.
    And the subscriber presses "ANNUL."
    And the subscriber chooses "JOURNAL D'ACCES"
    Then the page header reads "JOURNAL D'ACCES"
    And the screen does not show "FLEURS"
    And the screen does not show "PL. 75012-B"

  # The point of the userspace services: a call the Bureau never sees still
  # changes what the Bureau resolves. PC-4417 is an honest prediction (truth
  # TRUE) of something that needs privacy (`setting: PRIVATE`), so a courier
  # at its place within half an hour of its time prevents the fact without a
  # single intervention being filed — and without a line in the access log,
  # which the scenario above is the other half of.
  Scenario: A delivery at the dossier's place and hour prevents the fact it predicts
    Given the terminal is switched on in "fr" showing the "3615 fleurs"
    When the subscriber types "PL. 75015-C" into the "Destinataire ou lieu" zone
    And the subscriber types "12/03 19:35" into the "Date et heure" zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "LIVRAISON COMMANDEE  -5 MN"
    When the subscriber chooses "3615 PRECOG"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "PC-4417 EN COURS -> EMPECHE"
    And the screen shows "TEMOIN SUR PLACE (LIVRAISON). FAIT EMPECHE."

  Scenario: A delivery somewhere else leaves the prediction to happen
    Given the terminal is switched on in "fr" showing the "3615 fleurs"
    When the subscriber types "PL. 75012-B" into the "Destinataire ou lieu" zone
    And the subscriber types "12/03 19:35" into the "Date et heure" zone
    And the subscriber presses "ENVOI"
    And the subscriber chooses "3615 PRECOG"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "PC-4417 EN COURS -> CONSTATE"
    And the screen does not show "TEMOIN SUR PLACE"

  # The other half of the same point, and the one a florist cannot make: a cab
  # booked to the address on the page moves the subject away from it, so an
  # honest prediction stops being true. TAXI takes a place *or* a name
  # (`RELOCATE_OR_ALIBI`, src/game/services.ts); given a place code it is a
  # relocation, and a relocation outranks everything but a valid intervention.
  Scenario Outline: A cab to the dossier's own address takes the subject out of the prediction
    Given the terminal is switched on in "<catalogue>" showing the "3615 taxi"
    When the subscriber types "PL. 75015-C" into the SERVICE_TARGET zone
    And the subscriber types "12/03 19:30" into the SERVICE_WHEN zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "<ordered>"
    And the status row shows "<balance>"
    When the subscriber chooses the PRECOG entry
    And the subscriber chooses the CLOSE entry
    Then the screen shows "<change>"
    And the screen shows "<verdict>"
    And the dossier PC-4417 is listed as PREVENTED

    Examples: in French
      | catalogue | ordered              | balance | change                      | verdict                             |
      | fr        | TAXI COMMANDE  -5 MN | 25 MN   | PC-4417 EN COURS -> EMPECHE | DEPLACEMENT ORGANISE. FAIT EMPECHE. |

    Examples: in English
      | catalogue | ordered                | balance | change                       | verdict                                 |
      | en        | CAB DISPATCHED  -5 MIN | 25 MIN  | PC-4417 PENDING -> PREVENTED | SUBJECT RELOCATED BY CAB. FACT AVERTED. |

  # What the Bureau makes of the hour a booking was made for, which is the one
  # field of these forms the player writes freehand. The dossier is dated
  # `12/03 19:40` at `PL. 75015-C`, the window is half an hour either side
  # (`matchesTimeWindow`, src/game/resolution.ts), and a booking the clock
  # cannot read is kept and billed like any other — it simply never matches.
  Scenario Outline: A booking is compared on the hour it names, if the hour is one
    Given the terminal is switched on in "fr" showing the "3615 fleurs"
    When the subscriber types "PL. 75015-C" into the SERVICE_TARGET zone
    And the subscriber types "<when>" into the SERVICE_WHEN zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "LIVRAISON COMMANDEE  -5 MN"
    And the status row shows "25 MN"
    When the subscriber chooses the PRECOG entry
    And the subscriber chooses the CLOSE entry
    Then the screen shows "PC-4417 EN COURS -> <state>"
    And the screen shows "<verdict>"

    Examples: the hour on its own is still an hour
      | when  | state    | verdict                                     |
      | 19h35 | EMPECHE  | TEMOIN SUR PLACE (LIVRAISON). FAIT EMPECHE. |
      | 21h00 | CONSTATE | AUCUNE INTERVENTION. FAIT CONSTATE.         |

    Examples: a day the dossier is not on, and two clocks that do not exist
      | when        | state    | verdict                             |
      | 13/03 19:35 | CONSTATE | AUCUNE INTERVENTION. FAIT CONSTATE. |
      | 25h99       | CONSTATE | AUCUNE INTERVENTION. FAIT CONSTATE. |
      | 12/03 25:99 | CONSTATE | AUCUNE INTERVENTION. FAIT CONSTATE. |

  # --- returning ------------------------------------------------------------

  Scenario Outline: ANNULATION gives up a service and returns to the Kiosque
    Given the terminal is switched on in "fr" showing the "<page>"
    When the subscriber presses "ANNUL."
    Then the page header reads "3615 KIOSQUE"
    And the status row shows "KIOSQUE"

    Examples:
      | page        |
      | 3611 annu   |
      | 3615 taxi   |
      | 3615 fleurs |
      | 3615 stage  |

  @desktop
  Scenario: RETOUR leaves a service the way ANNULATION does
    Given the terminal is switched on in "fr" showing the "3615 stage"
    When the subscriber presses "RETOUR" on the keyboard
    Then the page header reads "3615 KIOSQUE"

  Scenario: ANNULATION leaves the Kiosque for the page that opened it
    Given the terminal is switched on in "fr" showing the "kiosque"
    When the subscriber presses "ANNUL."
    Then the page header reads "SOMMAIRE"
    And the status row shows "3615 PRECOG"

  # A service page paints ENVOI and ANNUL. on row 24 and nothing else, so
  # SOMMAIRE from inside one is a keyboard claim. A thumb is not stranded:
  # ANNUL. returns to the Kiosque and ANNUL. again to the index.
  @desktop
  Scenario: SOMMAIRE returns to the Bureau index from inside a service
    Given the terminal is switched on in "fr" showing the "3615 taxi"
    When the subscriber presses "SOMMAIRE" on the keyboard
    Then the page header reads "SOMMAIRE"

  @mobile
  Scenario: ANNUL. twice is the thumb's way from a service back to the index
    Given the terminal is switched on in "fr" showing the "3615 taxi"
    When the subscriber presses "ANNUL."
    Then the page header reads "3615 KIOSQUE"
    When the subscriber presses "ANNUL."
    Then the page header reads "SOMMAIRE"

  Scenario: Leaving a service abandons what was typed into it
    Given the terminal is switched on in "fr" showing the "3615 fleurs"
    When the subscriber types "PL. 75012-B" into the "Destinataire ou lieu" zone
    And the subscriber presses "ANNUL."
    And the subscriber dials "3615 FLEURS"
    Then the screen does not show "PL. 75012-B"

  # --- the Kiosque is a Bureau privilege ------------------------------------

  Scenario: Layer 0 has no Kiosque menu entry, only the bare dialer
    Given the terminal is switched on at the "home terminal"
    Then the screen does not show "3615 KIOSQUE"
    And the screen shows "CODE 3615 / 3611:"

  Scenario: A userspace call on the 0-minute line is refused for want of units
    Given the terminal is switched on at the "home terminal"
    When the subscriber dials "3615 FLEURS"
    Then the terminal reports "UNITES INSUFFISANTES"
    And the page header reads "SOMMAIRE"
    And the status row shows "0 MN"

  # --- every Kiosque verb reachable by thumb --------------------------------

  @mobile
  Scenario Outline: Every Kiosque and service page keeps its verbs tappable
    Given the terminal is switched on in "fr" showing the "<page>"
    Then the "ENVOI" key is offered
    And the "ANNUL." key is offered

    Examples:
      | page        |
      | kiosque     |
      | 3611 annu   |
      | 3615 taxi   |
      | 3615 fleurs |
      | 3615 stage  |

  @mobile
  Scenario: A touch-only subscriber can dial, book and come back
    Given the terminal is switched on in "fr" at the "service"
    When the subscriber chooses "3615 KIOSQUE"
    And the subscriber chooses "3615 FLEURS"
    Then the page header reads "3615 TELEFLEURS"
    When the subscriber types "PL. 75012-B" into the "Destinataire ou lieu" zone
    And the subscriber types "12/03 21:00" into the "Date et heure" zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "LIVRAISON COMMANDEE  -5 MN"
    When the subscriber presses "ANNUL."
    Then the page header reads "SOMMAIRE"
