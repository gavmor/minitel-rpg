# Fitting the 40 × 25 screen to a phone — videotex-ui audit

Audit of what `videotex-ui` **already** provides for fit-to-width, fractional scale,
mobile, touch, safe areas and orientation, so this repo composes the kit instead of
rebuilding it. Nothing here proposes changing the kit.

- Kit audited: `videotex-ui@0.1.0` (the npm dependency in `package.json`) plus its
  upstream source at <https://github.com/Gleaming0427/videotex-ui>, commit
  `0899d3b649dd4452165cc4905a6fdc0d3f315daf` (`main`, shallow clone, 2026-11-29).
- Companion survey of the whole API: `docs/design/videotex-ui-survey.md`.

## 1. What was searched

Paths, in both the installed package and the upstream clone:

| Location | Contents searched |
| --- | --- |
| `node_modules/videotex-ui/dist/**` | built `core/*.js`, `react/*.js`, every `*.d.ts`, `videotex-ui.css` |
| `node_modules/videotex-ui/r/*.json` | the 10 shadcn registry items (they embed the full component sources) |
| `node_modules/videotex-ui/README.md`, `CHANGELOG.md`, `package.json` | prop tables, release notes, exports |
| upstream `src/react/*.tsx` | `Screen`, `FunctionKeys`, `InputField`, `Menu`, `Mosaic`, `Title`, `StatusRow`, `Frame`, `cells.tsx`, `mosaicStyle.ts`, `mosaicDom.ts` |
| upstream `src/core/*.ts` | `grid.ts`, `image.ts`, `mosaic.ts`, `regions.ts`, `page.ts`, `builder.ts` |
| upstream `src/styles/videotex.css` | the whole stylesheet (every `@media`, every `--vtx-*` custom property) |
| upstream `demo/**` | `index.html`, `404.html`, `demo.css`, `App.tsx`, `TwoModes.tsx`, `MosaicConverter.tsx`, `NotFound.tsx`, `pages.ts`, `sound.ts` |
| upstream `docs/**` | `SPECS.md`, `LEGAL.md` |
| upstream `tests/**`, `ROADMAP.md` | `Screen.test.tsx`, `components.test.tsx`, `FunctionKeys.test.tsx`, roadmap items 1–14 |

Terms grepped (case-insensitive) across all of the above:

`scale` · `fit` · `fit-to-width` / `fitToWidth` · `mobile` · `phone` · `touch` · `Touch` ·
`pointer` · `PointerEvent` · `safe-area` · `env(` · `orientation` · `viewport` ·
`user-scalable` · `zoom` · `matchMedia` · `@media` · `max-width` / `min-width` ·
`@container` / `container-type` · `aspect-ratio` · `vmin` / `vw` / `dvh` / `svh` ·
`devicePixelRatio` · `ResizeObserver` · `clientWidth` · `image-rendering` · `pixelated` ·
`crisp-edges` · `transform: scale`.

The scale arithmetic in §4 was reproduced from `useAutoScale` and evaluated numerically
rather than estimated by hand.

## 2. What already exists in the kit

**`Screen` auto-scale (`src/react/Screen.tsx`).** `scale?: 'auto' | number`, default
`'auto'`. `useAutoScale` puts a `ResizeObserver` on the root `<figure class="vtx-screen">`
and computes

```ts
const raw = width / dotsWide;            // dotsWide = 320, or 344 with crt (12-dot border each side)
setScale(raw >= 1 ? Math.floor(raw) : raw);
```

So: **integer dots whenever one or more CSS px per dot fits, fractional only below 1×.**
`.vtx-display` is `width: calc(var(--vtx-px) * (320 + 2 * var(--vtx-border)))` with
`margin-inline: auto`, so the unused width becomes centred margin. Fallbacks: initial
state `2`, `width <= 0` is ignored, no `ResizeObserver` means a single measurement
(in jsdom that leaves `--vtx-px: 2px`, which is what our unit tests see).

**Explicit numeric scale.** `scale={1.25}` is accepted and used verbatim — the integer
floor applies *only* to `'auto'`. A fractional fit-to-width needs no kit change, just our
own measurement.

**Touch targets (`src/styles/videotex.css`).** `.vtx-key { min-height: 44px }`
(40px in `compact`) — already at Apple's HIG minimum. `FunctionKeys` are real `<button>`s
with click handlers, so touch works without any pointer code.

**The kit's one mobile media query.** `@media (max-width: 420px) { .vtx-keys-faithful .vtx-key { padding-inline: .3em; font-size: 10px; letter-spacing: .02em } }`.
`faithful` is `inline-grid` / `repeat(4, minmax(0, 9em))`, so its tracks shrink rather than
overflow. `layout="compact"` is a wrapping flex row and is the safer phone layout.
Note the breakpoint is 420px: 428/430px phones keep the 12px key font.

**`InputField` phone affordance.** `type="digits"` sets `inputMode="numeric"` → numeric
keypad. Also `autoComplete="off"`, `spellCheck={false}`, and on a `Screen` the native input
is a transparent overlay (`.vtx-field-input { opacity: 0 }`) so the OS keyboard, paste and
screen readers behave normally.

**Mosaic fitting.** `Mosaic` `cols`/`rows` fit and centre a picture in a cell box;
`mosaicSize` keeps proportions. This is cell-grid fitting, not viewport fitting.

**Demo precedent.** `demo/index.html` ships `<meta name="viewport" content="width=device-width, initial-scale=1">`
(same as our `index.html`, and it does not block pinch-zoom). `demo/demo.css` sets
`.demo-terminal .vtx-screen { width: 100% }` and stacks keys under the screen — i.e. the
kit expects *you* to size the figure; the figure's width is the only input to auto-scale.

## 3. What does not exist (confirmed absent — zero matches)

- **No fit-to-width / contain mode.** No `fit` prop, no max/min-scale, no way to opt into
  fractional scaling above 1× other than computing a number yourself.
- **Auto-scale is width-only.** `useAutoScale` never reads height; a `Screen` can grow
  taller than the viewport. (`src/app.css` already works around this with a
  `max-width: calc((100dvh - var(--app-keys-reserve, 9rem)) * 344 / 274)` cap.)
- **No `devicePixelRatio` awareness** — scaling is in CSS px only.
- **No safe-area support**: zero occurrences of `safe-area` or `env(` anywhere in src,
  styles, demo or docs.
- **No orientation handling**: zero occurrences of `orientation`; the only media queries in
  the stylesheet are two `prefers-reduced-motion` blocks and the `max-width: 420px` key block.
- **No touch/pointer code**: zero occurrences of `touch`, `touchstart`, `pointerdown`,
  `PointerEvent`, `touch-action`. No swipe, no tap-on-screen navigation, no long-press.
  Keys are keyboard/click only (`shortcuts` listens on `window` for physical keyboards).
- **No `image-rendering`, `pixelated` or `crisp-edges` anywhere.** Important: the live
  screen is **DOM text plus CSS background layers**, not a canvas or a bitmap. Canvas is
  used only by `mosaicToPng` for export. Pixel-art advice about `image-rendering: pixelated`
  does not transfer to this kit.
- **No viewport meta in the library** (correct for a library; it belongs to the app, and we
  already have it).
- **No `@container` / `container-type`**, no `aspect-ratio`, no `vmin`/`dvh` units.

## 4. The numbers for a 360–430 px phone

`#app` in `src/app.css` has `padding: .75rem`, so the figure's width is `vw − 24`. With
`crt` (what `App.tsx` renders today) the kit needs 344 dots wide, 274 tall.

| viewport | figure width | `crt` dot | screen width | side margin | glyph font-size |
| --- | --- | --- | --- | --- | --- |
| 360 | 336 | **0.977** (fractional!) | 336 | 24 | 13.2 px |
| 375 | 351 | 1 | 344 | 31 | 13.5 px |
| 390 | 366 | 1 | 344 | 46 | 13.5 px |
| 393 | 369 | 1 | 344 | 49 | 13.5 px |
| 412 | 388 | 1 | 344 | 68 | 13.5 px |
| 430 | 406 | 1 | 344 | 86 | 13.5 px |

Without `crt` the dot is 1 at every width from 344 px up (screen 320 px, margins 40–110 px).
Width needed for the next integer step: **664 px plain / 712 px with `crt`** — no phone in
portrait reaches 2×. So on phones the practical choice is exactly two options: dot = 1, or a
fractional dot between 1.05 and 1.27.

What fit-to-width would actually buy (fractional dot = figure width / 320):

| viewport | fractional dot | font-size | gain over 1× |
| --- | --- | --- | --- |
| 360 | 1.050 | 14.2 px | 5 % |
| 390 | 1.144 | 15.4 px | 14 % |
| 430 | 1.269 | 17.1 px | 27 % |

And the "only land on whole device pixels" compromise, `dot = floor(w/320 × dpr) / dpr`,
collapses to **1.000 at every one of those widths for both dpr 2 and dpr 3** — there is no
sharp fractional step available on a phone. Fractional here always means *sub-device-pixel*.

Landscape is a separate trap. With the current height cap, `844×390` and `852×393` give
`dot ≈ 0.90` — i.e. the screen is already being scaled *below* 1× and blurred, because the
cap reserves 9rem for keys out of a 390px-tall viewport. Only `932×430` reaches 1.0.

## 5. The sharpness trade-off, concretely

This kit is DOM text, so the failure mode of a fractional `--vtx-px` is **seams and
hairlines**, not fuzzy letters:

1. **Mosaic sixels — the worst offender.** `mosaicStyle.ts` paints the six lit sixels as
   percentage-positioned background layers inside a cell. Its own comment: *"With an integer
   scale every layer lands on whole pixels, so mosaics stay sharp."* Fractional cells put
   those percentage boundaries mid-device-pixel, which shows as grey seams or doubled edges
   between solid colour blocks — exactly the blocks our frames and graphics are made of.
2. **Cell grid.** `.vtx-grid` is `repeat(40, calc(var(--vtx-px) * 8))` ×
   `repeat(25, calc(var(--vtx-px) * 10))`. Fractional tracks mean inverse-video and
   background-colour cells get antialiased edges that do not all round the same way, so a
   run of inverted text shows uneven 1px gaps.
3. **Underline.** `background: linear-gradient(…) bottom / 100% var(--vtx-px)` — the rule is
   one dot high. At dot 1 it is already a 1px hairline; fractional makes it a grey smear.
4. **CRT scanlines.** `repeating-linear-gradient` with stops at `calc(var(--vtx-px) * .5)`
   and `var(--vtx-px)`. At dot 1 the stripe period is 1 CSS px with a 0.5px duty cycle,
   which already moirés on a phone; a fractional dot makes the period irrational against the
   device grid.
5. **Glyphs are the least affected.** VT323 is a vector font rendered at
   `font-size: calc(cell-h * 1.35)` with `transform: scaleX(1.4)`; it is antialiased at any
   size, so letters degrade gracefully. Double-size uses a `scale(2)` transform and is fine.

Integer scale's cost is the opposite and much cheaper: 40–110 px of unused width. Since
`html, body` are already `background: #000` and `.vtx-display` has `margin-inline: auto`,
that margin is **invisible** — it reads as bezel, not as letterboxing.

## 6. Recommendation

**Keep `scale="auto"` (integer dots). Do not add fit-to-width scaling.** On a 360–430 px
phone fractional scaling buys 5–27 % more size — not enough to change legibility class —
and pays for it with mosaic seams, uneven inverse-video edges and a smeared underline, on a
screen whose whole point is pixel fidelity. There is no device-pixel-aligned fractional step
available at these widths.

Then do these four cheap things instead, all in this repo, none of them kit changes:

1. **Guarantee the 1× step at 360 px.** 360 px minus the 24 px `#app` padding is 336 — eight
   px short of the 344 the CRT border needs, so the kit silently drops to a fractional 0.977.
   Either reduce the padding below ~430 px wide (`padding: .25rem` → figure 352 px → dot 1),
   or drop `crt` below 368 px (plain needs only 344 px). Reducing padding is less of an
   aesthetic loss.
2. **Let the margin be the bezel.** The page is already black; centre the figure (the kit
   does) and keep `FunctionKeys` full-width below it, so the reclaimed width goes to the keys
   rather than to the screen. Use `layout="compact"` on phones — `faithful` only gets its
   10 px font below 421 px, so 428/430 px devices squeeze the wide French labels
   ("Répétition", "Correction", "Annulation") into ~94 px tracks.
3. **Keep pinch-zoom as the readability escape hatch.** `index.html` already has
   `width=device-width, initial-scale=1` and does not set `user-scalable=no`. That is the
   right answer for a 13.5 px glyph: the user magnifies a sharp 1× screen instead of us
   shipping a blurry 1.14× one.
4. **Fix the landscape path, which is the real blur source today.** The `.app__screen`
   height cap drives the dot to ≈0.90 on 390–393 px-tall landscape viewports. Clamp our own
   computed width to a whole dot — `floor(available / 344) * 344`, with a floor of 1× — or
   reduce `--app-keys-reserve` in landscape and put the keys beside the screen. A 2× landscape
   screen needs 712 × 548 CSS px, which only tablets have, so landscape on a phone should
   stay at 1× too.

Two follow-ups worth recording, both verified from the CSS but **not yet device-tested**:

- **iOS zoom-on-focus.** `.vtx-layer :where(button, input) { font: inherit }` makes the
  transparent `.vtx-field-input` inherit `font-size: calc(cell-h * 1.35)` = 13.5 px at dot 1.
  Mobile Safari auto-zooms the page when a focused input is under 16 px, and it does not care
  that the input is `opacity: 0`. An app-side `.vtx-field-input { font-size: 16px }` should
  stop that without changing a pixel of what is drawn.
- **Safe areas.** Nothing in the kit reads `env(safe-area-inset-*)`. If the keys ever sit at
  the bottom edge, `#app` needs
  `padding-bottom: max(.75rem, env(safe-area-inset-bottom))` and `viewport-fit=cover`.

## 7. What was built, and where it departs from §6

Implemented in `index.html` (viewport meta) and `src/app.css` (everything else). No
`App.tsx` change: `#app` is the flex parent of both the `Screen` figure and the
`FunctionKeys` group, so the whole layout — including the orientation switch — is CSS.

**Departure: fit-to-width is on for phones, against §6's recommendation.** §6 said keep the
kit's whole-dot step and let the unused width read as bezel. Two things argued the other
way once the code was in front of us:

- The worst artifact in §5 — Mosaic sixel seams — cannot occur here. `src/ui/pages.ts`
  draws no mosaics at all; the pages are text plus double-size titles. That removes the
  single effect bad enough to justify refusing a fractional dot.
- §4's "5–27 %" understates it in glyph terms: 13.5 px → 16.6 px at 430 px wide is a
  readability class change for a 40-column page held at arm's length, and the remaining
  costs (a smeared 1-dot underline, scanlines whose period stops being an integer, uneven
  inverse-video edges) are all sub-pixel.

Both §6 cautions that still hold were kept: pinch-zoom stays available (no
`user-scalable=no`), and the override is scoped to viewports under 712 px — the width where
the kit's integer auto-scale first reaches 2× with `crt`. Desktops and tablets keep
`scale="auto"` and a sharp whole dot.

**How the override is applied.** `Screen` writes `--vtx-px` as an inline style, so an
`!important` declaration on `.app__screen` is the only thing that outranks it. The value is
`min(100cqw / 344, available-height / 274)` — fit the box, not just the width, so landscape
cannot overflow. `100cqw` comes from `container-type: inline-size` on `#app`: it is the
width the browser actually gave the children, padding and any desktop scrollbar already
subtracted, rather than `100dvw` arithmetic that has to re-derive them.

**Orientation.** `@media (orientation: landscape) and (max-height: 560px)` turns `#app` into
a row and gives the keys a fixed 11.5 rem column beside the screen. The height bound keeps
desktop and tablet landscape on the stacked layout. The key rules target `.vtx-keys`, the
kit's own root class, and re-track `faithful` to two columns *and* re-wrap `compact` into
columns, so they hold whichever `layout` the key task settles on.

**One defect found and fixed here.** At 430 × 932 the `faithful` grid clips `ANNULATION`
(by 8 px) and `CORRECTION` (by 4 px): the kit's small-key rule stops at `width <= 420px`,
exactly as §2 warned, while 430 px phones keep the 12 px label. `src/app.css` applies the
kit's own narrow-screen key type up to 711 px instead.

**Measured in Chromium with device-metrics emulation** (`vite preview`, `?baud=off`,
screenshot-forced frames so the kit's `ResizeObserver` delivers):

| viewport | dot | glyph | screen | width filled | last row bottom | overflow |
| --- | --- | --- | --- | --- | --- | --- |
| 360 × 640 | 1.023 | 13.8 px | 352 × 280 | 97.8 % | 393 of 640 | none |
| 375 × 812 | 1.067 | 14.4 px | 367 × 292 | 97.9 % | 484 of 812 | none |
| 412 × 915 | 1.174 | 15.9 px | 404 × 322 | 98.1 % | 549 of 915 | none |
| 430 × 932 | 1.227 | 16.6 px | 422 × 336 | 98.1 % | 564 of 932 | none |
| 812 × 375 (landscape) | 1.339 | 18.1 px | 461 × 367 | 56.7 % | 355 of 375 | none |
| 844 × 390 (landscape) | 1.394 | 18.8 px | 480 × 382 | 56.8 % | 369 of 390 | none |
| 768 × 1024 | 2 (kit) | 27 px | 688 × 548 | 89.6 % | 707 of 1024 | none |
| 1280 × 800 | 2 (kit) | 27 px | 688 × 548 | 53.8 % | 595 of 800 | none |

Landscape fills little of the *width* by construction: the grid is 1.26:1 and the viewport
is 2.17:1, so height is what binds, and the width it does not use is where the key column
goes. Every key measured ≥ 44 px tall and no label clipped at any of these sizes.

**Not verified here:** the safe-area insets themselves. Chromium's emulation reports
`env(safe-area-inset-*)` as 0, so the `max(pad, inset)` padding was exercised only on its
fallback path. It needs a notched device (or an iOS simulator) to confirm.

## 8. The soft keyboard, and why the viewport meta was left alone

QA's touch-only playthrough (card `t_ea95c9aa`) found that a soft keyboard covers the
on-screen key row — **ENVOI included** — at every phone viewport: all eight keys at
375 × 812, four at 412 × 915, six at 812 × 375. The input zones stay clear, so §7's
top-third form placement holds; what the player loses is the button that submits.

Three fixes were on the table. What was measured, and what was taken:

**Taken: say so on the page.** The zones already carry `enterKeyHint="send"`
(`src/ui/Field.tsx`), and the kit passes `Enter` through to `FunctionKeys` while a zone has
the focus — so the keyboard's own return key *is* ENVOI, and QA verified it commits at all
three viewports. Nothing said so. `src/ui/pages.ts` now prints
`ENVOI = TOUCHE ENTREE DU CLAVIER` directly under the zones of the three forms that open a
keyboard. It goes there rather than on the hint row at the bottom because row 24 is itself
behind the keyboard at 375 × 812, and in landscape the keyboard covers everything below
about row 9. Measured with `harness/probe.mjs`, keyboard geometry as above: the line lands
at row 5 / 6 / 7 depending on the form, y = 87–313, visible at all three viewports, and
`Enter` on the focused zone files the correction.

**Rejected: `interactive-widget=resizes-content` on the viewport meta.** It is the platform
answer and it works in portrait — at 375 × 812 with a 365 px keyboard the layout viewport
becomes 447 px, and the fit arithmetic still resolves there: screen 367 × 278.7, control
block 148 px, 25 rows, 44 px keys, no overflow (once §9 below is fixed; before it, 4 px).
It fails in landscape. Driving the same probe at 812 × 150 — what an 812 × 375 phone would
have left under a 225 px keyboard — measures a **608 × 141.7 screen** (`--vtx-px` collapses
to `141.7 / 274 ≈ 0.52`, a ~7 px glyph) under a **253.2 px control block in a 150 px box**,
for **111 px of document overflow**. The keys come back only by scrolling a screen that is
no longer readable. `interactive-widget` is a meta attribute, not media-queryable, so it
cannot be scoped to portrait without scripting the meta tag on orientation change. Today's
`resizes-visual` at least leaves the zone and the top rows legible while typing. Worth
revisiting if the landscape layout ever stops needing the key column.

**Rejected for now: floating the ENVOI/ANNULATION pair above the keyboard.** It is the only
option that puts the real button back in reach at all three viewports, but it needs
`window.visualViewport` geometry (under `resizes-visual`, `position: fixed` is laid out
against the *layout* viewport and hides behind the keyboard just the same). That is
app-side script whose whole behaviour is invisible to Chromium's emulation — no headless
run can open a real keyboard — so it would ship unverified. The hint is verifiable today;
this is the upgrade if a physical device says the hint is not enough.

## 9. A 4 px overflow, and the arithmetic behind it

QA also measured `#app` at 403.9 px inside a 400 px box — a 4 px document overflow at any
layout viewport under ~450 px tall, where the screen is height-bound rather than
width-bound and has no slack to absorb it. The cause is `--app-keys-reserve`, the height
the fit arithmetic subtracts for the key area: it was `9rem` (144 px) while the control
block actually measures **148 px** — two 44 px key rows, an 8 px grid gap, a 0.5 rem column
gap and the 44 px setting button. `9.25rem` makes it exact. Measured before and after with
`harness/probe.mjs short` at 375 × {400, 447, 450, 503, 560}: overflow 4 → 0 at every
height, 25 rows and 44 px keys unchanged.

Only reachable today through a very short landscape viewport — but it is load-bearing for
§8's rejected `resizes-content`, which would have put every portrait phone into exactly
this regime the moment the keyboard opened.

## 10. The service row's 40 columns

Not a layout defect — grid text, viewport-independent — but it came out of the same pass
(`t_ea95c9aa`, D2) and it destroyed the balance. The kit's `statusRegion` draws `left`,
a centred `message` and `right` on row 0; when the three do not fit, the message wins and
runs over `right`. With `left = "3615 PRECOG"` the message had 19 columns, and
`CORRECTION DEPOSEE  -6 MN` is 25, so the row rendered

```
 3615 PRECOG CORRECTION DEPOSEE  -6 MNN        ← the 22 MN balance, as a stray N
```

`src/ui/status.ts` now drops the service name for as long as there is a message — row 0 is
the service's own status line, showing its name when it has nothing to say and the message
when it does — which buys 13 columns and leaves every string in the game at least 7 to
spare. It then clamps to the remaining width anyway, as a backstop. The vocabulary of the
row moved into that one module so the whole set can be enumerated; `src/ui/status.test.ts`
composes each string through the kit's own `statusRegion`, at balances from 0 to 999, and
reads the row back cell by cell to assert the balance survives and the clamp never fires.

## 11. A 44 px tap target that costs no rows

QA's D3: the kit's zone is a transparent input stretched over exactly one grid row — 10.7 px
at 375, 11.7 at 412, 13.4 at 812 — against the 44 px the function keys hold. The first zone
of every form autofocuses, so the one a thumb actually has to find is the intervention
form's second zone, `CODE DE LIEU`.

The box is `opacity: 0` and absolutely positioned, so it can be grown without moving a
visible pixel. **The obvious way to grow it was tried on `task/t_2134c9a6` and reverted**:
centre a 44 px box on the row, and two zones two rows apart overlap by ~23 px. The zone
rendered second wins the overlap, so a tap meant for the first lands on the second, and the
only cure is to put the zones five rows apart — which sends `CODE DE LIEU` to row 8, nine
pixels above a nominal 225 px landscape keyboard, undoing §8.

**What shipped instead: grow the box away from the neighbour.** `src/ui/pages.ts` gives each
zone a budget of `TOUCH_ROWS = 5` rows (`ceil(44 / 10.7)`), split as `touchUp`/`touchDown`
around the row it draws on; `src/ui/Field.tsx` turns the split into `--app-touch-rows` and
`--app-touch-bias`, and `src/ui/terminal-keys.css` builds the box from them, capped at
44 px. The upper zone of a pair rises into the heading rows, the lower one hangs over the
hint row, and a lone zone is centred.

That is safe for a reason that does not depend on the viewport: a box's overhang on one side
is at most `rows_claimed × cell_height`, so a zone that claims only rows that exist above it
and only free rows below it can never reach its neighbour, whatever a cell happens to
measure. The budgets are asserted against the `ROW` table in `src/App.test.tsx`, so moving a
zone without re-cutting its budget fails the suite.

Measured with `harness/probe.mjs`, same viewports and nominal keyboards as QA:

| | tap box | reachable | drawn row | clear of the keyboard |
| --- | --- | --- | --- | --- |
| 375 × 812 | 10.7 → **44.0** | 44.0 | unchanged, y 256.7–267.4 | yes (keyboard at y 447) |
| 412 × 915 | 11.7 → **44.0** | 44.0 | unchanged, y 301.2–313.0 | yes (keyboard at y 595) |
| 812 × 375 | 13.4 → **44.0** | 44.0 | unchanged, y 100.5–113.8 | **36 px**, as before |

"Reachable" is the box clipped to the display and to the keyboard line and then hit-tested at
both edges, which is what caught the one real surprise here: a glyph's inline box is taller
than its cell (the kit draws at `cell × 1.35` on a `cell` line box), so the *next* zone's
lettering stuck ~3 px up into the box above it and swallowed taps there. One step of
`z-index` on the input puts the transparent box back over every zone's characters.

The probe also taps `CODE DE LIEU` for real, ~30 px below its drawn row, and reads back
`document.activeElement`: the zone takes the focus at all three viewports. And
`harness/compare.mjs` diffs the whole run against the build before the change — overflow,
25 rows, 44 px keys, what the keyboard covers, the service row, all 25 rows of page text and
every zone's drawn position, width and font size come back **identical**. No row moved; the
landscape clearance is the 36 px D1 left, not the 9 px the centred box would have cost.

Two options from the card were weighed and not taken. **`enterKeyHint="next"` plus
`InputField.onSubmit` to chain focus** would mean zone 2 never needs a tap at all, but it
takes Enter away from ENVOI on every zone but the last — the behaviour §8 just put on the
page in `KEYBOARD_HINT` and QA verified at all three viewports — and it buys nothing once
the box is 44 px. **Buying rows back by putting each label on its field's row** would have
been needed only for the centred box; it costs `NOM DU SUJET` six characters and is now
unnecessary. Both stay available if a physical device disagrees with the emulation.

The one viewport where the budget does not reach 44 px is `375 × 400` (42.3 px): five rows
of an 8.5 px cell. That is a layout viewport only `interactive-widget=resizes-content` can
produce, and §8 rejected that; on the phones QA played, the cap does the work.

## 12. The same 44 px for row 24, which has no rows to grow into

§11 fixed the zones and left the keycaps. `.app-keycap-btn` stayed `height: 100%` of one
grid row — **11.97 px** on the Pixel 7 the e2e suite runs (`--vtx-px` resolves to 1.198
there, and a cell is 10 dots) — and row 24 is the *only* way a touch-only reader triggers a
Minitel verb (issue #1). So every verb on the service was a quarter-sized target, on the
one control that has no alternative. The retired `harness/probe.mjs` printed the number and
nothing ever failed on it.

§11's move does not transfer. A zone grows away from its neighbour; row 24 is the last row,
so the only direction left *inside* the grid is up, and 44 px is 3.7 of those cells — a box
that reached it would span rows 21–24 and sit over a dossier's menu, which is drawn on row
21 and outranked by the keycap's `z-index: 3`. That is precisely the overlap
`Scenario: The Home Terminal dialer's tap box does not steal taps from the menu below`
exists to catch.

**What shipped: the bar grows down, out of the grid.** The 40 × 25 frame is 1.26:1 and a
Pixel 7 is 0.45:1, so the screen is 328 px of a 915 px viewport and the black above and
below it is about 293 px each. Row 24's box takes its 44 px from the top of its own row:
12 px is the row, 14 px the CRT bezel's bottom padding, and the remaining ~18 px is the
letterbox under the screen. Nothing is drawn there and nothing else is tappable there, so
the box can only take a tap aimed at the keycap directly above it — which is why this
needed no row budget, no dead rows and no moved content.

One obstacle: `.vtx-display` is `overflow: hidden`, so the overhang was cut off at the
bezel. `src/ui/terminal/keycap-bar.css` swaps it for `overflow: clip` with
`overflow-clip-margin: 44px` — the one overflow value whose clip edge can be moved, moved
by exactly the most a keycap can ever hang by. `#app` stays `overflow: hidden`, so
`Then the terminal does not scroll` is unaffected, and `Then the screen fits the 40 by 25
grid` reads placements out of the DOM rather than off the pixels, so relaxing the clip
takes nothing away from it.

The inline `[ ENVOI ]` pills beside the two dialers had the same 12 px box and needed none
of this: they sit mid-page with free rows above and below, so `KeyPill` now takes
`touchUp` / `touchDown` exactly as `Field` does, and is given the budget of the zone it
shares a row with (two up, two down, clearing the menu below by a row on both pages).

Three alternatives, and why not:

- **Reserve rows above row 24 as dead space** on pages that paint keycaps. Three real rows,
  taken from exactly the crowded pages — a dossier prints five verbs *and* keeps its menu
  on row 21 — and it moves content a reader navigates by.
- **Lift the bar out of `<Screen>`.** The kit renders `children` only inside `.vtx-layer`,
  so placing the bar from outside means re-deriving `--vtx-px`, the 12-dot bezel and the
  cell size outside the kit: a second copy of the arithmetic `gridArea()` exists to own,
  and the bar drops out of `Then the screen fits the 40 by 25 grid`, which only measures
  what is on the grid.
- **A real key row under the screen** (the kit's `FunctionKeys`, already `min-height: 44px`,
  which this app deliberately dropped — see `src/App.test.tsx`, "fills the screen without
  on-screen button chrome"). It duplicates the keycaps row 24 already paints, and there is
  nowhere to put it: at the desktop viewport the frame is exactly `100dvh` tall
  (`--vtx-px = 720/274`), so the row could only be bought by shrinking the screen at *every*
  viewport to pay for a phone.

Measured as assertions rather than as a printout, which is the difference from §11:
`Scenario Outline: Every verb on row 24 is a thumb-sized tap target` runs over the same
seventeen pages as the fit outline, and a page that paints no keycap at all fails it rather
than passing vacuously. On the pre-fix geometry all seventeen fail, together with the
menu-tap scenario and the two pill scenarios, and nothing else does; on this one
`pnpm run e2e` is 607 passed, 0 failed, over both projects.

Not covered, for the same reason §11's `375 × 400` was not: a viewport short and wide
enough that the frame is height-bound *and* the dot is under 2 px leaves the bezel less
than the box needs, and the remainder is clipped by `#app`. The desktop project
(`--vtx-px = 2.63`) has room to spare; a landscape phone would not, and landscape is still
the third `defineBddProject` entry nobody has added (`harness/README.md`).

