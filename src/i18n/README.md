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
