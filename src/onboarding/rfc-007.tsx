/**
 * RFC-007: Elementary Terminal Onboarding via Silent Affordances.
 *
 * Five constrained single-verb screens teaching the Minitel 1B grammar by
 * direct operation on desktop keyboards and touch devices alike:
 *   1. MISE SOUS TENSION   (LOCAL, 0 mn)         -> ENVOI
 *   2. FEUILLETAGE 1/2-2/2 (LOCAL, 0 mn)         -> SUITE / RETOUR / SOMMAIRE
 *   3. COMPOSEUR           (LOCAL, 0 mn)         -> <Dialer> 3611 + CORRECTION + ENVOI
 *   4. ZONE DE SAISIE      (3611 ANNUAIRE, 0 mn) -> <Field> PRECOG + <Dialer> 3615 PRECOG
 *   5. COMPTEUR & ANNUL.   (3615 PRECOG, 10 mn)  -> free ANNULATION (0 mn) vs ENVOI (-1 mn)
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { COLS, Screen, StatusRow } from 'videotex-ui';

import { locale } from '../i18n';
import { framedBox, keycapBar } from '../ui/chrome';
import { Dialer } from '../ui/Dialer';
import { Field } from '../ui/Field';
import { FoldingPageBuilder } from '../ui/format';
import { COL, ROW } from '../ui/layout';
import { KeycapBar, type KeycapSpec } from '../ui/terminal';
import type { OnboardingTrackProps } from './types';

type ScreenId =
  | 'POWER_ON'
  | 'PAGINATION'
  | 'DIALER'
  | 'DIRECTORY'
  | 'METERED_GATE';

type MinitelVerb = 'send' | 'next' | 'back' | 'index' | 'correction' | 'cancel';

type FlashId =
  | 'PRESS_SEND'
  | 'PAGE_START'
  | 'SEE_NEXT'
  | 'PRESS_NEXT'
  | 'PAGE_END'
  | 'PRESS_INDEX'
  | 'FIELD_CLEARED'
  | 'UNKNOWN_3611'
  | 'EMPTY_FIELD'
  | 'UNKNOWN_PRECOG'
  | 'UNKNOWN_3615_PRECOG'
  | 'CANCELED_FREE'
  | 'LINE_OK_CHARGED'
  | 'CANCEL_OR_SEND';

function formatFlash(id: FlashId, en: boolean): string {
  switch (id) {
    case 'PRESS_SEND':
      return en ? 'PRESS ENVOI' : 'APPUYER ENVOI';
    case 'PAGE_START':
      return en ? 'START OF PAGE' : 'DEBUT DE PAGE';
    case 'SEE_NEXT':
      return en ? 'SEE SUITE' : 'VOIR SUITE';
    case 'PRESS_NEXT':
      return en ? 'PRESS SUITE' : 'APPUYER SUITE';
    case 'PAGE_END':
      return en ? 'END OF PAGE' : 'FIN DE PAGE';
    case 'PRESS_INDEX':
      return en ? 'PRESS SOMMAIRE' : 'APPUYER SOMMAIRE';
    case 'FIELD_CLEARED':
      return en ? 'FIELD CLEARED' : 'ZONE EFFACEE';
    case 'UNKNOWN_3611':
      return en ? 'UNKNOWN NUMBER  TRY 3611' : 'NUMERO INCONNU  ESSAYER 3611';
    case 'EMPTY_FIELD':
      return en ? 'EMPTY FIELD' : 'SAISIE VIDE';
    case 'UNKNOWN_PRECOG':
      return en ? 'UNKNOWN  TRY PRECOG' : 'INCONNU  ESSAYER PRECOG';
    case 'UNKNOWN_3615_PRECOG':
      return en ? 'UNKNOWN  TRY 3615 PRECOG' : 'INCONNU  ESSAYER 3615 PRECOG';
    case 'CANCELED_FREE':
      return en ? 'CANCELED  0 MIN' : 'ANNULE  0 MN';
    case 'LINE_OK_CHARGED':
      return en ? 'LINE OK  -1 MIN' : 'LIGNE OK  -1 MN';
    case 'CANCEL_OR_SEND':
      return en ? 'ANNULATION OR ENVOI' : 'ANNULATION OU ENVOI';
  }
}

const DIALER_ROW = 9;
const DIRECTORY_FIELD_ROW = 9;
const DIRECTORY_DIALER_ROW = 11;

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, ' ');
}

export function Onboarding007({
  baud,
  skipReveal,
  paused = false,
  onCompleteOnboarding,
  onHandoff,
}: OnboardingTrackProps) {
  const en = locale.value === 'en';
  const [screen, setScreen] = useState<ScreenId>('POWER_ON');
  const [cardPage, setCardPage] = useState<0 | 1>(0);
  const [dialCode, setDialCode] = useState('');
  const [query, setQuery] = useState('');
  const [directoryFound, setDirectoryFound] = useState(false);
  const [units, setUnits] = useState(0);
  const [flash, setFlash] = useState<FlashId | null>(null);

  const handleKey = (verb: MinitelVerb): void => {
    switch (screen) {
      case 'POWER_ON': {
        if (verb === 'send') {
          setScreen('PAGINATION');
          setCardPage(0);
          setFlash(null);
        } else {
          setFlash('PRESS_SEND');
        }
        return;
      }

      case 'PAGINATION': {
        if (cardPage === 0) {
          if (verb === 'next') {
            setCardPage(1);
            setFlash(null);
          } else if (verb === 'back') {
            setFlash('PAGE_START');
          } else if (verb === 'index') {
            setFlash('SEE_NEXT');
          } else {
            setFlash('PRESS_NEXT');
          }
        } else {
          if (verb === 'back') {
            setCardPage(0);
            setFlash(null);
          } else if (verb === 'index') {
            setScreen('DIALER');
            setDialCode('');
            setFlash(null);
          } else if (verb === 'next') {
            setFlash('PAGE_END');
          } else {
            setFlash('PRESS_INDEX');
          }
        }
        return;
      }

      case 'DIALER': {
        if (verb === 'correction') {
          setDialCode((v) => v.slice(0, -1));
          setFlash(null);
          return;
        }
        if (verb === 'cancel') {
          setDialCode('');
          setFlash('FIELD_CLEARED');
          return;
        }
        if (verb === 'send') {
          if (normalizeCode(dialCode) === '3611') {
            setScreen('DIRECTORY');
            setQuery('');
            setDialCode('');
            setDirectoryFound(false);
            setFlash(null);
          } else {
            setFlash('UNKNOWN_3611');
          }
          return;
        }
        setFlash('PRESS_SEND');
        return;
      }

      case 'DIRECTORY': {
        if (!directoryFound) {
          if (verb === 'correction') {
            setQuery((v) => v.slice(0, -1));
            setFlash(null);
            return;
          }
          if (verb === 'cancel') {
            setQuery('');
            setFlash('FIELD_CLEARED');
            return;
          }
          if (verb === 'send') {
            const norm = normalizeCode(query);
            if (!norm) {
              setFlash('EMPTY_FIELD');
            } else if (norm === 'PRECOG') {
              setDirectoryFound(true);
              setDialCode('');
              setFlash(null);
            } else {
              setFlash('UNKNOWN_PRECOG');
            }
            return;
          }
          setFlash('PRESS_SEND');
          return;
        }

        if (verb === 'correction') {
          setDialCode((v) => v.slice(0, -1));
          setFlash(null);
          return;
        }
        if (verb === 'cancel') {
          setDialCode('');
          setFlash('FIELD_CLEARED');
          return;
        }
        if (verb === 'send') {
          const norm = normalizeCode(dialCode);
          if (norm === '3615 PRECOG' || norm === '3615PRECOG') {
            setScreen('METERED_GATE');
            setUnits(10);
            setFlash(null);
          } else {
            setFlash('UNKNOWN_3615_PRECOG');
          }
          return;
        }
        setFlash('PRESS_SEND');
        return;
      }

      case 'METERED_GATE': {
        if (verb === 'cancel') {
          setFlash('CANCELED_FREE');
          return;
        }
        if (verb === 'send') {
          setUnits((u) => Math.max(0, u - 1));
          setFlash('LINE_OK_CHARGED');
          onCompleteOnboarding();
          onHandoff({ kind: 'LIVE' });
          return;
        }
        setFlash('CANCEL_OR_SEND');
        return;
      }
    }
  };

  const handleKeyRef = useRef(handleKey);
  handleKeyRef.current = handleKey;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        e.key === 'l' ||
        e.key === 'L' ||
        e.key === 'i' ||
        e.key === 'I' ||
        e.key === '?'
      ) {
        return;
      }
      const inInput =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement;

      switch (e.key) {
        case 'Enter':
          e.preventDefault();
          handleKeyRef.current('send');
          return;
        case 'Escape':
          e.preventDefault();
          handleKeyRef.current('cancel');
          return;
        case 'PageDown':
          e.preventDefault();
          handleKeyRef.current('next');
          return;
        case 'PageUp':
          e.preventDefault();
          handleKeyRef.current('back');
          return;
        case 'Home':
          if (inInput) return;
          e.preventDefault();
          handleKeyRef.current('index');
          return;
        case 'Backspace':
          if (inInput) return;
          e.preventDefault();
          handleKeyRef.current('correction');
          return;
        default:
          return;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [paused]);

  const keys: KeycapSpec[] = useMemo(() => {
    switch (screen) {
      case 'POWER_ON':
        return [
          {
            key: 'ENVOI',
            label: '',
            onTrigger: () => handleKeyRef.current('send'),
          },
        ];
      case 'PAGINATION':
        return cardPage === 0
          ? [
              {
                key: 'SUITE',
                label: '',
                onTrigger: () => handleKeyRef.current('next'),
              },
            ]
          : [
              {
                key: 'RETOUR',
                label: '',
                onTrigger: () => handleKeyRef.current('back'),
              },
              {
                key: 'SOMMAIRE',
                label: '',
                onTrigger: () => handleKeyRef.current('index'),
              },
            ];
      case 'DIALER':
        return [
          {
            key: 'CORRECTION',
            label: '',
            onTrigger: () => handleKeyRef.current('correction'),
          },
          {
            key: 'ENVOI',
            label: '',
            onTrigger: () => handleKeyRef.current('send'),
          },
        ];
      case 'DIRECTORY':
        return [
          {
            key: 'CORRECTION',
            label: '',
            onTrigger: () => handleKeyRef.current('correction'),
          },
          {
            key: 'ANNULATION',
            label: '',
            onTrigger: () => handleKeyRef.current('cancel'),
          },
          {
            key: 'ENVOI',
            label: '',
            onTrigger: () => handleKeyRef.current('send'),
          },
        ];
      case 'METERED_GATE':
        return [
          {
            key: 'ANNULATION',
            label: '',
            onTrigger: () => handleKeyRef.current('cancel'),
          },
          {
            key: 'ENVOI',
            label: '',
            onTrigger: () => handleKeyRef.current('send'),
          },
        ];
    }
  }, [screen, cardPage]);

  const hostLabel =
    screen === 'DIRECTORY'
      ? en
        ? '3611 DIRECTORY'
        : '3611 ANNUAIRE'
      : screen === 'METERED_GATE'
        ? '3615 PRECOG'
        : 'LOCAL';

  const flashText = flash ? formatFlash(flash, en) : '';

  const page = useMemo(() => {
    const b = new FoldingPageBuilder(locale.value);

    switch (screen) {
      case 'POWER_ON': {
        b.moveTo(6, 10).print('MINITEL 1B', { fg: 'cyan' });
        framedBox(b, 8, 10, 18, 3, { borderFg: 'cyan' });
        b.moveTo(9, 12).print(en ? 'READY. _' : 'PRET. _', { fg: 'white' });
        break;
      }

      case 'PAGINATION': {
        const pageNum = cardPage === 0 ? '1/2' : '2/2';
        b.moveTo(2, COL.TEXT).print(
          en ? `PAGINATION  ${pageNum}` : `FEUILLETAGE  ${pageNum}`,
          { fg: 'cyan' },
        );
        if (cardPage === 0) {
          b.moveTo(7, COL.TEXT).print(
            en ? 'FREE DIRECTORY -> ...' : 'ANNUAIRE GRATUIT -> ...',
            { fg: 'white' },
          );
        } else {
          b.moveTo(7, COL.TEXT).print(
            en ? 'DIAL : 3611 (0 MIN)' : 'COMPOSER : 3611 (0 MN)',
            { fg: 'yellow' },
          );
        }
        break;
      }

      case 'DIALER': {
        b.moveTo(2, COL.TEXT).print(en ? 'DIALER' : 'COMPOSEUR', {
          fg: 'cyan',
        });
        b.moveTo(6, COL.TEXT).print(
          en ? 'DIRECTORY : 3611 (FREE)' : 'ANNUAIRE : 3611 (GRATUIT)',
          { fg: 'yellow' },
        );
        b.moveTo(DIALER_ROW, COL.TEXT).print('CODE :', { fg: 'cyan' });
        break;
      }

      case 'DIRECTORY': {
        b.moveTo(2, COL.TEXT).print(en ? '3611 DIRECTORY' : '3611 ANNUAIRE', {
          fg: 'cyan',
        });
        if (!directoryFound) {
          b.moveTo(6, COL.TEXT).print(
            en ? 'SEARCH : PRECOG' : 'RECHERCHE : PRECOG',
            { fg: 'yellow' },
          );
          b.moveTo(DIRECTORY_FIELD_ROW, COL.TEXT).print('SERVICE :', {
            fg: 'cyan',
          });
        } else {
          b.moveTo(6, COL.TEXT).print(
            en
              ? '3615 PRECOG - KIOSK (1 MIN/ACTION)'
              : '3615 PRECOG - KIOSQUE (1 MN/ACTE)',
            { fg: 'green' },
          );
          b.moveTo(DIRECTORY_DIALER_ROW, COL.TEXT).print('CODE :', {
            fg: 'cyan',
          });
        }
        break;
      }

      case 'METERED_GATE': {
        b.moveTo(2, COL.TEXT).print('3615 PRECOG', { fg: 'cyan' });
        b.moveTo(7, COL.TEXT).print(
          en ? 'LINE TEST (-1 MIN)' : 'TEST LIGNE (-1 MN)',
          { fg: 'yellow' },
        );
        b.moveTo(9, COL.TEXT).print(
          en ? 'OR ANNULATION (0 MIN)' : 'OU ANNULATION (0 MN)',
          { fg: 'white' },
        );
        break;
      }
    }

    b.moveTo(ROW.RULE, 0).print('-'.repeat(COLS), { fg: 'blue' });
    keycapBar(
      b,
      ROW.HINT,
      keys.map((k) => ({ key: k.key, label: k.label })),
    );

    return b.build();
  }, [screen, cardPage, directoryFound, keys, en]);

  const effectiveBaud = skipReveal ? false : baud;
  const revealKey = `007|${screen}|${cardPage}|${directoryFound ? 1 : 0}`;

  return (
    <Screen
      page={page}
      revealKey={revealKey}
      baud={effectiveBaud}
      crt
      palette="color"
      className="app__screen"
      aria-label={en ? 'Minitel Terminal' : 'Terminal Minitel'}
    >
      <StatusRow
        left={flashText ? '' : hostLabel}
        message={flashText}
        right={en ? `${units} min` : `${units} mn`}
      />
      {screen === 'DIALER' && (
        <Dialer
          row={DIALER_ROW}
          col={8}
          size={16}
          value={dialCode}
          onChange={(v) => {
            setDialCode(v);
            if (flash) setFlash(null);
          }}
          autoFocus
        />
      )}
      {screen === 'DIRECTORY' && !directoryFound && (
        <Field
          label={en ? 'Service search' : 'Recherche service'}
          row={DIRECTORY_FIELD_ROW}
          col={11}
          size={16}
          value={query}
          onChange={(v) => {
            setQuery(v);
            if (flash) setFlash(null);
          }}
          touchUp={1}
          touchDown={1}
          autoFocus
        />
      )}
      {screen === 'DIRECTORY' && directoryFound && (
        <Dialer
          row={DIRECTORY_DIALER_ROW}
          col={8}
          size={16}
          value={dialCode}
          onChange={(v) => {
            setDialCode(v);
            if (flash) setFlash(null);
          }}
          autoFocus
        />
      )}
      <KeycapBar keys={keys} />
    </Screen>
  );
}
