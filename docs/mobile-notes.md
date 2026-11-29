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
