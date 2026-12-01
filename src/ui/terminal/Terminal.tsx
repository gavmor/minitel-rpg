/**
 * Diegetic Minitel / Bureau component ladder:
 *   `<Terminal>` -> `<Host>` -> `<Issue>` (PRECOG only) -> `<Rubrique>` -> `<Page>` -> `<Zone>` / `<KeycapBar>`
 *
 * The upper four layers are pure context providers (zero DOM footprint);
 * `<Page>` consumes `<Host>` and `<Issue>` to render the 40x25 `<Screen>`,
 * Row 0 `<StatusRow>`, interactive page body, and Row 24 `<KeycapBar>`.
 */
import { type ComponentChildren, createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { Screen, StatusRow, type Page as VideotexPage } from 'videotex-ui';

import {
  type Capabilities,
  type PageId,
  type ServiceMode,
  serviceByPageId,
} from '../../game';
import type { TextRef } from '../../i18n';
import { channelForScreen, serviceRow } from '../status';
import { KeycapBar, type KeycapSpec } from './KeycapBar';

// --- <Terminal> (physical Minitel hardware on the desk) ----------------------

export interface TerminalContextValue {
  readonly baud: number | false;
  readonly skipReveal: boolean;
  readonly onToggleInfo: () => void;
  readonly onCompleteOnboarding: () => void;
}

const TerminalContext = createContext<TerminalContextValue | null>(null);

export function Terminal({
  baud,
  skipReveal,
  onToggleInfo,
  onCompleteOnboarding,
  children,
}: TerminalContextValue & { children: ComponentChildren }) {
  return (
    <TerminalContext.Provider
      value={{ baud, skipReveal, onToggleInfo, onCompleteOnboarding }}
    >
      {children}
    </TerminalContext.Provider>
  );
}

export function useTerminal(): TerminalContextValue | null {
  return useContext(TerminalContext);
}

// --- <Host> (connected telematic host: LOCAL, 3615 PRECOG, 3615 KIOSQUE, ...)

export type HostId =
  | 'LOCAL'
  | '3615 PRECOG'
  | '3615 KIOSQUE'
  | '3611 ANNU'
  | '3615 TAXI'
  | '3615 FLEURS'
  | '3614 STAGE';

export function hostForScreen(mode: ServiceMode, pageId: PageId): HostId {
  if (pageId === 'KIOSQUE') return '3615 KIOSQUE';
  const svc = serviceByPageId(pageId);
  if (svc) return `${svc.prefix} ${svc.code}` as HostId;
  if (mode.kind === 'INBOX_CHECK') return 'LOCAL';
  return '3615 PRECOG';
}

export interface HostContextValue {
  readonly id: HostId;
  readonly mode: ServiceMode;
  readonly capabilities: Capabilities;
  readonly units: number;
  /** True when the line is on the hook (LOCAL offline terminal). */
  readonly stoppedClock: boolean;
}

const HostContext = createContext<HostContextValue | null>(null);

export function Host({
  id,
  mode,
  capabilities,
  units,
  children,
}: {
  id: HostId;
  mode: ServiceMode;
  capabilities: Capabilities;
  units: number;
  children: ComponentChildren;
}) {
  return (
    <HostContext.Provider
      value={{
        id,
        mode,
        capabilities,
        units,
        stoppedClock: mode.kind === 'INBOX_CHECK',
      }}
    >
      {children}
    </HostContext.Provider>
  );
}

export function useHost(): HostContextValue | null {
  return useContext(HostContext);
}

// --- <Issue> (active Bureau bulletin issue & 30-min billing loop) ------------

export interface IssueContextValue {
  readonly number: number;
  readonly units: number;
}

const IssueContext = createContext<IssueContextValue | null>(null);

export function Issue({
  number,
  units,
  children,
}: IssueContextValue & { children: ComponentChildren }) {
  return (
    <IssueContext.Provider value={{ number, units }}>
      {children}
    </IssueContext.Provider>
  );
}

export function useIssue(): IssueContextValue | null {
  return useContext(IssueContext);
}

// --- <Rubrique> (Videotex section grouping related pages) --------------------

export type RubriqueId =
  | 'sommaire'
  | 'boite'
  | 'bulletin'
  | 'journal'
  | 'guide'
  | 'kiosque'
  | 'formulaire'
  | 'resolution';

const RubriqueContext = createContext<RubriqueId>('sommaire');

export function rubriqueForPage(pageId: PageId): RubriqueId {
  switch (pageId) {
    case 'SOMMAIRE':
      return 'sommaire';
    case 'MAILBOX':
    case 'INBOX_ITEM':
    case 'SWEEPSTAKES':
      return 'boite';
    case 'BULLETIN':
    case 'CASE':
      return 'bulletin';
    case 'LOG':
      return 'journal';
    case 'GUIDE':
      return 'guide';
    case 'KIOSQUE':
    case 'SERVICE_ANNU':
    case 'SERVICE_TAXI':
    case 'SERVICE_FLEURS':
    case 'SERVICE_STAGE':
      return 'kiosque';
    case 'RESOLUTION':
      return 'resolution';
    default:
      return 'formulaire';
  }
}

export function Rubrique({
  id,
  children,
}: {
  id: RubriqueId;
  children: ComponentChildren;
}) {
  return (
    <RubriqueContext.Provider value={id}>{children}</RubriqueContext.Provider>
  );
}

export function useRubrique(): RubriqueId {
  return useContext(RubriqueContext);
}

// --- <Page> (40x25 Videotex screen + Row 0 StatusRow + Row 24 KeycapBar) -----

export function Page({
  pageId,
  page,
  revealKey,
  baud,
  message,
  ariaLabel,
  keys = [],
  children,
}: {
  pageId: PageId;
  page: VideotexPage;
  revealKey: string;
  baud?: number | false;
  message: TextRef | null;
  ariaLabel: string;
  keys?: readonly KeycapSpec[];
  children?: ComponentChildren;
}) {
  const terminal = useTerminal();
  const host = useHost();
  const issue = useIssue();

  const effectiveBaud = baud !== undefined ? baud : (terminal?.baud ?? false);
  const units = issue?.units ?? host?.units ?? 0;
  const channel = host ? channelForScreen(host.mode, pageId) : undefined;
  const status = serviceRow(message, units, channel);

  return (
    <Screen
      page={page}
      revealKey={revealKey}
      baud={effectiveBaud}
      crt
      palette="color"
      className="app__screen"
      aria-label={ariaLabel}
    >
      {/*
        `app__status` is a stable hook for the service line (row 0). The kit
        renders the name and balance into one screen-reader span and the
        transient message into another carrying `role="status"`; only the
        second has a role, so the first needs a class to be addressable from
        an end-to-end test. See e2e/pages/Terminal.ts.
      */}
      <StatusRow className="app__status" {...status} />
      {children}
      <KeycapBar keys={keys} />
    </Screen>
  );
}
