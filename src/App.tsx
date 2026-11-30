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
import { useMemo, useState } from 'preact/hooks';
import {
  type FunctionKeyName,
  Menu,
  Screen,
  StatusRow,
  Title,
} from 'videotex-ui';

import {
  type ActionResult,
  COSTS,
  game as defaultGame,
  type Game,
  type PageRef,
} from './game';
import { locale, type TextRef, t } from './i18n';
import { createDisplaySetting } from './ui/display';
import { Field } from './ui/Field';
import { verbatim } from './ui/format';
import { MINITEL_KEY } from './ui/keys';
import { COL, ROW, TITLE_WIDTH } from './ui/layout';
import { markOnboardingDone } from './ui/mode';
import {
  buildInfoPage,
  buildPage,
  bulletinItems,
  caseItems,
  inboxItemMenuEntries,
  inboxMenuEntries,
  kiosqueEntries,
  mailboxItems,
  revealKeyOf,
  type ScreenModel,
  screenModel,
  sommaireEntries,
  sommaireItems,
  TOUCH,
} from './ui/pages';
import { useTerminalShortcuts } from './ui/shortcuts';
import { createUiState, type UiState } from './ui/state';
import {
  channelForScreen,
  charged,
  consulted,
  DONE,
  INERT,
  issueClosed,
  REFUSAL,
  serviceRow,
} from './ui/status';

/**
 * A Minitel draws at 1200 baud, which is the point of the thing. The speed is
 * a persisted setting (src/ui/display.ts); `?baud=4800` or `?baud=off`
 * overrides it for one visit without touching the setting or the code.
 */
export { baudFromLocation } from './ui/display';

export interface AppProps {
  /** Defaults to the singleton; tests pass an isolated `createGame()`. */
  game?: Game;
  /** Overrides the display setting; tests pass `false` to skip the reveal. */
  baud?: number | false;
}

export function App({ game, baud }: AppProps = {}) {
  const g = game ?? defaultGame;
  const ui = useMemo(() => createUiState(), [g]);
  const [infoOpen, setInfoOpen] = useState(false);
  const display = useMemo(
    () =>
      createDisplaySetting(
        typeof window === 'undefined' ? '' : window.location.search,
      ),
    [],
  );
  const model = useMemo(() => computed(() => screenModel(g)), [g]);
  const page = useMemo(() => computed(() => buildPage(model.value)), [model]);
  const infoPage = useMemo(
    () => computed(() => buildInfoPage(display.skipReveal.value)),
    [display],
  );
  const revealKey = useMemo(() => computed(() => revealKeyOf(g)), [g]);
  const rate = baud ?? display.baud.value;

  const m = model.value;
  const say = (message: TextRef | null) => {
    ui.message.value = message;
  };

  function report<T>(result: ActionResult<T>, done: TextRef): boolean {
    if (!result.ok) {
      say(REFUSAL[result.reason]);
      return false;
    }
    say(charged(done, result.cost));
    return true;
  }

  /** ENVOI on a form page: run the matching action, then leave the form. */
  function commit(ref: PageRef): void {
    const caseId = ref.caseId;
    switch (ref.id) {
      case 'MESSAGE': {
        const ok = report(
          g.sendMessage(ui.messageTo.value, ui.messageBody.value),
          DONE.MESSAGE,
        );
        if (ok) leaveForm();
        return;
      }
      case 'CORRECTION': {
        if (!caseId) return;
        const ok = report(
          g.fileCorrection(caseId, ui.correctionBody.value),
          DONE.CORRECTION,
        );
        if (ok) leaveForm();
        return;
      }
      case 'ANNULATION': {
        if (!caseId) return;
        if (report(g.annul(caseId), DONE.ANNULATION)) leaveForm();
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
          DONE.INTERVENTION,
        );
        if (ok) leaveForm();
        return;
      }
      case 'INBOX_ITEM': {
        if (!ref.inboxItemId) return;
        const res = g.deleteInboxItem(ref.inboxItemId);
        if (res.ok) say(DONE.JUNK_CLEARED);
        return;
      }
      case 'SWEEPSTAKES': {
        const res = g.enterSweepstakes(ui.sweepstakesName.value);
        if (!res.ok) {
          say(REFUSAL[res.reason]);
          return;
        }
        ui.resetForms();
        say(DONE.SWEEPSTAKES);
        return;
      }
      case 'KIOSQUE': {
        const res = g.dialService(ui.kiosqueCode.value);
        if (!res.ok) {
          say(REFUSAL[res.reason]);
          return;
        }
        ui.resetForms();
        say(null);
        return;
      }
      case 'SERVICE_ANNU': {
        report(g.lookupDirectory(ui.annuQuery.value), DONE.ANNU);
        return;
      }
      case 'SERVICE_TAXI': {
        const raw = ui.serviceTarget.value.trim();
        const looksLikePlace = /^PL\.|\d{4,5}/i.test(raw);
        const ok = report(
          g.submitWorldAction(
            'TAXI',
            looksLikePlace ? '' : raw,
            looksLikePlace ? raw : '',
            ui.serviceWhen.value,
          ),
          DONE.TAXI,
        );
        if (ok) leaveForm();
        return;
      }
      case 'SERVICE_FLEURS': {
        const ok = report(
          g.submitWorldAction(
            'FLEURS',
            '',
            ui.serviceTarget.value,
            ui.serviceWhen.value,
          ),
          DONE.FLEURS,
        );
        if (ok) leaveForm();
        return;
      }
      case 'SERVICE_STAGE': {
        const ok = report(
          g.submitWorldAction(
            'STAGE',
            ui.serviceTarget.value,
            '',
            ui.serviceWhen.value,
          ),
          DONE.STAGE,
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
        say(null);
        return;
      case 'repeat':
        say(INERT.REPEATED);
        return;
      case 'none':
        // press() also answers 'none' when an action was refused for lack of
        // units, which is the only refusal a key can run into.
        say(g.units.value < COSTS.READ_CASE ? REFUSAL.UNITS : INERT.NO_EFFECT);
        return;
      case 'page': {
        const spent = before - g.units.value;
        if (spent === 0) {
          say(null);
          return;
        }
        const what =
          outcome.page.id === 'CASE'
            ? consulted(outcome.page.caseId ?? '')
            : DONE.GUIDE;
        say(charged(what, spent));
        return;
      }
    }
  }

  function onSommaire(index: number): void {
    const entry = sommaireEntries(m.capabilities, m.mode)[index];
    if (!entry) return;
    switch (entry.action) {
      case 'CONNECT': {
        const res = g.connectPrecog();
        say(res.ok ? null : REFUSAL[res.reason]);
        return;
      }
      case 'BULLETIN':
        g.goto({ id: 'BULLETIN' });
        say(null);
        return;
      case 'LOG':
        g.goto({ id: 'LOG' });
        say(null);
        return;
      case 'MAILBOX':
        g.goto({ id: 'MAILBOX' });
        say(null);
        return;
      case 'MESSAGE':
        ui.resetForms();
        g.goto({ id: 'MESSAGE' });
        say(null);
        return;
      case 'CLOSE': {
        const closed = g.resolveIssue();
        if (closed.briefing?.outcome === 'HANDOFF') markOnboardingDone();
        say(issueClosed(closed.issue, closed.playerNamed));
        return;
      }
      case 'GUIDE':
        onKey('guide');
        return;
      case 'KIOSQUE':
        ui.resetForms();
        g.goto({ id: 'KIOSQUE' });
        say(null);
        return;
      case 'SKIP':
        g.setMode({ kind: 'LIVE' });
        markOnboardingDone();
        say(null);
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
    say(null);
  }

  function onMailbox(index: number): void {
    if (m.mode.kind === 'INBOX_CHECK') {
      const entry = inboxMenuEntries(m.inboxItems, m.sweepstakesEntered)[index];
      if (!entry) return;
      if (entry.kind === 'ITEM') {
        g.goto({ id: 'INBOX_ITEM', inboxItemId: entry.itemId, index: 0 });
      } else if (entry.kind === 'CONNECT') {
        const res = g.connectPrecog();
        say(res.ok ? null : REFUSAL[res.reason]);
        return;
      } else {
        ui.resetForms();
        g.goto({ id: 'SWEEPSTAKES' });
      }
      say(null);
      return;
    }
    if (index !== 0) return;
    ui.resetForms();
    g.goto({ id: 'MESSAGE' });
    say(null);
  }

  function onInboxItemAction(index: number): void {
    const item = m.inboxItems.find((x) => x.id === m.page.inboxItemId);
    const entry = inboxItemMenuEntries(item, m.page.index ?? 0)[index];
    if (!entry) return;
    switch (entry.action) {
      case 'NEXT':
        onKey('next');
        return;
      case 'PREV':
        onKey('back');
        return;
      case 'DELETE':
        onKey('cancel');
        return;
      case 'BACK':
        g.back();
        say(null);
        return;
    }
  }

  function onKiosque(index: number): void {
    const entry = kiosqueEntries()[index];
    if (!entry) return;
    ui.resetForms();
    g.goto({ id: entry.target });
    say(null);
  }

  useTerminalShortcuts({
    onKey,
    display,
    infoOpen,
    onToggleInfo: () => setInfoOpen((open) => !open),
    onCloseInfo: () => setInfoOpen(false),
  });

  return (
    <Screen
      page={infoOpen ? infoPage.value : page.value}
      revealKey={infoOpen ? 'INFO' : revealKey.value}
      baud={infoOpen ? false : rate}
      crt
      palette="color"
      className="app__screen"
      aria-label={t('aria.screen')}
    >
      <StatusRow
        {...serviceRow(
          ui.message.value,
          m.units,
          channelForScreen(m.mode, m.page.id),
        )}
      />
      {!infoOpen &&
        overlay(m, ui, {
          onSommaire,
          onBulletin,
          onCaseAction,
          onMailbox,
          onInboxItemAction,
          onKiosque,
        })}
    </Screen>
  );
}

interface Handlers {
  onSommaire: (index: number) => void;
  onBulletin: (index: number) => void;
  onCaseAction: (index: number) => void;
  onMailbox: (index: number) => void;
  onInboxItemAction: (index: number) => void;
  onKiosque: (index: number) => void;
}

/**
 * The interactive parts of each page, positioned on the grid.
 *
 * Two voices here, and the split is deliberate. A `Menu` item is drawn as grid
 * cells inside the `Screen`, so its label is the Bureau's folded ASCII and it
 * comes out of `src/ui/pages.ts` already folded. An `aria-label` and a zone's
 * `label` are read by a person or a screen reader, never printed, so they come
 * straight from `t()` with their accents on.
 */
function overlay(m: ScreenModel, ui: UiState, h: Handlers) {
  switch (m.page.id) {
    case 'SOMMAIRE':
      return (
        <>
          <Title level={1} row={ROW.SOMMAIRE_TITLE} col={COL.TITLE}>
            {verbatim(
              t(m.mode.kind === 'INBOX_CHECK' ? 'title.home' : 'title.service'),
              locale.value,
              TITLE_WIDTH,
            )}
          </Title>
          <Menu
            aria-label={t('aria.menu.index')}
            items={sommaireItems(m.capabilities, m.mode)}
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
          aria-label={t('aria.menu.bulletin')}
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
          aria-label={t('aria.menu.case')}
          items={items}
          row={ROW.CASE_MENU}
          col={COL.MENU}
          onSelect={h.onCaseAction}
        />
      );
    }

    case 'MAILBOX':
      if (m.mode.kind === 'INBOX_CHECK') {
        const entries = inboxMenuEntries(m.inboxItems, m.sweepstakesEntered);
        if (entries.length === 0) return null;
        return (
          <Menu
            aria-label={t('aria.menu.mailbox')}
            items={entries.map((e) => e.label)}
            row={7}
            col={COL.MENU}
            onSelect={h.onMailbox}
          />
        );
      }
      return (
        <Menu
          aria-label={t('aria.menu.mailbox')}
          items={mailboxItems()}
          row={ROW.MAILBOX_MENU}
          col={COL.MENU}
          onSelect={h.onMailbox}
        />
      );

    case 'INBOX_ITEM': {
      const item = m.inboxItems.find((x) => x.id === m.page.inboxItemId);
      const entries = inboxItemMenuEntries(item, m.page.index ?? 0);
      if (entries.length === 0) return null;
      return (
        <Menu
          aria-label={t('aria.menu.inboxItem')}
          items={entries.map((e) => e.label)}
          row={18}
          col={COL.MENU}
          onSelect={h.onInboxItemAction}
        />
      );
    }

    case 'SWEEPSTAKES':
      return (
        <Field
          label={t('aria.zone.sweepstakesName')}
          size={30}
          row={ROW.CORRECTION_FIELD}
          col={COL.TEXT}
          value={ui.sweepstakesName.value}
          onChange={(v) => (ui.sweepstakesName.value = v)}
          {...TOUCH.CORRECTION_FIELD}
          autoFocus
        />
      );

    case 'KIOSQUE':
      return (
        <>
          <Field
            label={t('aria.zone.kiosqueCode')}
            size={16}
            row={ROW.CORRECTION_FIELD}
            col={COL.TEXT}
            value={ui.kiosqueCode.value}
            onChange={(v) => (ui.kiosqueCode.value = v)}
            {...TOUCH.CORRECTION_FIELD}
            autoFocus
          />
          <Menu
            aria-label={t('aria.menu.kiosque')}
            items={kiosqueEntries().map((e) => e.label)}
            row={ROW.SOMMAIRE_MENU}
            col={COL.MENU}
            onSelect={h.onKiosque}
          />
        </>
      );

    case 'SERVICE_ANNU':
      return (
        <Field
          label={t('aria.zone.annuQuery')}
          size={28}
          row={ROW.CORRECTION_FIELD}
          col={COL.TEXT}
          value={ui.annuQuery.value}
          onChange={(v) => (ui.annuQuery.value = v)}
          {...TOUCH.CORRECTION_FIELD}
          autoFocus
        />
      );

    case 'SERVICE_TAXI':
    case 'SERVICE_FLEURS':
    case 'SERVICE_STAGE':
      return (
        <>
          <Field
            label={t('aria.zone.serviceTarget')}
            size={30}
            row={ROW.INTERVENTION_NAME}
            col={COL.TEXT}
            value={ui.serviceTarget.value}
            onChange={(v) => (ui.serviceTarget.value = v)}
            {...TOUCH.INTERVENTION_NAME}
            autoFocus
          />
          <Field
            label={t('aria.zone.serviceWhen')}
            size={14}
            row={ROW.INTERVENTION_CODE}
            col={COL.TEXT}
            value={ui.serviceWhen.value}
            onChange={(v) => (ui.serviceWhen.value = v)}
            {...TOUCH.INTERVENTION_CODE}
          />
        </>
      );

    case 'MESSAGE':
      return (
        <>
          <Field
            label={t('aria.zone.recipient')}
            size={20}
            row={ROW.MESSAGE_TO}
            col={COL.MESSAGE_TO}
            value={ui.messageTo.value}
            onChange={(v) => (ui.messageTo.value = v)}
            {...TOUCH.MESSAGE_TO}
            autoFocus
          />
          <Field
            label={t('aria.zone.messageBody')}
            size={38}
            row={ROW.MESSAGE_BODY}
            col={COL.TEXT}
            value={ui.messageBody.value}
            onChange={(v) => (ui.messageBody.value = v)}
            {...TOUCH.MESSAGE_BODY}
          />
        </>
      );

    case 'CORRECTION':
      return (
        <Field
          label={t('aria.zone.correctionReason')}
          size={38}
          row={ROW.CORRECTION_FIELD}
          col={COL.TEXT}
          value={ui.correctionBody.value}
          onChange={(v) => (ui.correctionBody.value = v)}
          {...TOUCH.CORRECTION_FIELD}
          autoFocus
        />
      );

    case 'INTERVENTION':
      return (
        <>
          <Field
            label={t('aria.zone.subjectName')}
            size={30}
            row={ROW.INTERVENTION_NAME}
            col={COL.TEXT}
            value={ui.interventionName.value}
            onChange={(v) => (ui.interventionName.value = v)}
            {...TOUCH.INTERVENTION_NAME}
            autoFocus
          />
          <Field
            label={t('aria.zone.placeCode')}
            size={14}
            row={ROW.INTERVENTION_CODE}
            col={COL.TEXT}
            value={ui.interventionCode.value}
            onChange={(v) => (ui.interventionCode.value = v)}
            {...TOUCH.INTERVENTION_CODE}
          />
        </>
      );

    default:
      return null;
  }
}
