# harness/

Phone-geometry probe. Not part of `pnpm test` — `vitest` runs in jsdom, which
has no layout, so the questions this answers (does the keyboard cover the ENVOI
key, does the document overflow, is a key really 44 px) need a real engine.

```sh
pnpm run build
node harness/probe.mjs            # the three viewports QA played through
node harness/probe.mjs short      # short layout viewports, for the fit arithmetic

node harness/compare.mjs before.json after.json   # what a change must not move
```

Prints one JSON object per viewport. Each viewport is walked to the message,
correction and intervention forms, submits a correction with the keyboard's own
return key, taps `CODE DE LIEU` below its drawn row, and measures at each step:

* document overflow, grid rows, the screen and `#app` boxes
* every function key's height, and which ones a nominal soft keyboard covers
* every input zone: the tap box, the row it draws on, font size, whether the
  keyboard covers it, whether its centre hit-tests to itself, and how much of
  the box a thumb can actually reach (`tappable`: clipped to the display and to
  the keyboard line, then hit-tested at both edges — a box another element
  covers does not count)
* `tapBelowCodeDeLieu`: a real touchscreen tap two pixels off the bottom of
  that zone's grown box, and which zone took the focus
* the service row, cell by cell, so the balance can be read back
* all 25 grid rows as text with their y positions and what the keyboard hides

`compare.mjs` diffs two such runs over everything a change is not supposed to
move — overflow, rows, key heights, keyboard coverage, the service row, the page
text and every zone's *drawn* row — and exits non-zero on any difference. The
tap box is deliberately excluded, since growing it is what D3 did.

Needs `playwright-core` and a Chromium binary. Neither is a project dependency:
point `CHROME_PATH` at a Chromium and make `playwright-core` resolvable, e.g.

```sh
ln -s /path/to/playwright-core node_modules/playwright-core
CHROME_PATH=/path/to/chrome node harness/probe.mjs
```

The nominal keyboard heights (365 / 320 / 225 px) and the viewports come from
QA card `t_ea95c9aa`; keeping them means a later run is comparable to that
report. They are emulation, not a physical device.
