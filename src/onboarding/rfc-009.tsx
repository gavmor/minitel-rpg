/**
 * RFC-009: Elementary Terminal Onboarding via Comedic Domestic Micro-Errands at 0 mn.
 *
 * 6-screen Tuesday-evening-at-home sequence in October 1986 teaching every
 * elementary Minitel verb before handing off to 3615 PRECOG:
 *   1. NOTE LOCALE         — ENVOI (Mme Pichon's thermal socks)
 *   2. REGLEMENT 1/2 <-> 2 — SUITE & purposeful RETOUR (door code 42 / camembert)
 *   3. PENSE-BETE          — Zone + 1-char CORRECTION + ENVOI (CHAR -> CHAT)
 *   4. TELE-PROMO 1986     — ANNULATION vs ENVOI safety net (12 kg choucroute)
 *   5. CONDITIONS 4/4      — SOMMAIRE root escape -> ACCUEIL tariff contrast
 *   6. BOULANGERIE         — 3611 Dialer -> 3611 ANNUAIRE -> 3615 PRECOG handoff
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  COLS,
  type ColorInput,
  PageBuilder,
  Screen,
  StatusRow,
} from 'videotex-ui';

import { locale } from '../i18n';
import { Dialer } from '../ui/Dialer';
import { Field } from '../ui/Field';
import { ROW } from '../ui/layout';
import { KeycapBar, type KeycapSpec, KeyPill } from '../ui/terminal';
import type { OnboardingTrackProps } from './types';

type Step =
  | 'note'
  | 'rules'
  | 'todo'
  | 'promo'
  | 'fine_print'
  | 'accueil'
  | 'dialer'
  | 'handoff';

type FeedbackKey =
  | 'note_inactive'
  | 'rules_end'
  | 'rules_code_confirmed'
  | 'rules_start'
  | 'rules_recheck_code'
  | 'rules_read_next'
  | 'rules_hint'
  | 'todo_wrong'
  | 'todo_hint'
  | 'promo_safe'
  | 'promo_hint'
  | 'fine_print_tip'
  | 'fine_print_hint'
  | 'accueil_hint'
  | 'dialer_invalid'
  | 'dialer_hint'
  | 'handoff_hint';

const FEEDBACK_TEXT: Readonly<
  Record<FeedbackKey, Readonly<{ fr: string; en: string }>>
> = {
  note_inactive: {
    fr: 'TOUCHE INACTIVE - APPUYEZ SUR ENVOI',
    en: 'KEY INACTIVE - PRESS ENVOI',
  },
  rules_end: {
    fr: 'FIN DE PAGE - ESSAYEZ RETOUR',
    en: 'END OF PAGE - TRY RETOUR',
  },
  rules_code_confirmed: {
    fr: 'CODE 42 CONFIRME - APPUYEZ SUR ENVOI',
    en: 'CODE 42 CONFIRMED - PRESS ENVOI',
  },
  rules_start: {
    fr: 'DEBUT DE PAGE - ESSAYEZ SUITE',
    en: 'TOP OF PAGE - TRY SUITE',
  },
  rules_recheck_code: {
    fr: 'RELISEZ LE CODE PORTE AVEC RETOUR',
    en: 'RECHECK DOOR CODE WITH RETOUR',
  },
  rules_read_next: {
    fr: 'LISEZ LA SUITE D ABORD (SUITE)',
    en: 'READ NEXT PAGE FIRST (SUITE)',
  },
  rules_hint: {
    fr: 'UTILISEZ SUITE, RETOUR PUIS ENVOI',
    en: 'USE SUITE, RETOUR THEN ENVOI',
  },
  todo_wrong: {
    fr: "VOTRE BLINDE N'A PAS FAIM. ESSAYEZ CHAT.",
    en: 'YOUR CAR IS NOT HUNGRY. TRY CAT.',
  },
  todo_hint: {
    fr: 'CORRIGEZ CHAR EN CHAT PUIS ENVOI',
    en: 'FIX CAR TO CAT THEN PRESS ENVOI',
  },
  promo_safe: {
    fr: 'OUF! VOUS ETES EN LOCAL (0 mn) - RIEN COMMANDE!',
    en: 'PHEW! LOCAL MODE (0 min) - NOT ORDERED!',
  },
  promo_hint: {
    fr: 'APPUYEZ SUR ANNULATION POUR EFFACER',
    en: 'PRESS ANNULATION TO CLEAR FIELD',
  },
  fine_print_tip: {
    fr: 'ASTUCE: SOMMAIRE VA PLUS VITE!',
    en: 'TIP: SOMMAIRE IS MUCH FASTER!',
  },
  fine_print_hint: {
    fr: 'APPUYEZ SUR SOMMAIRE POUR REVENIR',
    en: 'PRESS SOMMAIRE TO GO BACK HOME',
  },
  accueil_hint: {
    fr: 'APPUYEZ SUR ENVOI POUR COMPOSER 3611',
    en: 'PRESS ENVOI TO DIAL 3611',
  },
  dialer_invalid: {
    fr: 'NUMERO NON ATTRIBUE - ESSAYEZ 3611 (GRATUIT)',
    en: 'UNKNOWN NUMBER - TRY 3611 (FREE)',
  },
  dialer_hint: {
    fr: 'COMPOSEZ 3611 PUIS ENVOI',
    en: 'DIAL 3611 THEN PRESS ENVOI',
  },
  handoff_hint: {
    fr: 'APPUYEZ SUR ENVOI POUR 3615 PRECOG',
    en: 'PRESS ENVOI FOR 3615 PRECOG',
  },
};

type MinitelAction =
  | 'send'
  | 'next'
  | 'back'
  | 'index'
  | 'correction'
  | 'cancel';

interface PaintedKeycap {
  key: string;
  label: string;
  bg?: ColorInput;
}

const KEY_TO_ACTION: Readonly<Record<string, MinitelAction>> = {
  Enter: 'send',
  PageDown: 'next',
  PageUp: 'back',
  Home: 'index',
  Backspace: 'correction',
  Escape: 'cancel',
};

function drawHeader(b: PageBuilder, title: string, tag: string) {
  b.fill(ROW.HEADER, 0, 1, COLS, { bg: 'blue' });
  b.moveTo(ROW.HEADER, 1).print(title.slice(0, 28), {
    fg: 'white',
    bg: 'blue',
  });
  if (tag) {
    const t = tag.slice(0, 9);
    b.moveTo(ROW.HEADER, COLS - 1 - t.length).print(t, {
      fg: 'yellow',
      bg: 'blue',
    });
  }
}

function drawRule(b: PageBuilder, row: number) {
  b.moveTo(row, 0).print('-'.repeat(COLS), { fg: 'blue' });
}

function drawKeycapBar(b: PageBuilder, items: readonly PaintedKeycap[]) {
  let col = 0;
  for (const item of items) {
    const badge = ` ${item.key} `;
    const gloss = item.label ? ` ${item.label}` : '';
    const width = badge.length + gloss.length;
    if (col + width > COLS) break;
    b.moveTo(ROW.HINT, col).print(badge, {
      fg: 'black',
      bg: item.bg ?? 'cyan',
    });
    col += badge.length;
    if (gloss) {
      b.moveTo(ROW.HINT, col).print(gloss, { fg: 'white' });
      col += gloss.length;
    }
    col += 2;
  }
}

function drawFeedback(b: PageBuilder, feedback: string) {
  if (!feedback) return;
  const maxWidth = COLS - 2;
  if (feedback.length <= maxWidth) {
    b.moveTo(21, 1).print(feedback, { fg: 'yellow' });
    return;
  }
  const dashAt = feedback.indexOf(' - ');
  if (dashAt > 0 && dashAt <= maxWidth) {
    b.moveTo(21, 1).print(feedback.slice(0, dashAt), { fg: 'yellow' });
    b.moveTo(22, 1).print(feedback.slice(dashAt + 3).slice(0, maxWidth), {
      fg: 'yellow',
    });
    return;
  }
  const splitAt = feedback.lastIndexOf(' ', maxWidth);
  const cut = splitAt > 0 ? splitAt : maxWidth;
  b.moveTo(21, 1).print(feedback.slice(0, cut).trimEnd(), { fg: 'yellow' });
  b.moveTo(22, 1).print(feedback.slice(cut).trimStart().slice(0, maxWidth), {
    fg: 'yellow',
  });
}

export function Onboarding009({
  baud,
  skipReveal,
  paused,
  onCompleteOnboarding,
  onHandoff,
}: OnboardingTrackProps) {
  const en = locale.value === 'en';

  const [step, setStep] = useState<Step>('note');
  const [rulesPage, setRulesPage] = useState<1 | 2>(1);
  const [visitedRulesPage2, setVisitedRulesPage2] = useState(false);
  const [todoValue, setTodoValue] = useState(() =>
    locale.peek() === 'en' ? 'CAR' : 'CHAR',
  );
  const [promoName, setPromoName] = useState('DUPONT');
  const [finePrintPage, setFinePrintPage] = useState(4);
  const [dialCode, setDialCode] = useState('');
  const [feedbackKey, setFeedbackKey] = useState<FeedbackKey | null>(null);

  useEffect(() => {
    setTodoValue((prev) => {
      if (en && prev === 'CHAR') return 'CAR';
      if (en && prev === 'CHAT') return 'CAT';
      if (!en && prev === 'CAR') return 'CHAR';
      if (!en && prev === 'CAT') return 'CHAT';
      return prev;
    });
  }, [en]);

  const feedback = feedbackKey
    ? en
      ? FEEDBACK_TEXT[feedbackKey].en
      : FEEDBACK_TEXT[feedbackKey].fr
    : '';

  const units = 0;
  const hostLabel =
    step === 'handoff' ? (en ? '3611 DIRECTORY' : '3611 ANNUAIRE') : 'LOCAL';

  const handleAction = (action: MinitelAction) => {
    switch (step) {
      case 'note': {
        if (action === 'send') {
          setFeedbackKey(null);
          setStep('rules');
        } else {
          setFeedbackKey('note_inactive');
        }
        return;
      }

      case 'rules': {
        if (action === 'next') {
          if (rulesPage === 1) {
            setRulesPage(2);
            setVisitedRulesPage2(true);
            setFeedbackKey(null);
          } else {
            setFeedbackKey('rules_end');
          }
          return;
        }
        if (action === 'back') {
          if (rulesPage === 2) {
            setRulesPage(1);
            setFeedbackKey('rules_code_confirmed');
          } else {
            setFeedbackKey('rules_start');
          }
          return;
        }
        if (action === 'send') {
          if (rulesPage === 1 && visitedRulesPage2) {
            setFeedbackKey(null);
            setStep('todo');
          } else if (rulesPage === 2) {
            setFeedbackKey('rules_recheck_code');
          } else {
            setFeedbackKey('rules_read_next');
          }
          return;
        }
        setFeedbackKey('rules_hint');
        return;
      }

      case 'todo': {
        if (action === 'correction') {
          setTodoValue((prev) => prev.slice(0, -1));
          setFeedbackKey(null);
          return;
        }
        if (action === 'cancel') {
          setTodoValue('');
          setFeedbackKey(null);
          return;
        }
        if (action === 'send') {
          const targetWord = en ? 'CAT' : 'CHAT';
          if (todoValue.trim().toUpperCase() === targetWord) {
            setFeedbackKey(null);
            setStep('promo');
          } else {
            setFeedbackKey('todo_wrong');
          }
          return;
        }
        setFeedbackKey('todo_hint');
        return;
      }

      case 'promo': {
        if (action === 'send') {
          setFeedbackKey('promo_safe');
          return;
        }
        if (action === 'correction') {
          setPromoName((prev) => prev.slice(0, -1));
          setFeedbackKey(null);
          return;
        }
        if (action === 'cancel') {
          setPromoName('');
          setFeedbackKey(null);
          setFinePrintPage(4);
          setStep('fine_print');
          return;
        }
        setFeedbackKey('promo_hint');
        return;
      }

      case 'fine_print': {
        if (action === 'back') {
          setFinePrintPage((p) => (p > 1 ? p - 1 : 1));
          setFeedbackKey('fine_print_tip');
          return;
        }
        if (action === 'index') {
          setFeedbackKey(null);
          setStep('accueil');
          return;
        }
        setFeedbackKey('fine_print_hint');
        return;
      }

      case 'accueil': {
        if (action === 'send') {
          setFeedbackKey(null);
          setStep('dialer');
          return;
        }
        setFeedbackKey('accueil_hint');
        return;
      }

      case 'dialer': {
        if (action === 'correction') {
          setDialCode((prev) => prev.slice(0, -1));
          setFeedbackKey(null);
          return;
        }
        if (action === 'cancel') {
          setDialCode('');
          setFeedbackKey(null);
          return;
        }
        if (action === 'send') {
          const normalized = dialCode.trim().toUpperCase();
          if (normalized === '3611' || normalized.startsWith('3611 ')) {
            setFeedbackKey(null);
            setStep('handoff');
          } else {
            setFeedbackKey('dialer_invalid');
          }
          return;
        }
        setFeedbackKey('dialer_hint');
        return;
      }

      case 'handoff': {
        if (action === 'send') {
          onCompleteOnboarding();
          onHandoff({ kind: 'LIVE' });
          return;
        }
        setFeedbackKey('handoff_hint');
      }
    }
  };

  const actionRef = useRef(handleAction);
  actionRef.current = handleAction;

  const pausedRef = useRef(Boolean(paused));
  pausedRef.current = Boolean(paused);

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

      const action = KEY_TO_ACTION[e.key];
      if (!action) return;

      const target = e.target;
      const inInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement;

      if (inInput && action !== 'send' && action !== 'cancel') {
        return;
      }

      e.preventDefault();
      actionRef.current(action);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const keys = useMemo<readonly KeycapSpec[]>(() => {
    const trigger = (action: MinitelAction) => () => actionRef.current(action);
    switch (step) {
      case 'note':
        return [{ key: 'ENVOI', label: '', onTrigger: trigger('send') }];
      case 'rules':
        if (rulesPage === 2) {
          return [{ key: 'RETOUR', label: '', onTrigger: trigger('back') }];
        }
        if (visitedRulesPage2) {
          return [
            { key: 'SUITE', label: '', onTrigger: trigger('next') },
            { key: 'ENVOI', label: '', onTrigger: trigger('send') },
          ];
        }
        return [{ key: 'SUITE', label: '', onTrigger: trigger('next') }];
      case 'todo':
        return [
          { key: 'CORRECTION', label: '', onTrigger: trigger('correction') },
          { key: 'ENVOI', label: '', onTrigger: trigger('send') },
        ];
      case 'promo':
        return [
          { key: 'ANNULATION', label: '', onTrigger: trigger('cancel') },
          { key: 'CORRECTION', label: '', onTrigger: trigger('correction') },
          { key: 'ENVOI', label: '', onTrigger: trigger('send') },
        ];
      case 'fine_print':
        return [
          { key: 'SOMMAIRE', label: '', onTrigger: trigger('index') },
          { key: 'RETOUR', label: '', onTrigger: trigger('back') },
        ];
      case 'accueil':
        return [{ key: 'ENVOI', label: '', onTrigger: trigger('send') }];
      case 'dialer':
        return [
          { key: 'CORRECTION', label: '', onTrigger: trigger('correction') },
          { key: 'ANNULATION', label: '', onTrigger: trigger('cancel') },
          { key: 'ENVOI', label: '', onTrigger: trigger('send') },
        ];
      case 'handoff':
        return [{ key: 'ENVOI', label: '', onTrigger: trigger('send') }];
    }
  }, [step, rulesPage, visitedRulesPage2]);

  const todoFieldCol = en ? 13 : 15;
  const promoFieldCol = en ? 10 : 11;

  const page = useMemo(() => {
    const b = new PageBuilder();

    switch (step) {
      case 'note': {
        drawHeader(
          b,
          en ? 'LOCAL NOTE (OFFLINE)' : 'NOTE LOCALE (HORS LIGNE)',
          en ? '0 min' : '0 mn',
        );
        b.moveTo(4, 1).print(
          en
            ? '==== LOCAL NOTE (OFFLINE) ===='
            : '=== NOTE LOCALE (HORS LIGNE) ===',
          { fg: 'cyan' },
        );
        b.moveTo(7, 1).print(
          en ? 'MME PICHON (CONCIERGE):' : 'MME PICHON (LOGE):',
          { fg: 'yellow' },
        );
        b.moveTo(9, 1).print(
          en
            ? 'YOUR PARCEL "THERMAL SOCKS" HAS'
            : 'VOTRE COLIS "CHAUSSETTES THERMIQUES"',
          { fg: 'white' },
        );
        b.moveTo(10, 1).print(
          en ? 'ARRIVED. PLEASE DELETE THIS' : "EST ARRIVE. MERCI D'EFFACER CE",
          { fg: 'white' },
        );
        b.moveTo(11, 1).print('MESSAGE.', { fg: 'white' });
        b.moveTo(15, 1).print(
          en
            ? 'PRESS ENVOI TO CLEAR MESSAGE.'
            : 'APPUYEZ SUR ENVOI POUR EFFACER.',
          { fg: 'green' },
        );
        break;
      }

      case 'rules': {
        drawHeader(
          b,
          en ? 'BUILDING NOTICE' : 'SYNDICAT IMMEUBLE',
          `P. ${rulesPage}/2`,
        );
        if (rulesPage === 1) {
          b.moveTo(4, 1).print(
            en
              ? 'BUILDING NOTICE - HOUSE RULES (1/2)'
              : 'SYNDICAT IMMEUBLE - REGLEMENT (1/2)',
            { fg: 'cyan' },
          );
          b.moveTo(7, 1).print(
            en ? 'COURTYARD DOOR CODE: 42' : 'CODE PORTE COUR: 42',
            { fg: 'yellow' },
          );
          b.moveTo(10, 1).print(
            en
              ? 'RULE #1: NEVER LEAVE AN OPEN...'
              : 'REGLE N.1: NE JAMAIS LAISSER DE...',
            { fg: 'white' },
          );
          if (visitedRulesPage2) {
            b.moveTo(14, 1).print(
              en
                ? 'CODE 42 CHECKED. PRESS ENVOI.'
                : 'CODE 42 VERIFIE. APPUYEZ SUR ENVOI.',
              { fg: 'green' },
            );
          } else {
            b.moveTo(14, 24).print(en ? '(NEXT PAGE)' : '(LIRE LA SUITE)', {
              fg: 'cyan',
            });
          }
        } else {
          b.moveTo(4, 1).print(
            en
              ? 'BUILDING NOTICE - HOUSE RULES (2/2)'
              : 'SYNDICAT IMMEUBLE - REGLEMENT (2/2)',
            { fg: 'cyan' },
          );
          b.moveTo(7, 1).print(
            en
              ? '...CAMEMBERT IN THE ELEVATOR.'
              : "...CAMEMBERT OUVERT DANS L'ASCENSEUR.",
            { fg: 'white' },
          );
          b.moveTo(10, 1).print(
            en
              ? 'DID YOU CATCH THE DOOR CODE?'
              : 'AVEZ-VOUS RETENU LE CODE PORTE COUR?',
            { fg: 'yellow' },
          );
          b.moveTo(12, 1).print(
            en
              ? 'USE RETOUR TO CHECK PAGE (1/2).'
              : 'UTILISEZ RETOUR POUR VERIFIER (1/2).',
            { fg: 'green' },
          );
        }
        break;
      }

      case 'todo': {
        drawHeader(
          b,
          en ? 'EVENING TO-DO LIST' : 'PENSE-BETE DU SOIR',
          en ? '0 min' : '0 mn',
        );
        b.moveTo(4, 1).print(
          en
            ? '1. TAKE OUT TRASH .............. OK'
            : '1. SORTIR POUBELLE ............. OK',
          { fg: 'green' },
        );
        b.moveTo(6, 1).print(en ? '2. FEED THE' : '2. NOURRIR LE', {
          fg: 'white',
        });
        b.moveTo(6, todoFieldCol).print(todoValue.slice(0, 10), {
          fg: 'yellow',
        });
        b.moveTo(8, 4).print(
          en ? '<-- (A CAT, NOT A CAR!)' : '<-- (UN CHAT, PAS UN BLINDE!)',
          { fg: 'cyan' },
        );
        b.moveTo(11, 1).print(
          en
            ? 'FIX THE TYPO, THEN PRESS ENVOI.'
            : 'CORRIGEZ LA FAUTE, PUIS ENVOI.',
          { fg: 'white' },
        );
        b.moveTo(13, 1).print(
          en
            ? 'CORRECTION ERASES 1 CHARACTER.'
            : 'CORRECTION EFFACE 1 CARACTERE.',
          { fg: 'cyan' },
        );
        break;
      }

      case 'promo': {
        drawHeader(b, 'TELE-PROMO 1986', 'LOCAL');
        b.moveTo(3, 1).print(
          en
            ? '* TELE-PROMO 1986 (LOCAL DEMO) *'
            : '* TELE-PROMO 1986 (DEMO LOCALE) *',
          { fg: 'yellow' },
        );
        b.moveTo(4, 1).print(
          en
            ? 'DEAL: 12 KG OF CANNED SAUERKRAUT!'
            : 'OFFRE: 12 KG DE CHOUCROUTE EN BOITE!',
          { fg: 'white' },
        );
        b.moveTo(6, 1).print(en ? 'SHIP TO:' : 'LIVRER A:', { fg: 'cyan' });
        b.moveTo(6, promoFieldCol).print(promoName.slice(0, 16), {
          fg: 'yellow',
        });
        b.moveTo(9, 1).print(
          en
            ? '(CLEAR THIS FIELD TO CANCEL!)'
            : '(VIDEZ CE CHAMP POUR ANNULER!)',
          { fg: 'green' },
        );
        b.moveTo(11, 1).print(
          en
            ? 'ANNULATION CLEARS THE WHOLE FIELD.'
            : 'ANNULATION EFFACE TOUT LE CHAMP.',
          { fg: 'cyan' },
        );
        break;
      }

      case 'fine_print': {
        drawHeader(
          b,
          en ? 'TERMS & CONDITIONS' : 'CONDITIONS GENERALES',
          `P. ${finePrintPage}/4`,
        );
        b.moveTo(4, 1).print(
          en
            ? `TERMS & CONDITIONS (${finePrintPage}/4)`
            : `CONDITIONS GENERALES (${finePrintPage}/4)`,
          { fg: 'cyan' },
        );
        b.moveTo(7, 1).print(
          en
            ? 'ART. 42: THIS LOCAL DEMO CHARGES'
            : 'ART. 42: LA DEMO LOCALE NE FACTURE',
          { fg: 'white' },
        );
        b.moveTo(8, 1).print(
          en
            ? 'NO SAUERKRAUT AND NO PTT FEES.'
            : 'AUCUNE CHOUCROUTE NI TAXE PTT.',
          { fg: 'white' },
        );
        b.moveTo(11, 1).print(
          en
            ? 'TO ESCAPE DEEP SUB-PAGES:'
            : 'POUR QUITTER LES PAGES PROFONDES:',
          { fg: 'yellow' },
        );
        b.moveTo(13, 1).print(
          en
            ? 'SOMMAIRE JUMPS RIGHT BACK TO HOME.'
            : 'SOMMAIRE RAMENE DIRECTEMENT AU MENU.',
          { fg: 'green' },
        );
        break;
      }

      case 'accueil': {
        drawHeader(
          b,
          en ? 'MINITEL 1B - HOME' : 'MINITEL 1B - ACCUEIL',
          en ? '0 min' : '0 mn',
        );
        b.moveTo(4, 1).print(
          en
            ? '=== MINITEL 1B - HOME (0 min) ==='
            : '=== MINITEL 1B - ACCUEIL (0 mn) ===',
          { fg: 'cyan' },
        );
        b.moveTo(7, 1).print(
          en
            ? '> 3611 DIRECTORY ... FREE (3 min)'
            : '> 3611 ANNUAIRE .... GRATUIT (3 mn)',
          { fg: 'green' },
        );
        b.moveTo(9, 1).print(
          en
            ? '> 3615 SERVICES .... 0.98 F / min'
            : '> 3615 SERVICES .... 0,98 F / mn',
          { fg: 'yellow' },
        );
        b.moveTo(13, 1).print(
          en
            ? 'CHECK THE BAKERY HOURS ON 3611.'
            : 'VERIFIEZ LA BOULANGERIE SUR 3611.',
          { fg: 'white' },
        );
        b.moveTo(15, 1).print(
          en
            ? 'PRESS ENVOI TO OPEN THE DIALER.'
            : 'APPUYEZ SUR ENVOI POUR COMPOSER.',
          { fg: 'cyan' },
        );
        break;
      }

      case 'dialer': {
        drawHeader(
          b,
          en ? 'CORNER BAKERY' : 'BOULANGERIE DU COIN',
          en ? '0 min' : '0 mn',
        );
        b.moveTo(3, 1).print(
          en
            ? 'ELECTRONIC DIRECTORY (FREE)'
            : 'ANNUAIRE ELECTRONIQUE (GRATUIT)',
          { fg: 'cyan' },
        );
        b.moveTo(5, 1).print(
          en ? 'DIAL 3611 THEN PRESS ENVOI:' : 'COMPOSEZ 3611 PUIS ENVOI:',
          { fg: 'white' },
        );
        b.moveTo(7, 1).print(dialCode.slice(0, 16), { fg: 'yellow' });
        b.moveTo(7, 19).print(' ENVOI ', { fg: 'black', bg: 'cyan' });
        b.moveTo(11, 1).print(
          en
            ? '3611 DIRECTORY : FREE (0 min)'
            : '3611 ANNUAIRE : GRATUIT (0 mn)',
          { fg: 'green' },
        );
        break;
      }

      case 'handoff': {
        drawHeader(
          b,
          en ? '3611 DIRECTORY' : '3611 ANNUAIRE',
          en ? 'FREE' : 'GRATUIT',
        );
        b.moveTo(4, 1).print(
          en
            ? 'CORNER BAKERY : CLOSED (8:00 PM).'
            : 'BOULANGERIE DU COIN : FERMEE (20H00).',
          { fg: 'white' },
        );
        b.moveTo(8, 1).print(
          en
            ? '--- PTT NOTICE (PRIORITY) ---'
            : '--- AVIS PTT (PRIORITAIRE) ---',
          { fg: 'yellow' },
        );
        b.moveTo(10, 1).print(
          en
            ? 'A MESSAGE IS WAITING FOR YOU ON:'
            : 'UN MESSAGE VOUS ATTEND SUR:',
          { fg: 'white' },
        );
        b.moveTo(12, 1).print(
          en
            ? '>>> 3615 PRECOG (0.98 F/min) <<<'
            : '>>> 3615 PRECOG (0,98 F/mn) <<<',
          { fg: 'cyan' },
        );
        b.moveTo(16, 1).print(
          en ? 'PRESS ENVOI TO DIAL.' : 'APPUYEZ SUR ENVOI POUR COMPOSER.',
          { fg: 'green' },
        );
        break;
      }
    }

    drawFeedback(b, feedback);
    drawRule(b, ROW.RULE);
    drawKeycapBar(b, keys);

    return b.build();
  }, [
    en,
    step,
    rulesPage,
    visitedRulesPage2,
    todoValue,
    todoFieldCol,
    promoName,
    promoFieldCol,
    finePrintPage,
    dialCode,
    feedback,
    keys,
  ]);

  const revealKey = skipReveal
    ? 'rfc-009-static'
    : `rfc-009-${step}-${rulesPage}-${finePrintPage}`;

  const statusRight = en ? `${units} min` : `${units} mn`;
  const statusMaxMessage = COLS - 2 - statusRight.length;

  return (
    <Screen
      page={page}
      revealKey={revealKey}
      baud={skipReveal ? false : baud}
      crt
      palette="color"
      className="app__screen"
      aria-label="Minitel onboarding RFC-009"
    >
      <StatusRow
        left={feedback ? '' : hostLabel}
        message={feedback ? feedback.slice(0, statusMaxMessage) : ''}
        right={statusRight}
      />

      {step === 'todo' && (
        <Field
          label={en ? 'To-do item' : 'Pense-bete'}
          row={6}
          col={todoFieldCol}
          size={10}
          value={todoValue}
          onChange={(v) => {
            setTodoValue(v.toUpperCase());
            setFeedbackKey(null);
          }}
          touchUp={1}
          touchDown={2}
          autoFocus
        />
      )}

      {step === 'promo' && (
        <Field
          label={en ? 'Ship to' : 'Livrer a'}
          row={6}
          col={promoFieldCol}
          size={16}
          value={promoName}
          onChange={(v) => {
            setPromoName(v.toUpperCase());
            setFeedbackKey(null);
          }}
          touchUp={1}
          touchDown={2}
        />
      )}

      {step === 'dialer' && (
        <>
          <Dialer
            row={7}
            col={1}
            size={16}
            value={dialCode}
            onChange={(v) => {
              setDialCode(v.toUpperCase());
              setFeedbackKey(null);
            }}
            touchUp={1}
            touchDown={2}
            autoFocus
          />
          <KeyPill
            row={7}
            col={19}
            width={7}
            label="ENVOI"
            onTrigger={() => actionRef.current('send')}
          />
        </>
      )}

      <KeycapBar keys={keys} />
    </Screen>
  );
}
