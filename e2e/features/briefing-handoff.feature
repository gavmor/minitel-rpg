# 3615 PRECOG — the handoff out of Layer 0 and the three BRIEFING shifts.
#
# On-screen text is compared folded (unaccented upper-case ASCII) with every
# run of whitespace, line wraps included, collapsed to one space.
#
# Seeded state: `briefing` mode boots at shift 1 with the subscriber DURAND,
# 30 minutes on the line and exactly one dossier posted (src/game/content.ts):
#   shift 1 — PC-4410 BERNARD, LUC   hidden truth TRUE        -> intervention
#   shift 2 — PC-4411 MOREL, JEANNE  hidden truth FALSE       -> correction
#   shift 3 — PC-4412 LAMBERT, PAUL  hidden truth SELF_CAUSED -> annulment
# A shift passes only when every dossier on it resolves to prevented; anything
# else replays the same shift with a fresh copy of the dossier.

@briefing
Feature: Vallois hands the desk over, one shift at a time

  As a raffle winner summoned to 3615 PRECOG
  I want to be dropped straight onto a live dossier with one verb to learn per shift
  So that by the time the desk is mine I have filed an intervention, a correction and an annulment

  # --- the in medias res beat ----------------------------------------------

  Scenario Outline: answering the summons lands on a shift already in progress
    Given the terminal is switched on in "<locale>" at the "briefing"
    Then the screen shows "3615 PRECOG"
    And the screen shows "<desk>"
    And the screen shows "<bureau>"
    And the screen shows "<chief>"
    And the screen shows "<prompt>"
    And the screen shows "<tally>"
    And the balance is 30 minutes
    And the footer hint mentions "<hint>"
    And the index menu lists:
      | BULLETIN |
      | CLOSE    |
      | GUIDE    |
      | SKIP     |

    Examples: in French
      | locale | desk      | bureau                         | chief                   | prompt              | tally                   | hint           |
      | fr     | POSTE 1/3 | BUREAU DE PREVISION DES DELITS | VALLOIS - CHEF DE POSTE | BIENVENUE, LAUREAT. | DOSSIERS AU BULLETIN: 1 | ENVOI=BULLETIN |

    Examples: in English
      | locale | desk     | bureau                       | chief                | prompt           | tally                    | hint           |
      | en     | DESK 1/3 | BUREAU OF OFFENCE PREDICTION | VALLOIS - DESK CHIEF | WELCOME, WINNER. | FILES ON THE BULLETIN: 1 | ENVOI=BULLETIN |

  @region:briefing-1:spoke:bulletin @edge:briefing-1:SOMMAIRE>BULLETIN @edge:briefing-1:BULLETIN>CASE
  Scenario Outline: the shift posts one dossier, and opening it costs two minutes
    Given the terminal is switched on in "<locale>" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    Then the screen shows "<row>"
    And the screen shows "10/03 18:15 PL. 75005-A"
    And the screen shows "<amendments>"
    When the subscriber opens the dossier PC-4410
    Then the status row shows "<charged>"
    And the balance is 28 minutes
    And the screen shows "<report>"
    And the screen shows "<subject>"
    And the screen shows "<offence>"
    And the screen shows "<state>"
    And the screen shows "<action>"
    And the footer hint mentions "<hint>"

    Examples: in French
      | locale | row                       | amendments               | charged                | report                           | subject             | offence                       | state               | action                           | hint                   |
      | fr     | PC-4410 BERNARD, LUC EN COURS | VERSION 1 AMENDEMENTS: 0 | PC-4410 CONSULTE -2 MN | RAPPORT MAJORITAIRE PC-4410 VERSION 1 | SUJET: BERNARD, LUC | FAIT PREVU: VOL AVEC EFFRACTION | ETAT: EN COURS V1 | DEMANDER UNE INTERVENTION (3 MN) | SUITE=PAGE RETOUR=LISTE |

    Examples: in English
      | locale | row                          | amendments              | charged                  | report                           | subject               | offence                    | state            | action                          | hint                  |
      | en     | PC-4410 BERNARD, LUC PENDING | VERSION 1 AMENDMENTS: 0 | PC-4410 CONSULTED -2 MIN | MAJORITY REPORT PC-4410 VERSION 1 | SUBJECT: BERNARD, LUC | PREDICTED OFFENCE: BURGLARY | STATE: PENDING V1 | REQUEST AN INTERVENTION (3 MIN) | SUITE=PAGE RETOUR=LIST |

  # The two verbs shift 1 has not taught yet have no keycap on the dossier,
  # so a thumb cannot press them at all — which is the same withholding seen
  # from the phone, and is the scenario under this one.
  @desktop
  Scenario: shift 1 withholds the verbs it has not taught yet
    Given the terminal is switched on in "fr" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber presses "CORRECTION" on the keyboard
    Then the status row shows "TOUCHE SANS EFFET"
    When the subscriber presses "ANNULATION" on the keyboard
    Then the status row shows "TOUCHE SANS EFFET"
    And the screen shows "PC-4410"

  @mobile
  Scenario: shift 1 paints no keycap for the verbs it has not taught yet
    Given the terminal is switched on in "fr" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    Then the "CORR." key is not offered
    And the "ANNUL." key is not offered
    And the "SUITE" key is offered
    And the screen shows "PC-4410"

  # --- shift 1: the intervention -------------------------------------------

  @edge:briefing-1:CASE>INTERVENTION
  Scenario Outline: a matching intervention prevents the fact and passes the shift
    Given the terminal is switched on in "<locale>" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber requests an intervention on PC-4410 naming "BERNARD, LUC" at "PL. 75005-A"
    Then the status row shows "<filed>"
    And the balance is 25 minutes
    When the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "<review>"
    And the screen shows "<intro>"
    And the screen shows "<change>"
    And the screen shows "<reason>"
    And the screen shows "<vallois>"
    And the footer hint mentions "<hint>"
    When the subscriber presses "ENVOI"
    Then the screen shows "<nextDesk>"
    And the screen shows "<nextPrompt>"
    And the balance is 30 minutes

    Examples: in French
      | locale | filed                    | review            | intro                            | change                      | reason                             | vallois | hint                     | nextDesk  | nextPrompt                  |
      | fr     | DEMANDE TRANSMISE -3 MN  | POSTE 1/3 - BILAN | ETAT DES DOSSIERS APRES CLOTURE: | PC-4410 EN COURS -> EMPECHE | INTERVENTION RETENUE. FAIT EMPECHE. | PROPRE. | ENVOI=RETOUR AU SOMMAIRE | POSTE 2/3 | LE SYSTEME NE SE TROMPE PAS |

    Examples: in English
      | locale | filed                        | review             | intro                             | change                       | reason                               | vallois     | hint                   | nextDesk | nextPrompt              |
      | en     | REQUEST TRANSMITTED -3 MIN   | SHIFT 1/3 - REVIEW | STATE OF THE FILES AFTER CLOSING: | PC-4410 PENDING -> PREVENTED | INTERVENTION ACCEPTED. FACT AVERTED. | CLEAN WORK. | ENVOI=RETURN TO INDEX  | DESK 2/3 | THE SYSTEM DOES NOT ERR |

  Scenario Outline: closing a shift with nothing filed replays it
    Given the terminal is switched on in "<locale>" at the "briefing"
    When the subscriber chooses the CLOSE entry
    Then the screen shows "<change>"
    And the screen shows "<reason>"
    And the screen shows "<vallois>"
    When the subscriber presses "ENVOI"
    Then the screen shows "<desk>"
    And the screen shows "<prompt>"

    Examples: in French
      | locale | change                       | reason                            | vallois        | desk      | prompt              |
      | fr     | PC-4410 EN COURS -> CONSTATE | AUCUNE INTERVENTION. FAIT CONSTATE. | MAUVAIS CHOIX. | POSTE 1/3 | BIENVENUE, LAUREAT. |

    Examples: in English
      | locale | change                      | reason                          | vallois     | desk     | prompt           |
      | en     | PC-4410 PENDING -> OCCURRED | NO INTERVENTION. FACT RECORDED. | WRONG CALL. | DESK 1/3 | WELCOME, WINNER. |

  Scenario Outline: an intervention is only retained when both fields match the page
    Given the terminal is switched on in "fr" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber requests an intervention on PC-4410 naming "<name>" at "<place>"
    Then the status row shows "DEMANDE TRANSMISE -3 MN"
    And the balance is 25 minutes
    When the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "<change>"
    And the screen shows "<reason>"

    Examples: the page is BERNARD, LUC at PL. 75005-A
      | name             | place       | change                       | reason                                   |
      | BERNARD, LUC     | PL. 75005-A | PC-4410 EN COURS -> EMPECHE  | INTERVENTION RETENUE. FAIT EMPECHE.      |
      | bernard,  luc    | pl. 75005-a | PC-4410 EN COURS -> EMPECHE  | INTERVENTION RETENUE. FAIT EMPECHE.      |
      | MARCHAND, CLAUDE | PL. 75005-A | PC-4410 EN COURS -> CONSTATE | INTERVENTION REJETEE: NOM OU CODE INEXACT. |
      | BERNARD, LUC     | PL. 75015-C | PC-4410 EN COURS -> CONSTATE | INTERVENTION REJETEE: NOM OU CODE INEXACT. |

  Scenario: an intervention with an empty zone is refused and costs nothing
    Given the terminal is switched on in "fr" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber chooses the INTERVENTION entry
    And the subscriber types "BERNARD, LUC" into the SUBJECT_NAME zone
    And the subscriber presses "ENVOI"
    Then the status row shows "SAISIE INCOMPLETE"
    And the balance is 28 minutes

  # --- shift 2: the correction ---------------------------------------------
  # Reached by passing shift 1; the steps above are repeated deliberately,
  # because a shift is only reachable through the one before it.

  @edge:briefing-2:SOMMAIRE>BULLETIN
  Scenario Outline: shift 2 posts an amended page and teaches the correction
    Given the terminal is switched on in "<locale>" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber requests an intervention on PC-4410 naming "BERNARD, LUC" at "PL. 75005-A"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    Then the screen shows "<prompt>"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4411
    Then the screen shows "<state>"
    And the footer hint mentions "<hint>"
    When the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    Then the screen shows "<minority>"
    When the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    Then the screen shows "<amendments>"
    And the screen shows "<amendment2>"

    Examples: in French
      | locale | prompt                      | state             | hint                     | minority                           | amendments               | amendment2                        |
      | fr     | LE SYSTEME NE SE TROMPE PAS | ETAT: EN COURS V3 | SUITE=PAGE CORRECTION=6MN | PC-4411 LECTURE MIKE (MINORITAIRE) | PC-4411 AMENDEMENTS (V3) | V2: HEURE PORTEE DE 14:20 A 09:30. |

    Examples: in English
      | locale | prompt                  | state             | hint                  | minority                       | amendments               | amendment2                          |
      | en     | THE SYSTEM DOES NOT ERR | STATE: PENDING V3 | SUITE=PAGE CORR.=6MIN | PC-4411 READING MIKE (MINORITY) | PC-4411 AMENDMENTS (V3) | V2: HOUR MOVED FROM 14:20 TO 09:30. |

  @edge:briefing-2:CASE>CORRECTION
  Scenario Outline: a published correction withdraws a fabricated prediction and passes the shift
    Given the terminal is switched on in "<locale>" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber requests an intervention on PC-4410 naming "BERNARD, LUC" at "PL. 75005-A"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4411
    And the subscriber files a correction against PC-4411 reading "RAPPORTS MINORITAIRES CONCORDANTS"
    Then the status row shows "<filed>"
    And the balance is 22 minutes
    And the screen shows "<versioned>"
    When the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "<change>"
    And the screen shows "<reason>"
    When the subscriber presses "ENVOI"
    Then the screen shows "<desk>"
    And the screen shows "<prompt>"

    Examples: in French
      | locale | filed                    | versioned         | change                      | reason                                | desk      | prompt                      |
      | fr     | CORRECTION DEPOSEE -6 MN | ETAT: EN COURS V4 | PC-4411 EN COURS -> EMPECHE | CORRECTION PUBLIEE. PREVISION RETIREE. | POSTE 3/3 | LE JOURNAL ENREGISTRE TOUT. |

    Examples: in English
      | locale | filed                  | versioned         | change                       | reason                 | desk     | prompt                      |
      | en     | CORRECTION FILED -6 MIN | STATE: PENDING V4 | PC-4411 PENDING -> PREVENTED | CORRECTION PUBLISHED. | DESK 3/3 | THE LOG RECORDS EVERYTHING. |

  # --- shift 3: the access log and the annulment ---------------------------

  @region:briefing-3:spoke:log @edge:briefing-3:SOMMAIRE>LOG
  Scenario Outline: shift 3 unlocks the public access log, with someone else's read already on it
    Given the terminal is switched on in "<locale>" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber requests an intervention on PC-4410 naming "BERNARD, LUC" at "PL. 75005-A"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4411
    And the subscriber files a correction against PC-4411 reading "RAPPORTS MINORITAIRES CONCORDANTS"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    Then the screen shows "<tally>"
    And the index menu lists:
      | BULLETIN |
      | LOG      |
      | CLOSE    |
      | GUIDE    |
      | SKIP     |
    When the subscriber chooses the LOG entry
    Then the screen shows "<logTitle>"
    And the screen shows "<register>"
    And the screen shows "<entry>"
    And the screen shows "PC-4412"

    Examples: in French
      | locale | tally                    | logTitle        | register                          | entry                |
      | fr     | JOURNAL D'ACCES: 1 LIGNE | JOURNAL D'ACCES | REGISTRE PUBLIC DES CONSULTATIONS | CONSULTE PAR LAMBERT |

    Examples: in English
      | locale | tally               | logTitle   | register                         | entry                 |
      | en     | ACCESS LOG: 1 ENTRY | ACCESS LOG | PUBLIC REGISTER OF CONSULTATIONS | CONSULTED BY LAMBERT |

  @edge:briefing-3:CASE>ANNULATION
  Scenario Outline: annulling the self-caused page ends the briefing and hands the desk over
    Given the terminal is switched on in "<locale>" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber requests an intervention on PC-4410 naming "BERNARD, LUC" at "PL. 75005-A"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4411
    And the subscriber files a correction against PC-4411 reading "RAPPORTS MINORITAIRES CONCORDANTS"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4412
    Then the footer hint mentions "<caseHint>"
    When the subscriber annuls PC-4412
    Then the status row shows "<cancelled>"
    And the balance is 27 minutes
    When the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "<review>"
    And the screen shows "<change>"
    And the screen shows "<reason>"
    And the screen shows "<handoff>"
    And the footer hint mentions "<hint>"

    Examples: in French
      | locale | caseHint       | cancelled          | review            | change                      | reason                               | handoff              | hint                             |
      | fr     | ANNUL.=1MN     | PAGE ANNULEE -1 MN | POSTE 3/3 - BILAN | PC-4412 EN COURS -> EMPECHE | PAGE ANNULEE. PREVISION SANS SUPPORT. | LE POSTE EST A VOUS. | ENVOI=BULLETIN DU NUMERO SUIVANT |

    Examples: in English
      | locale | caseHint    | cancelled              | review             | change                       | reason                                 | handoff            | hint                             |
      | en     | ANNUL.=1MIN | PAGE CANCELLED -1 MIN  | SHIFT 3/3 - REVIEW | PC-4412 PENDING -> PREVENTED | PAGE CANCELLED. PREDICTION UNSUPPORTED. | THE DESK IS YOURS. | ENVOI=BULLETIN OF THE NEXT ISSUE |

  Scenario: the handed-over desk opens on the live bulletin, without the briefing dossiers
    Given the terminal is switched on in "fr" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber requests an intervention on PC-4410 naming "BERNARD, LUC" at "PL. 75005-A"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4411
    And the subscriber files a correction against PC-4411 reading "RAPPORTS MINORITAIRES CONCORDANTS"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4412
    And the subscriber annuls PC-4412
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    Then the screen shows "N.1"
    And the screen shows "PC-4417"
    And the screen shows "PC-4418"
    And the screen shows "PC-4419"
    And the screen does not show "PC-4410"
    And the screen does not show "PC-4412"
    And the balance is 30 minutes

  # --- what the briefing lends the player, and the way out -----------------

  Scenario Outline: help is free while Vallois is still watching
    Given the terminal is switched on in "<locale>" at the "briefing"
    Then the screen shows "<row>"
    When the subscriber chooses the GUIDE entry
    Then the screen shows "<title>"
    And the balance is 30 minutes

    Examples:
      | locale | row                         | title                |
      | fr     | GUIDE DU SERVICE (GRATUIT)  | GUIDE DU SERVICE     |
      | en     | GUIDE TO THE SERVICE (FREE) | GUIDE TO THE SERVICE |

  Scenario Outline: the briefing can be walked out of at any shift
    Given the terminal is switched on in "<locale>" at the "briefing"
    When the subscriber chooses the SKIP entry
    Then the screen shows "N.1"
    And the screen does not show "<desk>"
    And the screen does not show "VALLOIS"
    And the index menu lists:
      | BULLETIN |
      | LOG      |
      | MAILBOX  |
      | MESSAGE  |
      | CLOSE    |
      | GUIDE    |
      | KIOSQUE  |

    Examples:
      | locale | desk      |
      | fr     | POSTE 1/3 |
      | en     | DESK 1/3  |

  # --- how far the forward key goes inside a shift -------------------------
  #
  # SUITE is the Minitel's "next page", and in a shift there is very little
  # next: the index pages forward to the bulletin, and the bulletin is the
  # end of it, because shifts 1 and 2 have no access log to page on to. The
  # guide is outside the chain altogether. No keycap carries SUITE on any of
  # the three pages, so this is the desk's route; a thumb simply never sees
  # the verb.
  @desktop
  Scenario Outline: SUITE walks the shift forward until the shift runs out of pages
    Given the terminal is switched on in "<locale>" at the "briefing"
    When the subscriber presses "SUITE" on the keyboard
    Then the page header reads "<bulletin>"
    And the screen shows "PC-4410"
    When the subscriber presses "SUITE" on the keyboard
    Then the terminal reports "<noEffect>"
    And the page header reads "<bulletin>"
    When the subscriber presses "SOMMAIRE" on the keyboard
    And the subscriber chooses the GUIDE entry
    Then the page header reads "<guide>"
    When the subscriber presses "SUITE" on the keyboard
    Then the terminal reports "<noEffect>"
    And the page header reads "<guide>"

    Examples: in French
      | locale | bulletin                | guide            | noEffect          |
      | fr     | BULLETIN DES PREVISIONS | GUIDE DU SERVICE | TOUCHE SANS EFFET |

    Examples: in English
      | locale | bulletin            | guide                | noEffect           |
      | en     | PREDICTION BULLETIN | GUIDE TO THE SERVICE | KEY WITHOUT EFFECT |

  # The last shift is the one that unlocks the access log, and the log is
  # where the shift ends: the briefing has no mailbox behind it. Row 24 says
  # so by painting no SUITE keycap at all, and the keyboard says so by
  # beeping — the same withholding read from the thumb's side and the desk's.
  @desktop
  Scenario: the last shift's access log is the end of the line
    Given the terminal is switched on in "fr" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber requests an intervention on PC-4410 naming "BERNARD, LUC" at "PL. 75005-A"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4411
    And the subscriber files a correction against PC-4411 reading "RAPPORTS MINORITAIRES CONCORDANTS"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber chooses the LOG entry
    Then the page header reads "JOURNAL D'ACCES"
    And the "SUITE" key is not offered
    When the subscriber presses "SUITE" on the keyboard
    Then the terminal reports "TOUCHE SANS EFFET"
    And the page header reads "JOURNAL D'ACCES"
    And the screen shows "CONSULTE PAR LAMBERT"

  # --- what the terminal remembers between visits --------------------------
  #
  # Nothing in the address bar is the address a reader actually types, and it
  # is the only one that asks the terminal what it remembers: `?mode=` is the
  # harness's own shortcut into a layer. A first visit has nothing stored and
  # starts where the story starts; a visit after the desk has been handed
  # over skips the whole of it (`precog.onboarding-done`, `src/ui/mode.ts`).

  Scenario: a first visit with nothing in the address bar opens the Home Terminal
    When the terminal is switched on with the query "lang=fr&baud=off&seed=1"
    Then the screen shows "POSTE ABONNE"
    And the screen shows "CREDIT A 0 MN."
    And the screen does not show "VALLOIS"
    And the balance is 0 minutes
    And the address bar has no "mode" parameter

  Scenario: a subscriber who has finished the briefing comes back to the live service
    Given the terminal is switched on in "fr" at the "briefing"
    When the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4410
    And the subscriber requests an intervention on PC-4410 naming "BERNARD, LUC" at "PL. 75005-A"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4411
    And the subscriber files a correction against PC-4411 reading "RAPPORTS MINORITAIRES CONCORDANTS"
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    And the subscriber presses "ENVOI"
    And the subscriber chooses the BULLETIN entry
    And the subscriber opens the dossier PC-4412
    And the subscriber annuls PC-4412
    And the subscriber presses "SOMMAIRE"
    And the subscriber chooses the CLOSE entry
    Then the screen shows "LE POSTE EST A VOUS."
    When the terminal is switched on with the query "lang=fr&baud=off&seed=1"
    Then the screen shows "N.1"
    And the screen shows "BUREAU DE PREVISION DES DELITS"
    And the screen does not show "VALLOIS"
    And the screen does not show "POSTE ABONNE"
    And the balance is 30 minutes
    And the index menu lists:
      | BULLETIN |
      | LOG      |
      | MAILBOX  |
      | MESSAGE  |
      | CLOSE    |
      | GUIDE    |
      | KIOSQUE  |
