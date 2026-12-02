import { COLS, gridArea, LAST_ROW, useScreen } from 'videotex-ui';

import { locale } from '../../i18n';
import { verbatim } from '../format';
import { ROW } from '../layout';
import './keycap-bar.css';

export interface KeycapSpec {
  /** Key legend shown in the keycap pill (e.g. "ENVOI", "SUITE", "RETOUR", "?"). */
  key: string;
  /** Short accessible/visible gloss (e.g. "open", "back", "keys"). */
  label: string;
  /** Handler invoked on click/tap. */
  onTrigger: () => void;
}

/**
 * Interactive overlay aligned to `keycapBar()` cells on row 24.
 *
 * Uses `videotex-ui`'s `gridArea()` to snap transparent, accessible `<button>`
 * hit-targets directly onto the painted keycap pills on row 24 so touch-only
 * and mouse players can trigger every Minitel verb without extra chrome.
 *
 * On row 24 — the only row it is drawn on today — each button carries
 * `app-keycap-btn--bar`, which hangs its tap box the 44 px a thumb needs below
 * the last row, out of the grid and into the bezel and the black beneath it.
 * See `keycap-bar.css` for why that direction is the only one available. A bar
 * asked for any other row keeps the kit's one-row box, because every row above
 * row 24 has a row under it that something else may be drawn on.
 */
export function KeycapBar({
  keys,
  row = ROW.HINT,
  startCol = 0,
}: {
  keys: readonly KeycapSpec[];
  row?: number;
  startCol?: number;
}) {
  const screen = useScreen();
  if (screen?.revealing || keys.length === 0) return null;

  const loc = locale.value;
  const className =
    row === LAST_ROW ? 'app-keycap-btn app-keycap-btn--bar' : 'app-keycap-btn';
  let col = startCol;
  let placed: Array<{
    spec: KeycapSpec;
    left: number;
    width: number;
  }> = [];
  let overflowed = false;

  for (const spec of keys) {
    const badge = ` ${verbatim(spec.key, loc, COLS)} `;
    const gloss = spec.label ? ` ${verbatim(spec.label, loc, COLS)}` : '';
    const width = badge.length + gloss.length;
    if (col + width > COLS) {
      overflowed = true;
      break;
    }
    placed.push({ spec, left: col, width });
    col += width + 2;
  }

  // On dense text-footer screens (e.g. CASE with 5 verbs), partition row 24
  // evenly so every Minitel verb stays reachable by touch without dropping any.
  if (overflowed) {
    const slot = Math.max(1, Math.floor((COLS - startCol) / keys.length));
    placed = keys.map((spec, i) => ({
      spec,
      left: startCol + i * slot,
      width:
        i === keys.length - 1
          ? Math.max(1, COLS - (startCol + i * slot))
          : slot,
    }));
  }

  return (
    <>
      {placed.map(({ spec, left, width }) => (
        <button
          key={`${spec.key}-${left}`}
          type="button"
          className={className}
          // Stable, translation-proof handle for the end-to-end suite. The
          // accessible name is `"<LEGEND>: <gloss>"` and the gloss is
          // translated, but an inline `<KeyPill>` can carry the same legend
          // with no gloss at all, so a name match alone is ambiguous.
          data-keycap={spec.key}
          style={gridArea(row, left, 1, width)}
          aria-label={spec.label ? `${spec.key}: ${spec.label}` : spec.key}
          onClick={spec.onTrigger}
        />
      ))}
    </>
  );
}

/**
 * Single grid-snapped interactive key pill (e.g. inline `[ ENVOI ]` beside
 * `<Dialer />`).
 *
 * A pill is drawn one grid row high, like a zone and like a keycap — about
 * 12 px on a Pixel 7 — so it needs the same tap box, and unlike row 24 it has
 * rows to grow into: it sits mid-page beside a dialer. `touchUp` / `touchDown`
 * are `Field`'s, and mean the same thing (`src/ui/Field.tsx`): the empty grid
 * rows above and below that the box may claim, counted so that it grows away
 * from whatever it must not steal a tap from. A pill beside a zone takes the
 * zone's own budget — they share a row, so they have the same rows free.
 */
export function KeyPill({
  row,
  col,
  width,
  label,
  touchUp = 0,
  touchDown = 0,
  onTrigger,
}: {
  row: number;
  col: number;
  width: number;
  label: string;
  touchUp?: number;
  touchDown?: number;
  onTrigger: () => void;
}) {
  const screen = useScreen();
  if (screen?.revealing) return null;

  const slack = touchUp + touchDown;
  const touch = {
    '--app-touch-rows': 1 + slack,
    '--app-touch-bias': slack === 0 ? 0 : touchUp / slack,
  };

  return (
    <button
      type="button"
      className="app-keycap-btn"
      // See the note on KeycapBar's own buttons: `data-keypill` separates an
      // inline pill from the row-24 keycap bar, which can print the same
      // legend at the same moment.
      data-keypill={label}
      style={{ ...touch, ...gridArea(row, col, 1, width) }}
      aria-label={label}
      onClick={onTrigger}
    />
  );
}
