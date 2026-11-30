/**
 * Do the catalogs still agree with each other?
 *
 * `check.ts` asks whether each message fits its box; this asks whether the two
 * catalogs are the same catalog in two languages. Two failures it exists to
 * catch, neither of which any other suite sees:
 *
 * 1. **A key that is only in one catalog.** An id missing from `en.json`
 *    prints the French string (`src/i18n/index.ts:112` falls back on purpose,
 *    so the screen never shows a raw id) — which means a forgotten
 *    translation looks like a *working* page in English. An id that is only in
 *    `en.json` is worse than useless: `MessageId` comes from the French
 *    catalog, so nothing can ever ask for it.
 * 2. **A placeholder that drifts.** `{name}` typed as `{nmae}` in one catalog
 *    is valid ICU, formats without throwing, and prints the literal text
 *    `{nmae}` on the page — in one language only. `formatMessage` reports
 *    nothing a check can see, because the value it was handed simply went
 *    unused.
 *
 * The placeholders are read from the ICU AST rather than from a regular
 * expression over the source: a name inside a plural branch (`{count, plural,
 * one {# ligne} other {# lignes}}`) or nested in a `select` is a placeholder
 * like any other, and a regex over braces would also have to understand
 * `offset:`, `#` and escaping. `@formatjs/icu-messageformat-parser` is the
 * same parser the runtime uses, so what this suite sees is what `t()` sees.
 *
 * Each placeholder is compared with its *kind* as well as its name. A
 * `{count, number}` that became a bare `{count}` keeps the parity of names and
 * still breaks the page: four figures print as `9999` instead of the grouped
 * `9 999` the row was measured at, and `src/ui/format.ts` never gets the
 * U+202F it is there to fold.
 *
 * `pnpm run i18n:verify` (`@formatjs/cli`, `--structural-equality`) covers the
 * same ground from the command line and is kept for translators, but it is not
 * part of `pnpm test`; this is, which is why the gate lives here.
 */
import {
  TYPE,
  parse,
  type MessageFormatElement,
} from '@formatjs/icu-messageformat-parser';
import { describe, expect, it } from 'vitest';

import { catalogs, type MessageId } from './index';
import { DEFAULT_LOCALE, LOCALES } from './locale';

/** A catalog set as this file reads one — the shipped shape, or a fixture. */
type CatalogSet = Readonly<
  Record<string, Readonly<Partial<Record<MessageId, string>>>>
>;

/**
 * How a placeholder is formatted, by AST node type.
 *
 * `pound` (`#` inside a plural) and `tag` are not placeholders a caller passes
 * a value for, so they are not named here; `tag` children are still walked,
 * because a placeholder can sit inside one.
 */
const KIND: Partial<Record<TYPE, string>> = {
  [TYPE.argument]: 'text',
  [TYPE.number]: 'number',
  [TYPE.date]: 'date',
  [TYPE.time]: 'time',
  [TYPE.select]: 'select',
  [TYPE.plural]: 'plural',
};

/** Every placeholder a message takes, with the kind of value it formats. */
function placeholders(message: string): Map<string, string> {
  const found = new Map<string, string>();
  const walk = (elements: MessageFormatElement[]): void => {
    for (const element of elements) {
      const kind = KIND[element.type];
      if (kind !== undefined && 'value' in element) {
        found.set(String(element.value), kind);
      }
      if ('options' in element) {
        for (const option of Object.values(element.options)) {
          walk(option.value);
        }
      }
      if ('children' in element) walk(element.children);
    }
  };
  walk(parse(message, { captureLocation: true }));
  return found;
}

/** One message's placeholders, as a line two catalogs can be compared on. */
function signature(message: string): string {
  return [...placeholders(message)]
    .map(([name, kind]) => `${name}: ${kind}`)
    .sort()
    .join(', ');
}

/** Ids one catalog has and another does not, in both directions. */
function keyDrift(
  sets: CatalogSet,
  base = DEFAULT_LOCALE as string,
): string[] {
  const expected = Object.keys(sets[base] ?? {});
  const drift: string[] = [];
  for (const where of Object.keys(sets)) {
    if (where === base) continue;
    const ids = Object.keys(sets[where] ?? {});
    for (const id of expected) {
      if (!ids.includes(id)) drift.push(`${where} is missing "${id}"`);
    }
    for (const id of ids) {
      if (!expected.includes(id)) drift.push(`${where} has extra "${id}"`);
    }
  }
  return drift;
}

/**
 * Messages whose placeholders differ between catalogs.
 *
 * An id a catalog has not got is {@link keyDrift}'s business, not this one's:
 * reported twice, a single forgotten key would read as two different faults.
 */
function placeholderDrift(
  sets: CatalogSet,
  base = DEFAULT_LOCALE as string,
): string[] {
  const reference = sets[base] ?? {};
  const drift: string[] = [];
  for (const [id, message] of Object.entries(reference) as [
    MessageId,
    string,
  ][]) {
    const expected = signature(message);
    for (const where of Object.keys(sets)) {
      if (where === base) continue;
      const translated = sets[where]?.[id];
      if (translated === undefined) continue;
      const actual = signature(translated);
      if (actual !== expected) {
        drift.push(
          `${id}: ${base} takes [${expected}], ${where} takes [${actual}]`,
        );
      }
    }
  }
  return drift;
}

describe('the shipped catalogs', () => {
  it('names the same messages in every language', () => {
    expect(keyDrift(catalogs)).toEqual([]);
  });

  it('gives every message the same placeholders in every language', () => {
    expect(placeholderDrift(catalogs)).toEqual([]);
  });

  it('ships a catalog for every locale the switcher offers', () => {
    for (const where of LOCALES) {
      expect(Object.keys(catalogs[where]).length).toBeGreaterThan(0);
    }
    expect(Object.keys(catalogs).sort()).toEqual([...LOCALES].sort());
  });
});

/**
 * The gate above can only be trusted if it can fail. These are the four
 * mistakes a translator actually makes, put through the same two functions.
 */
describe('the parity check itself', () => {
  const id = 'row.index.subscriber' as MessageId;

  it('says nothing about a catalog that is a faithful translation', () => {
    const sets: CatalogSet = {
      fr: { [id]: 'Abonné\u202f: {name}' },
      en: { [id]: 'Subscriber: {name}' },
    };
    expect(keyDrift(sets)).toEqual([]);
    expect(placeholderDrift(sets)).toEqual([]);
  });

  it('catches a placeholder that was mistyped in one catalog', () => {
    const sets: CatalogSet = {
      fr: { [id]: 'Abonné\u202f: {name}' },
      en: { [id]: 'Subscriber: {nmae}' },
    };
    // Valid ICU, formats without error, and prints "{nmae}" to an English
    // reader: nothing but a name-set comparison sees this.
    expect(placeholderDrift(sets)).toEqual([
      `${id}: fr takes [name: text], en takes [nmae: text]`,
    ]);
  });

  it('catches a placeholder that lost its formatting', () => {
    const balance = 'header.tag.balance' as MessageId;
    const sets: CatalogSet = {
      fr: { [balance]: '{count, number} mn' },
      en: { [balance]: '{count} min' },
    };
    // Same name, different printing: 9999 instead of the grouped 9 999 the
    // nine-column header tag was measured at.
    expect(placeholderDrift(sets)).toEqual([
      `${balance}: fr takes [count: number], en takes [count: text]`,
    ]);
  });

  it('sees a placeholder that only exists inside a plural branch', () => {
    const count = 'row.index.journalCount' as MessageId;
    const sets: CatalogSet = {
      fr: {
        [count]:
          'Journal\u202f: {count, plural, one {# ligne de {actor}} other {# lignes}}',
      },
      en: {
        [count]: 'Access log: {count, plural, one {# entry} other {# entries}}',
      },
    };
    expect(placeholderDrift(sets)).toEqual([
      `${count}: fr takes [actor: text, count: plural], en takes [count: plural]`,
    ]);
  });

  it('catches a key that exists in one catalog only, in either direction', () => {
    expect(
      keyDrift({ fr: { [id]: 'Abonné\u202f: {name}' }, en: {} }),
    ).toEqual([`en is missing "${id}"`]);
    expect(
      keyDrift({
        fr: {},
        en: { [id]: 'Subscriber: {name}' },
      }),
    ).toEqual([`en has extra "${id}"`]);
  });
});
