/**
 * Info page reachable via `?`.
 *
 * Lists every keyboard shortcut that replaced the on-screen buttons: the eight
 * Minitel function keys and the terminal settings (language, instant display,
 * and this info overlay).
 */
import type { FunctionKeyName } from 'videotex-ui';

import { locale, t } from '../i18n';
import type { DisplaySetting } from './display';
import { SHORTCUTS, type ShortcutEntry } from './shortcuts';
import './info-overlay.css';

export interface InfoOverlayProps {
  open: boolean;
  display: DisplaySetting;
}

const MINITEL_LABEL_ID: Record<FunctionKeyName, string> = {
  index: 'info.key.sommaire',
  guide: 'info.key.guide',
  next: 'info.key.suite',
  back: 'info.key.retour',
  repeat: 'info.key.repetition',
  correction: 'info.key.correction',
  cancel: 'info.key.annulation',
  send: 'info.key.envoi',
};

function describeShortcut(entry: ShortcutEntry, display: DisplaySetting): string {
  if (entry.group === 'minitel' && entry.minitelKey) {
    return t(MINITEL_LABEL_ID[entry.minitelKey] as Parameters<typeof t>[0]);
  }
  switch (entry.action) {
    case 'info':
      return t('info.action.info');
    case 'language':
      return `${t('control.language')}: ${t('control.language.name', {
        code: locale.value,
      })}`;
    case 'display':
      return `${t('control.display')}: ${t('control.display.value', {
        on: display.skipReveal.value ? 'yes' : 'no',
      })}`;
    default:
      return '';
  }
}

export function InfoOverlay({ open, display }: InfoOverlayProps) {
  if (!open) return null;

  const minitelShortcuts = SHORTCUTS.filter((s) => s.group === 'minitel');
  const terminalShortcuts = SHORTCUTS.filter((s) => s.group === 'terminal');

  return (
    <div
      className="app__info-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('info.title')}
    >
      <div className="app__info-panel">
        <header className="app__info-header">
          <h2 className="app__info-title">{t('info.title')}</h2>
          <span className="app__info-close-hint">{t('info.closeHint')}</span>
        </header>

        <section className="app__info-section">
          <h3 className="app__info-heading">{t('info.section.minitel')}</h3>
          <dl className="app__info-list">
            {minitelShortcuts.map((entry) => (
              <div className="app__info-row" key={entry.bindings.join(',')}>
                <dt className="app__info-key">
                  {entry.keys.map((label, i) => (
                    <>
                      {i > 0 && <span className="app__info-sep">/</span>}
                      <kbd key={label}>{label}</kbd>
                    </>
                  ))}
                </dt>
                <dd className="app__info-desc">
                  {describeShortcut(entry, display)}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="app__info-section">
          <h3 className="app__info-heading">{t('info.section.terminal')}</h3>
          <dl className="app__info-list">
            {terminalShortcuts.map((entry) => (
              <div className="app__info-row" key={entry.bindings.join(',')}>
                <dt className="app__info-key">
                  {entry.keys.map((label, i) => (
                    <>
                      {i > 0 && <span className="app__info-sep">/</span>}
                      <kbd key={label}>{label}</kbd>
                    </>
                  ))}
                </dt>
                <dd className="app__info-desc">
                  {describeShortcut(entry, display)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}
