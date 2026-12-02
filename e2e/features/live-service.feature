# 3615 PRECOG — LIVE, the service proper.
#
# On-screen text is compared folded (unaccented upper-case ASCII) with every
# run of whitespace, line wraps included, collapsed to one space.
#
# Seeded state (src/game/content.ts): issue 1, 30 minutes on the line,
# subscriber DURAND, an empty access log and three dossiers, one per hidden
# truth — the truth is never printed, only the evidence is:
#   PC-4417 MARCHAND, CLAUDE  PL. 75015-C  12/03 19:40  v1, no amendment,
#           three readings agree                       hidden truth TRUE
#   PC-4418 VERMEIL, SOLANGE  PL. 92044-A  13/03 08:05  v3, hour and place
#           amended, two readings dissent              hidden truth FALSE
#   PC-4419 TOUSSAINT, HENRI  PL. 75011-B  14/03 22:15  v2, the readings quote
#           the bulletin page itself                   hidden truth SELF_CAUSED
#
# Seed requirement: the Bureau's roll must never name the player. Closing an
# issue rolls `rng()` against a risk that starts at 0.05 even for an untouched
# line (src/game/prediction.ts), so the seeded rng has to answer above the
# ceiling — `constantRng(0.999)`, as the vitest journeys in src/App.test.tsx
# already do. Without that, the resolution page is a 1-in-20 coin flip.

@live
Feature: Working an issue of the prediction bulletin

  As the subscriber the desk now belongs to
  I want every verb to cost minutes and every consultation to be public
  So that what I do to a prediction before the issue closes is what decides whether the fact happens

  # --- the bulletin and the dossier ----------------------------------------

  @region:live:spoke:bulletin @edge:live:SOMMAIRE>BULLETIN
  Scenario Outline: the bulletin lists the issue's dossiers with their place codes and amendment counts
    Given the terminal is switched on in "<locale>" at the "live"
    Then the screen shows "N.1"
    When the subscriber chooses the BULLETIN entry
    Then the screen shows "<columns>"
    And the screen shows "<row1>"
    And the screen shows "12/03 19:40 PL. 75015-C"
    And the screen shows "<amend1>"
    And the screen shows "<row2>"
    And the screen shows "13/03 08:05 PL. 92044-A"
    And the screen shows "<amend2>"
    And the screen shows "<row3>"
    And the dossier PC-4417 is listed as PENDING
    And the dossier PC-4418 is listed as PENDING
    And the dossier PC-4419 is listed as PENDING

    Examples: in French
      | locale | columns         | row1                          | amend1                   | row2                            | amend2                   | row3                           |
      | fr     | REF. SUJET ETAT | PC-4417 MARCHAND, CLAUDE EN COURS | VERSION 1 AMENDEMENTS: 0 | PC-4418 VERMEIL, SOLANGE EN COURS | VERSION 3 AMENDEMENTS: 2 | PC-4419 TOUSSAINT, HENRI EN COURS |

    Examples: in English
      | locale | columns            | row1                             | amend1                  | row2                            | amend2                  | row3                            |
      | en     | REF. SUBJECT STATE | PC-4417 MARCHAND, CLAUDE PENDING | VERSION 1 AMENDMENTS: 0 | PC-4418 VERMEIL, SOLANGE PENDING | VERSION 3 AMENDMENTS: 2 | PC-4419 TOUSSAINT, HENRI PENDING |

  @edge:live:BULLETIN>CASE
  Scenario Outline: opening a dossier charges two minutes and publishes the majority report
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4417
    Then the status row shows "<charged>"
    And the balance is 28 minutes
    And the screen shows "<title>"
    And the screen shows "<heading>"
    And the screen shows "<subject>"
    And the screen shows "<offence>"
    And the screen shows "<when>"
    And the screen shows "<state>"
    And the footer hint mentions "<hint>"

    Examples: in French
      | locale | charged                | title               | heading                               | subject                 | offence                        | when                                | state             | hint              |
      | fr     | PC-4417 CONSULTE -2 MN | PC-4417 RAPPORT 1/2 | RAPPORT MAJORITAIRE PC-4417 VERSION 1 | SUJET: MARCHAND, CLAUDE | FAIT PREVU: COUPS ET BLESSURES | DATE: 12/03 19:40 LIEU: PL. 75015-C | ETAT: EN COURS V1 | CORRECTION=6MN    |

    Examples: in English
      | locale | charged                  | title              | heading                           | subject                   | offence                             | when                                 | state             | hint         |
      | en     | PC-4417 CONSULTED -2 MIN | PC-4417 REPORT 1/2 | MAJORITY REPORT PC-4417 VERSION 1 | SUBJECT: MARCHAND, CLAUDE | PREDICTED OFFENCE: ASSAULT AND BATTERY | DATE: 12/03 19:40 PLACE: PL. 75015-C | STATE: PENDING V1 | CORR.=6MIN   |

  Scenario Outline: paging through a dossier is free, because the read is what was paid for
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4417
    And the subscriber presses "SUITE"
    Then the screen shows "<continued>"
    And the balance is 28 minutes
    When the subscriber presses "SUITE"
    Then the screen shows "<donna>"
    And the balance is 28 minutes
    When the subscriber presses "RETOUR"
    Then the screen shows "<continued>"
    And the balance is 28 minutes

    Examples:
      | locale | continued                         | donna                 |
      | fr     | RAPPORT MAJORITAIRE PC-4417 SUITE | PC-4417 LECTURE DONNA |
      | en     | MAJORITY REPORT PC-4417 CONTINUED | PC-4417 READING DONNA |

  Scenario: a dissenting reading is marked as a minority on a contested page
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4418
    And the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    Then the screen shows "PC-4418 LECTURE MIKE (MINORITAIRE)"
    When the subscriber presses "SUITE"
    Then the screen shows "PC-4418 LECTURE JERRY (MINORITAIRE)"
    When the subscriber presses "SUITE"
    Then the screen shows "PC-4418 AMENDEMENTS (V3)"
    And the screen shows "V3: LIEU PORTE DE PL. 75012-B A PL. 92044-A."

  # --- the minute tariff ----------------------------------------------------

  @region:live:spoke:guide @edge:live:SOMMAIRE>GUIDE
  Scenario Outline: the guide costs a minute and prints the tariff the terminal charges
    Given the terminal is switched on in "<locale>" at the "live"
    Then the screen shows "<row>"
    When the subscriber chooses the GUIDE entry
    Then the balance is 29 minutes
    And the screen shows "<repetition>"
    And the screen shows "<read>"
    And the screen shows "<correction>"
    And the screen shows "<annulation>"
    And the screen shows "<intervention>"
    And the screen shows "<notice>"

    Examples: in French
      | locale | row                     | repetition         | read         | correction      | annulation      | intervention      | notice             |
      | fr     | GUIDE DU SERVICE (1 MN) | REAFFICHER LA PAGE | LECTURE 2 MN | CORRECTION 6 MN | ANNULATION 1 MN | INTERVENTION 3 MN | TOUTE CONSULTATION |

    Examples: in English
      | locale | row                          | repetition         | read       | correction      | annulation   | intervention       | notice             |
      | en     | GUIDE TO THE SERVICE (1 MIN) | REDISPLAY THE PAGE | READ 2 MIN | CORRECTION 6 MIN | CANCEL 1 MIN | INTERVENTION 3 MIN | EVERY CONSULTATION |

  Scenario Outline: an action the line cannot pay for is refused and charges nothing
    Given the line starts with 1 minute
    And the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber presses "ENVOI"
    Then the status row shows "<refusal>"
    And the balance is 1 minute
    And the screen shows "<bulletin>"

    Examples:
      | locale | refusal              | bulletin                |
      | fr     | UNITES INSUFFISANTES | BULLETIN DES PREVISIONS |
      | en     | NOT ENOUGH UNITS     | PREDICTION BULLETIN     |

  # A verb the page does not offer has no keycap to tap, so this is a keyboard
  # claim: @desktop, pressing the bound function key. The phone's reading of
  # the same withholding is the scenario under it — the key is simply not
  # there to press.
  @desktop
  Scenario Outline: a key with nothing to act on beeps instead of charging
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber presses "CORRECTION" on the keyboard
    Then the status row shows "<noEffect>"
    And the balance is 30 minutes
    When the subscriber presses "REPETITION" on the keyboard
    Then the status row shows "<repeated>"
    And the balance is 30 minutes

    Examples:
      | locale | noEffect          | repeated          |
      | fr     | TOUCHE SANS EFFET | PAGE REAFFICHEE   |
      | en     | KEY WITHOUT EFFECT | PAGE REDISPLAYED |

  @mobile
  Scenario: the index offers no keycap for a verb it has nothing to act on
    Given the terminal is switched on in "fr" at the "live"
    Then the "ENVOI" key is offered
    And the "CORRECTION" key is not offered
    And the "ANNULATION" key is not offered

  # --- CORRECTION -----------------------------------------------------------

  @region:live:module:correction @edge:live:CASE>CORRECTION
  Scenario Outline: a correction is published, so the page itself gains a version and an amendment
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4418
    And the subscriber presses "CORRECTION"
    Then the screen shows "<formTitle>"
    And the screen shows "<label>"
    And the screen shows "<cost>"
    And the footer hint mentions "<hint>"
    When the subscriber types "HEURE ET LIEU CHANGES DEUX FOIS." into the CORRECTION_REASON zone
    And the subscriber presses "ENVOI"
    Then the status row shows "<filed>"
    And the balance is 22 minutes
    And the screen shows "<versioned>"
    When the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    Then the screen shows "<amendment>"

    Examples: in French
      | locale | formTitle          | label                   | cost        | hint          | filed                    | versioned         | amendment                          |
      | fr     | CORRECTION DE PAGE | MOTIF DE LA CORRECTION: | COUT: 6 MN  | ENVOI=DEPOSER | CORRECTION DEPOSEE -6 MN | ETAT: EN COURS V4 | V4: CORRECTION DEPOSEE PAR DURAND. |

    Examples: in English
      | locale | formTitle       | label                      | cost        | hint       | filed                   | versioned         | amendment                      |
      | en     | PAGE CORRECTION | REASON FOR THE CORRECTION: | COST: 6 MIN | ENVOI=FILE | CORRECTION FILED -6 MIN | STATE: PENDING V4 | V4: CORRECTION FILED BY DURAND. |

  Scenario: an empty correction is refused
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4418
    And the subscriber presses "CORRECTION"
    And the subscriber presses "ENVOI"
    Then the status row shows "SAISIE INCOMPLETE"
    And the balance is 28 minutes

  @mobile
  Scenario: the correction form can be sent from inside the zone, as the page promises
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4418
    And the subscriber presses "CORRECTION"
    Then the screen shows "ENVOI = TOUCHE ENTREE DU CLAVIER"
    When the subscriber sends "DATE ERRONEE" from the CORRECTION_REASON zone
    Then the status row shows "CORRECTION DEPOSEE -6 MN"
    And the screen shows "ETAT: EN COURS V4"

  # --- ANNULATION ------------------------------------------------------------

  Scenario Outline: ANNULATION on a form abandons it and keeps nothing
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4418
    And the subscriber presses "CORRECTION"
    And the subscriber types "TEXTE ABANDONNE" into the CORRECTION_REASON zone
    And the subscriber presses "ANNULATION"
    Then the balance is 28 minutes
    And the screen shows "<state>"
    And the screen does not show "<formTitle>"
    When the subscriber presses "CORRECTION"
    And the subscriber presses "ENVOI"
    Then the status row shows "<refusal>"
    And the balance is 28 minutes

    Examples:
      | locale | state             | formTitle          | refusal           |
      | fr     | ETAT: EN COURS V3 | CORRECTION DE PAGE | SAISIE INCOMPLETE |
      | en     | STATE: PENDING V3 | PAGE CORRECTION    | INCOMPLETE ENTRY  |

  @region:live:module:annulation @edge:live:CASE>ANNULATION
  Scenario Outline: annulling a page costs a minute, is confirmed, and may not be repeated
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4419
    And the subscriber presses "ANNULATION"
    Then the screen shows "<formTitle>"
    And the screen shows "<confirm>"
    And the screen shows "<trace>"
    And the screen shows "<cost>"
    When the subscriber presses "ENVOI"
    Then the status row shows "<cancelled>"
    And the balance is 27 minutes
    When the subscriber annuls PC-4419
    Then the status row shows "<already>"
    And the balance is 27 minutes

    Examples: in French
      | locale | formTitle          | confirm                                     | trace                                      | cost       | cancelled          | already            |
      | fr     | ANNULATION DE PAGE | CONFIRMEZ-VOUS L'ANNULATION DE CETTE PAGE ? | L'ANNULATION EST PORTEE AU JOURNAL D'ACCES | COUT: 1 MN | PAGE ANNULEE -1 MN | PAGE DEJA ANNULEE  |

    Examples: in English
      | locale | formTitle         | confirm                                       | trace                                  | cost        | cancelled             | already                |
      | en     | PAGE CANCELLATION | DO YOU CONFIRM THE CANCELLATION OF THIS PAGE? | THE CANCELLATION IS ENTERED IN THE ACCESS LOG | COST: 1 MIN | PAGE CANCELLED -1 MIN | PAGE ALREADY CANCELLED |

  # --- the intervention ------------------------------------------------------

  @region:live:module:intervention @edge:live:CASE>INTERVENTION
  Scenario Outline: the intervention form states the rule it is judged against
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4417
    And the subscriber chooses the INTERVENTION entry
    Then the screen shows "<formTitle>"
    And the screen shows "<nameLabel>"
    And the screen shows "<placeLabel>"
    And the screen shows "<rule>"
    And the screen shows "<cost>"
    And the screen shows "<trace>"
    And the footer hint mentions "<hint>"

    Examples: in French
      | locale | formTitle              | nameLabel     | placeLabel    | rule                                 | cost       | trace                             | hint              |
      | fr     | DEMANDE D'INTERVENTION | NOM DU SUJET: | CODE DE LIEU: | LE BUREAU N'ACCEPTE QUE LES DEMANDES | COUT: 3 MN | LA DEMANDE EST PORTEE AU JOURNAL. | ENVOI=TRANSMETTRE |

    Examples: in English
      | locale | formTitle            | nameLabel     | placeLabel  | rule                           | cost        | trace                              | hint           |
      | en     | INTERVENTION REQUEST | SUBJECT NAME: | PLACE CODE: | THE BUREAU ACCEPTS ONLY REQUESTS | COST: 3 MIN | THE REQUEST IS ENTERED IN THE LOG. | ENVOI=TRANSMIT |

  Scenario Outline: a mismatched intervention is still charged, and still fails at the close
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4417
    And the subscriber requests an intervention on PC-4417 naming "<name>" at "<place>"
    Then the status row shows "DEMANDE TRANSMISE -3 MN"
    And the balance is 25 minutes
    When the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "<change>"
    And the screen shows "<reason>"

    Examples: the page is MARCHAND, CLAUDE at PL. 75015-C
      | name             | place       | change                       | reason                                     |
      | MARCHAND, CLAUDE | PL. 75015-C | PC-4417 EN COURS -> EMPECHE  | INTERVENTION RETENUE. FAIT EMPECHE.        |
      | TOUSSAINT, HENRI | PL. 75015-C | PC-4417 EN COURS -> CONSTATE | INTERVENTION REJETEE: NOM OU CODE INEXACT. |
      | MARCHAND, CLAUDE | PL. 75011-B | PC-4417 EN COURS -> CONSTATE | INTERVENTION REJETEE: NOM OU CODE INEXACT. |

  # --- the access log --------------------------------------------------------

  Scenario Outline: every verb on a dossier is published in the subscriber's own name
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4418
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the LOG entry
    Then the screen shows "<title>"
    And the screen shows "<register>"
    And the screen shows "PC-4418"
    And the screen shows "<consulted>"
    When the subscriber presses "SOMMAIRE"
    And the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4418
    And the subscriber files a correction against PC-4418 reading "LIEU CONTREDIT PAR L'ANNUAIRE"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the LOG entry
    Then the screen shows "<corrected>"

    Examples: in French
      | locale | title           | register                          | consulted           | corrected                      |
      | fr     | JOURNAL D'ACCES | REGISTRE PUBLIC DES CONSULTATIONS | CONSULTE PAR DURAND | CORRECTION DEPOSEE PAR DURAND  |

    Examples: in English
      | locale | title      | register                         | consulted            | corrected                  |
      | en     | ACCESS LOG | PUBLIC REGISTER OF CONSULTATIONS | CONSULTED BY DURAND | CORRECTION FILED BY DURAND |

  @region:live:spoke:log @region:live:spoke:mailbox @edge:live:BULLETIN>LOG @edge:live:LOG>MAILBOX
  Scenario: the log is reachable from the bulletin with SUITE, and the mailbox after it
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber presses "SUITE"
    Then the screen shows "JOURNAL D'ACCES"
    And the screen shows "AUCUNE LIGNE POUR CE NUMERO."
    When the subscriber presses "SUITE"
    Then the screen shows "BOITE AUX LETTRES"
    And the screen shows "AUCUN MESSAGE DEPOSE."

  Scenario Outline: the log is kept per issue, and starts empty again on the next one
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4417
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the LOG entry
    Then the screen shows "<empty>"
    And the screen does not show "<consulted>"

    Examples:
      | locale | empty                        | consulted           |
      | fr     | AUCUNE LIGNE POUR CE NUMERO. | CONSULTE PAR DURAND |
      | en     | NO ENTRY FOR THIS NUMBER.    | CONSULTED BY DURAND |

  # --- closing the issue against the hidden truth ---------------------------

  @region:live:spoke:resolution @edge:live:SOMMAIRE>RESOLUTION
  Scenario Outline: closing an untouched issue reports each prediction on its own terms
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the CLOSE entry
    Then the status row shows "<closed>"
    And the screen shows "<header>"
    And the screen shows "<intro>"
    And the screen shows "<noIntervention>"
    And the screen shows "<uncontested>"
    And the screen shows "<unread>"
    And the screen shows "<notNamed>"
    And the balance is 60 minutes
    And the footer hint mentions "<hint>"
    When the subscriber presses "ENVOI"
    Then the screen shows "N.2"
    And the dossier PC-4417 is listed as OCCURRED
    And the dossier PC-4418 is listed as OCCURRED
    And the dossier PC-4419 is listed as PREVENTED

    Examples: in French
      | locale | closed            | header            | intro                            | noIntervention                      | uncontested                           | unread                                   | notNamed                       | hint                             |
      | fr     | EDITION 1 CLOSE.  | FIN D'EDITION N.1 | ETAT DES DOSSIERS APRES CLOTURE: | AUCUNE INTERVENTION. FAIT CONSTATE. | PREVISION NON CONTESTEE. FAIT INSCRIT. | PAGE NON CONSULTEE. PREVISION SANS EFFET. | AUCUNE PAGE NOUVELLE NE VOUS NOMME. | ENVOI=BULLETIN DU NUMERO SUIVANT |

    Examples: in English
      | locale | closed           | header           | intro                             | noIntervention                  | uncontested                           | unread                                        | notNamed              | hint                             |
      | en     | ISSUE 1 CLOSED.  | END OF ISSUE N.1 | STATE OF THE FILES AFTER CLOSING: | NO INTERVENTION. FACT RECORDED. | PREDICTION UNCONTESTED. FACT ENTERED. | PAGE NOT CONSULTED. PREDICTION WITHOUT EFFECT. | NO NEW PAGE NAMES YOU. | ENVOI=BULLETIN OF THE NEXT ISSUE |

  Scenario Outline: a correction withdraws a fabricated prediction but is rejected on an honest one
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier <ref>
    And the subscriber files a correction against <ref> reading "<reason>"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "<change>"
    And the screen shows "<verdict>"

    Examples: in French
      | locale | ref     | reason                        | change                       | verdict                                |
      | fr     | PC-4418 | LIEU CONTREDIT PAR L'ANNUAIRE | PC-4418 EN COURS -> EMPECHE  | CORRECTION PUBLIEE. PREVISION RETIREE. |
      | fr     | PC-4417 | TROIS LECTURES CONCORDANTES   | PC-4417 EN COURS -> CONSTATE | CORRECTION REJETEE. FAIT CONSTATE.     |

    Examples: in English
      | locale | ref     | reason                      | change                       | verdict                            |
      | en     | PC-4418 | PLACE CONTRADICTED BY ANNU  | PC-4418 PENDING -> PREVENTED | CORRECTION PUBLISHED.              |
      | en     | PC-4417 | THREE READINGS AGREE        | PC-4417 PENDING -> OCCURRED  | CORRECTION REJECTED. FACT RECORDED. |

  Scenario: an intervention on a prediction that was never founded puts the fact on the record
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4418
    And the subscriber requests an intervention on PC-4418 naming "VERMEIL, SOLANGE" at "PL. 92044-A"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "PC-4418 EN COURS -> CONSTATE"
    And the screen shows "INTERVENTION SUR PREVISION NON FONDEE. FAIT INSCRIT."

  Scenario Outline: reading a self-caused page is what makes it happen
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4419
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "<change>"
    And the screen shows "<verdict>"

    Examples:
      | locale | change                       | verdict                              |
      | fr     | PC-4419 EN COURS -> CONSTATE | PAGE CONSULTEE. PREVISION REALISEE.  |
      | en     | PC-4419 PENDING -> OCCURRED  | PAGE CONSULTED. PREDICTION FULFILLED. |

  Scenario Outline: annulling a self-caused page takes its support away
    Given the terminal is switched on in "<locale>" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4419
    And the subscriber annuls PC-4419
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "<change>"
    And the screen shows "<verdict>"

    Examples:
      | locale | change                      | verdict                                 |
      | fr     | PC-4419 EN COURS -> EMPECHE | PAGE ANNULEE. PREVISION SANS SUPPORT.   |
      | en     | PC-4419 PENDING -> PREVENTED | PAGE CANCELLED. PREDICTION UNSUPPORTED. |

  Scenario: correcting a self-caused page circulates it instead of withdrawing it
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4419
    And the subscriber files a correction against PC-4419 reading "LES LECTURES CITENT LA PAGE ELLE-MEME"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "PC-4419 EN COURS -> CONSTATE"
    And the screen shows "CORRECTION PUBLIEE. PAGE DIFFUSEE. PREVISION REALISEE."

  Scenario: a dossier closed by a previous issue is left alone and says so
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "PC-4417 CONSTATE -> CONSTATE"
    And the screen shows "DOSSIER CLOS. SANS CHANGEMENT."

  # CORRECTION on a closed dossier is withheld, so there is no keycap for it:
  # @desktop and the function key. The phone's reading is the scenario under
  # it.
  @desktop
  Scenario: a closed dossier refuses the verbs that only an open page accepts
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber opens the dossier PC-4417
    Then the footer hint mentions "DOSSIER CLOS."
    And the screen does not show "DEMANDER UNE INTERVENTION (3 MN)"
    When the subscriber presses "CORRECTION" on the keyboard
    And the subscriber types "TROP TARD" into the CORRECTION_REASON zone
    And the subscriber presses "ENVOI"
    Then the status row shows "DOSSIER CLOS"

  @mobile
  Scenario: a closed dossier offers no keycap for the verbs it refuses
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber opens the dossier PC-4417
    Then the footer hint mentions "DOSSIER CLOS."
    And the "CORR." key is not offered
    And the "ANNUL." key is not offered
    And the "SUITE" key is offered
    And the "RETOUR" key is offered
