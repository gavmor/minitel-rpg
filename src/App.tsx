/**
 * 3615 PRECOG — the Minitel terminal.
 *
 * The page text is composed in src/ui/pages.ts with videotex-ui's PageBuilder;
 * everything interactive is a kit component laid over the page at the rows that
 * module declares. State comes from the game core's signals, which Preact
 * components subscribe to directly (@preact/signals), and the only verbs are
 * the eight Minitel function keys — on-screen buttons and the kit's physical
 * keyboard shortcuts both arrive through `FunctionKeys.onKey`.
 */
import { computed } from '@preact/signals';
import { useMemo } from 'preact/hooks';
import {
  FunctionKeys,
  InputField,
  Menu,
  Screen,
  StatusRow,
  Title,
  type FunctionKeyName,
} from 'videotex-ui';

import {
  COSTS,
  game as defaultGame,
  type ActionResult,
  type Game,
  type PageRef,
  type RefusalReason,
} from './game';
import { minutes } from './ui/format';
import { MINITEL_KEY } from './ui/keys';
import {
  COL,
  MAILBOX_ITEMS,
  ROW,
  SOMMAIRE_ITEMS,
  bulletinItems,
  buildPage,
  caseItems,
  revealKeyOf,
  screenModel,
  type ScreenModel,
} from './ui/pages';
import { createUiState, type UiState } from './ui/state';

/** What the service row prints when the Bureau refuses. */
const REFUSAL: Readonly<Record<RefusalReason, string>> = {
  UNITS: 'UNITES INSUFFISANTES',
  NO_SUCH_CASE: 'REFERENCE INCONNUE',
  CASE_CLOSED: 'DOSSIER CLOS',
  EMPTY: 'SAISIE INCOMPLETE',
  ALREADY_ANNULLED: 'PAGE DEJA ANNULEE',
};

/**
 * A Minitel draws at 1200 baud, which is the point of the thing. `?baud=4800`
 * or `?baud=off` makes a play-through quick to check without touching the code.
 */
export function baudFromLocation(search: string): number | false {
  const value = new URLSearchParams(search).get('baud');
  if (value === null) return 1200;
  if (value === 'off' || value === '0') return false;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1200;
}

function defaultBaud(): number | false {
  return typeof window === 'undefined'
    ? 1200
    : baudFromLocation(window.location.search);
}

export interface AppProps {
  /** Defaults to the singleton; tests pass an isolated `createGame()`. */
  game?: Game;
  baud?: number | false;
}

export function App({ game, baud }: AppProps = {}) {
  const g = game ?? defaultGame;
  const ui = useMemo(() => createUiState(), [g]);
  const model = useMemo(() => computed(() => screenModel(g)), [g]);
  const page = useMemo(() => computed(() => buildPage(model.value)), [model]);
  const revealKey = useMemo(() => computed(() => revealKeyOf(g)), [g]);
  const rate = baud ?? defaultBaud();

  const m = model.value;
  const say = (text: string) => {
    ui.message.value = text;
  };

  function report<T>(result: ActionResult<T>, done: string): boolean {
    if (!result.ok) {
      say(REFUSAL[result.reason]);
      return false;
    }
    say(`${done}  -${minutes(result.cost)}`);
    return true;
  }

  /** ENVOI on a form page: run the matching action, then leave the form. */
  function commit(ref: PageRef): void {
    const caseId = ref.caseId;
    switch (ref.id) {
      case 'MESSAGE': {
        const ok = report(
          g.sendMessage(ui.messageTo.value, ui.messageBody.value),
          'MESSAGE DEPOSE',
        );
        if (ok) leaveForm();
        return;
      }
      case 'CORRECTION': {
        if (!caseId) return;
        const ok = report(
          g.fileCorrection(caseId, ui.correctionBody.value),
          'CORRECTION DEPOSEE',
        );
        if (ok) leaveForm();
        return;
      }
      case 'ANNULATION': {
        if (!caseId) return;
        if (report(g.annul(caseId), 'PAGE ANNULEE')) leaveForm();
        return;
      }
      case 'INTERVENTION': {
        if (!caseId) return;
        const ok = report(
          g.requestIntervention(
            caseId,
            ui.interventionName.value,
            ui.interventionCode.value,
          ),
          'DEMANDE TRANSMISE',
        );
        if (ok) leaveForm();
        return;
      }
      default:
        return;
    }
  }

  function leaveForm(): void {
    ui.resetForms();
    g.back();
  }

  function onKey(name: FunctionKeyName): void {
    const before = g.units.value;
    const outcome = g.press(MINITEL_KEY[name]);
    switch (outcome.kind) {
      case 'commit':
        commit(outcome.page);
        return;
      case 'back':
        ui.resetForms();
        say('');
        return;
      case 'repeat':
        say('PAGE REAFFICHEE');
        return;
      case 'none':
        // press() also answers 'none' when an action was refused for lack of
        // units, which is the only refusal a key can run into.
        say(
          g.units.value < COSTS.READ_CASE
            ? REFUSAL.UNITS
            : 'TOUCHE SANS EFFET',
        );
        return;
      case 'page': {
        const spent = before - g.units.value;
        if (spent === 0) {
          say('');
          return;
        }
        const what =
          outcome.page.id === 'CASE'
            ? `${outcome.page.caseId} CONSULTE`
            : 'GUIDE';
        say(`${what}  -${minutes(spent)}`);
        return;
      }
    }
  }

  function onSommaire(index: number): void {
    switch (index) {
      case 0:
        g.goto({ id: 'BULLETIN' });
        say('');
        return;
      case 1:
        g.goto({ id: 'LOG' });
        say('');
        return;
      case 2:
        g.goto({ id: 'MAILBOX' });
        say('');
        return;
      case 3:
        ui.resetForms();
        g.goto({ id: 'MESSAGE' });
        say('');
        return;
      case 4: {
        const closed = g.resolveIssue();
        say(
          closed.playerNamed
            ? `EDITION ${closed.issue} CLOSE. AVIS.`
            : `EDITION ${closed.issue} CLOSE.`,
        );
        return;
      }
      case 5:
        onKey('guide');
        return;
    }
  }

  function onBulletin(index: number): void {
    const chosen = m.bulletin[index];
    if (!chosen) return;
    g.select(chosen.id);
    // The bulletin's ENVOI is the read: it charges and writes to the journal.
    onKey('send');
  }

  /** No function key opens the intervention form; the case menu does. */
  function onCaseAction(index: number): void {
    const c = m.currentCase;
    if (!c || index !== 0) return;
    ui.resetForms();
    g.goto({ id: 'INTERVENTION', caseId: c.id });
    say('');
  }

  function onMailbox(index: number): void {
    if (index !== 0) return;
    ui.resetForms();
    g.goto({ id: 'MESSAGE' });
    say('');
  }

  return (
    <>
      <Screen
        page={page.value}
        revealKey={revealKey.value}
        baud={rate}
        crt
        palette="color"
        className="app__screen"
        aria-label="3615 PRECOG"
      >
        <StatusRow
          left="3615 PRECOG"
          message={ui.message.value}
          right={minutes(m.units)}
        />
        {overlay(m, ui, { onSommaire, onBulletin, onCaseAction, onMailbox })}
      </Screen>
      <FunctionKeys labels="fr" shortcuts onKey={onKey} />
    </>
  );
}

interface Handlers {
  onSommaire: (index: number) => void;
  onBulletin: (index: number) => void;
  onCaseAction: (index: number) => void;
  onMailbox: (index: number) => void;
}

/** The interactive parts of each page, positioned on the grid. */
function overlay(m: ScreenModel, ui: UiState, h: Handlers) {
  switch (m.page.id) {
    case 'SOMMAIRE':
      return (
        <>
          <Title level={1} row={ROW.SOMMAIRE_TITLE} col={2}>
            3615 PRECOG
          </Title>
          <Menu
            aria-label="Sommaire"
            items={[...SOMMAIRE_ITEMS]}
            row={ROW.SOMMAIRE_MENU}
            col={COL.MENU}
            onSelect={h.onSommaire}
          />
        </>
      );

    case 'BULLETIN':
      if (m.bulletin.length === 0) return null;
      return (
        <Menu
          aria-label="Bulletin des previsions"
          items={bulletinItems(m.bulletin)}
          row={ROW.BULLETIN_FIRST}
          col={COL.MENU}
          spacing={ROW.BULLETIN_SPACING}
          onSelect={h.onBulletin}
        />
      );

    case 'CASE': {
      const items = caseItems(m.currentCase);
      if (items.length === 0) return null;
      return (
        <Menu
          aria-label="Actions sur le dossier"
          items={items}
          row={ROW.CASE_MENU}
          col={COL.MENU}
          onSelect={h.onCaseAction}
        />
      );
    }

    case 'MAILBOX':
      return (
        <Menu
          aria-label="Boite aux lettres"
          items={[...MAILBOX_ITEMS]}
          row={ROW.MAILBOX_MENU}
          col={COL.MENU}
          onSelect={h.onMailbox}
        />
      );

    case 'MESSAGE':
      return (
        <>
          <InputField
            label="Destinataire"
            size={20}
            row={ROW.MESSAGE_TO}
            col={COL.MESSAGE_TO}
            value={ui.messageTo.value}
            onChange={(v) => (ui.messageTo.value = v)}
            autoFocus
          />
          <InputField
            label="Texte du message"
            size={38}
            row={ROW.MESSAGE_BODY}
            col={COL.TEXT}
            value={ui.messageBody.value}
            onChange={(v) => (ui.messageBody.value = v)}
          />
        </>
      );

    case 'CORRECTION':
      return (
        <InputField
          label="Motif de la correction"
          size={38}
          row={ROW.CORRECTION_FIELD}
          col={COL.TEXT}
          value={ui.correctionBody.value}
          onChange={(v) => (ui.correctionBody.value = v)}
          autoFocus
        />
      );

    case 'INTERVENTION':
      return (
        <>
          <InputField
            label="Nom du sujet"
            size={30}
            row={ROW.INTERVENTION_NAME}
            col={COL.TEXT}
            value={ui.interventionName.value}
            onChange={(v) => (ui.interventionName.value = v)}
            autoFocus
          />
          <InputField
            label="Code de lieu"
            size={14}
            row={ROW.INTERVENTION_CODE}
            col={COL.TEXT}
            value={ui.interventionCode.value}
            onChange={(v) => (ui.interventionCode.value = v)}
          />
        </>
      );

    default:
      return null;
  }
}
