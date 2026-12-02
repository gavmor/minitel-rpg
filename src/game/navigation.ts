import type {
  Capabilities,
  MinitelKey,
  PageId,
  PageRef,
  ServiceMode,
} from './types.js';

/**
 * Full-service capability set (LIVE mode).
 *
 * The default `navigate()` assumes when a caller gives it no context, and the
 * one `src/ui/pages/terminal.ts` renders with. Not a table of modes: the
 * per-mode answer is derived from the mode's structure by `capabilitiesOf()`
 * in `src/game/structure/capabilities.ts`, and `capabilities.test.ts` holds
 * this constant to what that function answers for the LIVE structure.
 */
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

/** Pages that are forms: ENVOI commits them, ANNULATION cancels them. */
export const FORM_PAGES = [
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
] as const satisfies readonly PageId[];

export type FormPageId = (typeof FORM_PAGES)[number];

export function isFormPage(id: PageId): id is FormPageId {
  return (FORM_PAGES as readonly PageId[]).includes(id);
}

/** A page reference whose page is a form. */
export type FormPageRef = PageRef & { id: FormPageId };

export function isFormPageRef(ref: PageRef): ref is FormPageRef {
  return isFormPage(ref.id);
}

/** A junk-mail page reference, which always names the item it is showing. */
export type InboxItemPageRef = PageRef & {
  id: 'INBOX_ITEM';
  inboxItemId: string;
};

export function isInboxItemPageRef(ref: PageRef): ref is InboxItemPageRef {
  return ref.id === 'INBOX_ITEM' && ref.inboxItemId !== undefined;
}

/**
 * The pages a `{ kind: 'commit' }` outcome can carry: the ten forms, plus a
 * junk-mail item being deleted with ANNULATION. Those are the only two places
 * below that build a commit, so naming the union here is what lets `commit()`
 * in `App.tsx` switch without a `default` arm no key can reach.
 */
export type CommittablePageRef = FormPageRef | InboxItemPageRef;

/** What the navigation layer decided; the store applies it. */
export type NavOutcome =
  | { kind: 'page'; page: PageRef }
  /** Pop the page history (RETOUR, or cancelling a form). */
  | { kind: 'back' }
  /** REPETITION: redisplay the current page, no state change. */
  | { kind: 'repeat' }
  /** ENVOI on a form (or ANNULATION on an INBOX_ITEM): the store commits it. */
  | { kind: 'commit'; page: CommittablePageRef }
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
      if (isFormPageRef(current)) return { kind: 'commit', page: current };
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
      if (isFormPageRef(current)) return { kind: 'back' };
      if (isInboxItemPageRef(current)) {
        return { kind: 'commit', page: current };
      }
      if (!caps.annulation) return { kind: 'none' };
      const caseId = current.caseId ?? ctx.selectedCaseId;
      if (!caseId) return { kind: 'none' };
      return { kind: 'page', page: { id: 'ANNULATION', caseId } };
    }
  }
}
