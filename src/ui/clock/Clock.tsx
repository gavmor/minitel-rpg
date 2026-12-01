/**
 * RFC-002 Clock Higher-Order Preact Components:
 *   `<Regime>` -> `<IssueLoop>` -> `<DrawClock>`
 *
 * Separates the game's wall-clock terminal draw (`1200` baud vs. instant)
 * from billing-clock Acts/Issues and constant-capability Regimes.
 */
import { type ComponentChildren, createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { type Page, Screen, StatusRow } from 'videotex-ui';

import type { ServiceMode } from '../../game';
import type { ServiceRow } from '../status';

export interface RegimeContextValue {
  readonly mode: ServiceMode;
  readonly stoppedClock: boolean;
}

const RegimeContext = createContext<RegimeContextValue | null>(null);

/** Rung 5 (Regime): a constant-capability stretch (`INBOX_CHECK`, `BRIEFING`, `LIVE`). */
export function Regime({
  mode,
  children,
}: {
  mode: ServiceMode;
  children: ComponentChildren;
}) {
  return (
    <RegimeContext.Provider
      value={{ mode, stoppedClock: mode.kind === 'INBOX_CHECK' }}
    >
      {children}
    </RegimeContext.Provider>
  );
}

export function useRegime(): RegimeContextValue | null {
  return useContext(RegimeContext);
}

export interface IssueLoopContextValue {
  readonly issue: number;
  readonly units: number;
}

const IssueLoopContext = createContext<IssueLoopContextValue | null>(null);

/** Rung 4 (Issue): the 30-minute billing & settlement loop. */
export function IssueLoop({
  issue,
  units,
  children,
}: IssueLoopContextValue & { children: ComponentChildren }) {
  return (
    <IssueLoopContext.Provider value={{ issue, units }}>
      {children}
    </IssueLoopContext.Provider>
  );
}

export function useIssueLoop(): IssueLoopContextValue | null {
  return useContext(IssueLoopContext);
}

/** Rung 1 (Draw): wall-clock 1200-baud terminal reveal + Row 0 status carrier. */
export function DrawClock({
  page,
  revealKey,
  baud,
  ariaLabel,
  status,
  children,
}: {
  page: Page;
  revealKey: string;
  baud: number | false;
  ariaLabel: string;
  status: ServiceRow;
  children?: ComponentChildren;
}) {
  return (
    <Screen
      page={page}
      revealKey={revealKey}
      baud={baud}
      crt
      palette="color"
      className="app__screen"
      aria-label={ariaLabel}
    >
      <StatusRow {...status} />
      {children}
    </Screen>
  );
}
