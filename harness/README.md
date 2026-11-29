# harness/

Phone-geometry probe. Not part of `npm test` — `vitest` runs in jsdom, which
has no layout, so the questions this answers (does the keyboard cover the ENVOI
key, does the document overflow, is a key really 44 px) need a real engine.

```sh
npm run build
node harness/probe.mjs            # the three viewports QA played through
node harness/probe.mjs short      # short layout viewports, for the fit arithmetic
```

Prints one JSON object per viewport. Each viewport is walked to the message,
correction and intervention forms, submits a correction with the keyboard's own
return key, and measures at each step:

* document overflow, grid rows, the screen and `#app` boxes
* every function key's height, and which ones a nominal soft keyboard covers
* every input zone: size, font size, whether the keyboard covers it, and
  whether its centre hit-tests to itself
* the service row, cell by cell, so the balance can be read back
* all 25 grid rows as text with their y positions and what the keyboard hides

Needs `playwright-core` and a Chromium binary. Neither is a project dependency:
point `CHROME_PATH` at a Chromium and make `playwright-core` resolvable, e.g.

```sh
ln -s /path/to/playwright-core node_modules/playwright-core
CHROME_PATH=/path/to/chrome node harness/probe.mjs
```

The nominal keyboard heights (365 / 320 / 225 px) and the viewports come from
QA card `t_ea95c9aa`; keeping them means a later run is comparable to that
report. They are emulation, not a physical device.
