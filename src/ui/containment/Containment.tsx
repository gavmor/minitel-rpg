/**
 * RFC-001 Containment Higher-Order Preact Components:
 *   `<Campaign>` -> `<Structure>` -> `<Region>` -> `<PageFrame>` -> `<Choice>`
 *
 * Nesting in JSX directly expresses the containment ladder. Each rung provides
 * typed context to the rungs below it without introducing any external state
 * library.
 */
import { type ComponentChildren, createContext } from 'preact';
import { useContext } from 'preact/hooks';

import type { Capabilities, PageId, ServiceMode } from '../../game';
import { ChoicePill, type InteractiveChoice, KeycapBar } from './KeycapBar';

export { ChoicePill, type InteractiveChoice, KeycapBar };

export interface CampaignContextValue {
  readonly mode: ServiceMode;
  readonly onCompleteOnboarding: () => void;
}

const CampaignContext = createContext<CampaignContextValue | null>(null);

/** Rung 5 (Campaign): top-level mode progression (`INBOX_CHECK -> BRIEFING -> LIVE`). */
export function Campaign({
  mode,
  onCompleteOnboarding,
  children,
}: CampaignContextValue & { children: ComponentChildren }) {
  return (
    <CampaignContext.Provider value={{ mode, onCompleteOnboarding }}>
      {children}
    </CampaignContext.Provider>
  );
}

export function useCampaign(): CampaignContextValue | null {
  return useContext(CampaignContext);
}

export interface StructureContextValue {
  readonly mode: ServiceMode;
  readonly capabilities: Capabilities;
}

const StructureContext = createContext<StructureContextValue | null>(null);

/** Rung 4 (Structure): active mode topology and capability set. */
export function Structure({
  mode,
  capabilities,
  children,
}: StructureContextValue & { children: ComponentChildren }) {
  return (
    <StructureContext.Provider value={{ mode, capabilities }}>
      {children}
    </StructureContext.Provider>
  );
}

export function useStructure(): StructureContextValue | null {
  return useContext(StructureContext);
}

export type RegionName =
  | 'hub'
  | 'spoke:inbox'
  | 'spoke:bulletin'
  | 'spoke:log'
  | 'spoke:guide'
  | 'spoke:kiosque'
  | 'module:form'
  | 'module:resolution';

const RegionContext = createContext<RegionName>('hub');

/** Derive the RFC-001 Region containing a given `PageId`. */
export function regionForPage(pageId: PageId): RegionName {
  switch (pageId) {
    case 'SOMMAIRE':
      return 'hub';
    case 'MAILBOX':
    case 'INBOX_ITEM':
    case 'SWEEPSTAKES':
      return 'spoke:inbox';
    case 'BULLETIN':
    case 'CASE':
      return 'spoke:bulletin';
    case 'LOG':
      return 'spoke:log';
    case 'GUIDE':
      return 'spoke:guide';
    case 'KIOSQUE':
    case 'SERVICE_ANNU':
    case 'SERVICE_TAXI':
    case 'SERVICE_FLEURS':
    case 'SERVICE_STAGE':
      return 'spoke:kiosque';
    case 'RESOLUTION':
      return 'module:resolution';
    default:
      return 'module:form';
  }
}

/** Rung 3 (Region): named set of pages sharing an access or tariff rule. */
export function Region({
  name,
  children,
}: {
  name: RegionName;
  children: ComponentChildren;
}) {
  return (
    <RegionContext.Provider value={name}>{children}</RegionContext.Provider>
  );
}

export function useRegion(): RegionName {
  return useContext(RegionContext);
}

export type PageArchetype = 'menu' | 'form' | 'paged' | 'dossier' | 'notice';

/** Rung 2 (Page): one 40x25 screen together with its interactive Rung 1 `<Choice>` bar. */
export function PageFrame({
  choices,
  children,
}: {
  pageId: PageId;
  archetype: PageArchetype;
  choices: readonly InteractiveChoice[];
  children?: ComponentChildren;
}) {
  return (
    <>
      {children}
      <KeycapBar choices={choices} />
    </>
  );
}
