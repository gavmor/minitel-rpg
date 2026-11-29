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
 * - The 16 px minimum that keeps iOS from zooming the page on focus is a CSS
 *   rule on `.vtx-field-input`, in src/ui/terminal-keys.css.
 */
import { InputField, type InputFieldProps } from 'videotex-ui';

export interface FieldProps extends Omit<InputFieldProps, 'type'> {
  /** Digits only: filters the value and asks phones for a numeric keypad. */
  digits?: boolean;
}

export function Field({ digits = false, ...props }: FieldProps) {
  return (
    <InputField
      {...props}
      type={digits ? 'digits' : 'text'}
      inputMode={digits ? 'numeric' : 'text'}
      autoCapitalize="characters"
      enterKeyHint="send"
    />
  );
}
