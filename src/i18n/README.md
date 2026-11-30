# src/i18n

The terminal's translation core. `@formatjs/intl` and nothing else: no
`i18next`, no `react-intl`, no component bindings. Pages here are built by
`PageBuilder` from plain TypeScript, so there is no component tree for a
provider or a hook to hang on.

## Using it

```ts
import { t, formatNumber, locale, setLocale } from '../i18n';

t('menu.bulletin');                   // "Bulletin des prévisions"
t('session.minutes', { count: 7 });   // ICU plural, in the current language
formatNumber(1234);                   // grouped the way the language groups
setLocale('en');                      // the switcher's entry point
```

`t()` reads `intl.value` on every call. Call it inside a `computed`, a
`signal` or a component and that consumer re-runs when the language changes;
call it once into a `const` at module scope and you have frozen the French.

The switcher that calls `setLocale` is `src/ui/LocaleSetting.tsx`: one
`.app__setting` button in the control block under the screen, beside the
display-speed setting. It is chrome, deliberately *outside* the 40 × 25
`Screen` — the frame is full, and a row spent on a switcher would be a row
taken from every page in every locale — so its text is not folded either.

## Decisions

- **One `createIntlCache()`** at module scope, passed into every `createIntl`.
  `intl` is a `computed`, so a locale switch builds a new immutable
  `IntlShape` — but the formatters it needs are already in the shared cache, so
  switching back and forth does not rebuild `Intl.NumberFormat` every time.
  `index.test.ts` asserts the same formatter object survives a round trip.
- **Boot language is `fr`, never `navigator.language`.** 3615 PRECOG is a
  French service; an English speaker arriving on it sees what everyone sees
  until they ask otherwise. Precedence: `?lang=` > `localStorage` > `fr`.
- **`?lang=` is temporary.** It wins at first load, but the moment the reader
  picks a language with the switcher, `setLocale` writes the choice to storage
  *and* strips `lang` from the address bar with `history.replaceState`, so a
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
  unaccented upper-case ASCII voice is a property of the *printer*, applied
  once at the render boundary in `src/ui/format.ts`, and the order there is
  **fold → wrap → pad/fit**: folding changes length (`Œ`→`OE`, `ß`→`SS`,
  `…`→`...`), so wrapping must measure the folded string.
  `index.test.ts` pins what actually arrives at that boundary.
- **Missing translations fall back to French**, not to the raw id, and are
  recorded in `missingTranslations()` so a parity suite can read the backlog.

## What is in the catalogs, and what is not

Everything the service *says* is here, keyed by page: `service.*`, `menu.*`,
`bulletin.*`, `case.*`, `journal.*`, `log.*`, `mailbox.*`, `form.*`,
`resolution.*`, `guide.*`, `tariff.*`, `hint.*`, `status.*`, `error.*`,
`setting.*`, `aria.*`, and the seeded fiction of issue 1 under
`case.4417.*` … `case.player.*`.

What is **not** here is anything that is not language: dossier references
(`PC-4418`), place codes (`PL. 92044-A`), timestamps, subject names, the
Minitel key legends (`ENVOI`, `SOMMAIRE` — they are printed on the hardware),
and whatever the subscriber typed into a form.

### Messages, not sentences

`src/game` never holds a finished string. A log entry is
`{ id: 'log.consulte', values: { actor } }`, a resolution reason is
`{ id: 'resolution.reason.read' }`, an amendment is `amendment.correction`
with its version and actor. The type is `TextRef` (`src/i18n/ids.ts`), it is a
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
columns *after* folding. Structure that must not re-flow — the rule under a
report heading, the DATE/LIEU line, the bulletin columns, the key legends of
the guide — is not in the catalog as pre-spaced text either: it is composed in
`src/ui/pages.ts` from `verbatim()` and `column()`, so a longer translation
re-pads instead of drifting out of line.

### Spacing before French punctuation

The catalogs use U+202F (narrow no-break space) before a colon, as French
typography wants, and the fold *removes* it: `Abonné\u202f:` prints `ABONNE:`,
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
after looking at the rendered 40×25 screens (`npm run dev`). Treat the French
as the source of truth; `fr.json` is also what an untranslated id falls back
to.

## Catalog parity, with upstream tooling

```
npm run i18n:verify
```

`formatjs verify` (from `@formatjs/cli`, same family as the runtime) compares
every catalog against the French source and exits non-zero on a missing or
extra key — no hand-rolled parity script. It is deliberately NOT part of
`npm test`: `en.json` is expected to lag `fr.json` while content migrates.

## What else exists upstream, and why it is not here yet

Searched before writing anything (`npm view`, the installed `.d.ts`, and the
formatjs tooling docs):

| Primitive | Where | Status |
| --- | --- | --- |
| `createIntlCache` / `createIntl` / `createFormatters` | `@formatjs/intl` | used |
| `IntlErrorCode`, `MissingTranslationError` | `@formatjs/intl` | used, for the fallback bookkeeping |
| `formatDate` / `formatNumber` on `IntlShape` | `@formatjs/intl` | used, re-exported as helpers |
| `formatjs verify --missing-keys --extra-keys` | `@formatjs/cli` | used as `npm run i18n:verify` |
| `formatjs extract` | `@formatjs/cli` | not useful here: it harvests `defaultMessage` out of source, and our catalogs are the source |
| `formatjs compile --ast` | `@formatjs/cli` | available; `createIntl` accepts `MessageFormatElement[]` messages, so catalogs can be precompiled to skip the runtime ICU parser if the bundle ever justifies it |
| `declare global { namespace FormatjsIntl { interface Message { ids } } }` | `@formatjs/intl` | deliberately not used: it would type `messages` as a *complete* `Record` of every id and reject a part-translated catalog. `MessageId = keyof typeof fr` gives the same id safety at the `t()` call site while `en.json` is still filling in. |
| `@formatjs/intl-localematcher` | sibling package | not needed for two locales with an explicit precedence rule |
