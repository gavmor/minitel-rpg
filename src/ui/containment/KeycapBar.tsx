import { COLS, gridArea, useScreen } from 'videotex-ui';

import { locale } from '../../i18n';
import { verbatim } from '../format';
import { ROW } from '../layout';
import './keycap-bar.css';

export interface InteractiveChoice {
  /** Key legend shown in the keycap pill (e.g. "ENVOI", "SUITE", "RETOUR", "?"). */
  key: string;
  /** Short accessible/visible gloss (e.g. "open", "back", "keys"). */
  label: string;
  /** Handler invoked on click/tap. */
  onTrigger: () => void;
}

/**
 * Interactive overlay aligned to `keycapBar()` cells on row 24 (RFC-001 <Choice>).
 *
 * Uses `videotex-ui`'s `gridArea()` to snap transparent, accessible `<button>`
 * hit-targets directly onto the painted keycap pills on row 24 so touch-only
 * and mouse players can trigger every Minitel verb without extra chrome.
 */
export function KeycapBar({
  choices,
  row = ROW.HINT,
  startCol = 0,
}: {
  choices: readonly InteractiveChoice[];
  row?: number;
  startCol?: number;
}) {
  const screen = useScreen();
  if (screen?.revealing || choices.length === 0) return null;

  const loc = locale.value;
  let col = startCol;
  let placed: Array<{
    choice: InteractiveChoice;
    left: number;
    width: number;
  }> = [];
  let overflowed = false;

  for (const choice of choices) {
    const badge = ` ${verbatim(choice.key, loc, COLS)} `;
    const gloss = choice.label ? ` ${verbatim(choice.label, loc, COLS)}` : '';
    const width = badge.length + gloss.length;
    if (col + width > COLS) {
      overflowed = true;
      break;
    }
    placed.push({ choice, left: col, width });
    col += width + 2;
  }

  // On dense text-footer screens (e.g. CASE with 5 verbs), partition row 24
  // evenly so every Minitel verb stays reachable by touch without dropping any.
  if (overflowed) {
    const slot = Math.max(1, Math.floor((COLS - startCol) / choices.length));
    placed = choices.map((choice, i) => ({
      choice,
      left: startCol + i * slot,
      width:
        i === choices.length - 1
          ? Math.max(1, COLS - (startCol + i * slot))
          : slot,
    }));
  }

  return (
    <>
      {placed.map(({ choice, left, width }) => (
        <button
          key={`${choice.key}-${left}`}
          type="button"
          className="app-keycap-btn"
          style={gridArea(row, left, 1, width)}
          aria-label={
            choice.label ? `${choice.key}: ${choice.label}` : choice.key
          }
          onClick={choice.onTrigger}
        />
      ))}
    </>
  );
}

/**
 * Single grid-snapped interactive pill button (e.g. inline `[ ENVOI ]` beside `<Dialer />`).
 */
export function ChoicePill({
  row,
  col,
  width,
  label,
  onTrigger,
}: {
  row: number;
  col: number;
  width: number;
  label: string;
  onTrigger: () => void;
}) {
  const screen = useScreen();
  if (screen?.revealing) return null;

  return (
    <button
      type="button"
      className="app-keycap-btn"
      style={gridArea(row, col, 1, width)}
      aria-label={label}
      onClick={onTrigger}
    />
  );
}
