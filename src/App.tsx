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
import { type FunctionKeyName, Screen, StatusRow } from 'videotex-ui';

import {
  type ActionResult,
  COSTS,
  game as defaultGame,
  type Game,
  type PageRef,
} from './game';
import { type TextRef, t } from './i18n';
import { createDisplaySetting } from './ui/display';
import { MINITEL_KEY } from './ui/keys';
import { markOnboardingDone } from './ui/mode';
import { overlay } from './ui/Overlays';
import {
  buildInfoPage,
  buildPage,
  inboxItemMenuEntries,
  inboxMenuEntries,
  kiosqueEntries,
  revealKeyOf,
  screenModel,
  sommaireEntries,
} from './ui/pages';
import { useTerminalShortcuts } from './ui/shortcuts';
import { createUiState } from './ui/state';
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
    // On the Home Terminal, typing a 3611/3615 code into `<Dialer />` and
    // pressing ENVOI dials that service directly; leaving it blank falls
    // through to the default ENVOI navigation.
    if (
      name === 'send' &&
      g.mode.value.kind === 'INBOX_CHECK' &&
      g.page.value.id === 'SOMMAIRE' &&
      ui.kiosqueCode.value.trim().length > 0
    ) {
      const res = g.dialService(ui.kiosqueCode.value);
      if (!res.ok) {
        say(REFUSAL[res.reason]);
        return;
      }
      ui.resetForms();
      say(null);
      return;
    }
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
    const entry = sommaireEntries(m.capabilities, m.mode, m.sweepstakesEntered)[
      index
    ];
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
