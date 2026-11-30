/**
 * The terminal's touch controls: the eight Minitel function keys as real
 * buttons, plus the display-speed setting.
 *
 * Self-contained on purpose. It sizes and wraps its own keys and never decides
 * where it sits — the layout (portrait: under the screen; landscape: a column
 * beside it) places `.app__controls` from outside. The classes it publishes:
 *
 *   .app__controls  the whole block (keys + settings)
 *   .app__keys      the FunctionKeys row itself
 *   .app__setting   one setting button
 *
 * The settings live here rather than on the grid because the grid is 40 x 25
 * and full: a row spent on chrome is a row taken from every page, in every
 * locale. The language switcher comes first of the two — the service boots in
 * French, so a reader who cannot read the page needs the way out before
 * anything else.
 *
 * The keys are the kit's `FunctionKeys` in its `compact` layout: a wrapping
 * flex row, so the eight keys fall into two rows on a phone and one row on a
 * wide screen. They are the same component the physical keyboard drives — the
 * kit routes its window-level shortcuts and the buttons' clicks through the
 * one `onKey`, so a tap and a key press cannot drift apart.
 */
import { FunctionKeys, type FunctionKeyName } from 'videotex-ui';

import { t } from '../i18n';
import type { DisplaySetting } from './display';
import { LocaleSetting } from './LocaleSetting';
import './terminal-keys.css';

export interface TerminalKeysProps {
  onKey: (key: FunctionKeyName) => void;
  display: DisplaySetting;
}

export function TerminalKeys({ onKey, display }: TerminalKeysProps) {
  const skip = display.skipReveal.value;
  return (
    <div className="app__controls">
      <FunctionKeys
        className="app__keys"
        layout="compact"
        labels="fr"
        shortcuts
        onKey={onKey}
      />
      <LocaleSetting />
      <button
        type="button"
        className="app__setting"
        aria-pressed={skip}
        onClick={() => display.setSkipReveal(!skip)}
      >
        <span>{t('control.display')}</span>
        <span className="app__setting-value">
          {t('control.display.value', { on: skip ? 'yes' : 'no' })}
        </span>
      </button>
    </div>
  );
}
