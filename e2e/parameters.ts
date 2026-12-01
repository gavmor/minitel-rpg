/**
 * The parameter types a step may take, beyond Cucumber's own.
 *
 * Every one of these exists for the same reason: a scenario can name a thing
 * twice over — by what the screen prints it as, or by what the thing is for —
 * and the two readings must not collide.
 *
 * `{string}` already means *what the screen says*: it is quoted, translated,
 * and asserted as written. The types below mean *what the thing is*: they are
 * bare, upper-case, identical in every catalog, and `pages/vocabulary.ts`
 * translates them. Because none of them can begin with a quote, the two forms
 * of a step — `into the "Destinataire" zone` and `into the RECIPIENT zone` —
 * are unambiguous, which is what `{word}` was not: `{word}` is `[^\s]+`, so
 * it happily matched `"Destinataire"`, quotes and all, and generation stopped
 * on "Multiple definitions matched scenario step".
 *
 * This file is loaded by being inside `playwright.config.ts`'s `steps` glob.
 */
import { defineParameterType } from 'playwright-bdd';

/** An index, mailbox or dossier menu entry, by the action it takes. */
defineParameterType({
  name: 'entry',
  regexp: /[A-Z][A-Z0-9-]*/,
});

/** An input zone, by what it is for (`aria.zone.*`, language-neutral). */
defineParameterType({
  name: 'zone',
  regexp: /[A-Z][A-Z0-9_]*/,
});

/** A dossier reference as the bulletin prints it: `PC-4417`. */
defineParameterType({
  name: 'ref',
  regexp: /[A-Z]{1,3}-\d+/,
});

/** A dossier's public status, independent of which slot prints it. */
defineParameterType({
  name: 'state',
  regexp: /PENDING|PREVENTED|OCCURRED/,
});
