# Every page fits the 40 by 25 grid, in both languages.
#
# Written on the step vocabulary of e2e/steps/*.steps.ts. These scenarios read
# the CRT's own DOM text — the kit's plain-text mirror, one `<p>` per row
# inside `.app__screen > .vtx-sr-only` (see e2e/README.md) — and never a pixel
# or a screenshot. The grid is the contract: 25 rows, at most 40 columns each,
# and nothing on them but characters a Minitel 1B teleprinter can draw
# (src/ui/format.ts `fold`).
#
# Tagged @desktop throughout: the grid is DOM text and is viewport-independent,
# so running the same 44 examples again on the phone project would buy nothing.
# Touch geometry is pinned in input.feature instead.

@screen-fit @desktop
Feature: Every page fits the 40 by 25 grid, in both languages

  As a reader of a Minitel 1B
  I want every page the service can put in front of me to fit forty columns by
  twenty-five rows of unaccented upper-case ASCII
  So that no translation, no balance and no subscriber name can push a row off
  the screen or leave a character the teleprinter cannot draw

  Scenario Outline: Every reachable page fits the grid
    Given the terminal is switched on in "<catalogue>" showing the "<page>"
    Then the screen fits the 40 by 25 grid
    And every row is unaccented upper-case ASCII

    Examples: in French — Layer 0, the Home Terminal
      | catalogue | page          |
      | fr        | home terminal |
      | fr        | mailbox       |
      | fr        | junk mail     |
      | fr        | raffle        |
      | fr        | guide         |
      | fr        | shortcuts     |

    Examples: in French — the Bureau
      | catalogue | page              |
      | fr        | index             |
      | fr        | bulletin          |
      | fr        | dossier           |
      | fr        | access log        |
      | fr        | message form      |
      | fr        | correction form   |
      | fr        | cancellation form |
      | fr        | intervention form |

    Examples: in French — the Kiosque and its services
      | catalogue | page        |
      | fr        | kiosque     |
      | fr        | 3611 annu   |
      | fr        | 3615 taxi   |
      | fr        | 3615 fleurs |
      | fr        | 3615 stage  |

    Examples: in French — the briefing and the end of an issue
      | catalogue | page         |
      | fr        | end of issue |

    Examples: in English — Layer 0, the Home Terminal
      | catalogue | page          |
      | en        | home terminal |
      | en        | mailbox       |
      | en        | junk mail     |
      | en        | raffle        |
      | en        | guide         |
      | en        | shortcuts     |

    Examples: in English — the Bureau
      | catalogue | page              |
      | en        | index             |
      | en        | bulletin          |
      | en        | dossier           |
      | en        | access log        |
      | en        | message form      |
      | en        | correction form   |
      | en        | cancellation form |
      | en        | intervention form |

    Examples: in English — the Kiosque and its services
      | catalogue | page        |
      | en        | kiosque     |
      | en        | 3611 annu   |
      | en        | 3615 taxi   |
      | en        | 3615 fleurs |
      | en        | 3615 stage  |

    Examples: in English — the briefing and the end of an issue
      | catalogue | page         |
      | en        | end of issue |

  # --- pages whose content decides what they have to hold -------------------

  Scenario Outline: A dossier fits the grid on every SUITE-reachable screen
    Given the terminal is switched on in "<catalogue>" showing the "dossier"
    When the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    And the subscriber presses "SUITE"
    Then the screen fits the 40 by 25 grid
    And every row is unaccented upper-case ASCII

    Examples:
      | catalogue |
      | fr        |
      | en        |

  Scenario Outline: The directory fits the grid once it is printing subscriber records
    Given the terminal is switched on in "<catalogue>" showing the "3611 annu"
    When the subscriber types "PL. 750" into the "<zone>" zone
    And the subscriber presses "ENVOI"
    Then the screen fits the 40 by 25 grid
    And every row is unaccented upper-case ASCII
    And the screen shows "MARCHAND, CLAUDE"

    Examples:
      | catalogue | zone               |
      | fr        | Recherche annuaire |
      | en        | Directory query    |

  Scenario Outline: The directory fits the grid when it has found nothing
    Given the terminal is switched on in "<catalogue>" showing the "3611 annu"
    When the subscriber types "MINERVE" into the "<zone>" zone
    And the subscriber presses "ENVOI"
    Then the screen fits the 40 by 25 grid
    And every row is unaccented upper-case ASCII

    Examples:
      | catalogue | zone               |
      | fr        | Recherche annuaire |
      | en        | Directory query    |

  Scenario Outline: A mailbox holding a long message fits the grid
    Given the terminal is switched on in "<catalogue>" showing the "message form"
    When the subscriber types "VALLOIS" into the "<to>" zone
    And the subscriber types "LE RAPPORT PC-4417 EST FAUX, LE LIEU NE TIENT PAS" into the "<body>" zone
    And the subscriber presses "ENVOI"
    And the subscriber chooses "<mailbox>"
    Then the screen fits the 40 by 25 grid
    And every row is unaccented upper-case ASCII

    Examples:
      | catalogue | to           | body             | mailbox           |
      | fr        | Destinataire | Texte du message | BOITE AUX LETTRES |
      | en        | Recipient    | Message text     | MAILBOX           |

  Scenario Outline: A refusal on the service row still leaves the page fitting the grid
    Given the terminal is switched on in "<catalogue>" showing the "kiosque"
    When the subscriber dials "3615 MINERVE"
    Then the screen fits the 40 by 25 grid
    And every row is unaccented upper-case ASCII
    And the terminal reports "<refusal>"

    Examples:
      | catalogue | refusal            |
      | fr        | REFERENCE INCONNUE |
      | en        | UNKNOWN REFERENCE  |

  # --- the row that is easiest to overrun -----------------------------------

  Scenario Outline: The service row keeps the balance beside its longest message
    Given the terminal is switched on in "<catalogue>" showing the "correction form"
    When the subscriber types "LE LIEU EST FAUX" into the "<zone>" zone
    And the subscriber presses "ENVOI"
    Then the screen fits the 40 by 25 grid
    And the terminal reports "<message>"
    And the status row shows "<balance>"

    Examples:
      | catalogue | zone                     | message                   | balance |
      | fr        | Motif de la correction   | CORRECTION DEPOSEE  -6 MN | 22 MN   |
      | en        | Reason for the correction | CORRECTION FILED  -6 MIN | 22 MIN  |

  Scenario Outline: The index's double-size banner never wraps onto the row below
    Given the terminal is switched on in "<catalogue>" at the "<where>"
    Then the screen fits the 40 by 25 grid
    And the screen shows "<banner>"

    Examples:
      | catalogue | where         | banner        |
      | fr        | service       | 3615 PRECOG   |
      | en        | service       | 3615 PRECOG   |
      | fr        | home terminal | POSTE ABONNE  |
      | en        | home terminal | HOME TERMINAL |

  Scenario Outline: A long subscriber name is cut rather than allowed to collide with the balance
    Given the terminal is switched on in "<catalogue>" showing the "raffle"
    When the subscriber types "MARIE-CHRISTINE DE LA ROCHEFOUCAULD-VALLOIS" into the "<zone>" zone
    And the subscriber presses "ENVOI"
    Then the screen fits the 40 by 25 grid
    And every row is unaccented upper-case ASCII
    And the status row shows "<balance>"

    Examples:
      | catalogue | zone      | balance |
      | fr        | Votre nom | 5 MN    |
      | en        | Your name | 5 MIN   |

  # --- the grid holds while the language changes under it -------------------
  #
  # Pages whose first input zone takes the focus on arrival are left out on
  # purpose: `L` typed into a focused zone is text, not the switcher — which
  # input.feature pins deliberately — so a service page would receive the
  # letter rather than change language.

  Scenario Outline: Switching language in place leaves the page still fitting the grid
    Given the terminal is switched on in "fr" showing the "<page>"
    When the subscriber presses the "l" key
    Then the screen fits the 40 by 25 grid
    And every row is unaccented upper-case ASCII

    Examples:
      | page         |
      | index        |
      | bulletin     |
      | dossier      |
      | access log   |
      | guide        |
      | kiosque      |
      | end of issue |
      | shortcuts    |
