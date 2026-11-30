# src/i18n

The terminal's translation core. `@formatjs/intl` and nothing else: no
`i18next`, no `react-intl`, no component bindings. Pages here are built by
`PageBuilder` from plain TypeScript, so there is no component tree for a
provider or a hook to hang on.

## Using it

```ts
import { t, formatNumber, locale, setLocale } from '../i18n';

t('menu.item.index.bulletin'); // "Bulletin des prévisions"
t('header.tag.balance', { count: 7 }); // ICU plural, in the current language
formatNumber(1234); // grouped the way the language groups
setLocale('en'); // the switcher's entry point
```

`t()` reads `intl.value` on every call. Call it inside a `computed`, a
`signal` or a component and that consumer re-runs when the language changes;
call it once into a `const` at module scope and you have frozen the French.

The switcher that calls `setLocale` is `src/ui/LocaleSetting.tsx`: one
`.app__setting` button in the control block under the screen, beside the
display-speed setting. It is chrome, deliberately _outside_ the 40 × 25
`Screen` — the frame is full, and a row spent on a switcher would be a row
taken from every page in every locale — so its text is not folded either.

## Decisions

- **One `createIntlCache()`** at module scope, passed into every `createIntl`.
  `intl` is a `computed`, so a locale switch builds a new immutable
  `IntlShape` — but the formatters it needs are already in the shared cache, so
  switching back and forth does not rebuild `Intl.NumberFormat` every time.
  `index.test.ts` asserts the same formatter object survives a round trip.
- **Boot language follows `?lang=` > `localStorage` > `navigator.language` > `fr`.**
  `navigator.languages` is checked in order (falling back to `navigator.language`)
  so browsers requesting a shipped locale boot in it directly, while unshipped
  languages and headless environments fall back to `fr`.
- **`?lang=` is temporary.** It wins at first load, but the moment the reader
  picks a language with the switcher, `setLocale` writes the choice to storage
  _and_ strips `lang` from the address bar with `history.replaceState`, so a
  reload keeps their choice rather than snapping back to the link. Other
  parameters (`?baud=`) and the hash survive.
- **Anything unknown is French.** Values from the URL and from storage are
  trimmed, lower-cased and cut to the language subtag (`en-US` → `en`), then
  checked against `LOCALES`. An unshipped tag never reaches `createIntl`.
- **Headless-safe.** Every `localStorage` touch is wrapped in `try`/`catch`
  (Safari private mode, strict privacy settings, Node); `document` and
  `location` are guarded by `typeof`.
- **`<html lang>` follows the signal**, through a module-scope `effect` rather
  than a line inside `setLocale`, so it holds for anything that writes
  `locale.value` directly.
- **No folding here.** The catalogs are clean UTF-8 — accents, guillemets
  (`«`), curly apostrophes (`’`) — and `Intl` adds its own (French grouping is
  U+202F narrow no-break space, French dates carry U+00A0). The Bureau's
  unaccented upper-case ASCII voice is a property of the _printer_, applied
  once at the render boundary in `src/ui/format.ts`, and the order there is
  **fold → wrap → pad/fit**: folding changes length (`Œ`→`OE`, `ß`→`SS`,
  `…`→`...`), so wrapping must measure the folded string.
  `index.test.ts` pins what actually arrives at that boundary, and
  `src/ui/frame.test.tsx` measures what leaves it: the composed screen — the
  page *plus* every overlaid kit component — rebuilt from the DOM and checked
  at 40 × 25 printable ASCII, every page, both locales, worst-case values.
- **Missing translations fall back to French**, not to the raw id, and are
  recorded in `missingTranslations()` so a parity suite can read the backlog.

## What is in the catalogs, and what is not

### One key per place on the screen

Keys name a **slot**, not a word. `menu.item.index.message` is the index's
third menu item; `menu.item.mailbox.message` is the mailbox's. Both read
«Déposer un message» in French today, and they are still two keys.

That is not redundancy. A translation of one string is 15–35% longer or
shorter than its French, and every slot has a different number of columns to
absorb the difference. Share one key between a 39-column hint row and a
35-column menu label and the catalog has silently bound the roomy slot to the
tight one: the translator shortens the string until it fits the worst case,
and the screen that had room prints the abbreviation too. The service already
had this bug — English `AVERTED` for `PREVENTED`, forced by the eight columns
a bulletin row leaves after a reference and a subject, and printed on the
dossier page that had eleven columns spare. Four slots show a dossier's
state, so there are four sets of keys for it:

| Slot                  | Keys                     | Columns |
| --------------------- | ------------------------ | ------- |
| bulletin row          | `menu.state.*`           | 8       |
| dossier status line   | `row.case.state.*`       | 9       |
| form summary block    | `row.summary.state.*`    | 9       |
| resolution change row | `row.resolution.state.*` | 9       |

The prefixes, each one a region of the 40 × 25 frame:

| Prefix                           | Where it lands                                                |
| -------------------------------- | ------------------------------------------------------------- |
| `title.*`                        | the double-size `Title`, rows 3-4 of the index — 19 characters, because each is two cells wide |
| `header.title.*`                 | the blue header's title field, row 1, 28 columns              |
| `header.tag.*`                   | the blue header's right-hand tag, row 1, 9 columns            |
| `menu.item.*`                    | a kit `Menu` label, 35 columns from column 4                  |
| `menu.column.*`                  | the bulletin's column headings, row 3                         |
| `menu.state.*`                   | a dossier's state inside a bulletin row, 8 columns            |
| `row.*`                          | one verbatim row of a page body, keyed by page then slot      |
| `prose.*`                        | a paragraph that `wrap()` reflows, keyed the same way         |
| `report.*`                       | the majority report's composed header block, 40 columns       |
| `form.label.*`                   | a label printed with an input zone                            |
| `log.*`                          | a published access-log line, indented under its stamp         |
| `guide.key.*` / `guide.tariff.*` | a key legend's gloss; one tariff cell                         |
| `footer.hint.*`                  | the hint row, row 24                                          |
| `status.*`                       | the service row, row 0                                        |
| `control.*`                      | the settings under the screen — off the grid, unfolded        |
| `aria.*`                         | accessible names — announced, never printed                   |
| `content.*`                      | the seeded fiction of issue 1                                 |
| `unit.*`                         | a quantity nested into another message, not a slot of its own |

Every one of them is bound to a measured box in `schema.ts`, and
`pnpm run check:i18n` renders each at its worst-case values and fails on the
column that would be lost. A new key is a new entry there; the `Record<MessageId, …>`
type makes it impossible to add one without.

Two keys are deliberately shared across four pages: `row.form.cost` and
`row.form.keyboardHint`. Those are one slot on one template — the same call,
the same row, the same 39 columns on all four forms — and four ids would be
four names for one place, which is the same mistake pointing the other way.

### What is not language

Everything the service _says_ is here. What is **not** is anything that is not
language: dossier references (`PC-4418`), place codes (`PL. 92044-A`),
timestamps, subject names, the Minitel key legends (`ENVOI`, `SOMMAIRE` — they
are printed on the hardware), and whatever the subscriber typed into a form.

### Messages, not sentences

`src/game` never holds a finished string. A log entry is
`{ id: 'log.consulte', values: { actor } }`, a resolution reason is
`{ id: 'prose.resolution.reason.read' }`, an amendment is
`content.amendment.correction` with its version and actor. The type is
`TextRef` (`src/i18n/ids.ts`), it is a
**type-only** import on the core side so no formatter and no signal library
leaks into `src/game`, and `text(ref)` turns it into characters at the render
boundary.

That is not purity for its own sake: it is the only reason a language switch
re-letters the access log, the resolution report and the amendment trail that
were written several minutes — and possibly one language — ago.

`values` may hold another `TextRef`, and `text()` resolves the inner one
first. `CORRECTION DEPOSEE  -6 MN` is `status.charged` (`"{what}  -{amount}"`)
wrapping `status.done.correction` and `unit.minutes`, so a language that puts
the price first can say so in its own catalog.

### No message is pre-wrapped

A catalog entry holds a whole paragraph. The only `\n` in one is a paragraph
break, and `wrap()` at the render boundary does the line breaking at 40
columns _after_ folding. Structure that must not re-flow — the rule under a
report heading, the DATE/LIEU line, the bulletin columns, the key legends of
the guide — is not in the catalog as pre-spaced text either: it is composed in
`src/ui/pages.ts` from `verbatim()` and `column()`, so a longer translation
re-pads instead of drifting out of line.

### Spacing before French punctuation

The catalogs use U+202F (narrow no-break space) before a colon, as French
typography wants, and the fold _removes_ it: `Abonné\u202f:` prints `ABONNE:`,
which is what the page printed before the migration. Before `?` and `!` the
catalogs use an ordinary space, which the fold keeps: `cette page ?` prints
`PAGE ?`. The rule is in `FRENCH_SPACING` in `src/ui/format.ts`.

## Intentional differences from the pre-catalog French

The page renders as it did, with these deliberate exceptions:

- **Elisions have their apostrophe back.** `JOURNAL D ACCES` is now
  `JOURNAL D'ACCES`, `FIN D EDITION` is `FIN D'EDITION`, `CONFIRMEZ-VOUS L
ANNULATION` is `CONFIRMEZ-VOUS L'ANNULATION`. The old pages dropped the
  apostrophe because the author was typing ASCII by hand; the catalog writes
  `’` and the fold turns it into `'`.
- **Counts are declined, not suffixed.** `JOURNAL D ACCES: 0 LIGNE(S)` is now
  `JOURNAL D'ACCES: AUCUNE LIGNE`, then `1 LIGNE`, then `N LIGNES` — ICU
  `=0` / `one` / `other`. Same for the player's own page, which used to read
  `ETABLI SUR 1 CONSULTATION(S) PORTEES`.
- **The majority report's heading follows the page's current version.** It
  used to be frozen in the seed text, so a corrected PC-4418 still printed
  `VERSION 3` while its header said `V4`. The amendment rubric is the history;
  the heading is the page as it stands.
- **Prose re-wraps.** Paragraphs that were hand-broken now break wherever 40
  columns falls, so a line or two differs on the resolution and precog pages.
  The precog readings lost their hand-wrapped mid-sentence line breaks.
- **ARIA labels have their accents.** `Bulletin des previsions` is now
  `Bulletin des prévisions`: nothing reads a label aloud through the
  teleprinter.
- **The display setting speaks the catalog.** `AFFICHAGE INSTANTANE / OUI` is
  now `Affichage instantané / Oui`, like the language switcher beside it —
  both are chrome outside the 40 × 25 frame and neither is folded.

## The English catalog is a FIRST DRAFT, not reviewed

`en.json` was written alongside `fr.json` to exercise parity, live
reactivity and cross-locale layout. It is the Bureau's terse voice as far as
that goes, but **nobody has reviewed the English copy**. Expect to tighten it
after looking at the rendered 40×25 screens (`pnpm run dev`). Treat the French
as the source of truth; `fr.json` is also what an untranslated id falls back
to.

## Catalog parity

Two gates, and they overlap on purpose.

`src/i18n/parity.test.ts` runs with `pnpm test`. It parses every message in
every catalog with `@formatjs/icu-messageformat-parser` — the runtime's own
parser — and fails when the catalogs stop naming the same ids, or when one
message's placeholders drift from another's. A `{name}` typed `{nmae}` is
valid ICU, formats without an error, and prints the braces on the page in one
language only; a `{count, number}` that lost its `number` prints `9999` where
the row was measured at `9 999`. Both are set comparisons, not regexes over
braces, so a placeholder inside a plural branch counts like any other.

```
pnpm run i18n:verify
```

is the same ground from the command line, for a translator working outside
the suite: `formatjs verify` (from `@formatjs/cli`) with `--missing-keys
--extra-keys --structural-equality` against the French source. It stays a
separate command rather than a `pretest` hook — the suite is the gate, this
is the tool.

## What else exists upstream, and why it is not here yet

Searched before writing anything (`npm view`, the installed `.d.ts`, and the
formatjs tooling docs):

| Primitive                                                                 | Where            | Status                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createIntlCache` / `createIntl` / `createFormatters`                     | `@formatjs/intl` | used                                                                                                                                                                                                                                          |
| `IntlErrorCode`, `MissingTranslationError`                                | `@formatjs/intl` | used, for the fallback bookkeeping                                                                                                                                                                                                            |
| `formatDate` / `formatNumber` on `IntlShape`                              | `@formatjs/intl` | used, re-exported as helpers                                                                                                                                                                                                                  |
| `formatjs verify --missing-keys --extra-keys`                             | `@formatjs/cli`  | used as `pnpm run i18n:verify`                                                                                                                                                                                                                |
| `formatjs extract`                                                        | `@formatjs/cli`  | not useful here: it harvests `defaultMessage` out of source, and our catalogs are the source                                                                                                                                                  |
| `formatjs compile --ast`                                                  | `@formatjs/cli`  | available; `createIntl` accepts `MessageFormatElement[]` messages, so catalogs can be precompiled to skip the runtime ICU parser if the bundle ever justifies it                                                                              |
| `declare global { namespace FormatjsIntl { interface Message { ids } } }` | `@formatjs/intl` | deliberately not used: it would type `messages` as a _complete_ `Record` of every id and reject a part-translated catalog. `MessageId = keyof typeof fr` gives the same id safety at the `t()` call site while `en.json` is still filling in. |
| `@formatjs/intl-localematcher`                                            | sibling package  | not needed for two locales with an explicit precedence rule                                                                                                                                                                                   |
