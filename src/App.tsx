/**
 * 3615 PRECOG — the Minitel terminal.
 *
 * Composed around the diegetic Minitel / Bureau ladder:
 *   `<Terminal>` -> `<Host>` -> `<Issue>` (PRECOG) -> `<Rubrique>` -> `<Page>` -> `<Zone>` / `<KeycapBar>`
 */
import { computed, useSignal } from '@preact/signals';
import { useMemo, useRef, useState } from 'preact/hooks';
import type { FunctionKeyName } from 'videotex-ui';

import {
  type ActionResult,
  COSTS,
  type CommittablePageRef,
  game as defaultGame,
  type Game,
  serviceByPageId,
  type WorldActionServiceId,
} from './game';
import { locale, setLocale, type TextRef, t } from './i18n';
import {
  OnboardingTrack,
  type OnboardingTrackId,
  onboardingFromLocation,
} from './onboarding';
import { createDisplaySetting } from './ui/display';
import { MINITEL_KEY } from './ui/keys';
import { markOnboardingDone } from './ui/mode';
import { pageOverlay } from './ui/Overlays';
import {
  buildInfoPage,
  buildPage,
  inboxItemMenuEntries,
  inboxMenuEntries,
  infoKeycaps,
  kiosqueEntries,
  revealKeyOf,
  screenModel,
  sommaireEntries,
} from './ui/pages';
import { nextLocale, useTerminalShortcuts } from './ui/shortcuts';
import { createUiState } from './ui/state';
import {
  charged,
  consulted,
  DONE,
  INERT,
  issueClosed,
  REFUSAL,
} from './ui/status';
import {
  Host,
  hostForScreen,
  Issue,
  type KeycapSpec,
  Page,
  Rubrique,
  rubriqueForPage,
  Terminal,
} from './ui/terminal';

export { baudFromLocation } from './ui/display';

export interface AppProps {
  /** Defaults to the singleton; tests pass an isolated `createGame()`. */
  game?: Game;
  /** Overrides the display setting; tests pass `false` to skip the reveal. */
  baud?: number | false;
  /** Optional elementary terminal onboarding track (`?onboarding=007|008|009`). */
  onboarding?: OnboardingTrackId;
}

export function App({ game, baud, onboarding }: AppProps = {}) {
  const g = game ?? defaultGame;
  const [activeOnboarding, setActiveOnboarding] = useState<
    OnboardingTrackId | undefined
  >(
    () =>
      onboarding ??
      (typeof window === 'undefined'
        ? undefined
        : onboardingFromLocation(window.location.search)),
  );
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

  /**
   * ENVOI on a form page: run the matching billed Act, then leave the form.
   *
   * The parameter is `CommittablePageRef`, not `PageRef`: `navigate()` builds
   * a `{ kind: 'commit' }` outcome in exactly two places, one behind
   * `isFormPageRef()` and one behind `isInboxItemPageRef()`, so the eleven
   * cases below are the whole union. That is why there is no `default` arm
   * and no `if (!ref.inboxItemId) return` — neither could ever run.
   */
  function commit(ref: CommittablePageRef): void {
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

  /**
   * The three terminal settings, hung off the keycaps the `?` page prints.
   *
   * Without these the page is a dead end for a touch-only reader: every one
   * of them is a `tinykeys` binding on `window` (`src/ui/shortcuts.ts`), so
   * a thumb could open the page and then neither change a setting nor close
   * it again. The legends come from `infoKeycaps()`, which is also what
   * paints row 24, so the two cannot drift apart.
   */
  const infoKeys: KeycapSpec[] = infoKeycaps().map((item) => ({
    key: item.key,
    label: item.label,
    onTrigger:
      item.key === 'L'
        ? () => setLocale(nextLocale(locale.value))
        : item.key === 'I'
          ? () => display.setSkipReveal(!display.skipReveal.value)
          : toggleInfo,
  }));

  useTerminalShortcuts({
    onKey: activeOnboarding ? () => {} : onKey,
    display,
    infoOpen,
    onToggleInfo: toggleInfo,
    onCloseInfo: () => setInfoOpen(false),
  });

  if (activeOnboarding) {
    return (
      <>
        {infoOpen && (
          <Terminal
            baud={false}
            skipReveal={display.skipReveal.value}
            onToggleInfo={toggleInfo}
            onCompleteOnboarding={markOnboardingDone}
          >
            <Host
              id="LOCAL"
              mode={m.mode}
              capabilities={m.capabilities}
              units={m.units}
            >
              <Rubrique id="sommaire">
                <Page
                  pageId={m.page.id}
                  page={infoPage.value}
                  revealKey="INFO"
                  baud={false}
                  message={null}
                  ariaLabel={t('aria.screen')}
                  keys={infoKeys}
                />
              </Rubrique>
            </Host>
          </Terminal>
        )}
        <div style={infoOpen ? { display: 'none' } : { display: 'contents' }}>
          <OnboardingTrack
            track={activeOnboarding}
            baud={rate}
            skipReveal={display.skipReveal.value}
            paused={infoOpen}
            onToggleInfo={toggleInfo}
            onCompleteOnboarding={markOnboardingDone}
            onHandoff={(nextMode, units) => {
              g.setMode(nextMode);
              if (units !== undefined) g.units.value = units;
              setActiveOnboarding(undefined);
            }}
          />
        </div>
      </>
    );
  }

  const activeOverlay = infoOpen
    ? null
    : pageOverlay(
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
      );

  const rubriquePage = (
    <Rubrique id={rubriqueForPage(m.page.id)}>
      <Page
        pageId={m.page.id}
        page={infoOpen ? infoPage.value : page.value}
        revealKey={infoOpen ? 'INFO' : revealKey.value}
        baud={infoOpen ? false : rate}
        message={ui.message.value}
        ariaLabel={t('aria.screen')}
        keys={infoOpen ? infoKeys : (activeOverlay?.keys ?? [])}
      >
        {activeOverlay?.body}
      </Page>
    </Rubrique>
  );

  return (
    <Terminal
      baud={rate}
      skipReveal={display.skipReveal.value}
      onToggleInfo={toggleInfo}
      onCompleteOnboarding={markOnboardingDone}
    >
      <Host
        id={hostForScreen(m.mode, m.page.id)}
        mode={m.mode}
        capabilities={m.capabilities}
        units={m.units}
      >
        {m.mode.kind === 'INBOX_CHECK' ? (
          rubriquePage
        ) : (
          <Issue number={m.issue} units={m.units}>
            {rubriquePage}
          </Issue>
        )}
      </Host>
    </Terminal>
  );
}
