/**
 * The kit's `InputField` with the phone affordances this terminal wants on
 * every form zone. It adds no behaviour of its own: the fixed-length zone, the
 * cell rendering, the cursor and the transparent native input all stay in
 * videotex-ui.
 *
 * - `digits` turns on the kit's own digit zone (`type="digits"`), which filters
 *   the value to 0-9 and already sets `inputMode="numeric"`; we restate the
 *   inputmode so the attribute is asserted here rather than assumed.
 *   3615 PRECOG has no digits-only zone today — its most numeric-looking field,
 *   the intervention's "CODE DE LIEU", holds values such as `PL. 75015-C` and a
 *   numeric keypad could not type it — so this is the one switch to flip when a
 *   digits-only zone appears.
 * - `autoCapitalize="characters"`: the service is written in capitals, and the
 *   player's answers are compared against page text that is also in capitals.
 * - `enterKeyHint="send"`: the phone's Enter key is ENVOI here (the kit lets
 *   Enter through to FunctionKeys while a zone has the focus).
 * - `touchUp` / `touchDown`: how far the zone's invisible tap box may grow out
 *   of its one grid row. See below, and src/ui/field.css.
 * - The 16 px minimum that keeps iOS from zooming the page on focus is a CSS
 *   rule on `.vtx-field-input`, in src/ui/field.css.
 */
import { InputField, type InputFieldProps } from 'videotex-ui';
import './field.css';

export interface FieldProps extends Omit<InputFieldProps, 'type'> {
  /** Digits only: filters the value and asks phones for a numeric keypad. */
  digits?: boolean;
  /**
   * Empty grid rows *above* the drawn row that this zone's tap box may claim.
   *
   * The kit draws a zone one row high — 10.7 px on a 375 px phone — which is a
   * quarter of the 44 px a thumb needs (QA `t_ea95c9aa`, D3). The box is
   * `opacity: 0` and out of flow, so it can be grown without moving anything
   * on screen; what it must not do is reach the *next* zone, or the zone
   * rendered second steals taps meant for the first.
   *
   * So a zone grows **away from its neighbour** rather than around its own
   * centre: the upper zone of a pair claims the rows above it (`touchUp`), the
   * lower zone the rows below (`touchDown`), and a lone zone splits the
   * difference. Two zones one row apart then stay disjoint at any cell size,
   * and no form has to spread its rows down towards the keyboard to make room.
   *
   * The count is the slack the *form* has on that side, in rows; the stylesheet
   * caps the result at 44 px, so asking for more rows than 44 px needs only
   * means the cap does the work at every viewport.
   */
  touchUp?: number;
  /** Empty grid rows *below* the drawn row the tap box may claim. */
  touchDown?: number;
}

export function Field({
  digits = false,
  touchUp = 0,
  touchDown = 0,
  style,
  ...props
}: FieldProps) {
  const slack = touchUp + touchDown;
  // `--app-touch-rows` sizes the box; `--app-touch-bias` says where the drawn
  // row sits inside it: 0 at the top (grows down), 1 at the bottom (grows up),
  // 0.5 centred. Custom properties on the wrapper inherit into the input.
  const touch = {
    '--app-touch-rows': 1 + slack,
    '--app-touch-bias': slack === 0 ? 0 : touchUp / slack,
  };
  return (
    <InputField
      {...props}
      type={digits ? 'digits' : 'text'}
      inputMode={digits ? 'numeric' : 'text'}
      autoCapitalize="characters"
      enterKeyHint="send"
      style={{ ...touch, ...(style as object) } as InputFieldProps['style']}
    />
  );
}
