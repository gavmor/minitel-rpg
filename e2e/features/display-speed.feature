# The reveal: the one feature that lets the terminal draw.
#
# A Minitel 1B painted its page one character at a time at 1200 baud, and
# that slowness is most of the character of the thing. It is also eight
# seconds of waiting per page, so the service makes it a setting: overridable
# from the address bar with `?baud=`, remembered in storage, and switchable
# from the `I` keycap on the `?` page.
#
# Every other feature boots `?baud=off` on purpose (`e2e/pages/Terminal.ts`):
# a scenario that waits out a reveal is a slow scenario. The cost of that is
# that nothing else here ever sees the machinery run — not the parse of a
# numeric `?baud=`, not the default a reader who never touched the address
# bar gets, and not what the screen withholds while it is drawing. This
# feature is where those are stated.
#
# Nothing below waits on a clock. "The page is being drawn" and "the page has
# finished drawing" are assertions on the class the kit puts on the screen
# for exactly as long as it has characters left to paint, and both retry
# until they hold.
Feature: The speed the terminal draws at

  # The claim row 24 is for: a keycap is a tap target laid over a painted
  # pill, and while the page is still being painted there is nothing under it
  # to tap. The kit withholds the whole interactive layer — the dialer's
  # inline ENVOI pill as well as the row-24 bar — and hands it back on the
  # frame the reveal ends.
  Scenario: A page offers no key until it has finished drawing
    Given the terminal is switched on at its own speed
    Then the page is being drawn, and no key is offered
    When the page has finished drawing
    Then the "ENVOI" key is offered
    And the "?" key is offered
    And the "ENVOI" pill is offered

  # The thumb's route to the setting. The three controls the `?` page
  # documents are keyboard bindings on `window`, so without its own keycap
  # bar the page would be a dead end on a phone: a reader could open it and
  # then neither change a setting nor close it. Asserted in both catalogs
  # because the `?` page prints the setting's value as a translated word, and
  # the legend `I` is the one part of it that is the same everywhere.
  Scenario Outline: The subscriber switches the instant display on and off again
    Given the terminal is switched on in "<catalogue>" at its own speed
    When the page has finished drawing
    And the subscriber presses "?"
    Then the screen shows "<drawing>"
    When the subscriber presses "I"
    Then the screen shows "<instant>"
    When the subscriber presses "I"
    Then the screen shows "<drawing>"

    Examples:
      | catalogue | drawing                   | instant                   |
      | fr        | AFFICHAGE INSTANTANE: NON | AFFICHAGE INSTANTANE: OUI |
      | en        | INSTANT DISPLAY: NO       | INSTANT DISPLAY: YES      |

  # What `?baud=` accepts. `600` is a speed the terminal can read; `turbo` is
  # not, and a value it cannot read is not a licence to skip the reveal — it
  # falls back to the Minitel's own 1200 and draws anyway.
  Scenario Outline: An address bar that asks for a speed gets a drawn page
    Given the terminal is switched on at "<speed>" baud
    Then the page is being drawn, and no key is offered

    Examples:
      | speed |
      | 600   |
      | turbo |

  # The other spelling of `?baud=off`, and the only one that is a number.
  Scenario: Zero baud is no reveal at all
    Given the terminal is switched on at "0" baud
    Then the page was complete at once
    And the "ENVOI" key is offered
