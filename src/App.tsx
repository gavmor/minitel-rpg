/**
 * 3615 PRECOG — the Minitel terminal.
 *
 * Composed around the adopted scale ladders:
 * - RFC-001 (Containment): `<Campaign>` -> `<Structure>` -> `<Region>` -> `<PageFrame>`
 * - RFC-002 (Clock):       `<Regime>` -> `<IssueLoop>` -> `<DrawClock>`
 * - RFC-004 (Lifetime):    Device (`ui.message`, `display`) vs. Gesture (`<FormFrame>` local draft)
 */
import { computed, useSignal } from '@preact/signals';
import { useMemo, useRef, useState } from 'preact/hooks';
import type { FunctionKeyName } from 'videotex-ui';

import {
  type ActionResult,
  COSTS,
  game as defaultGame,
  type Game,
  type PageRef,
  serviceByPageId,
  type WorldActionServiceId,
} from './game';
import { type TextRef, t } from './i18n';
import { DrawClock, IssueLoop, Regime } from './ui/clock/Clock';
import {
  Campaign,
  Region,
  regionForPage,
  Structure,
} from './ui/containment/Containment';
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
  const dialerCode = useSignal('');
  const formDraft = useRef<Record<string, string>>({});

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
  const resetLocalDrafts = () => {
    dialerCode.value = '';
    formDraft.current = {};
  };

  function report<T>(result: ActionResult<T>, done: TextRef): boolean {
    if (!result.ok) {
      say(REFUSAL[result.reason]);
      return false;
    }
    say(charged(done, result.cost));
    return true;
  }

  /** ENVOI on a form page: run the matching billed Act, then leave the form. */
  function commit(ref: PageRef): void {
    const caseId = ref.caseId;
    const d = formDraft.current;
    switch (ref.id) {
      case 'MESSAGE': {
        const ok = report(
          g.sendMessage(d.to ?? '', d.body ?? ''),
          DONE.MESSAGE,
        );
        if (ok) leaveForm();
        return;
      }
      case 'CORRECTION': {
        if (!caseId) return;
        const ok = report(
          g.fileCorrection(caseId, d.body ?? ''),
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
          g.requestIntervention(caseId, d.name ?? '', d.code ?? ''),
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
        const res = g.enterSweepstakes(d.name ?? '');
        if (!res.ok) {
          say(REFUSAL[res.reason]);
          return;
        }
        resetLocalDrafts();
        say(DONE.SWEEPSTAKES);
        return;
      }
      case 'KIOSQUE': {
        const res = g.dialService(dialerCode.value);
        if (!res.ok) {
          say(REFUSAL[res.reason]);
          return;
        }
        resetLocalDrafts();
        say(null);
        return;
      }
      case 'SERVICE_ANNU': {
        report(g.lookupDirectory(d.query ?? ''), DONE.ANNU);
        return;
      }
      case 'SERVICE_TAXI':
      case 'SERVICE_FLEURS':
      case 'SERVICE_STAGE': {
        const spec = serviceByPageId(ref.id);
        const worldSpec = spec?.worldAction;
        if (!spec || !worldSpec || !spec.i18n.done) return;
        const raw = (d.target ?? '').trim();
        const isPlace =
          worldSpec.targetKind === 'PLACE' ||
          (worldSpec.targetKind === 'PLACE_OR_NAME' &&
            /^PL\.|\d{4,5}/i.test(raw));
        const ok = report(
          g.submitWorldAction(
            spec.id as WorldActionServiceId,
            isPlace ? '' : raw,
            isPlace ? raw : '',
            d.when ?? '',
          ),
          { id: spec.i18n.done },
        );
        if (ok) leaveForm();
        return;
      }
      default:
        return;
    }
  }

  function leaveForm(): void {
    resetLocalDrafts();
    g.back();
  }

  function onKey(name: FunctionKeyName): void {
    // Home Terminal ENVOI: dial if `<Dialer />` has a code; after winning the
    // raffle, blank ENVOI answers the mandatory 3615 PRECOG summons (issue #3).
    if (
      name === 'send' &&
      g.mode.value.kind === 'INBOX_CHECK' &&
      g.page.value.id === 'SOMMAIRE'
    ) {
      if (dialerCode.value.trim().length > 0) {
        const res = g.dialService(dialerCode.value);
        if (!res.ok) {
          say(REFUSAL[res.reason]);
          return;
        }
        resetLocalDrafts();
        say(null);
        return;
      }
      if (g.sweepstakesEntered.value) {
        const res = g.connectPrecog();
        say(res.ok ? null : REFUSAL[res.reason]);
        return;
      }
    }
    const before = g.units.value;
    const outcome = g.press(MINITEL_KEY[name]);
    switch (outcome.kind) {
      case 'commit':
        commit(outcome.page);
        return;
      case 'back':
        resetLocalDrafts();
        say(null);
        return;
      case 'repeat':
        say(INERT.REPEATED);
        return;
      case 'none':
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
        resetLocalDrafts();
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
        resetLocalDrafts();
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
    onKey('send');
  }

  function onCaseAction(index: number): void {
    const c = m.currentCase;
    if (!c || index !== 0) return;
    resetLocalDrafts();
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
        resetLocalDrafts();
        g.goto({ id: 'SWEEPSTAKES' });
      }
      say(null);
      return;
    }
    if (index !== 0) return;
    resetLocalDrafts();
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
    resetLocalDrafts();
    g.goto({ id: entry.target });
    say(null);
  }

  const toggleInfo = () => setInfoOpen((open) => !open);

  useTerminalShortcuts({
    onKey,
    display,
    infoOpen,
    onToggleInfo: toggleInfo,
    onCloseInfo: () => setInfoOpen(false),
  });

  const status = serviceRow(
    ui.message.value,
    m.units,
    channelForScreen(m.mode, m.page.id),
  );

  return (
    <Campaign mode={m.mode} onCompleteOnboarding={markOnboardingDone}>
      <Regime mode={m.mode}>
        <IssueLoop issue={m.issue} units={m.units}>
          <Structure mode={m.mode} capabilities={m.capabilities}>
            <Region name={regionForPage(m.page.id)}>
              <DrawClock
                page={infoOpen ? infoPage.value : page.value}
                revealKey={infoOpen ? 'INFO' : revealKey.value}
                baud={infoOpen ? false : rate}
                ariaLabel={t('aria.screen')}
                status={status}
              >
                {!infoOpen &&
                  overlay(
                    m,
                    dialerCode.value,
                    (v) => {
                      dialerCode.value = v;
                    },
                    {
                      onKey,
                      onToggleInfo: toggleInfo,
                      onDraftChange: (values) => {
                        formDraft.current = values;
                      },
                      onSommaire,
                      onBulletin,
                      onCaseAction,
                      onMailbox,
                      onInboxItemAction,
                      onKiosque,
                    },
                  )}
              </DrawClock>
            </Region>
          </Structure>
        </IssueLoop>
      </Regime>
    </Campaign>
  );
}
