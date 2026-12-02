# Every Minitel verb reachable by keyboard and by thumb.
#
# Written on the step vocabulary of e2e/steps/*.steps.ts and the page objects
# in e2e/pages/ (`Keys` addresses row-24 keycaps by `data-keycap` and inline
# pills by `data-keypill`).
#
# The terminal has no on-screen key row: the Minitel canvas fills the viewport,
# so every verb lives in exactly two places — a `tinykeys` binding on `window`
# (src/ui/shortcuts.ts) and a transparent tap target over the keycap painted on
# row 24, plus the inline `[ ENVOI ]` pill beside the dialer
# (src/ui/terminal/KeycapBar.tsx). Both routes must carry the whole verb set:
# that is what closed issues #1, #2 and #3, and what these scenarios pin.

@input
Feature: Every verb reachable by keyboard and by thumb

  As a player who may be at a desk with a keyboard or on a phone with nothing
  but a thumb
  I want every Minitel verb to have both a keyboard shortcut and a tap target
  So that neither kind of player is ever soft-locked on a page they cannot leave

  # --- the keyboard ---------------------------------------------------------

  @desktop
  Scenario Outline: Each Minitel verb answers to its function key
    Given the terminal is switched on in "fr" showing the "<page>"
    When the subscriber presses "<legend>" on the keyboard
    Then the page header reads "<header>"

    Examples:
      | page       | legend     | header                  |
      | bulletin   | SOMMAIRE   | SOMMAIRE                |
      | index      | GUIDE      | GUIDE DU SERVICE        |
      | bulletin   | SUITE      | JOURNAL D'ACCES         |
      | access log | RETOUR     | BULLETIN DES PREVISIONS |
      | dossier    | CORRECTION | CORRECTION DE PAGE      |
      | dossier    | ANNULATION | ANNULATION DE PAGE      |
      | bulletin   | ENVOI      | PC-4417                 |

  @desktop
  Scenario Outline: Each Minitel verb also answers to its named key
    Given the terminal is switched on in "fr" showing the "<page>"
    When the subscriber presses the "<binding>" key
    Then the page header reads "<header>"

    Examples:
      | page       | binding   | header                  |
      | bulletin   | Home      | SOMMAIRE                |
      | index      | g         | GUIDE DU SERVICE        |
      | bulletin   | PageDown  | JOURNAL D'ACCES         |
      | access log | PageUp    | BULLETIN DES PREVISIONS |
      | dossier    | Backspace | CORRECTION DE PAGE      |
      | dossier    | Escape    | ANNULATION DE PAGE      |
      | bulletin   | Enter     | PC-4417                 |

  # A hold is not a press. The operating system turns a key that is still
  # down into a stream of further keydowns, and every one after the first
  # carries `event.repeat`; `src/ui/shortcuts.ts` drops them, which is the
  # difference between a reader who rested a thumb on SUITE reading page 2
  # and one who shot past the end of the dossier without seeing it. Produced
  # with `Input.dispatchKeyEvent { autoRepeat: true }` over CDP, because
  # Playwright's `keyboard.press` can only send a clean single press — see
  # `e2e/pages/rawInput.ts`.
  @desktop
  Scenario: A key held down turns one page, not a handful
    Given the terminal is switched on in "fr" showing the "dossier"
    Then the screen shows "PC-4417 RAPPORT 1/2"
    When the subscriber holds "SUITE" on the keyboard
    Then the screen shows "PC-4417 RAPPORT 2/2"
    And the screen does not show "PC-4417 LECTURE DONNA"

  @desktop
  Scenario Outline: REPETITION redisplays the page it is pressed on
    Given the terminal is switched on in "fr" at the "service"
    When the subscriber presses the "<binding>" key
    Then the terminal reports "PAGE REAFFICHEE"
    And the page header reads "SOMMAIRE"

    Examples:
      | binding |
      | End     |
      | F3      |

  @desktop
  Scenario: The `?` key opens the shortcut page, which lists every binding
    Given the terminal is switched on in "fr" at the "service"
    When the subscriber presses the "?" key
    Then the page header reads "RACCOURCIS CLAVIER"
    And the screen shows "TOUCHES DU MINITEL"
    And the screen shows "HOME/F6"
    And the screen shows "G/F4"
    And the screen shows "PGDN/F8"
    And the screen shows "PGUP/F2"
    And the screen shows "END/F3"
    And the screen shows "BKSP/F7"
    And the screen shows "ESC/F5"
    And the screen shows "ENTER/F1"
    And the screen shows "TERMINAL"
    And the screen shows "LANGUE: FRANCAIS"
    # The page it opened over is gone while it is open, not merely covered:
    # the index menu behind it must not stay tabbable or tappable.
    And the screen does not show "BULLETIN DES PREVISIONS"

  @desktop
  Scenario: The `I` key is the instant-display switch, and the shortcut page says so
    Given the terminal is switched on in "fr" at the "service"
    When the subscriber presses the "?" key
    Then the screen shows "AFFICHAGE INSTANTANE: NON"
    When the subscriber presses the "Escape" key
    And the subscriber presses the "i" key
    And the subscriber presses the "?" key
    Then the screen shows "AFFICHAGE INSTANTANE: OUI"

  @desktop
  Scenario: The instant-display choice is remembered for the next visit
    Given the terminal is switched on in "fr" at the "service"
    When the subscriber presses the "i" key
    And the subscriber reloads the terminal
    And the subscriber presses the "?" key
    Then the screen shows "AFFICHAGE INSTANTANE: OUI"

  @desktop
  Scenario: Escape closes the shortcut page instead of cancelling the page behind it
    Given the terminal is switched on in "fr" at the "service"
    When the subscriber presses the "?" key
    And the subscriber presses the "Escape" key
    Then the page header reads "SOMMAIRE"
    And the screen does not show "RACCOURCIS CLAVIER"
    # The terminal's own pages are not the service's: opening and closing one
    # is not an ANNULATION and costs the line nothing.
    And the balance is 30 minutes

  @desktop
  Scenario: A Minitel key pressed over the shortcut page leaves the page behind it alone
    Given the terminal is switched on in "fr" at the "service"
    When the subscriber presses the "?" key
    Then the page header reads "RACCOURCIS CLAVIER"
    When the subscriber presses "SOMMAIRE" on the keyboard
    And the subscriber presses "SUITE" on the keyboard
    Then the page header reads "RACCOURCIS CLAVIER"
    When the subscriber presses the "?" key
    Then the page header reads "SOMMAIRE"
    And the screen shows "BULLETIN DES PREVISIONS"
    And the balance is 30 minutes

  # A keycap is a real button, so the keyboard already activates the focused
  # one; the bindings on `window` see the same Enter and must let it pass, or
  # the verb fires twice. Twice here would be visible: the first ENVOI
  # answers the summons and the second would page the shift's index straight
  # on to its bulletin.
  @desktop
  Scenario: Enter on a keycap the Tab key reached answers once, not twice
    Given the terminal is switched on in "fr" at the "inbox"
    When the subscriber chooses the MAILBOX entry
    And the subscriber chooses the SWEEPSTAKES entry
    And the subscriber types "MOREAU" into the SWEEPSTAKES_NAME zone
    And the subscriber presses "ENVOI"
    Then the footer hint mentions "3615 PRECOG"
    When the subscriber moves the focus to the "ENVOI" key
    And the subscriber presses the "Enter" key
    Then the page header reads "SOMMAIRE"
    And the screen shows "POSTE 1/3"
    And the screen shows "BIENVENUE, LAUREAT."

  @desktop
  Scenario: A letter typed into a form zone is text, not a shortcut
    Given the terminal is switched on in "fr" showing the "message form"
    When the subscriber types "GILLES" into the "Destinataire" zone
    Then the screen shows "GILLES"
    And the page header reads "DEPOT DE MESSAGE"
    And the document language is "fr"

  @desktop
  Scenario: The keyboard's own Enter key is ENVOI while a zone has the focus
    Given the terminal is switched on in "fr" showing the "kiosque"
    When the subscriber types "3611" into the "Code service" zone
    And the subscriber presses the "Enter" key
    Then the page header reads "3611 ANNUAIRE"

  # The same page, the same zone, the same four characters and the same key —
  # and the opposite answer, because the characters have not been accepted
  # yet. A reader on a Japanese, Chinese, Korean or Vietnamese keyboard spends
  # most of their typing inside an open composition, where Enter means "yes,
  # that word" and nothing else; the terminal reads `event.isComposing` and
  # stands down (`src/ui/shortcuts.ts`), so the candidate is committed and the
  # code is not dialled. Set up with `Input.imeSetComposition` over CDP — see
  # `e2e/pages/rawInput.ts`.
  Scenario: Enter that accepts an input-method candidate is not ENVOI
    Given the terminal is switched on in "fr" showing the "kiosque"
    When the subscriber composes "3611" in the SERVICE_CODE zone
    And the subscriber presses the "Enter" key
    Then the page header reads "3615 KIOSQUE"
    And the screen does not show "3611 ANNUAIRE"

  Scenario Outline: Every form that opens a phone keyboard names the key that sends it
    Given the terminal is switched on in "fr" showing the "<page>"
    Then the screen shows "ENVOI = TOUCHE ENTREE DU CLAVIER"

    Examples:
      | page        |
      | kiosque     |
      | 3611 annu   |
      | 3615 taxi   |
      | 3615 fleurs |
      | 3615 stage  |
      | raffle      |

  # --- issue #1: no page may soft-lock a thumb ------------------------------

  @mobile
  Scenario Outline: Every verb painted on row 24 is a real tap target
    Given the terminal is switched on in "fr" showing the "<page>"
    Then the "<legend>" key is offered

    Examples: pages that used to carry no interactive element at all
      | page              | legend   |
      | cancellation form | ENVOI    |
      | cancellation form | ANNUL.   |
      | access log        | SUITE    |
      | access log        | RETOUR   |
      | access log        | SOMMAIRE |
      | guide             | RETOUR   |
      | guide             | SOMMAIRE |

    Examples: the case screen, whose CORRECTION and ANNULATION gate the briefing
      | page    | legend   |
      | dossier | SUITE    |
      | dossier | RETOUR   |
      | dossier | CORR.    |
      | dossier | ANNUL.   |
      | dossier | SOMMAIRE |

    Examples: the Home Terminal and its mailbox
      | page          | legend   |
      | home terminal | ENVOI    |
      | home terminal | ?        |
      | mailbox       | ENVOI    |
      | mailbox       | SOMMAIRE |
      | mailbox       | ?        |
      | junk mail     | ANNUL.   |
      | junk mail     | RETOUR   |

    Examples: the forms
      | page              | legend |
      | correction form   | ENVOI  |
      | correction form   | ANNUL. |
      | intervention form | ENVOI  |
      | intervention form | ANNUL. |
      | message form      | ENVOI  |
      | message form      | ANNUL. |
      | raffle            | ENVOI  |
      | raffle            | ANNUL. |

  @mobile
  Scenario: The end-of-issue page can be left by thumb
    Given the terminal is switched on in "fr" showing the "end of issue"
    Then the "ENVOI" key is offered
    And the "SOMMAIRE" key is offered

  @mobile
  Scenario: Tapping a keycap does what pressing its key does
    Given the terminal is switched on in "fr" showing the "dossier"
    Then the screen shows "PC-4417 RAPPORT 1/2"
    When the subscriber presses "SUITE"
    Then the screen shows "PC-4417 RAPPORT 2/2"
    When the subscriber presses "RETOUR"
    Then the screen shows "PC-4417 RAPPORT 1/2"
    When the subscriber presses "SOMMAIRE"
    Then the page header reads "SOMMAIRE"

  @mobile
  Scenario: A touch-only reader can leave the access log
    Given the terminal is switched on in "fr" showing the "access log"
    When the subscriber presses "SOMMAIRE"
    Then the page header reads "SOMMAIRE"

  @mobile
  Scenario: A touch-only reader can leave the guide
    Given the terminal is switched on in "fr" showing the "guide"
    When the subscriber presses "RETOUR"
    Then the page header reads "SOMMAIRE"

  @mobile
  Scenario: A touch-only reader can confirm a cancellation
    Given the terminal is switched on in "fr" showing the "cancellation form"
    When the subscriber presses "ENVOI"
    Then the terminal reports "PAGE ANNULEE"

  @mobile
  Scenario: A touch-only reader can give up a cancellation
    Given the terminal is switched on in "fr" showing the "cancellation form"
    When the subscriber presses "ANNUL."
    Then the screen shows "PC-4417 RAPPORT 1/2"

  @mobile
  Scenario: A touch-only reader can leave the mailbox for the Home Terminal
    Given the terminal is switched on in "fr" showing the "mailbox"
    When the subscriber presses "SOMMAIRE"
    Then the screen shows "POSTE ABONNE"

  @mobile
  Scenario: A touch-only reader can bin a junk-mail flyer
    Given the terminal is switched on in "fr" showing the "junk mail"
    When the subscriber presses "ANNUL."
    Then the terminal reports "PUB EFFACEE"

  @mobile
  Scenario: The [ENVOI] pill beside the dialer dials what was typed
    Given the terminal is switched on in "fr" showing the "kiosque"
    When the subscriber types "3615 FLEURS" into the "Code service" zone
    And the subscriber presses the "ENVOI" pill
    Then the page header reads "3615 TELEFLEURS"

  @mobile
  Scenario: A touch-only reader can play an issue of the Bureau from end to end
    Given the terminal is switched on in "fr" at the "service"
    When the subscriber chooses "BULLETIN DES PREVISIONS"
    And the subscriber chooses "PC-4417"
    Then the screen shows "RAPPORT MAJORITAIRE"
    When the subscriber presses "CORR."
    Then the page header reads "CORRECTION DE PAGE"
    When the subscriber types "LE LIEU EST FAUX" into the "Motif de la correction" zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "CORRECTION DEPOSEE  -6 MN"
    When the subscriber presses "SOMMAIRE"
    And the subscriber chooses "CLORE L'EDITION"
    Then the page header reads "FIN D'EDITION N.1"
    When the subscriber presses "ENVOI"
    Then the page header reads "BULLETIN DES PREVISIONS"

  @mobile
  Scenario: A touch-only reader can get from the junk-mail inbox to the Bureau
    Given the terminal is switched on in "fr" at the "home terminal"
    When the subscriber chooses "BOITE AUX LETTRES"
    And the subscriber chooses "TIRAGE 3615"
    And the subscriber types "DURAND" into the "Votre nom" zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "1ER PRIX GAGNE"
    When the subscriber presses "ENVOI"
    Then the screen shows "POSTE 1/3"

  # --- issue #2: the Home Terminal dialer -----------------------------------

  @mobile
  Scenario: The Home Terminal dialer stays above the soft keyboard's ceiling
    Given the terminal is switched on in "fr" at the "home terminal"
    Then the "Code service" zone is drawn on row 8
    And the "Code service" zone is at or above the form field ceiling

  @mobile
  Scenario: The Home Terminal dialer has a thumb-sized tap target
    Given the terminal is switched on in "fr" at the "home terminal"
    Then the "Code service" zone has a tap target of at least 44 pixels

  @mobile
  Scenario: The Home Terminal dialer's tap box does not steal taps from the menu below
    Given the terminal is switched on in "fr" at the "home terminal"
    When the subscriber chooses "BOITE AUX LETTRES"
    Then the page header reads "BOITE AUX LETTRES"

  @mobile
  Scenario: Tapping the Home Terminal dialer gives the zone the focus
    Given the terminal is switched on in "fr" at the "home terminal"
    When the subscriber taps the "Code service" zone
    Then the "Code service" zone holds the focus

  @mobile
  Scenario: The Home Terminal says how to send what was dialed, and the pill is real
    Given the terminal is switched on in "fr" at the "home terminal"
    Then the screen shows "CODE 3615 / 3611:"
    And the "ENVOI" pill is offered

  @mobile
  Scenario: The Kiosque dialer keeps the same ceiling and the same tap budget
    Given the terminal is switched on in "fr" showing the "kiosque"
    Then the "Code service" zone is drawn on row 4
    And the "Code service" zone is at or above the form field ceiling
    And the "Code service" zone has a tap target of at least 44 pixels

  # --- D3: two zones on one form, each a thumb's own target -----------------
  #
  # A zone is drawn one grid row high — about 10.7 px on a 375 px phone — so
  # its tap box has to grow out of its row to reach 44 px. It grows *away from
  # its neighbour* (`TOUCH`, src/ui/pages/shared.ts), which is what keeps two
  # boxes four rows tall disjoint on rows two apart, and keeps every zone
  # drawn where it was drawn before.

  @mobile
  Scenario: The intervention form's two zones are each thumb-sized, on their own rows
    Given the terminal is switched on in "fr" showing the "intervention form"
    Then the "Nom du sujet" zone is drawn on row 4
    And the "Nom du sujet" zone has a tap target of at least 44 pixels
    And the "Nom du sujet" zone is at or above the form field ceiling
    And the "Code de lieu" zone is drawn on row 6
    And the "Code de lieu" zone has a tap target of at least 44 pixels
    And the "Code de lieu" zone is at or above the form field ceiling

  @mobile
  Scenario Outline: Neither zone of the intervention form steals the other's tap
    Given the terminal is switched on in "fr" showing the "intervention form"
    When the subscriber taps the "<zone>" zone
    Then the "<zone>" zone holds the focus

    Examples:
      | zone         |
      | Nom du sujet |
      | Code de lieu |

  @mobile
  Scenario: A zone alone on its form gets the same thumb-sized box
    Given the terminal is switched on in "fr" showing the "correction form"
    Then the "Motif de la correction" zone is drawn on row 4
    And the "Motif de la correction" zone has a tap target of at least 44 pixels
    And the "Motif de la correction" zone is at or above the form field ceiling

  # One of the two measurements `harness/probe.mjs` took that no scenario
  # did: the whole terminal has to fit the phone without scrolling, since a
  # reader who scrolls to row 24 cannot see the screen while they do.

  @mobile
  Scenario Outline: The terminal fits the phone, on every page, without scrolling
    Given the terminal is switched on in "fr" showing the "<page>"
    Then the terminal does not scroll
    And the screen fits the 40 by 25 grid

    Examples: the pages a reader passes through
      | page              |
      | home terminal     |
      | mailbox           |
      | junk mail         |
      | raffle            |
      | index             |
      | bulletin          |
      | dossier           |
      | access log        |
      | guide             |
      | end of issue      |

    Examples: the forms, where a soft keyboard is open
      | page              |
      | correction form   |
      | cancellation form |
      | intervention form |
      | message form      |

    Examples: userspace
      | page        |
      | kiosque     |
      | 3611 annu   |
      | 3615 fleurs |

  # --- the other probe measurement: is a row-24 keycap really 44 px ---------
  #
  # It was not, for as long as `.app-keycap-btn` was `height: 100%` of a
  # single grid row: about 12 px on a Pixel 7, a quarter of what a thumb
  # needs, on the only control a touch-only reader has. It is now, and the
  # box grows *down* out of the grid — into the bezel under row 24 and the
  # black below it — because row 24 is the last row and everything above it
  # may be carrying a menu. See src/ui/terminal/keycap-bar.css.
  #
  # Over the same pages as the fit outline above, for the same reason: the
  # verb set is per page, and a budget that holds on one page says nothing
  # about the dossier, which prints five verbs across the same forty columns.

  @mobile
  Scenario Outline: Every verb on row 24 is a thumb-sized tap target
    Given the terminal is switched on in "fr" showing the "<page>"
    Then every verb on row 24 has a tap target of at least 44 pixels

    Examples: the pages a reader passes through
      | page              |
      | home terminal     |
      | mailbox           |
      | junk mail         |
      | raffle            |
      | index             |
      | bulletin          |
      | dossier           |
      | access log        |
      | guide             |
      | end of issue      |

    Examples: the forms, where a soft keyboard is open
      | page              |
      | correction form   |
      | cancellation form |
      | intervention form |
      | message form      |

    Examples: userspace
      | page        |
      | kiosque     |
      | 3611 annu   |
      | 3615 fleurs |

  # The box hangs below row 24, so nothing on the page is under it. This is
  # the page that would prove otherwise if it did: the dossier prints five
  # keycaps on row 24 and keeps its own menu on row 21, the lowest menu row
  # the service draws on.

  @mobile
  Scenario: The row-24 keycaps take no tap from the menu at the foot of the page
    Given the terminal is switched on in "fr" showing the "dossier"
    Then every verb on row 24 has a tap target of at least 44 pixels
    When the subscriber chooses "DEMANDER UNE INTERVENTION"
    Then the page header reads "DEMANDE D'INTERVENTION"

  # An inline pill is a verb too, and it is drawn the same single row high.
  # It has rows to grow into, so it grows the way a zone does: away from the
  # dialer it shares a row with, and short of the menu underneath.

  @mobile
  Scenario Outline: The dialer's ENVOI pill is a thumb-sized tap target
    Given the terminal is switched on in "fr" showing the "<page>"
    Then every key pill has a tap target of at least 44 pixels
    And the "ENVOI" pill is offered

    Examples:
      | page          |
      | home terminal |
      | kiosque       |

  # --- issue #3: the post-raffle summons ------------------------------------

  Scenario: Before the raffle, row 24 offers a plain ENVOI and a blank ENVOI opens the mailbox
    Given the terminal is switched on in "fr" at the "home terminal"
    Then the screen shows "ENVOI  OUVRIR"
    And the screen does not show "ENVOI  3615 PRECOG"
    When the subscriber presses "ENVOI"
    Then the page header reads "BOITE AUX LETTRES"

  Scenario: After the raffle, the Home Terminal promotes the summons to the top of the menu
    Given the terminal is switched on in "fr" showing the "raffle"
    When the subscriber types "DURAND" into the "Votre nom" zone
    And the subscriber presses "ENVOI"
    Then the terminal reports "1ER PRIX GAGNE"
    And the page header reads "SOMMAIRE"
    And the screen shows "3615 PRECOG - CONVOCATION"
    And the screen shows "SOMMAIRE ACCUEIL"
    And the status row shows "5 MN"

  Scenario: After the raffle, row 24 points ENVOI at 3615 PRECOG, not at the mailbox
    Given the terminal is switched on in "fr" showing the "raffle"
    When the subscriber types "DURAND" into the "Votre nom" zone
    And the subscriber presses "ENVOI"
    Then the screen shows "ENVOI  3615 PRECOG"
    And the screen does not show "ENVOI  OUVRIR"
    And the screen does not show "ENVOI=BOITE AUX LETTRES"

  Scenario: After the raffle, a blank ENVOI answers the summons instead of reopening the mailbox
    Given the terminal is switched on in "fr" showing the "raffle"
    When the subscriber types "DURAND" into the "Votre nom" zone
    And the subscriber presses "ENVOI"
    And the subscriber presses "ENVOI"
    Then the screen shows "POSTE 1/3"
    And the status row shows "3615 PRECOG"
    And the screen does not show "BOITE AUX LETTRES"

  Scenario: A code in the dialer still outranks the summons on ENVOI
    Given the terminal is switched on in "fr" showing the "raffle"
    When the subscriber types "DURAND" into the "Votre nom" zone
    And the subscriber presses "ENVOI"
    And the subscriber dials "3611"
    Then the page header reads "3611 ANNUAIRE"

  Scenario: The summons menu entry reaches the Bureau as a blank ENVOI does
    Given the terminal is switched on in "fr" showing the "raffle"
    When the subscriber types "DURAND" into the "Votre nom" zone
    And the subscriber presses "ENVOI"
    And the subscriber chooses "3615 PRECOG"
    Then the screen shows "POSTE 1/3"

  Scenario Outline: The summons entry and its row-24 label are translated, not hard-coded
    Given the terminal is switched on in "<catalogue>" showing the "raffle"
    When the subscriber types "DURAND" into the "<zone>" zone
    And the subscriber presses "ENVOI"
    Then the screen shows "<entry>"
    And the screen shows "ENVOI  3615 PRECOG"

    Examples:
      | catalogue | zone      | entry                     |
      | fr        | Votre nom | 3615 PRECOG - CONVOCATION |
      | en        | Your name | 3615 PRECOG - SUMMONS     |
