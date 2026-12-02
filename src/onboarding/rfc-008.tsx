/**
 * RFC-008: Elementary Terminal Onboarding via Diegetic 1986 PTT Installation
 * & Activation Ritual.
 *
 * Five-screen sequence taking a cold Minitel 1B from `LOCAL` (`0 mn`) through:
 *   1. MISE EN SERVICE (AUTO-TEST ECRAN + 40-col ruler + ENVOI)
 *   2. FEUILLET PTT 1/2 <-> 2/2 (SUITE / RETOUR / SOMMAIRE)
 *   3. ENREGISTREMENT DU POSTE (Zone with factory typo 8609 -> 8604)
 *   4. ESSAI PORTEUSE : 3611 (Dialer -> free 3611 ANNUAIRE at 0 mn, or 3615 PRECOG shortcut)
 *   5. ACCES KIOSQUE : 3615 PRECOG (metered handoff to LIVE)
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  COLS,
  type FunctionKeyName,
  PageBuilder,
  Screen,
  StatusRow,
} from 'videotex-ui';

import { locale } from '../i18n';
import { Dialer } from '../ui/Dialer';
import { Field } from '../ui/Field';
import { COL, ROW } from '../ui/layout';
import { KeycapBar, type KeycapSpec } from '../ui/terminal';
import type { OnboardingTrackProps } from './types';

type Step =
  | 'AUTO_TEST'
  | 'FEUILLET_1'
  | 'FEUILLET_2'
  | 'REGISTER'
  | 'DIAL_3611'
  | 'CONN_3611'
  | 'DIAL_3615';

type StatusId =
  | 'KIOSK_ACTIVE'
  | 'OFFLINE_SEND'
  | 'START_OF_SHEET'
  | 'USE_SUITE'
  | 'END_OF_SHEET'
  | 'PRESS_SOMMAIRE'
  | 'INPUT_CLEARED'
  | 'TERMINAL_ACTIVE'
  | 'BAD_CODE'
  | 'UNKNOWN_NUM'
  | 'USE_SUITE_CONT'
  | 'ENTER_PRECOG';

const STATUS_TEXT: Record<StatusId, { fr: string; en: string }> = {
  KIOSK_ACTIVE: {
    fr: 'COMPTEUR KIOSQUE ACTIF',
    en: 'KIOSQUE METER ACTIVE',
  },
  OFFLINE_SEND: {
    fr: 'HORS LIGNE - APPUYEZ SUR ENVOI',
    en: 'OFFLINE - PRESS ENVOI',
  },
  START_OF_SHEET: {
    fr: 'DEBUT DE FEUILLET',
    en: 'START OF SHEET',
  },
  USE_SUITE: {
    fr: 'UTILISEZ SUITE POUR PAGE 2/2',
    en: 'USE SUITE FOR PAGE 2/2',
  },
  END_OF_SHEET: {
    fr: 'FIN DE FEUILLET - SOMMAIRE',
    en: 'END OF SHEET - PRESS SOMMAIRE',
  },
  PRESS_SOMMAIRE: {
    fr: 'APPUYEZ SUR SOMMAIRE',
    en: 'PRESS SOMMAIRE',
  },
  INPUT_CLEARED: {
    fr: 'SAISIE ANNULEE',
    en: 'INPUT CLEARED',
  },
  TERMINAL_ACTIVE: {
    fr: 'POSTE ACTIVE',
    en: 'TERMINAL ACTIVATED',
  },
  BAD_CODE: {
    fr: 'CODE INCORRECT - UTILISEZ CORRECTION',
    en: 'WRONG CODE - USE CORRECTION',
  },
  UNKNOWN_NUM: {
    fr: 'NUMERO INCONNU - ESSAYEZ 3611',
    en: 'UNKNOWN NUMBER - TRY 3611',
  },
  USE_SUITE_CONT: {
    fr: 'UTILISEZ SUITE POUR CONTINUER',
    en: 'USE SUITE TO CONTINUE',
  },
  ENTER_PRECOG: {
    fr: 'PRECISEZ LE CODE : 3615 PRECOG',
    en: 'ENTER CODE : 3615 PRECOG',
  },
};

const RULER_40 = '....+....1....+....2....+....3....+....4';
const RULE_40 = '-'.repeat(COLS);
const ACTIVATION_CODE = '8604';
const FACTORY_TYPO = '8609';

function normalizeDial(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, ' ');
}

function isPrecogCode(normalized: string): boolean {
  return normalized === '3615 PRECOG' || normalized === '3615PRECOG';
}

function is3611Code(normalized: string): boolean {
  return (
    normalized === '3611' ||
    normalized === '3611 ANNU' ||
    normalized === '3611 ANNUAIRE'
  );
}

function drawBanner(b: PageBuilder, left: string, right = ''): void {
  const gap = Math.max(1, COLS - left.length - right.length - 2);
  const line = ` ${left}${' '.repeat(gap)}${right} `.slice(0, COLS);
  b.moveTo(ROW.HEADER, 0).print(line.padEnd(COLS, ' '), {
    fg: 'white',
    bg: 'blue',
  });
}

function drawKeycaps(b: PageBuilder, keys: readonly KeycapSpec[]): void {
  b.moveTo(ROW.RULE, 0).print(RULE_40, { fg: 'blue' });
  let col = 0;
  for (const spec of keys) {
    const badge = ` ${spec.key} `;
    const gloss = spec.label ? ` ${spec.label.toUpperCase()}` : '';
    const width = badge.length + gloss.length;
    if (col + width > COLS) break;
    b.moveTo(ROW.HINT, col).print(badge, { fg: 'black', bg: 'cyan' });
    col += badge.length;
    if (gloss) {
      b.moveTo(ROW.HINT, col).print(gloss, { fg: 'white' });
      col += gloss.length;
    }
    col += 2;
  }
}

function buildStepPage(step: Step, keys: readonly KeycapSpec[], en: boolean) {
  const b = new PageBuilder();

  switch (step) {
    case 'AUTO_TEST': {
      drawBanner(
        b,
        en
          ? 'PTT  MINITEL 1B - INITIAL SETUP'
          : 'PTT  MINITEL 1B - MISE EN SERVICE',
      );
      b.moveTo(3, COL.TEXT).print(
        en ? 'MINITEL 1B - SCREEN SELF-TEST' : 'MINITEL 1B - AUTO-TEST ECRAN',
        { fg: 'cyan' },
      );
      b.moveTo(5, 0).print(RULER_40, { fg: 'yellow' });
      b.moveTo(7, COL.TEXT).print(
        en
          ? 'DISPLAY    : 40 COL x 25 LINES'
          : 'DEFINITION : 40 COL x 25 LIGNES',
        { fg: 'white' },
      );
      b.moveTo(8, COL.TEXT).print(
        en ? 'V.23 MODEM : 1200/75 BAUD OK' : 'MODEM V.23 : 1200/75 BAUDS OK',
        { fg: 'white' },
      );
      b.moveTo(9, COL.TEXT).print(
        en ? 'LINE STATE : OFFLINE (LOCAL)' : 'ETAT LIGNE : HORS LIGNE (LOCAL)',
        { fg: 'white' },
      );
      b.moveTo(12, COL.TEXT).print(
        en ? 'DISPLAY LEGIBLE?' : 'AFFICHAGE LISIBLE ?',
        { fg: 'green' },
      );
      b.moveTo(13, COL.TEXT).print(
        en
          ? 'PRESS [ENVOI] TO CONTINUE.'
          : 'APPUYEZ SUR [ENVOI] POUR CONTINUER.',
        { fg: 'white' },
      );
      break;
    }

    case 'FEUILLET_1': {
      drawBanner(
        b,
        en ? 'PTT INSTALLATION SHEET' : 'FEUILLET INSTALLATION PTT',
        '1/2',
      );
      b.moveTo(3, COL.TEXT).print(
        en
          ? 'TELECOMMUNICATIONS AUTHORITY'
          : 'DIRECTION DES TELECOMMUNICATIONS',
        { fg: 'cyan' },
      );
      b.moveTo(5, COL.TEXT).print(
        en ? 'LINE   : 42-77-19-86' : 'LIGNE  : 42-77-19-86',
        { fg: 'yellow' },
      );
      b.moveTo(6, COL.TEXT).print(
        en ? 'UNIT   : MINITEL 1B ALCATEL' : 'POSTE  : MINITEL 1B ALCATEL',
        { fg: 'white' },
      );
      b.moveTo(7, COL.TEXT).print(
        en ? 'STATUS : UNREGISTERED' : 'STATUT : NON ENREGISTRE',
        { fg: 'white' },
      );
      b.moveTo(10, COL.TEXT).print(
        en ? 'READ PAGE 2/2 TO OBTAIN YOUR' : 'LISEZ LA PAGE 2/2 POUR OBTENIR',
        { fg: 'white' },
      );
      b.moveTo(11, COL.TEXT).print(
        en ? 'TERMINAL ACTIVATION CODE.' : "VOTRE CODE D'ACTIVATION DU POSTE.",
        { fg: 'white' },
      );
      b.moveTo(14, COL.TEXT).print(
        en ? 'NEXT PAGE -> [SUITE]' : 'PAGE SUIVANTE -> [SUITE]',
        { fg: 'cyan' },
      );
      b.moveTo(15, COL.TEXT).print(
        en ? 'PREVIOUS PAGE -> [RETOUR]' : 'PAGE PRECEDENTE -> [RETOUR]',
        { fg: 'white' },
      );
      b.moveTo(16, COL.TEXT).print(
        en ? 'TERMINAL MENU -> [SOMMAIRE]' : 'MENU POSTE -> [SOMMAIRE]',
        { fg: 'white' },
      );
      break;
    }

    case 'FEUILLET_2': {
      drawBanner(
        b,
        en ? 'PTT INSTALLATION SHEET' : 'FEUILLET INSTALLATION PTT',
        '2/2',
      );
      b.moveTo(3, COL.TEXT).print(
        en ? 'ACTIVATING YOUR TERMINAL' : 'ACTIVATION DE VOTRE TERMINAL',
        { fg: 'cyan' },
      );
      b.moveTo(5, COL.TEXT).print(
        en ? 'LINE       : 42-77-19-86' : 'LIGNE      : 42-77-19-86',
        { fg: 'white' },
      );
      b.moveTo(6, COL.TEXT).print(
        en
          ? `UNIT CODE  : ${ACTIVATION_CODE}`
          : `CODE POSTE : ${ACTIVATION_CODE}`,
        { fg: 'yellow' },
      );
      b.moveTo(9, COL.TEXT).print(
        en
          ? 'NOTE THIS 4-DIGIT CODE THEN OPEN'
          : 'NOTEZ CE CODE A 4 CHIFFRES PUIS',
        { fg: 'white' },
      );
      b.moveTo(10, COL.TEXT).print(
        en ? '[SOMMAIRE] TO ACTIVATE YOUR' : 'OUVREZ [SOMMAIRE] POUR ACTIVER',
        { fg: 'white' },
      );
      b.moveTo(11, COL.TEXT).print(en ? 'TERMINAL.' : 'VOTRE TERMINAL.', {
        fg: 'white',
      });
      b.moveTo(14, COL.TEXT).print(
        en ? 'REGISTRATION -> [SOMMAIRE]' : 'ENREGISTREMENT -> [SOMMAIRE]',
        { fg: 'green' },
      );
      b.moveTo(15, COL.TEXT).print(
        en ? 'RE-READ PAGE 1/2 -> [RETOUR]' : 'RELIRE PAGE 1/2 -> [RETOUR]',
        { fg: 'white' },
      );
      break;
    }

    case 'REGISTER': {
      drawBanner(
        b,
        en ? 'TERMINAL REGISTRATION' : 'ENREGISTREMENT DU POSTE',
        'LOCAL',
      );
      b.moveTo(3, COL.TEXT).print(
        en ? 'TERMINAL REGISTRATION' : 'ENREGISTREMENT DU POSTE',
        { fg: 'cyan' },
      );
      b.moveTo(5, COL.TEXT).print(
        en
          ? `YOUR CODE  : ${ACTIVATION_CODE}`
          : `VOTRE CODE : ${ACTIVATION_CODE}`,
        { fg: 'yellow' },
      );
      b.moveTo(7, COL.TEXT).print(en ? 'UNIT CODE  :' : 'CODE POSTE :', {
        fg: 'cyan',
      });
      b.moveTo(10, COL.TEXT).print(
        en
          ? `FACTORY PRESET FOUND : ${FACTORY_TYPO}`
          : `SAISIE USINE DETECTEE : ${FACTORY_TYPO}`,
        { fg: 'white' },
      );
      b.moveTo(12, COL.TEXT).print(
        en ? '[CORRECTION] DELETES 1 CHAR' : '[CORRECTION] EFFACE 1 CARACTERE',
        { fg: 'white' },
      );
      b.moveTo(13, COL.TEXT).print(
        en
          ? '[ANNULATION] CLEARS THE FIELD'
          : '[ANNULATION] VIDE TOUTE LA ZONE',
        { fg: 'white' },
      );
      b.moveTo(14, COL.TEXT).print(
        en ? '[ENVOI]      SUBMITS THE CODE' : '[ENVOI]      VALIDE LE CODE',
        { fg: 'green' },
      );
      break;
    }

    case 'DIAL_3611': {
      drawBanner(
        b,
        en ? 'CARRIER TEST : 3611' : 'ESSAI PORTEUSE : 3611',
        'LOCAL',
      );
      b.moveTo(3, COL.TEXT).print(
        en ? 'FREE LINE TEST (0 MIN)' : 'ESSAI LIGNE GRATUIT (0 MN)',
        { fg: 'cyan' },
      );
      b.moveTo(5, COL.TEXT).print(
        en ? 'DIAL 3611 THEN PRESS [ENVOI]' : 'COMPOSEZ 3611 PUIS [ENVOI]',
        { fg: 'yellow' },
      );
      b.moveTo(7, COL.TEXT).print('CODE :', { fg: 'cyan' });
      b.moveTo(10, COL.TEXT).print(
        en
          ? '3611 : PTT ELECTRONIC DIRECTORY'
          : '3611 : ANNUAIRE ELECTRONIQUE PTT',
        { fg: 'white' },
      );
      b.moveTo(11, COL.TEXT).print(
        en ? 'RATE  : FREE (0 MIN)' : 'TARIF : GRATUIT (0 MN)',
        { fg: 'green' },
      );
      break;
    }

    case 'CONN_3611': {
      drawBanner(
        b,
        en ? '3611 ELECTRONIC DIRECTORY' : '3611 ANNUAIRE ELECTRONIQUE',
        en ? '0 MIN' : '0 MN',
      );
      b.moveTo(3, COL.TEXT).print(
        en ? 'PTT LINK OK - FREE SERVICE' : 'LIAISON PTT OK - SERVICE GRATUIT',
        { fg: 'green' },
      );
      b.moveTo(5, COL.TEXT).print(
        en
          ? 'V.23 CARRIER : LOCKED (1200/75)'
          : 'PORTEUSE V.23 : ACCROCHEE (1200/75)',
        { fg: 'white' },
      );
      b.moveTo(6, COL.TEXT).print(
        en ? 'BILLING      : 0 MIN (FREE)' : 'FACTURATION   : 0 MN (GRATUIT)',
        { fg: 'yellow' },
      );
      b.moveTo(9, COL.TEXT).print(
        en ? 'YOUR LINE IS OPERATIONAL.' : 'VOTRE LIGNE EST OPERATIONNELLE.',
        { fg: 'white' },
      );
      b.moveTo(10, COL.TEXT).print(
        en
          ? 'PROCEED TO 3615 KIOSQUE ACCESS.'
          : 'PASSEZ A LA CONNEXION KIOSQUE 3615.',
        { fg: 'white' },
      );
      b.moveTo(13, COL.TEXT).print(
        en ? 'CONTINUE -> [SUITE]' : 'CONTINUER -> [SUITE]',
        { fg: 'cyan' },
      );
      break;
    }

    case 'DIAL_3615': {
      drawBanner(
        b,
        en ? 'KIOSQUE ACCESS : 3615 PRECOG' : 'ACCES KIOSQUE : 3615 PRECOG',
        'LOCAL',
      );
      b.moveTo(3, COL.TEXT).print(
        en ? 'ASSIGNED SERVICE : 3615 PRECOG' : 'SERVICE ASSIGNE : 3615 PRECOG',
        { fg: 'cyan' },
      );
      b.moveTo(4, COL.TEXT).print(
        en ? 'OPEN ALLOWANCE   : 30 MIN' : 'FORFAIT OUVERT  : 30 MN',
        { fg: 'yellow' },
      );
      b.moveTo(6, COL.TEXT).print('CODE :', { fg: 'cyan' });
      b.moveTo(9, COL.TEXT).print(
        en
          ? 'DIAL 3615 PRECOG THEN [ENVOI]'
          : 'COMPOSEZ 3615 PRECOG PUIS [ENVOI]',
        { fg: 'white' },
      );
      b.moveTo(11, COL.TEXT).print(
        en ? 'WARNING : THE KIOSQUE METER' : 'ATTENTION : LE COMPTEUR KIOSQUE',
        { fg: 'white' },
      );
      b.moveTo(12, COL.TEXT).print(
        en
          ? 'STARTS ONCE CONNECTED TO SERVICE.'
          : 'DEMARRE A LA CONNEXION AU SERVICE.',
        { fg: 'white' },
      );
      break;
    }
  }

  drawKeycaps(b, keys);
  return b.build();
}

export function Onboarding008(props: OnboardingTrackProps) {
  const en = locale.value === 'en';
  const [step, setStep] = useState<Step>('AUTO_TEST');
  const [statusId, setStatusId] = useState<StatusId | null>(null);
  const [registerCode, setRegisterCode] = useState(FACTORY_TYPO);
  const [dialCode, setDialCode] = useState('');

  const completeAndHandoff = () => {
    setStatusId('KIOSK_ACTIVE');
    props.onCompleteOnboarding();
    props.onHandoff({ kind: 'LIVE' });
  };

  const handleKey = (key: FunctionKeyName) => {
    switch (step) {
      case 'AUTO_TEST': {
        if (key === 'send') {
          setStatusId(null);
          setStep('FEUILLET_1');
        } else {
          setStatusId('OFFLINE_SEND');
        }
        return;
      }

      case 'FEUILLET_1': {
        if (key === 'next') {
          setStatusId(null);
          setStep('FEUILLET_2');
        } else if (key === 'back') {
          setStatusId('START_OF_SHEET');
        } else {
          setStatusId('USE_SUITE');
        }
        return;
      }

      case 'FEUILLET_2': {
        if (key === 'back') {
          setStatusId(null);
          setStep('FEUILLET_1');
        } else if (key === 'index') {
          setStatusId(null);
          setRegisterCode(FACTORY_TYPO);
          setStep('REGISTER');
        } else if (key === 'next') {
          setStatusId('END_OF_SHEET');
        } else {
          setStatusId('PRESS_SOMMAIRE');
        }
        return;
      }

      case 'REGISTER': {
        if (key === 'correction') {
          setRegisterCode((prev) => prev.slice(0, -1));
          setStatusId(null);
        } else if (key === 'cancel') {
          setRegisterCode('');
          setStatusId('INPUT_CLEARED');
        } else if (key === 'send') {
          if (registerCode.trim() === ACTIVATION_CODE) {
            setStatusId('TERMINAL_ACTIVE');
            setDialCode('');
            setStep('DIAL_3611');
          } else {
            setStatusId('BAD_CODE');
          }
        }
        return;
      }

      case 'DIAL_3611': {
        if (key === 'cancel') {
          setDialCode('');
          setStatusId('INPUT_CLEARED');
        } else if (key === 'correction') {
          setDialCode((prev) => prev.slice(0, -1));
        } else if (key === 'send') {
          const norm = normalizeDial(dialCode);
          if (is3611Code(norm)) {
            setStatusId(null);
            setStep('CONN_3611');
          } else if (isPrecogCode(norm)) {
            completeAndHandoff();
          } else {
            setStatusId('UNKNOWN_NUM');
          }
        }
        return;
      }

      case 'CONN_3611': {
        if (key === 'next') {
          setStatusId(null);
          setDialCode('');
          setStep('DIAL_3615');
        } else {
          setStatusId('USE_SUITE_CONT');
        }
        return;
      }

      case 'DIAL_3615': {
        if (key === 'cancel') {
          setDialCode('');
          setStatusId('INPUT_CLEARED');
        } else if (key === 'correction') {
          setDialCode((prev) => prev.slice(0, -1));
        } else if (key === 'send') {
          const norm = normalizeDial(dialCode);
          if (isPrecogCode(norm)) {
            completeAndHandoff();
          } else {
            setStatusId('ENTER_PRECOG');
          }
        }
        return;
      }
    }
  };

  const handleKeyRef = useRef(handleKey);
  handleKeyRef.current = handleKey;

  const pausedRef = useRef(props.paused);
  pausedRef.current = props.paused;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current) return;
      if (
        e.key === 'l' ||
        e.key === 'L' ||
        e.key === 'i' ||
        e.key === 'I' ||
        e.key === '?'
      ) {
        return;
      }

      const target = e.target;
      const isInput =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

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
          if (!isInput) {
            e.preventDefault();
            handleKeyRef.current('index');
          }
          return;
        case 'Backspace':
          if (!isInput) {
            e.preventDefault();
            handleKeyRef.current('correction');
          }
          return;
        default:
          return;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const keycaps: KeycapSpec[] = useMemo(() => {
    switch (step) {
      case 'AUTO_TEST':
        return [
          {
            key: 'ENVOI',
            label: en ? 'continue' : 'continuer',
            onTrigger: () => handleKeyRef.current('send'),
          },
        ];
      case 'FEUILLET_1':
      case 'FEUILLET_2':
        return [
          {
            key: 'SUITE',
            label: '2/2',
            onTrigger: () => handleKeyRef.current('next'),
          },
          {
            key: 'RETOUR',
            label: '1/2',
            onTrigger: () => handleKeyRef.current('back'),
          },
          {
            key: 'SOMMAIRE',
            label: '',
            onTrigger: () => handleKeyRef.current('index'),
          },
        ];
      case 'REGISTER':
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
      case 'DIAL_3611':
        return [
          {
            key: 'ENVOI',
            label: en ? 'dial' : 'composer',
            onTrigger: () => handleKeyRef.current('send'),
          },
        ];
      case 'CONN_3611':
        return [
          {
            key: 'SUITE',
            label: 'kiosque',
            onTrigger: () => handleKeyRef.current('next'),
          },
        ];
      case 'DIAL_3615':
        return [
          {
            key: 'ANNULATION',
            label: '',
            onTrigger: () => handleKeyRef.current('cancel'),
          },
          {
            key: 'ENVOI',
            label: en ? 'dial' : 'composer',
            onTrigger: () => handleKeyRef.current('send'),
          },
        ];
    }
  }, [step, en]);

  const page = useMemo(
    () => buildStepPage(step, keycaps, en),
    [step, keycaps, en],
  );

  const statusMessage = statusId ? STATUS_TEXT[statusId][en ? 'en' : 'fr'] : '';
  const hostLabel =
    step === 'CONN_3611' ? (en ? '3611 DIRECTORY' : '3611 ANNUAIRE') : 'LOCAL';
  const units = 0;

  return (
    <Screen
      page={page}
      revealKey={step}
      baud={props.skipReveal ? false : props.baud}
      crt
      palette="color"
      className="app__screen"
      aria-label={
        en
          ? 'Minitel 1B - PTT Initial Setup'
          : 'Minitel 1B - Mise en service PTT'
      }
    >
      <StatusRow
        left={statusMessage ? '' : hostLabel}
        message={statusMessage}
        right={en ? `${units} min` : `${units} mn`}
      />

      {step === 'REGISTER' && (
        <Field
          label={en ? 'UNIT CODE' : 'CODE POSTE'}
          digits
          size={4}
          row={7}
          col={14}
          value={registerCode}
          onChange={setRegisterCode}
          touchUp={1}
          touchDown={1}
          autoFocus
        />
      )}

      {step === 'DIAL_3611' && (
        <Dialer
          row={7}
          col={8}
          size={16}
          value={dialCode}
          onChange={setDialCode}
          autoFocus
        />
      )}

      {step === 'DIAL_3615' && (
        <Dialer
          row={6}
          col={8}
          size={16}
          value={dialCode}
          onChange={setDialCode}
          autoFocus
        />
      )}

      <KeycapBar keys={keycaps} />
    </Screen>
  );
}
