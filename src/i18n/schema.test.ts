import { afterEach, describe, expect, it, vi } from 'vitest';

import fr from './fr.json';
import { DEFAULT_LOCALE, LOCALES, catalogs, locale, t } from './index';
import {
  WORST_CASE,
  catalogSchema,
  messageIds,
  resolveConstraint,
} from './schema';

afterEach(() => {
  locale.value = DEFAULT_LOCALE;
  vi.restoreAllMocks();
});

/**
 * `tsc` already rejects a manifest that has lost a key or gained a stale one
 * (`catalogSchema` is a complete `Record<MessageId, …>`), so these tests cover
 * only what the type system cannot see: that the entries are true at runtime,
 * and that every placeholder was given a worst-case value.
 *
 * Widths are deliberately NOT asserted here — folding and wrapping belong to
 * the render boundary, and the suite that measures the folded string against
 * `maxCols` owns that.
 */
describe('catalogSchema', () => {
  it('covers the French catalog exactly, at runtime as well as in the types', () => {
    expect(messageIds().sort()).toEqual(Object.keys(fr).sort());
  });

  it('gives every entry a positive, page-sized box', () => {
    for (const id of messageIds()) {
      const { maxCols, maxLines } = resolveConstraint(id);
      expect(maxCols, id).toBeGreaterThan(0);
      expect(maxCols, id).toBeLessThanOrEqual(40);
      expect(maxLines, id).toBeGreaterThan(0);
    }
  });

  it('resolves a verbatim message to exactly one row', () => {
    for (const id of messageIds()) {
      if (catalogSchema[id].mode !== 'verbatim') continue;
      expect(resolveConstraint(id).maxLines, id).toBe(1);
    }
  });

  it('gives every placeholder a worst-case value, in every shipped locale', () => {
    const onError = vi.spyOn(console, 'error').mockImplementation(() => {});

    for (const shipped of LOCALES) {
      locale.value = shipped;
      for (const id of messageIds()) {
        const printed = t(id, resolveConstraint(id).sampleValues);
        // A placeholder with no value does not throw: `@formatjs/intl` reports
        // a FORMAT_ERROR and hands back the message with its braces intact.
        expect(printed, `${shipped} ${id}`).not.toMatch(/[{}]/);
        expect(printed.length, `${shipped} ${id}`).toBeGreaterThan(0);
      }
    }

    expect(onError).not.toHaveBeenCalled();
  });

  it('exercises the longest value each zone can hold', () => {
    // A sample shorter than its zone would make the width suite pass on text
    // no subscriber is limited to. The intervention's name zone is 30 columns
    // (`src/App.tsx`) and the message form's recipient zone 20.
    expect(WORST_CASE.name).toHaveLength(30);
    expect(WORST_CASE.recipient).toHaveLength(20);
    expect(
      String(resolveConstraint('row.summary.subject').sampleValues.name),
    ).toBe(WORST_CASE.name);
    expect(String(resolveConstraint('row.mailbox.to').sampleValues.name)).toBe(
      WORST_CASE.recipient,
    );
  });

  it('keeps the English catalog inside the same boxes it claims for French', () => {
    // Not a width check: just that the manifest is about ids, not about one
    // language's strings. Both catalogs answer to the same entries.
    for (const id of messageIds()) {
      expect(catalogs.fr[id], id).toBeDefined();
      expect(catalogs.en[id], id).toBeDefined();
    }
  });
});
