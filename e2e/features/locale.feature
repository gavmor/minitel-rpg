# Which language the terminal speaks: boot precedence, the `L` switcher,
# persistence, and `<html lang>`.
#
# Written on the step vocabulary of e2e/steps/*.steps.ts. The policy under test
# lives in src/i18n/locale.ts: `?lang=` in the URL, then the stored setting,
# then the browser's preferred language, then `fr`.
#
# This is the one feature that boots from a literal query rather than from
# `the terminal is switched on in "<catalogue>"`, because the query — and what
# is in storage when it is read — is the thing being tested.

@locale
Feature: Which language the terminal speaks

  As a reader who may be French or English
  I want the terminal to boot in French, honour a `?lang=` link, remember the
  language I pick and keep `<html lang>` honest
  So that the service, and anything reading it aloud, speak the language I do

  # --- what it boots in -----------------------------------------------------

  Scenario: With nothing stored and no override, the service speaks its own language
    Given no language is stored
    And the browser prefers "de-DE,de"
    When the terminal is switched on with the query "mode=live&baud=off"
    Then the page header reads "SOMMAIRE"
    And the screen shows "BULLETIN DES PREVISIONS"
    And the document language is "fr"

  Scenario: A link may ask for English for one visit
    Given no language is stored
    When the terminal is switched on with the query "mode=live&baud=off&lang=en"
    Then the page header reads "INDEX"
    And the screen shows "PREDICTION BULLETIN"
    And the document language is "en"

  Scenario Outline: The `?lang=` parameter is tolerant about the shape of the tag
    Given no language is stored
    When the terminal is switched on with the query "mode=live&baud=off&lang=<tag>"
    Then the document language is "<catalogue>"

    Examples:
      | tag   | catalogue |
      | en    | en        |
      | EN    | en        |
      | en-GB | en        |
      | en_US | en        |
      | fr-CA | fr        |

  Scenario Outline: An unusable `?lang=` falls through instead of breaking the terminal
    Given no language is stored
    And the browser prefers "de-DE,de"
    When the terminal is switched on with the query "mode=live&baud=off&lang=<tag>"
    Then the document language is "fr"
    And the screen shows "BULLETIN DES PREVISIONS"

    Examples:
      | tag     |
      | xx      |
      | klingon |
      | 42      |
      |         |

  Scenario: An unusable `?lang=` still yields to a stored choice
    Given the stored language is "en"
    When the terminal is switched on with the query "mode=live&baud=off&lang=xx"
    Then the document language is "en"
    And the page header reads "INDEX"

  Scenario: A stored choice outranks the browser's preference
    Given the stored language is "fr"
    And the browser prefers "en-US,en"
    When the terminal is switched on with the query "mode=live&baud=off"
    Then the document language is "fr"

  Scenario: The browser's preference is used when nothing is stored and nothing is asked
    Given no language is stored
    And the browser prefers "en-US,en"
    When the terminal is switched on with the query "mode=live&baud=off"
    Then the document language is "en"

  Scenario: A `?lang=` link outranks the stored choice for that one visit
    Given the stored language is "fr"
    When the terminal is switched on with the query "mode=live&baud=off&lang=en"
    Then the document language is "en"

  # --- the switcher ---------------------------------------------------------

  @desktop
  Scenario: The switcher re-letters the running terminal without reloading it
    Given no language is stored
    When the terminal is switched on with the query "mode=live&baud=off"
    And the subscriber chooses "BULLETIN DES PREVISIONS"
    And the subscriber presses the "l" key
    Then the page header reads "PREDICTION BULLETIN"
    And the document language is "en"
    And the screen shows "PC-4417"

  @desktop
  Scenario: The switcher cycles back to French
    Given no language is stored
    When the terminal is switched on with the query "mode=live&baud=off"
    And the subscriber presses the "l" key
    And the subscriber presses the "l" key
    Then the document language is "fr"
    And the page header reads "SOMMAIRE"

  @desktop
  Scenario: A language picked with the switcher survives a reload
    Given no language is stored
    When the terminal is switched on with the query "mode=live&baud=off"
    And the subscriber presses the "l" key
    And the subscriber reloads the terminal
    Then the document language is "en"
    And the page header reads "INDEX"

  @desktop
  Scenario: Picking a language drops `?lang=` from the address, so the choice sticks
    Given no language is stored
    When the terminal is switched on with the query "mode=live&baud=off&lang=en"
    And the subscriber presses the "l" key
    Then the document language is "fr"
    And the address bar has no "lang" parameter
    When the subscriber reloads the terminal
    Then the document language is "fr"
    And the page header reads "SOMMAIRE"

  @desktop
  Scenario: Dropping `?lang=` keeps every other parameter on the address
    Given no language is stored
    When the terminal is switched on with the query "mode=live&baud=off&lang=en"
    And the subscriber presses the "l" key
    Then the address bar has no "lang" parameter
    And the address bar has "baud" set to "off"
    And the address bar has "mode" set to "live"

  # A link that says nothing but the language is the shape a reader actually
  # shares, and it is the one address the rule above has nothing left to keep:
  # emptying the parameter list must leave a clean address rather than a bare
  # `?` (`clearLocaleParam`, src/i18n/locale.ts). No `?baud=` here either, so
  # the terminal draws at its own 1200 baud — nothing below reads the screen,
  # only `<html lang>` and the address bar.
  @desktop
  Scenario: A link that says nothing but the language leaves nothing behind
    Given no language is stored
    When the terminal is switched on with the query "lang=en"
    Then the document language is "en"
    When the subscriber presses the "l" key
    Then the document language is "fr"
    And the address bar has no "lang" parameter
    And the address bar carries no query at all
    When the subscriber reloads the terminal
    Then the document language is "fr"
    And the address bar carries no query at all

  @desktop
  Scenario: The letter L typed into a form zone is text, not the switcher
    Given no language is stored
    When the terminal is switched on with the query "mode=live&baud=off"
    And the subscriber chooses "DEPOSER UN MESSAGE"
    And the subscriber types "LOUISE" into the "Destinataire" zone
    Then the document language is "fr"
    And the screen shows "LOUISE"
    And the page header reads "DEPOT DE MESSAGE"

  # --- `<html lang>` --------------------------------------------------------

  Scenario Outline: The document language matches the language on screen at boot
    Given no language is stored
    When the terminal is switched on with the query "<query>"
    Then the document language is "<catalogue>"
    And the page header reads "<header>"

    Examples:
      | query                           | catalogue | header   |
      | mode=live&baud=off              | fr        | SOMMAIRE |
      | mode=live&baud=off&lang=en      | en        | INDEX    |
      | mode=inbox&baud=off             | fr        | SOMMAIRE |
      | mode=inbox&baud=off&lang=en     | en        | INDEX    |
      | mode=briefing&baud=off          | fr        | SOMMAIRE |
      | mode=briefing&baud=off&lang=en  | en        | INDEX    |

  @desktop
  Scenario: The document language follows the switcher, not only the boot
    Given no language is stored
    When the terminal is switched on with the query "mode=live&baud=off"
    Then the document language is "fr"
    When the subscriber presses the "l" key
    Then the document language is "en"
    When the subscriber presses the "l" key
    Then the document language is "fr"

  # --- the whole terminal re-letters, not only the page body ----------------

  @desktop
  Scenario: Switching language re-letters the page, the service row and the footer together
    Given the terminal is switched on in "fr" showing the "kiosque"
    Then the screen shows "SERVICES CONNUS"
    And the screen shows "ENVOI  OUVRIR"
    When the subscriber presses the "l" key
    Then the screen shows "KNOWN SERVICES"
    And the screen shows "3611 ANNU - DIRECTORY (1 MIN)"
    And the screen shows "ENVOI  OPEN"
    And the page header reads "3615 KIOSQUE"

  @desktop
  Scenario: Switching language keeps the reader on the same page with the same balance
    Given the terminal is switched on in "fr" showing the "dossier"
    Then the status row shows "28 MN"
    And the screen shows "RAPPORT MAJORITAIRE"
    When the subscriber presses the "l" key
    Then the status row shows "28 MIN"
    And the screen shows "MAJORITY REPORT"
    And the screen shows "PC-4417"

  @desktop
  Scenario: Switching language on the Home Terminal re-letters Layer 0 too
    Given the terminal is switched on in "fr" at the "home terminal"
    Then the screen shows "POSTE ABONNE"
    And the screen shows "SOMMAIRE ACCUEIL"
    When the subscriber presses the "l" key
    Then the screen shows "HOME TERMINAL"
    And the screen shows "INDEX INBOX"
    And the document language is "en"

  # --- a language the service does not ship ---------------------------------

  Scenario: An unshipped browser language is not formatted against a catalog that does not exist
    Given no language is stored
    And the browser prefers "ja-JP,ja,ko"
    When the terminal is switched on with the query "mode=live&baud=off"
    Then the document language is "fr"
    And the page header reads "SOMMAIRE"
    And every row is unaccented upper-case ASCII

  # --- reaching the switcher without a keyboard -----------------------------
  #
  # The three terminal controls (`?`, `L`, `I`) are `tinykeys` bindings on
  # `window`, so a thumb could reach none of them — and the `?` page it could
  # open had no interactive element at all, which made it a dead end as well.
  # Row 24 of that page now carries the three as keycaps.

  @mobile
  Scenario: A touch-only reader can change the terminal's language
    Given no language is stored
    When the terminal is switched on with the query "mode=live&baud=off"
    And the subscriber presses "?"
    Then the screen shows "LANGUE: FRANCAIS"
    When the subscriber presses "L"
    Then the document language is "en"
    And the screen shows "LANGUAGE: ENGLISH"

  @mobile
  Scenario: A touch-only reader can close the shortcut page again
    Given the terminal is switched on in "fr" at the "live"
    When the subscriber presses "?"
    Then the page header reads "RACCOURCIS CLAVIER"
    When the subscriber presses "?"
    Then the page header reads "SOMMAIRE"
    And the screen does not show "RACCOURCIS CLAVIER"
