# The one feature that proves the stack: Gherkin -> playwright-bdd -> built
# app on vite preview -> page objects -> rendered Videotex text. If this
# passes on both projects, a second feature costs nothing but prose.
#
# Every expected string below is what the screen *actually prints*, read back
# from a real run: the Minitel charset has no accents and no lower case, so
# "Bureau de prevision des delits" reaches the glass as
# "BUREAU DE PREVISION DES DELITS".
Feature: Switching on 3615 PRECOG

  Background:
    Given the terminal is switched on at the "home terminal"

  Scenario: The home terminal answers in French
    Then the screen shows "SOMMAIRE ACCUEIL"
    And the screen shows "ABONNE: DURAND"
    And the "ENVOI" key is offered

  # The language is a Scenario Outline rather than two scenarios: the service
  # ships two catalogs and the claim is the same claim in both.
  Scenario Outline: The service names its bureau in every language it speaks
    Given the terminal is switched on in "<catalogue>" at the "service"
    Then the screen shows "<bureau>"
    And the status row shows "<solde>"

    Examples:
      | catalogue | bureau                         | solde      |
      | fr        | BUREAU DE PREVISION DES DELITS | 30 MN      |
      | en        | BUREAU OF OFFENCE PREDICTION   | 30 MIN     |

  # Tagged, because the behaviour genuinely differs by project: a phone has no
  # function-key row to press. `playwright.config.ts` filters this out of the
  # `phone` project at generation time, so it is never a skip.
  @desktop
  Scenario: The physical keyboard drives the same verbs as row 24
    Given the terminal is switched on at the "service"
    When the subscriber presses "GUIDE" on the keyboard
    Then the screen shows "GUIDE DU SERVICE"

  # The phone's only route to a Minitel verb is the transparent tap target
  # laid over the keycap painted on row 24.
  @mobile
  Scenario: Row 24 is reachable by thumb
    Given the terminal is switched on at the "service"
    When the subscriber presses "ENVOI"
    Then the screen shows "BULLETIN DES PREVISIONS"
