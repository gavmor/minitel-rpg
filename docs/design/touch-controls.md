# Touch controls: the on-screen key row, the form zones, the display setting

What the phone work added on top of `videotex-ui`, and what was measured rather
than assumed. Companion to `docs/mobile-notes.md` (the kit audit); the layout
itself — viewport, `100dvh`, safe areas, orientation — is a separate piece of
work and is not described here.

Files: `src/ui/TerminalKeys.tsx`, `src/ui/terminal-keys.css`,
`src/ui/Field.tsx`, `src/ui/display.ts`.

## Shared class names

The control block is self-contained: it sizes and wraps its own keys and never
positions itself. The layout positions it from outside, through these names.

| Class | What it is |
| --- | --- |
| `.app__controls` | the whole block (key row + settings) — position **this** |
| `.app__keys` | the kit's `FunctionKeys` row inside it |
| `.app__setting` | one setting button |
| `.app__screen` | the `Screen` figure (already used by `src/app.css`) |

## 1. The key row

`FunctionKeys layout="compact" labels="fr" shortcuts`, i.e. the kit's own
component: eight real `<button>`s, each tap and each physical-keyboard shortcut
routed through the one `onKey`, so a tap and a key press cannot drift apart.
Nothing about the keys is reimplemented.

Two things are ours, both in `src/ui/terminal-keys.css`:

- **44 px.** `.vtx-key` is 44 px in the kit, but `.vtx-keys-compact .vtx-key`
  lowers it to 40 px. We put 44 px back — Apple's HIG minimum — and add
  `touch-action: manipulation` so a tap is not held for 300 ms waiting for a
  double-tap-to-zoom.
- **Two rows, never three.** `compact` is a wrapping flex row, which at 390 px
  broke the eight keys over three ragged rows (ENVOI alone on the last). A grid
  of equal tracks (`repeat(auto-fit, minmax(…, 1fr))`) is the Minitel 1B
  arrangement anyway. The track floor and the label size move together, because
  the longest labels (REPETITION, ANNULATION, CORRECTION) must fit a track or
  they are cut: 12 px labels need ~100 px, 10 px labels ~76 px. Under 36rem the
  rule drops to the kit's own small-key numbers (10 px, 0.02em). The kit's
  matching rule stops at 420 px and only covers `faithful`, so 428–430 px
  phones need ours.

Measured in Chromium on the built app (`vite preview`), per viewport —
rows / keys per row / min key height / min key width / label size / clipped:

| Viewport | Rows | Per row | Min height | Min width | Label | Clipped |
| --- | --- | --- | --- | --- | --- | --- |
| 360 × 740 | 2 | 4, 4 | 44 px | 78 px | 10 px | none |
| 375 × 812 | 2 | 4, 4 | 44 px | 82 px | 10 px | none |
| 390 × 844 | 2 | 4, 4 | 44 px | 86 px | 10 px | none |
| 412 × 915 | 2 | 4, 4 | 44 px | 91 px | 10 px | none |
| 430 × 932 | 2 | 4, 4 | 44 px | 96 px | 10 px | none |
| 568 × 320 | 2 | 6, 2 | 44 px | 82 px | 10 px | none |
| 812 × 375 | 2 | 5, 3 | 44 px | 102 px | 12 px | none |
| 1280 × 800 | 2 | 5, 3 | 44 px | 102 px | 12 px | none |

## 2. Typing

- **Zones high on the page.** A phone keyboard covers roughly the bottom half
  of the viewport and the screen is one fixed block that does not scroll, so a
  zone below that is typed blind. Every form now puts its zones in the top
  third (`ROW.FORM_FIELD_LIMIT = 8` of 25, asserted by a test) and pushes the
  explanation, the tariff and the public-trace warning underneath: MESSAGE 3/5,
  CORRECTION 4, INTERVENTION 4/6. Measured on the correction form at 390 × 844:
  the zone sits 19 % down the screen.
- **16 px.** iOS zooms the page when a focused input's font-size is under
  16 px. On a `Screen` the kit's input is a transparent overlay
  (`.vtx-layer .vtx-field-input { opacity: 0 }`) that inherits the grid font —
  13.5 px at one CSS pixel per dot — so raising it to 16 px changes nothing
  visible: the characters the player sees are grid cells. One class wins,
  because the kit sets the font through `:where()`, which has no specificity.
  Measured: `font-size: 16px` on the live field.
- **`inputmode`.** The kit already sets `inputMode="numeric"` for
  `type="digits"`. 3615 PRECOG has **no digits-only zone**: the closest, the
  intervention's CODE DE LIEU, holds values such as `PL. 75015-C`, which a
  numeric keypad cannot type, so it stays a text zone. `src/ui/Field.tsx` keeps
  the switch in one place — `<Field digits … />` — and a test asserts that a
  digits zone asks for the numeric keypad, so the first digits-only zone added
  gets it for free.
- `Field` also sets `autoCapitalize="characters"` (the service is written in
  capitals and answers are compared against page text in capitals) and
  `enterKeyHint="send"` (the phone's Enter is ENVOI here).

## 3. Skipping the 1200-baud reveal

`src/ui/display.ts`. Priority, highest first: `?baud=` in the URL, then the
setting stored in `localStorage` under `precog.skip-reveal`, then
`prefers-reduced-motion: reduce`, then 1200 baud. The toggle sits next to the
keys as `AFFICHAGE INSTANTANE OUI/NON` with `aria-pressed`. Storage that throws
(Safari private mode) is caught: the choice then lasts the session.

**prefers-reduced-motion still works, and matters more than it looks.** The kit
honours it in two places: `videotex-ui.css` turns off the per-cell reveal
animation, the blink and the CRT flicker, and `Screen` ends the progressive
display immediately (`dist/react/Screen.js` passes `0` instead of the schedule
duration to its `setTimeout`). That second one is the important one, because
while a page is drawing the kit hides `.vtx-layer` — the menus, the zones, the
status row. Defaulting the setting to "skip" under reduced motion agrees with
the kit rather than fighting it: with `baud` false there is no reveal at all.

Verified in Chromium with `Emulation.setEmulatedMedia`, no stored setting:

- `prefers-reduced-motion: reduce` → no `.vtx-revealing`, toggle shows OUI, the
  menu is tappable on the first frame.
- `no-preference` → `.vtx-revealing` is present, toggle shows NON, the Minitel
  draws at 1200 baud.
- Tapping the toggle writes `precog.skip-reveal=1`, and after a reload the
  reveal is still skipped.

## 4. Touch-only path, measured

At 390 × 844 with device metrics and touch emulation on, pointer taps only (no
keyboard): toggle the setting → BULLETIN DES PREVISIONS → PC-4417 (status
`PC-4417 CONSULTE -2 MN`) → CORRECTION key → type the motif into the zone →
ENVOI (status `CORRECTION DEPOSEE -6 MN`) → SOMMAIRE → CLORE L EDITION
(`FIN D EDITION N.1`). Note that CDP `Input.dispatchTouchEvent` timed out
against the harness used here, so the taps above were pointer events at the
elements' coordinates; a real touch-event pass belongs to the QA task.
