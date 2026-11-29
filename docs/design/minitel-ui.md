# Minitel UI layer (src/ui + src/App.tsx) — how the screens are built

The game core (`src/game`, see `game-core.md`) knows nothing about a UI. This
layer turns its signals into 40x25 Videotex pages using `videotex-ui@0.1.0`,
which is a plain dependency: nothing from the kit is copied or reimplemented
(the inventory of what it already ships is in `videotex-ui-survey.md`).

## Split: page text vs. kit components

| Layer | What it draws | Where |
| --- | --- | --- |
| `PageBuilder` | All static page text: headers, body copy, tariffs, warnings, the separator and the key hint on rows 23-24 | `src/ui/pages.ts` |
| Kit components | Everything interactive or chrome-like: `StatusRow`, `Title`, `Menu`, `InputField`, `FunctionKeys` | `src/App.tsx` |

`src/ui/pages.ts` exports `ROW` and `COL`, the grid coordinates both halves
agree on: the page leaves those rows empty and the component is positioned
there with `row` / `col`. Change a layout in one place and both follow.

`buildPage(model)` is pure — a `ScreenModel` snapshot in, a `Page` out — so the
whole service can be tested without a DOM (`src/ui/pages.test.ts`).
`screenModel(game)` takes that snapshot by reading signals, and `App` calls it
inside a `computed()`, which is what makes the screen reactive.

Consequence worth knowing: the id / subject / status line of each bulletin row
is a **`Menu` item**, not page text, because that is how arrow keys, digit jump
and the roving tabindex come for free. The page under it prints the date, the
place code and the amendment trail. Assertions about a case's status on the
bulletin therefore look at the menu labels (`bulletinItems`), not at
`pageToText`.

## Pages

`SOMMAIRE` `BULLETIN` `CASE` `LOG` `MAILBOX` `MESSAGE` `CORRECTION`
`ANNULATION` `INTERVENTION` `RESOLUTION` `GUIDE` — one builder each, selected by
`page.id`. `PrecogCase.truth` is never printed; a test asserts that across every
page and every case.

Two deliberate choices:

- The **intervention form shows only the reference**, never the subject's name
  or the place code. The request is only valid when both match the page, so
  printing them on the form would turn the check into a formality.
- Each form prints its own price and the line it will add to the public access
  log, because in this game the cost and the trace *are* the mechanic.

## Keys

`FunctionKeys` renders the eight keys as buttons (`labels="fr"`) and, with
`shortcuts`, binds the physical keyboard (Home, ?, Escape, Backspace, PageUp,
PageDown, End, Enter) window-wide — the kit already skips text fields, key
repeats and modifier combos, and already lets Enter/Escape/PageUp/PageDown
through from inside an `InputField`, which is what makes ENVOI and ANNULATION
work while typing in a form.

Both paths arrive at `onKey`, which translates the kit's English key name to the
core's `MinitelKey` (`src/ui/keys.ts`) and calls `game.press(key)`. The outcome
decides what the UI does:

| Outcome | UI |
| --- | --- |
| `page` | nothing — the store already moved; the status row reports any units spent |
| `commit` | run the matching action with the typed values, then `game.back()` |
| `back` | clear the form zones |
| `repeat` | `repaints` changed, which changes `revealKey`, which redraws |
| `none` | print a refusal on the service row (the Minitel beep) |

Two things no function key reaches, so they are menu items: **FIN D EDITION**
(`resolveIssue()`) on the index, and **DEMANDER UNE INTERVENTION** on an open
case.

## Reveal

`Screen` gets an explicit `revealKey` built from page id, case, page index,
issue and `repaints`. Without it every new `page` object would redraw the whole
screen, so a keystroke in a form would restart an 8-second draw. With it,
navigation and REPETITION redraw; typing does not.

The service draws at 1200 baud, as a Minitel does. `?baud=4800` speeds a
play-through up and `?baud=off` disables the reveal entirely — handy for QA and
for the DOM tests, which mount `<App baud={false} />`.

## Testing

`src/ui/pages.test.ts` (node, no DOM) checks geometry — every page is 25 rows of
40 cells and nothing spills past the right edge — plus the content of each
screen. `src/App.test.tsx` mounts the real component against an isolated
`createGame({ rng, clock })` and plays the whole loop through the DOM: bulletin,
read, journal, correction, intervention, clôture, next issue.

`npm test` → 76 tests. Verified by hand in Chrome against `npm run dev`.
