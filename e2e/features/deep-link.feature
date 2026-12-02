# The deep link: what the address bar can seed, and what it refuses to.
#
# `src/ui/seed.ts` is the only way a browser can reach the `StartSeed` the
# store takes: `src/game/` is pure and injectable and the Vitest suite passes
# a seed directly, but `src/main.tsx` builds the one `Game` the page renders
# from `window.location.search` and nothing else. So `?entry=`, `?case=`,
# `?units=` and `?seed=` are a real surface with real rules, and until this
# feature existed no scenario had ever typed one of them.
#
# Every scenario here drives the address verbatim, the way
# `features/locale.feature` does and for the same reason: the address *is*
# the subject, so a page object that builds a well-formed query would be
# hiding the thing under test. The links pin `lang=fr` and `baud=off` because
# the catalog and the reveal are somebody else's feature.
#
# ## The two rules, and why they disagree
#
# A reader-facing setting is forgiving. `?baud=turbo` is not a speed, so the
# terminal falls back to the Minitel's own 1200 and draws anyway
# (`features/display-speed.feature`), and `?units=abc` is not a balance, so
# the line opens with its usual credit. That is seed.ts's own stated rule:
# the address bar is user input, and a typo should not take the terminal
# down.
#
# A *seed* is strict, and deliberately so. `?entry=` and `?case=` are the
# in-medias-res deep link of `docs/design/narrative-structure.md` — the
# mechanism development and tests use to drop a session into the middle of
# something — and `createGame()` throws on a node the structure does not
# declare or a dossier that is not on the opening bulletin. Nothing catches
# it: `src/main.tsx` builds the game at module scope, so the throw takes the
# render with it and the reader is left looking at a dark screen.
#
# The asymmetry is the contract, not an accident, and both halves are stated
# below. A link that quietly booted somewhere else instead would be the worse
# failure for the people these two parameters exist for: a seed that silently
# did nothing is indistinguishable from a default boot, and a broken link
# would look exactly like a working one.
#
# What the terminal says when it refuses is asserted, not just that it is
# dark — a dark screen on its own would also be what a 404 looks like, and
# that is not a claim about `?case=` at all.

@deep-link
Feature: Where a link drops the reader

  As someone handed a link into the middle of a shift
  I want the address to open the dossier it names, or say plainly that it
  cannot
  So that a seeded session is either the one I asked for or obviously not one

  # --- a link the service honours -------------------------------------------

  # The positive path, and the only one that reaches `withEntry()`'s happy
  # return: `?entry=` moves the structure's start node, `?case=` says which
  # dossier the page is about, and the store only pairs the two when the node
  # it landed on is a page that is about a dossier at all.
  #
  # The balance is the other half of the claim. Reading a dossier in play
  # costs 2 MN and writes a line into the public access log; arriving on one
  # by link does neither, because a seed is where the session *starts* and
  # not something the reader did.
  Scenario: A link that names a node and a dossier opens on that dossier
    When a reader follows the link "lang=fr&baud=off&seed=1&mode=live&entry=CASE&case=PC-4418"
    Then the page header reads "PC-4418"
    And the screen shows "SUJET: VERMEIL, SOLANGE"
    And the screen shows "RAPPORT MAJORITAIRE PC-4418 VERSION 3"
    And the balance is 30 minutes

  # `?case=` on its own selects, it does not navigate. The store pairs the
  # dossier with the opening page only when that page is one of the four that
  # are about a dossier, and the index is not one of them — so the reader
  # lands where they always do, and the dossier is simply the one that is
  # selected when they get to it.
  Scenario: A dossier named without a node to open it is selected, not opened
    When a reader follows the link "lang=fr&baud=off&seed=1&mode=live&case=PC-4418"
    Then the page header reads "SOMMAIRE"
    And the screen does not show "SUJET: VERMEIL, SOLANGE"
    And the screen shows "JOURNAL D'ACCES: AUCUNE LIGNE"
    And the balance is 30 minutes

  # --- a link the service refuses -------------------------------------------

  # Three ways to name something that is not there, and one answer to all of
  # them. The third is the one worth reading twice: `PC-4418` is a real
  # dossier, but the Home Terminal is Layer 0 and Layer 0 has no bulletin at
  # all, so the same link that works on 3615 PRECOG is meaningless one layer
  # down. The seed is checked against the session it is seeding, not against
  # the catalog of everything the game contains.
  Scenario Outline: A link the service cannot honour refuses to switch the terminal on
    When a reader follows the link "<link>"
    Then the terminal refuses to come up, reporting "<reason>"

    Examples:
      | link                                                | reason                                                           |
      | lang=fr&baud=off&seed=1&mode=live&case=NOPE         | start.selectedCaseId 'NOPE' is not on the opening bulletin       |
      | lang=fr&baud=off&seed=1&mode=live&entry=NOPE        | entry 'NOPE' is not one of its nodes                             |
      | lang=fr&baud=off&seed=1&case=PC-4418                | start.selectedCaseId 'PC-4418' is not on the opening bulletin    |

  # --- a number the address bar cannot read ---------------------------------

  # The forgiving half. Both parameters are read by the same parser, and an
  # unreadable value is absent rather than an error: the line keeps the
  # credit the layer gives it instead of opening on `NAN MN`, and a session
  # whose seed will not parse is simply an unseeded session rather than a
  # refused one.
  #
  # The address is asserted as well as the screen, because "the terminal
  # ignored it" and "the parameter never arrived" would otherwise look the
  # same from the outside.
  Scenario Outline: A number the address bar cannot read is treated as absent
    When a reader follows the link "lang=fr&baud=off&mode=live&<parameter>=abc"
    Then the page header reads "SOMMAIRE"
    And the balance is 30 minutes
    And the address bar has "<parameter>" set to "abc"

    Examples:
      | parameter |
      | units     |
      | seed      |
