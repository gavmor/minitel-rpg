import type {
  Capabilities,
  MinitelKey,
  PageId,
  PageRef,
  ServiceMode,
} from './types.js';

/** Full-service capability set (LIVE mode). */
export const ALL_CAPABILITIES: Capabilities = {
  bulletin: true,
  log: true,
  mailbox: true,
  kiosque: true,
  guide: true,
  guideFree: false,
  intervention: true,
  correction: true,
  annulation: true,
  riskActive: true,
};

/** Derive active OS capabilities from the current ServiceMode. */
export function capabilitiesForMode(mode: ServiceMode): Capabilities {
  if (mode.kind === 'LIVE') return ALL_CAPABILITIES;
  if (mode.kind === 'INBOX_CHECK') {
    return {
      bulletin: false,
      log: false,
      mailbox: true,
      kiosque: false,
      guide: true,
      guideFree: true,
      intervention: false,
      correction: false,
      annulation: true,
      riskActive: false,
    };
  }
  switch (mode.stage) {
    case 1:
      return {
        bulletin: true,
        log: false,
        mailbox: false,
        kiosque: false,
        guide: true,
        guideFree: true,
        intervention: true,
        correction: false,
        annulation: false,
        riskActive: false,
      };
    case 2:
      return {
        bulletin: true,
        log: false,
        mailbox: false,
        kiosque: false,
        guide: true,
        guideFree: true,
        intervention: true,
        correction: true,
        annulation: false,
        riskActive: false,
      };
    case 3:
      return {
        bulletin: true,
        log: true,
        mailbox: false,
        kiosque: false,
        guide: true,
        guideFree: true,
        intervention: true,
        correction: true,
        annulation: true,
        riskActive: false,
      };
  }
}

/** Pages that are forms: ENVOI commits them, ANNULATION cancels them. */
export const FORM_PAGES: readonly PageId[] = [
  'MESSAGE',
  'CORRECTION',
  'ANNULATION',
  'INTERVENTION',
  'SWEEPSTAKES',
  'KIOSQUE',
  'SERVICE_ANNU',
  'SERVICE_TAXI',
  'SERVICE_FLEURS',
  'SERVICE_STAGE',
];

export function isFormPage(id: PageId): boolean {
  return FORM_PAGES.includes(id);
}

/** What the navigation layer decided; the store applies it. */
export type NavOutcome =
  | { kind: 'page'; page: PageRef }
  /** Pop the page history (RETOUR, or cancelling a form). */
  | { kind: 'back' }
  /** REPETITION: redisplay the current page, no state change. */
  | { kind: 'repeat' }
  /** ENVOI on a form (or ANNULATION on an INBOX_ITEM): the store commits it. */
  | { kind: 'commit'; page: PageRef }
  /** The key does nothing here (a Minitel beep). */
  | { kind: 'none' };

export interface NavContext {
  /** Bulletin order, used to resolve "the selected case". */
  caseIds: readonly string[];
  /** Currently highlighted case on the bulletin, if any. */
  selectedCaseId: string | null;
  /** Number of SUITE-reachable pages in a case view (report + readings). */
  caseViewLength: (caseId: string) => number;
  /** Number of SUITE-reachable pages in an INBOX_ITEM flyer. */
  inboxItemLength?: (itemId: string) => number;
  /** Active feature gates; defaults to all unlocked when omitted. */
  capabilities?: Capabilities;
  /** Current operating mode kind; defaults to 'LIVE'. */
  modeKind?: ServiceMode['kind'];
}

/**
 * Minitel keys as the game's verbs. Pure: given a page and a key it returns
 * what should happen, with no access to signals.
 */
export function navigate(
  current: PageRef,
  key: MinitelKey,
  ctx: NavContext,
): NavOutcome {
  const caps = ctx.capabilities ?? ALL_CAPABILITIES;

  switch (key) {
    case 'SOMMAIRE':
      return { kind: 'page', page: { id: 'SOMMAIRE' } };

    case 'GUIDE':
      if (!caps.guide) return { kind: 'none' };
      return { kind: 'page', page: { id: 'GUIDE' } };

    case 'REPETITION':
      return { kind: 'repeat' };

    case 'SUITE': {
      if (current.id === 'CASE' && current.caseId) {
        const last = Math.max(0, ctx.caseViewLength(current.caseId) - 1);
        const index = Math.min((current.index ?? 0) + 1, last);
        return { kind: 'page', page: { ...current, index } };
      }
      if (current.id === 'INBOX_ITEM' && current.inboxItemId) {
        const len = ctx.inboxItemLength?.(current.inboxItemId) ?? 1;
        const last = Math.max(0, len - 1);
        const index = Math.min((current.index ?? 0) + 1, last);
        return { kind: 'page', page: { ...current, index } };
      }
      if (current.id === 'SOMMAIRE') {
        if (caps.bulletin) return { kind: 'page', page: { id: 'BULLETIN' } };
        if (caps.mailbox) return { kind: 'page', page: { id: 'MAILBOX' } };
        return { kind: 'none' };
      }
      if (current.id === 'BULLETIN') {
        if (!caps.log) return { kind: 'none' };
        return { kind: 'page', page: { id: 'LOG' } };
      }
      if (current.id === 'LOG') {
        if (!caps.mailbox) return { kind: 'none' };
        return { kind: 'page', page: { id: 'MAILBOX' } };
      }
      return { kind: 'none' };
    }

    case 'RETOUR': {
      if (
        (current.id === 'CASE' || current.id === 'INBOX_ITEM') &&
        (current.index ?? 0) > 0
      ) {
        return {
          kind: 'page',
          page: { ...current, index: (current.index ?? 0) - 1 },
        };
      }
      return { kind: 'back' };
    }

    case 'ENVOI': {
      if (isFormPage(current.id)) return { kind: 'commit', page: current };
      if (current.id === 'SOMMAIRE') {
        if (caps.bulletin) return { kind: 'page', page: { id: 'BULLETIN' } };
        if (caps.mailbox) return { kind: 'page', page: { id: 'MAILBOX' } };
        return { kind: 'none' };
      }
      if (current.id === 'BULLETIN') {
        const caseId = ctx.selectedCaseId ?? ctx.caseIds[0];
        if (!caseId) return { kind: 'none' };
        return { kind: 'page', page: { id: 'CASE', caseId, index: 0 } };
      }
      if (current.id === 'RESOLUTION') {
        return {
          kind: 'page',
          page: { id: ctx.modeKind === 'BRIEFING' ? 'SOMMAIRE' : 'BULLETIN' },
        };
      }
      return { kind: 'none' };
    }

    case 'CORRECTION': {
      if (!caps.correction) return { kind: 'none' };
      const caseId = current.caseId ?? ctx.selectedCaseId;
      if (!caseId) return { kind: 'none' };
      return { kind: 'page', page: { id: 'CORRECTION', caseId } };
    }

    case 'ANNULATION': {
      if (isFormPage(current.id)) return { kind: 'back' };
      if (current.id === 'INBOX_ITEM' && current.inboxItemId) {
        return { kind: 'commit', page: current };
      }
      if (!caps.annulation) return { kind: 'none' };
      const caseId = current.caseId ?? ctx.selectedCaseId;
      if (!caseId) return { kind: 'none' };
      return { kind: 'page', page: { id: 'ANNULATION', caseId } };
    }
  }
}
