# 3615 PRECOG — Layer 0 (INBOX_CHECK), the Home Terminal before the service exists.
#
# Everything asserted here is on-screen text as the terminal prints it: folded to
# unaccented upper-case ASCII (src/ui/format.ts `fold`), with every run of
# whitespace — including the line breaks the 40x25 grid wraps at — collapsed to a
# single space before comparison. Both catalogs are covered: fr is the base
# (src/i18n/fr.json), en the translation (src/i18n/en.json).
#
# Seeded state for every scenario in this file (src/game/store.ts):
#   mode INBOX_CHECK, line credit 0 mn, subscriber DURAND, no dossiers,
#   two junk flyers (JUNK-1, JUNK-2) and one unredeemed raffle coupon.

@layer0
Feature: The Home Terminal on a 0-minute line

  As a Minitel subscriber who has never dialled 3615 PRECOG
  I want a terminal that shows me my junk mail and refuses every paid call
  So that redeeming the 5 MN GRATUITES coupon is the only way the service opens

  Scenario Outline: the terminal opens on generic civic OS chrome, not on the Bureau
    Given the terminal is switched on in "<locale>" at the "inbox"
    Then the screen shows "<home>"
    And the screen shows "<carrier>"
    And the screen shows "<balance>"
    And the screen shows "<notice>"
    And the screen does not show "<bureau>"
    And the screen does not show "VALLOIS"
    And the balance is 0 minutes
    And the index menu lists:
      | MAILBOX |
      | GUIDE   |
      | SKIP    |

    Examples: in French
      | locale | home         | carrier       | balance     | notice         | bureau                         |
      | fr     | POSTE ABONNE | RESEAU PUBLIC | SOLDE: 0 MN | CREDIT A 0 MN. | BUREAU DE PREVISION DES DELITS |

    Examples: in English
      | locale | home          | carrier        | balance        | notice         | bureau                       |
      | en     | HOME TERMINAL | PUBLIC NETWORK | BALANCE: 0 MIN | LINE AT 0 MIN. | BUREAU OF OFFENCE PREDICTION |

  Scenario Outline: the free guide is offered as free while the line is empty
    Given the terminal is switched on in "<locale>" at the "inbox"
    Then the screen shows "<guideRow>"
    When the subscriber chooses the GUIDE entry
    Then the screen shows "<guideTitle>"
    And the balance is 0 minutes

    Examples:
      | locale | guideRow                    | guideTitle           |
      | fr     | GUIDE DU SERVICE (GRATUIT)  | GUIDE DU SERVICE     |
      | en     | GUIDE TO THE SERVICE (FREE) | GUIDE TO THE SERVICE |

  # --- the mailbox ---------------------------------------------------------

  @region:layer0-inbox-check:spoke:inbox @edge:layer0-inbox-check:SOMMAIRE>MAILBOX
  Scenario Outline: the mailbox holds personal mail and the coupon, and no Bureau page
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    Then the screen shows "<title>"
    And the screen shows "<count>"
    And the screen shows "<junk1>"
    And the screen shows "<junk2>"
    And the screen shows "<coupon>"
    And the screen does not show "PRECOG"
    And the footer hint mentions "<open>"

    Examples: in French
      | locale | title             | count              | junk1                            | junk2                     | coupon                       | open   |
      | fr     | BOITE AUX LETTRES | MESSAGES RECUS: 3  | [PUB] ASSURANCE SERENITE CIVIQUE | [PUB] 3615 FLEURS - 30 MN | [5 MN GRATUITES] TIRAGE 3615 | OUVRIR |

    Examples: in English
      | locale | title   | count                 | junk1                          | junk2                     | coupon                   | open |
      | en     | MAILBOX | MESSAGES RECEIVED: 3  | [AD] CIVIC PEACE-OF-MIND COVER | [AD] 3615 FLEURS - 30-MIN | [5 FREE MIN] 3615 RAFFLE | OPEN |

  @edge:layer0-inbox-check:MAILBOX>INBOX_ITEM @edge:layer0-inbox-check:INBOX_ITEM>INBOX_ITEM
  Scenario Outline: a two-page flyer pages forward with SUITE and back with RETOUR
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the JUNK-1 entry
    Then the screen shows "<header>"
    And the screen shows "<sender>"
    And the screen shows "1/2"
    And the screen shows "<page1>"
    When the subscriber presses "SUITE"
    Then the screen shows "2/2"
    And the screen shows "<page2>"
    When the subscriber presses "RETOUR"
    Then the screen shows "1/2"

    Examples: in French
      | locale | header               | sender          | page1                              | page2                  |
      | fr     | MESSAGE PUBLICITAIRE | 3615 ASSUR-PREV | VOUS N'AVEZ RIEN FAIT. PAS ENCORE. | ASSUR-PREV S.A.        |

    Examples: in English
      | locale | header           | sender            | page1                             | page2             |
      | en     | PROMOTIONAL MAIL | 3615 CIVIC-SHIELD | YOU HAVE DONE NOTHING WRONG. YET. | CIVIC-SHIELD LTD. |

  @edge:layer0-inbox-check:INBOX_ITEM>MAILBOX
  Scenario Outline: clearing a flyer with ANNULATION returns to the mailbox and drops it
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the JUNK-2 entry
    And the subscriber presses "ANNULATION"
    Then the status row shows "<cleared>"
    And the screen shows "<title>"
    And the screen shows "<count>"
    And the screen does not show "<junk2>"

    Examples:
      | locale | cleared      | title             | count                | junk2                     |
      | fr     | PUB EFFACEE  | BOITE AUX LETTRES | MESSAGES RECUS: 2    | [PUB] 3615 FLEURS - 30 MN |
      | en     | JUNK CLEARED | MAILBOX           | MESSAGES RECEIVED: 2 | [AD] 3615 FLEURS - 30-MIN |

  # --- the 5 MN GRATUITES raffle -------------------------------------------

  @edge:layer0-inbox-check:MAILBOX>SWEEPSTAKES
  Scenario Outline: the coupon states the prize and what accepting it costs
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    Then the screen shows "<title>"
    And the screen shows "<label>"
    And the screen shows "<pitch>"
    And the screen shows "<binding>"
    And the footer hint mentions "<confirm>"

    Examples: in French
      | locale | title             | label      | pitch          | binding          | confirm            |
      | fr     | GRAND TIRAGE 3615 | VOTRE NOM: | 5 MN GRATUITES | LOT OBLIGATOIRE. | ENVOI=CONFIRMER    |

    Examples: in English
      | locale | title            | label      | pitch       | binding                     | confirm        |
      | en     | 3615 SWEEPSTAKES | YOUR NAME: | 5 FREE MIN  | PRIZE ACCEPTANCE IS BINDING. | ENVOI=CONFIRM |

  Scenario Outline: redeeming the coupon credits five minutes and renames the subscriber
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    And the subscriber types "MOREAU" into the SWEEPSTAKES_NAME zone
    And the subscriber presses "ENVOI"
    Then the status row shows "<won>"
    And the balance is 5 minutes
    And the screen shows "<subscriber>"
    And the screen shows "<home>"

    Examples:
      | locale | won                    | subscriber         | home          |
      | fr     | 1ER PRIX GAGNE ! +5 MN | ABONNE: MOREAU     | POSTE ABONNE  |
      | en     | 1ST PRIZE WON! +5 MIN  | SUBSCRIBER: MOREAU | HOME TERMINAL |

  Scenario Outline: an unnamed coupon is refused and credits nothing
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    And the subscriber presses "ENVOI"
    Then the status row shows "<refusal>"
    And the balance is 0 minutes

    Examples:
      | locale | refusal            |
      | fr     | SAISIE INCOMPLETE  |
      | en     | INCOMPLETE ENTRY   |

  @mobile
  Scenario: the coupon can be sent from inside the zone, as the page promises
    Given the terminal is switched on in "fr" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    Then the screen shows "ENVOI = TOUCHE ENTREE DU CLAVIER"
    When the subscriber sends "MOREAU" from the SWEEPSTAKES_NAME zone
    Then the status row shows "1ER PRIX GAGNE ! +5 MN"
    And the balance is 5 minutes

  Scenario: the coupon leaves the mailbox once it has been redeemed
    Given the terminal is switched on in "fr" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    And the subscriber types "MOREAU" into the SWEEPSTAKES_NAME zone
    And the subscriber presses "ENVOI"
    And the subscriber chooses the MAILBOX entry
    Then the screen shows "MESSAGES RECUS: 2"
    And the screen does not show "[5 MN GRATUITES] TIRAGE 3615"

  # --- the dialer, before and after the coupon ------------------------------

  Scenario Outline: a 0-minute line can dial nothing, not even the Bureau
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber dials "<code>"
    Then the status row shows "<refusal>"
    And the screen shows "<home>"
    And the balance is 0 minutes

    Examples: in French
      | locale | code        | refusal              | home         |
      | fr     | 3615 PRECOG | UNITES INSUFFISANTES | POSTE ABONNE |
      | fr     | 3611 ANNU   | UNITES INSUFFISANTES | POSTE ABONNE |
      | fr     | 3615 FLEURS | UNITES INSUFFISANTES | POSTE ABONNE |

    Examples: in English
      | locale | code        | refusal          | home          |
      | en     | 3615 PRECOG | NOT ENOUGH UNITS | HOME TERMINAL |
      | en     | 3611 ANNU   | NOT ENOUGH UNITS | HOME TERMINAL |

  Scenario Outline: a code the network does not know is refused by reference
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    And the subscriber types "MOREAU" into the SWEEPSTAKES_NAME zone
    And the subscriber presses "ENVOI"
    And the subscriber dials "3615 INCONNU"
    Then the status row shows "<refusal>"
    And the balance is 5 minutes

    Examples:
      | locale | refusal            |
      | fr     | REFERENCE INCONNUE |
      | en     | UNKNOWN REFERENCE  |

  Scenario: the credited line can dial a userspace service
    Given the terminal is switched on in "fr" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    And the subscriber types "MOREAU" into the SWEEPSTAKES_NAME zone
    And the subscriber presses "ENVOI"
    And the subscriber dials "3615 FLEURS"
    Then the screen shows "3615 TELEFLEURS"

  # --- the summons ----------------------------------------------------------

  Scenario Outline: redeeming the prize posts a mandatory summons at the top of the index
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    And the subscriber types "MOREAU" into the SWEEPSTAKES_NAME zone
    And the subscriber presses "ENVOI"
    Then the index menu lists:
      | CONNECT |
      | MAILBOX |
      | GUIDE   |
      | SKIP    |
    And the screen shows "<summons>"
    And the screen shows "<notice>"
    And the screen shows "3615 PRECOG"

    Examples:
      | locale | summons                   | notice         |
      | fr     | 3615 PRECOG - CONVOCATION | 1ER PRIX GAGNE |
      | en     | 3615 PRECOG - SUMMONS     | 1ST PRIZE WON  |

  @edge:layer0-inbox-check:SOMMAIRE>MODE:BRIEFING:1
  Scenario Outline: the summons row opens the line to the Bureau
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    And the subscriber types "MOREAU" into the SWEEPSTAKES_NAME zone
    And the subscriber presses "ENVOI"
    And the subscriber chooses the CONNECT entry
    Then the screen shows "<desk>"
    And the screen shows "<bureau>"
    And the screen shows "<subscriber>"
    And the screen shows "VALLOIS"

    Examples: in French
      | locale | desk      | bureau                         | subscriber     |
      | fr     | POSTE 1/3 | BUREAU DE PREVISION DES DELITS | ABONNE: MOREAU |

    Examples: in English
      | locale | desk     | bureau                       | subscriber         |
      | en     | DESK 1/3 | BUREAU OF OFFENCE PREDICTION | SUBSCRIBER: MOREAU |

  Scenario: dialling 3615 PRECOG by hand answers the summons too
    Given the terminal is switched on in "fr" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    And the subscriber types "MOREAU" into the SWEEPSTAKES_NAME zone
    And the subscriber presses "ENVOI"
    And the subscriber dials "3615 PRECOG"
    Then the screen shows "POSTE 1/3"
    And the screen shows "VALLOIS"

  # Issue #3 (closed on GitHub, NOT yet fixed in src/): after the raffle the
  # index promotes the summons, but `navigate()` still sends a blank ENVOI to
  # MAILBOX and row 24 still prints `footer.hint.indexInbox`. These two
  # scenarios state the issue's acceptance criteria and are expected to fail
  # until src/game/navigation.ts and src/ui/pages/terminal.ts are fixed.
  @issue-3
  Scenario Outline: before the raffle, a blank ENVOI still opens the mailbox
    Given the terminal is switched on in "<locale>" at the "inbox"
    Then the footer hint mentions "<openHint>"
    When the subscriber presses "ENVOI"
    Then the screen shows "<mailbox>"

    Examples:
      | locale | openHint     | mailbox           |
      | fr     | ENVOI OUVRIR | BOITE AUX LETTRES |
      | en     | ENVOI OPEN   | MAILBOX           |

  @issue-3
  Scenario Outline: after the raffle, a blank ENVOI answers the summons and the footer says so
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    And the subscriber types "MOREAU" into the SWEEPSTAKES_NAME zone
    And the subscriber presses "ENVOI"
    Then the footer hint mentions "3615 PRECOG"
    And the footer hint does not mention "<openHint>"
    When the subscriber presses "ENVOI"
    Then the screen shows "<desk>"
    And the screen does not show "<mailbox>"

    Examples:
      | locale | openHint     | desk      | mailbox           |
      | fr     | ENVOI OUVRIR | POSTE 1/3 | BOITE AUX LETTRES |
      | en     | ENVOI OPEN   | DESK 1/3  | MAILBOX           |

  # --- the way out that skips everything ------------------------------------

  @edge:layer0-inbox-check:SOMMAIRE>MODE:LIVE
  Scenario Outline: a subscriber in a hurry can go straight to the live service
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the SKIP entry
    Then the screen shows "N.1"
    And the screen shows "<bureau>"
    And the balance is 30 minutes
    And the index menu lists:
      | BULLETIN |
      | LOG      |
      | MAILBOX  |
      | MESSAGE  |
      | CLOSE    |
      | GUIDE    |
      | KIOSQUE  |

    Examples:
      | locale | bureau                         |
      | fr     | BUREAU DE PREVISION DES DELITS |
      | en     | BUREAU OF OFFENCE PREDICTION   |

  # --- tidying the inbox from the menu the flyer prints ---------------------
  #
  # Every verb a flyer offers is on the page as a numbered entry as well as on
  # a keycap, because a thumb has no SUITE key while a flyer is open. This is
  # that route, end to end: page the two-page flyer both ways, leave it, bin
  # both flyers, then redeem the coupon — which empties the inbox and leaves
  # the mailbox with nothing but the row that says so.

  @edge:layer0-inbox-check:INBOX_ITEM>INBOX_ITEM @edge:layer0-inbox-check:INBOX_ITEM>MAILBOX
  Scenario Outline: the subscriber empties the inbox from the flyers' own menus
    Given the terminal is switched on in "<locale>" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the JUNK-1 entry
    Then the screen shows "1/2"
    When the subscriber chooses the NEXT entry
    Then the screen shows "2/2"
    And the screen shows "<page2>"
    When the subscriber chooses the PREV entry
    Then the screen shows "1/2"
    And the screen shows "<page1>"
    When the subscriber chooses the BACK entry
    Then the screen shows "<mailbox>"
    And the screen shows "<three>"
    When the subscriber chooses the JUNK-1 entry
    And the subscriber chooses the DELETE entry
    Then the status row shows "<cleared>"
    And the screen shows "<two>"
    # The flyer that was second is first now, and has a single page: its menu
    # offers neither NEXT nor PREV, only the bin and the way back.
    When the subscriber chooses the JUNK-1 entry
    And the subscriber chooses the DELETE entry
    Then the screen shows "<one>"
    And the screen shows "<coupon>"
    When the subscriber chooses the SWEEPSTAKES entry
    And the subscriber types "MOREAU" into the SWEEPSTAKES_NAME zone
    And the subscriber presses "ENVOI"
    Then the balance is 5 minutes
    When the subscriber chooses the MAILBOX entry
    Then the screen shows "<none>"
    And the screen shows "<empty>"

    Examples: in French
      | locale | page1                              | page2           | mailbox           | three             | cleared     | two               | one               | coupon                       | none              | empty                 |
      | fr     | VOUS N'AVEZ RIEN FAIT. PAS ENCORE. | ASSUR-PREV S.A. | BOITE AUX LETTRES | MESSAGES RECUS: 3 | PUB EFFACEE | MESSAGES RECUS: 2 | MESSAGES RECUS: 1 | [5 MN GRATUITES] TIRAGE 3615 | MESSAGES RECUS: 0 | AUCUN MESSAGE DEPOSE. |

    Examples: in English
      | locale | page1                             | page2             | mailbox | three                | cleared      | two                  | one                  | coupon                   | none                 | empty             |
      | en     | YOU HAVE DONE NOTHING WRONG. YET. | CIVIC-SHIELD LTD. | MAILBOX | MESSAGES RECEIVED: 3 | JUNK CLEARED | MESSAGES RECEIVED: 2 | MESSAGES RECEIVED: 1 | [5 FREE MIN] 3615 RAFFLE | MESSAGES RECEIVED: 0 | NO MESSAGE FILED. |

  # --- a line with minutes on it, before the coupon is ever opened ----------
  #
  # The 0-minute line is what makes the raffle the only way in. A line that
  # still has units on it does not need the coupon at all: 3615 PRECOG can be
  # dialled straight from the Home Terminal, no summons posted and no prize
  # accepted. Sent with the dialer's own [ENVOI] pill, which is the one a
  # thumb reaches for — row 24's keycap is the route the scenarios above take.

  Scenario Outline: a credited line reaches the Bureau without accepting the prize
    Given the line starts with 10 minutes
    And the terminal is switched on in "<locale>" at the "inbox"
    Then the balance is 10 minutes
    And the screen does not show "<summons>"
    When the subscriber types "3615 PRECOG" into the SERVICE_CODE zone
    And the subscriber presses the "ENVOI" pill
    Then the screen shows "<desk>"
    And the screen shows "VALLOIS"
    And the screen shows "<subscriber>"
    And the balance is 30 minutes

    Examples: in French
      | locale | summons                   | desk      | subscriber     |
      | fr     | 3615 PRECOG - CONVOCATION | POSTE 1/3 | ABONNE: DURAND |

    Examples: in English
      | locale | summons               | desk     | subscriber         |
      | en     | 3615 PRECOG - SUMMONS | DESK 1/3 | SUBSCRIBER: DURAND |

  # The Home Terminal's index has one page in front of it and no bulletin, so
  # the forward key goes to the mailbox. No keycap carries SUITE here, so this
  # is the desk's route only; the thumb's route to the same page is the
  # MAILBOX entry the scenarios above take.
  @desktop
  Scenario: SUITE from the Home Terminal index opens the only page it has
    Given the terminal is switched on in "fr" at the "inbox"
    When the subscriber presses "SUITE" on the keyboard
    Then the page header reads "BOITE AUX LETTRES"
    And the screen shows "MESSAGES RECUS: 3"
