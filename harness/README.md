# harness/ — retired

The three Playwright probes that lived here are gone:

| probe              | what it measured                                    | where that lives now                                             |
| ------------------ | --------------------------------------------------- | ---------------------------------------------------------------- |
| `probe.mjs`        | phone geometry: overflow, grid rows, zone tap boxes | `e2e/features/input.feature`, the `@mobile` scenarios            |
| `locale-probe.mjs` | the language switch on the served surface           | `e2e/features/locale.feature`                                    |
| `compare.mjs`      | diffed two `probe.mjs` runs                         | nothing — there is no run to diff when the claims are assertions |

```sh
pnpm run e2e        # the scenarios, headless, on desktop Chrome and a Pixel 7
pnpm run e2e:ui     # the same, in Playwright UI mode
```

The scenarios are in `e2e/features/`; `e2e/README.md` documents the step
vocabulary, the page objects, the two projects and the tags.

## Why they went

They were a _reporting_ instrument: each printed a JSON object per viewport
for a person to read, and `compare.mjs` existed because nobody could say in
advance which numbers were supposed to hold. That is the right tool for a QA
sweep and the wrong one for a regression suite — nothing failed when a number
moved unless somebody looked.

The suite under `e2e/` makes the same measurements as assertions, on the same
built app, through Playwright's own runner: `zone is drawn on row 8`,
`zone has a tap target of at least 44 pixels`, `zone is at or above the form
field ceiling`, `the terminal does not scroll`, `the screen fits the 40 by 25
grid`. They run on every push, which is the part the probes never did.

They had also gone stale: `probe.mjs` walked the index by
`ol[aria-label="Sommaire"] li:nth-child(1)` and tapped
`.app-keycap-btn[aria-label^="CORR."]`, both of which predate the current
keycap bar, and they needed a `playwright-core` and a Chromium that are not
project dependencies — so running one meant a symlink and a `CHROME_PATH`.

## What did not survive the move

Two things, recorded here rather than quietly dropped:

1. **Is a row-24 keycap really 44 px?** It is not: `.app-keycap-btn`
   (`src/ui/terminal/keycap-bar.css`) is `height: 100%` of a single grid row,
   about 12 px on a Pixel 7, where an input zone grows a five-row tap box out
   of its own row. Row 24 is the last row and `.vtx-display` clips, so a
   keycap can only grow upwards into the menu above it, which would take that
   menu's taps. The probe only _printed_ this number, so nothing ever failed
   on it. Giving row 24 a thumb-sized target is a layout change with its own
   scenarios, not a line in this file.

2. **Viewports other than the two projects.** The probes swept 375x812,
   412x915, 812x375 and five short viewports; the suite runs desktop Chrome
   and a Pixel 7 (412x915). Landscape and the short-viewport fit arithmetic
   are not covered. Adding either is a third project in
   `playwright.config.ts` — the features and steps are already shared, so it
   costs a `defineBddProject` entry and nothing else.
