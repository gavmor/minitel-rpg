/**
 * The terminal's translation core.
 *
 * `@formatjs/intl` only — no component bindings, no provider, no React
 * context. The pages here are built by `PageBuilder` from plain TypeScript,
 * not JSX, so a hook-shaped API would have nothing to attach to. What the rest
 * of the app gets instead is `t(id, values)`: a plain function that reads a
 * signal, so any computed, signal or component that calls it re-runs when the
 * language changes.
 *
 * Three things are deliberate:
 *
 * 1. ONE `createIntlCache()` at module scope, handed to every `createIntl`.
 *    The cache is keyed by locale *and* options, so the French formatters
 *    survive a trip through English and back; without it every switch would
 *    rebuild every `Intl.NumberFormat` the screen touches.
 * 2. `intl` is a `computed`. Switching locale makes a new, immutable
 *    `IntlShape` rather than mutating a singleton, and every reader of `t()`
 *    is subscribed to that recomputation.
 * 3. The catalogs are clean UTF-8 — accents, guillemets, curly apostrophes,
 *    and whatever `Intl` itself emits (French number formatting uses U+202F
 *    narrow no-break space, French dates use U+00A0). NOTHING here folds that
 *    to the Bureau's unaccented upper-case ASCII: folding is a property of the
 *    printer, not of the language, and it happens once at the render boundary
 *    in `src/ui/format.ts` — fold first, then wrap, because folding changes
 *    length.
 */
import { computed } from '@preact/signals';
import {
  createIntl,
  createIntlCache,
  IntlErrorCode,
  type FormatDateOptions,
  type FormatNumberOptions,
  type IntlShape,
  type OnErrorFn,
} from '@formatjs/intl';
import fr from './fr.json';
import en from './en.json';
import { DEFAULT_LOCALE, locale, type Locale } from './locale';
import {
  isTextRef,
  type MessageId,
  type TextRef,
  type TextValues,
} from './ids';

export * from './locale';
export * from './ids';

/** A catalog may be a draft: English is filled in as the content migrates. */
type Catalog = Partial<Record<MessageId, string>>;

export const catalogs: Record<Locale, Catalog> = { fr, en };

/**
 * Ids that were asked for in a locale whose catalog does not have them, i.e.
 * the untranslated backlog. They still print — `t()` falls back to the French
 * string — and the parity suite reads this to say so out loud.
 */
const missing = new Set<string>();

/** The untranslated ids seen so far, newest last. */
export function missingTranslations(): readonly string[] {
  return [...missing];
}

const onError: OnErrorFn = (err) => {
  if (err.code === IntlErrorCode.MISSING_TRANSLATION) {
    const id = /"([^"]+)"/.exec(err.message)?.[1];
    if (id !== undefined && !missing.has(id)) {
      missing.add(id);
      console.warn(
        `i18n: no ${locale.peek()} translation for "${id}"; using French.`,
      );
    }
    return;
  }
  console.error(err);
};

/** One cache for the life of the page, shared by every locale. */
const cache = createIntlCache();

export const intl = computed(() =>
  createIntl(
    {
      locale: locale.value,
      defaultLocale: DEFAULT_LOCALE,
      messages: catalogs[locale.value],
      onError,
    },
    cache,
  ),
);

/**
 * What a message's placeholders may be given — taken from the library's own
 * `formatMessage` signature rather than restated here.
 */
export type TranslationValues = NonNullable<
  Parameters<IntlShape['formatMessage']>[1]
>;

/**
 * The translated string for `id`.
 *
 * Thin on purpose: it reads `intl.value` on every call, which is what
 * subscribes the caller to locale changes. An id missing from the current
 * catalog falls back to the French text rather than printing the id.
 */
export function t(id: MessageId, values?: TranslationValues): string {
  // The rich-text overload can hand back chunks; this app has no elements to
  // interleave, so the pieces are all strings.
  const message = intl.value.formatMessage(
    { id, defaultMessage: fr[id] },
    values,
  );
  return typeof message === 'string' ? message : message.join('');
}

/**
 * The translated string for a {@link TextRef} — the form the game core stores
 * and the render boundary prints.
 *
 * Nested refs are printed first, innermost out, so a frame and the sentence it
 * frames are each translated in their own right: `status.charged` holds
 * `"{what}  -{amount}"` and `what` is itself a message, not a word glued on in
 * French order.
 */
export function text(ref: TextRef): string {
  const { id, values } = ref;
  if (!values) return t(id);
  return t(id, resolve(values));
}

function resolve(values: TextValues): TranslationValues {
  const out: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(values)) {
    out[name] = isTextRef(value) ? text(value) : value;
  }
  return out;
}

/** A date, in the reader's language. */
export function formatDate(
  value: Date | number | string,
  opts?: FormatDateOptions,
): string {
  return intl.value.formatDate(value, opts);
}

/** A number, in the reader's language. */
export function formatNumber(
  value: number | bigint,
  opts?: FormatNumberOptions,
): string {
  return intl.value.formatNumber(value, opts);
}
