/**
 * Text helpers for a 40-column screen, and the render boundary that gives the
 * Bureau its voice.
 *
 * The Videotex G0 set of a Minitel 1B has accents; the Bureau's teleprinter
 * does not use them. Everything the service *prints on a page* is therefore
 * unaccented upper-case ASCII. That is a property of the printer, not of the
 * text: catalogs stay clean UTF-8 French and English, `t()` returns them
 * untouched, and the folding happens here, once, when a page is drawn.
 *
 * The pipeline is strictly **fold -> wrap -> pad/fitWidth**:
 *
 * 1. {@link fold} upper-cases and transliterates. It changes length — `Œ` is
 *    two characters, `…` is three — so nothing may measure the raw string.
 * 2. {@link wrap} breaks the folded string at 40 columns.
 * 3. {@link pad} / {@link fitWidth} cut folded text to a column width.
 *
 * {@link prose}, {@link verbatim} and {@link column} are those three orders
 * packaged, so a caller cannot get them the wrong way round. Wrapped prose and
 * verbatim rows are deliberately separate entry points: tables, rules and the
 * column-aligned bulletin must never be re-flowed by `wrap()`.
 *
 * Nothing outside the page body is folded. The page title (`document.title`),
 * ARIA labels and error messages are prose for a human or a screen reader, and
 * they stay in mixed-case accented French — which is why folding lives in
 * {@link FoldingPageBuilder} (the page-body path) rather than in `t()`.
 */
import { type AttributesInput, COLS, PageBuilder } from 'videotex-ui';
import type { CaseStatus } from '../game';
import { type Locale, locale, type MessageId, t } from '../i18n';

/**
 * How a character the teleprinter does not have is spelled out.
 *
 * Applied *after* `toLocaleUpperCase(locale)`, so the keys are upper-case (or
 * caseless). Three groups:
 *
 * - Letters French and English content actually uses, plus the ligatures and
 *   strokes that have no accent to drop: `Œ`, `Æ`, `ß`, `Ø`, `Ł`, `Þ`, `Ð`.
 * - Spaces `Intl` emits. `Intl.NumberFormat('fr')` groups with U+202F and
 *   `Intl.DateTimeFormat('fr')` separates with U+00A0; both would otherwise
 *   reach the screen as a non-ASCII cell.
 * - Typography that clean UTF-8 catalogs carry: guillemets, curly quotes, the
 *   apostrophe French prose is full of, dashes and the ellipsis.
 *
 * `°` becomes `.` because that is how the service already writes an issue
 * number (`N.4`, see `src/ui/pages.ts`).
 *
 * An accented letter *not* listed still folds: {@link fold} strips combining
 * marks afterwards, so `Ǎ` -> `A` with no entry of its own. Characters that
 * are neither mapped nor accented survive on purpose, and the per-row ASCII
 * assertion in the render tests then fails loudly instead of letting a tofu
 * box onto the screen.
 */
export const FOLD_MAP: Readonly<Record<string, string>> = {
  // --- letters ---
  À: 'A',
  Á: 'A',
  Â: 'A',
  Ã: 'A',
  Ä: 'A',
  Å: 'A',
  Æ: 'AE',
  Ç: 'C',
  È: 'E',
  É: 'E',
  Ê: 'E',
  Ë: 'E',
  Ì: 'I',
  Í: 'I',
  Î: 'I',
  Ï: 'I',
  Ð: 'D',
  Đ: 'D',
  Ñ: 'N',
  Ò: 'O',
  Ó: 'O',
  Ô: 'O',
  Õ: 'O',
  Ö: 'O',
  Ø: 'O',
  Œ: 'OE',
  Ù: 'U',
  Ú: 'U',
  Û: 'U',
  Ü: 'U',
  Ý: 'Y',
  Ÿ: 'Y',
  Þ: 'TH',
  Š: 'S',
  Ž: 'Z',
  Ł: 'L',
  ß: 'SS',
  ẞ: 'SS',
  // --- spaces Intl emits, and invisibles ---
  '\u00A0': ' ', // no-break space (fr dates, currency)
  '\u202F': ' ', // narrow no-break space (fr group separator)
  '\u2009': ' ', // thin space
  '\u2007': ' ', // figure space
  '\u2028': ' ', // line separator
  '\u2029': ' ', // paragraph separator
  '\u200B': '', // zero-width space
  '\u2060': '', // word joiner
  '\u00AD': '', // soft hyphen
  // --- typography ---
  '«': '"',
  '»': '"',
  '‹': "'",
  '›': "'",
  '“': '"',
  '”': '"',
  '„': '"',
  '‟': '"',
  '‘': "'",
  '’': "'",
  '‚': "'",
  '‛': "'",
  '′': "'",
  '″': '"',
  '‐': '-',
  '‑': '-',
  '‒': '-',
  '–': '-',
  '—': '-',
  '―': '-',
  '−': '-',
  '…': '...',
  '•': '-',
  '·': '.',
  '°': '.',
  '№': 'N.',
  '€': 'EUR',
  '×': 'X',
  '÷': '/',
  '©': '(C)',
  '®': '(R)',
  '™': '(TM)',
};

/** Combining marks left behind once a letter is decomposed. */
const COMBINING = /[\u0300-\u036F]/g;

/**
 * French spacing that only exists because of the punctuation around it: the
 * space inside a pair of guillemets, and the thin or no-break space a French
 * typographer puts before a high mark (`;`, `:`, `!`, `?`).
 *
 * `« cœur »` is one word quoted, not a quote with a space in it, so it must
 * reach the screen as `"COEUR"` — two columns of a 40-column row are not
 * spare. An ordinary space before a high mark is left alone: that one is the
 * writer's, and English prose uses it for other things.
 */
const FRENCH_SPACING =
  /(?<=[«‹])[\u0020\u00A0\u202F\u2009]+|[\u0020\u00A0\u202F\u2009]+(?=[»›])|[\u00A0\u202F\u2009]+(?=[;:!?])/g;

/**
 * The Bureau's voice: upper-case, unaccented, printable ASCII.
 *
 * Call it before measuring anything — it changes length. `where` picks the
 * upper-casing rules; it defaults to the language the terminal is printing in
 * right now, which is also the language the text came out of `t()` in.
 */
export function fold(text: string, where: string = locale.value): string {
  const upper = text
    .toLocaleUpperCase(where)
    .normalize('NFC')
    .replace(FRENCH_SPACING, '');
  let out = '';
  for (const char of upper) out += FOLD_MAP[char] ?? char;
  return out.normalize('NFD').replace(COMBINING, '').normalize('NFC');
}

/** Cut to `width` characters. */
export function fitWidth(text: string, width: number): string {
  return text.length <= width ? text : text.slice(0, width);
}

/** Cut to `width` characters, then pad with spaces to exactly that width. */
export function pad(text: string, width: number): string {
  return fitWidth(text, width).padEnd(width);
}

/** Word-wrap, keeping explicit line breaks and blank lines. */
export function wrap(text: string, width: number = COLS): string[] {
  return text.split('\n').flatMap((line) => wrapLine(line, width));
}

function wrapLine(line: string, width: number): string[] {
  if (line.length <= width) return [line];
  const out: string[] = [];
  let rest = line;
  while (rest.length > width) {
    const space = rest.lastIndexOf(' ', width);
    const cut = space > 0 ? space : width;
    out.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  if (rest.length > 0) out.push(rest);
  return out;
}

/**
 * Prose for the page body: folded, then wrapped, so `wrap()` measures the
 * folded width and no row can overflow. Explicit newlines are kept.
 */
export function prose(
  text: string,
  where: string = locale.value,
  width: number = COLS,
): string[] {
  return wrap(fold(text, where), width);
}

/**
 * A line that must keep its shape — a rule, a table row, a key legend.
 * Folded and cut, never re-flowed.
 */
export function verbatim(
  text: string,
  where: string = locale.value,
  width: number = COLS,
): string {
  return fitWidth(fold(text, where), width);
}

/** One fixed-width column of a table row: folded first, so columns line up. */
export function column(
  text: string,
  width: number,
  where: string = locale.value,
): string {
  return pad(fold(text, where), width);
}

/**
 * A `PageBuilder` that prints like the Bureau's teleprinter.
 *
 * Every `print()` is folded on its way to the page, so a page function cannot
 * forget to do it and a catalog string cannot smuggle a curly apostrophe onto
 * the screen. Width-sensitive callers still fold *first* (see {@link prose},
 * {@link verbatim}, {@link column} and {@link FoldingPageBuilder.fold}):
 * folding here, after a `pad()`, would come too late to line columns up. This
 * is the safety net, not the measurement.
 *
 * It covers the page body only. The components laid over the page, the page
 * title and the ARIA labels never pass through a `PageBuilder`.
 */
export class FoldingPageBuilder extends PageBuilder {
  /** The locale whose upper-casing rules this page is printed with. */
  readonly locale: Locale;

  constructor(where: Locale = locale.value, base?: AttributesInput) {
    super(base);
    this.locale = where;
  }

  /** {@link fold}, in this page's locale. Use it before `pad()` or `fitWidth()`. */
  fold(text: string): string {
    return fold(text, this.locale);
  }

  override print(text: string, attrs?: AttributesInput): this {
    return super.print(this.fold(text), attrs);
  }
}

/**
 * The four places a dossier's state is printed, and the ids each one uses.
 *
 * One key per slot, not one key per state: the bulletin row has eight columns
 * for the word (seven of reference and nineteen of subject take the rest),
 * while the dossier's own row, a form's summary block and the resolution
 * page's change row have nine and are under no pressure at all. A single
 * `status.prevented` shared by all four would bind the roomy three to the
 * tight one, and English would print `AVERTED` on a page with room for
 * `PREVENTED` — which is exactly what it did before this split.
 */
export type StateSlot = 'menu' | 'case' | 'summary' | 'resolution';

const STATE_MESSAGE: Readonly<
  Record<StateSlot, Readonly<Record<CaseStatus, MessageId>>>
> = {
  menu: {
    PENDING: 'menu.state.pending',
    PREVENTED: 'menu.state.prevented',
    OCCURRED: 'menu.state.occurred',
  },
  case: {
    PENDING: 'row.case.state.pending',
    PREVENTED: 'row.case.state.prevented',
    OCCURRED: 'row.case.state.occurred',
  },
  summary: {
    PENDING: 'row.summary.state.pending',
    PREVENTED: 'row.summary.state.prevented',
    OCCURRED: 'row.summary.state.occurred',
  },
  resolution: {
    PENDING: 'row.resolution.state.pending',
    PREVENTED: 'row.resolution.state.prevented',
    OCCURRED: 'row.resolution.state.occurred',
  },
};

/**
 * The public status of a case as `slot` prints it, in the reader's language
 * and still unfolded.
 */
export function statusLabel(status: CaseStatus, slot: StateSlot): string {
  return t(STATE_MESSAGE[slot][status]);
}

/**
 * Connection time, in the reader's language and still unfolded — `minutes(7)`
 * is `7 mn` in French and `7 min` in English, and the caller folds it.
 *
 * The count goes through ICU's `number`, so a four-figure balance is grouped
 * the way each language groups; French grouping is U+202F, which is exactly
 * the kind of character {@link FOLD_MAP} exists to turn back into a space.
 */
export function minutes(units: number): string {
  return t('unit.minutes', { count: units });
}
