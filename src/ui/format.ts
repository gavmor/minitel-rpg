/**
 * Text helpers for a 40-column screen.
 *
 * Everything the service prints is unaccented upper-case ASCII: the Videotex G0
 * set of a Minitel 1B has accents, but the Bureau's teleprinter does not use
 * them, and the seeded content in src/game/content.ts is written that way.
 */
import { COLS } from 'videotex-ui';
import type { CaseStatus } from '../game';

/** Cut to `width` characters. */
export function fit(text: string, width: number): string {
  return text.length <= width ? text : text.slice(0, width);
}

/** Cut to `width` characters, then pad with spaces to exactly that width. */
export function pad(text: string, width: number): string {
  return fit(text, width).padEnd(width);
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

/** What the bulletin prints in the ETAT column. */
export const STATUS_LABEL: Readonly<Record<CaseStatus, string>> = {
  PENDING: 'EN COURS',
  PREVENTED: 'EMPECHE',
  OCCURRED: 'CONSTATE',
};

/** Connection time, as the service row shows it. */
export function minutes(units: number): string {
  return `${units} MN`;
}
