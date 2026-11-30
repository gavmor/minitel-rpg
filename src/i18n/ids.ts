/**
 * The names of the messages, and the shape of a reference to one.
 *
 * Deliberately the smallest module in `src/i18n`: it imports the French
 * catalog and nothing else. `src/game` is framework-agnostic — it may not
 * reach for `@preact/signals` or for a formatter — but it still has to *name*
 * the lines the service prints, so what it imports is this file, as a
 * type-only import that `verbatimModuleSyntax` erases entirely.
 *
 * The rule that falls out of that: **the core stores references, not prose.**
 * A log entry holds `{ id: 'log.consulte', values: { actor } }`, never
 * "CONSULTE PAR DURAND". The string is produced at the render boundary, in
 * whatever language the reader has chosen *now* — which is why switching
 * language re-letters the entries already in the access log instead of
 * freezing the French they were written in.
 */
import fr from './fr.json';

/** Every message the service can print. The French catalog is the source of truth. */
export type MessageId = keyof typeof fr;

/** What a message's placeholders may be given. A nested ref is resolved first. */
export type TextValues = Record<string, string | number | TextRef>;

/**
 * A message, and the values its placeholders need: everything needed to print
 * one line, in any language, at any later time.
 *
 * Nesting is what makes composition translatable. `CORRECTION DEPOSEE -6 MN`
 * is `status.charged` with `what` set to another ref, so the frame and the
 * thing it frames are each a sentence in their own catalog rather than a
 * concatenation decided by French word order.
 */
export interface TextRef {
  id: MessageId;
  values?: TextValues;
}

/** True when a placeholder value is itself a message to be printed. */
export function isTextRef(value: unknown): value is TextRef {
  return typeof value === 'object' && value !== null && 'id' in value;
}
