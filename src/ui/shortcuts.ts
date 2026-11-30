/**
 * Keyboard shortcuts for the terminal, powered by `tinykeys`.
 *
 * Replaces the on-screen button chrome so the Minitel canvas can fill the
 * viewport. All eight Minitel function keys, the two terminal settings
 * (language and instant display), and the `?` info overlay are bound here.
 */
import { useEffect, useRef } from 'preact/hooks';
import { tinykeys } from 'tinykeys';
import type { FunctionKeyName } from 'videotex-ui';

import { LOCALES, locale, setLocale, type Locale } from '../i18n';
import type { DisplaySetting } from './display';

/** Next shipped locale, wrapping round. */
export function nextLocale(current: Locale): Locale {
  const index = LOCALES.indexOf(current);
  return LOCALES[(index + 1) % LOCALES.length];
}

export interface ShortcutEntry {
  /** Keycap labels shown on the `?` info page. */
  keys: readonly string[];
  /** `tinykeys` binding patterns that trigger this shortcut. */
  bindings: readonly string[];
  /** Which group in the info overlay this shortcut belongs to. */
  group: 'minitel' | 'terminal';
  /** Minitel key name, when `group === 'minitel'`. */
  minitelKey?: FunctionKeyName;
  /** Terminal action, when `group === 'terminal'`. */
  action?: 'info' | 'language' | 'display';
}

export const SHORTCUTS: readonly ShortcutEntry[] = [
  {
    keys: ['Home', 'F6'],
    bindings: ['Home', 'F6'],
    group: 'minitel',
    minitelKey: 'index',
  },
  {
    keys: ['G', 'F4'],
    bindings: ['g', 'F4'],
    group: 'minitel',
    minitelKey: 'guide',
  },
  {
    keys: ['PageDown', 'F8'],
    bindings: ['PageDown', 'F8'],
    group: 'minitel',
    minitelKey: 'next',
  },
  {
    keys: ['PageUp', 'F2'],
    bindings: ['PageUp', 'F2'],
    group: 'minitel',
    minitelKey: 'back',
  },
  {
    keys: ['End', 'F3'],
    bindings: ['End', 'F3'],
    group: 'minitel',
    minitelKey: 'repeat',
  },
  {
    keys: ['Backspace', 'F7'],
    bindings: ['Backspace', 'F7'],
    group: 'minitel',
    minitelKey: 'correction',
  },
  {
    keys: ['Esc', 'F5'],
    bindings: ['Escape', 'F5'],
    group: 'minitel',
    minitelKey: 'cancel',
  },
  {
    keys: ['Enter', 'F1'],
    bindings: ['Enter', 'F1'],
    group: 'minitel',
    minitelKey: 'send',
  },
  { keys: ['?'], bindings: ['[Shift]+?'], group: 'terminal', action: 'info' },
  { keys: ['L'], bindings: ['l'], group: 'terminal', action: 'language' },
  { keys: ['I'], bindings: ['i'], group: 'terminal', action: 'display' },
];

const FIELD_ALLOWED_KEYS = new Set([
  'Enter',
  'Escape',
  'PageUp',
  'PageDown',
  'ArrowUp',
  'ArrowDown',
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
]);

function isEditableElement(target: EventTarget | null): target is Element {
  return (
    target instanceof Element &&
    target.matches('[contenteditable],input,select,textarea')
  );
}

function isInteractiveControl(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('button, a[href], summary, [role="button"], [role="link"]') !==
      null
  );
}

export interface UseTerminalShortcutsOptions {
  onKey: (key: FunctionKeyName) => void;
  display: DisplaySetting;
  infoOpen: boolean;
  onToggleInfo: () => void;
  onCloseInfo: () => void;
}

/**
 * Bind all terminal keyboard shortcuts on `window` via `tinykeys`.
 */
export function useTerminalShortcuts(options: UseTerminalShortcutsOptions): void {
  const latest = useRef(options);
  latest.current = options;

  useEffect(() => {
    const fireMinitelKey = (key: FunctionKeyName, event: KeyboardEvent) => {
      if (latest.current.infoOpen) return;
      if (
        (event.key === 'Enter' || event.key === ' ') &&
        isInteractiveControl(event.target)
      ) {
        return;
      }
      event.preventDefault();
      latest.current.onKey(key);
    };

    const bindings: Record<string, (event: KeyboardEvent) => void> = {};

    for (const entry of SHORTCUTS) {
      let handler: ((event: KeyboardEvent) => void) | null = null;
      if (entry.group === 'minitel' && entry.minitelKey) {
        const minitelKey = entry.minitelKey;
        if (minitelKey === 'cancel') {
          handler = (event) => {
            if (latest.current.infoOpen) {
              event.preventDefault();
              latest.current.onCloseInfo();
              return;
            }
            fireMinitelKey(minitelKey, event);
          };
        } else {
          handler = (event) => fireMinitelKey(minitelKey, event);
        }
      } else if (entry.action === 'info') {
        handler = (event) => {
          event.preventDefault();
          latest.current.onToggleInfo();
        };
      } else if (entry.action === 'language') {
        handler = (event) => {
          event.preventDefault();
          setLocale(nextLocale(locale.value));
        };
      } else if (entry.action === 'display') {
        handler = (event) => {
          event.preventDefault();
          latest.current.display.setSkipReveal(
            !latest.current.display.skipReveal.value,
          );
        };
      }
      if (!handler) continue;
      for (const binding of entry.bindings) {
        bindings[binding] = handler;
      }
    }

    return tinykeys(window, bindings, {
      ignore: (event) => {
        if (event.defaultPrevented || event.repeat || event.isComposing) {
          return true;
        }
        if (isEditableElement(event.target)) {
          const inField = event.target.closest('[data-vtx-field]') !== null;
          return !(inField && FIELD_ALLOWED_KEYS.has(event.key));
        }
        return false;
      },
    });
  }, []);
}
