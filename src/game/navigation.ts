import type { MinitelKey, PageId, PageRef } from './types.js';

/** Pages that are forms: ENVOI commits them, ANNULATION cancels them. */
export const FORM_PAGES: readonly PageId[] = [
  'MESSAGE',
  'CORRECTION',
  'ANNULATION',
  'INTERVENTION',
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
  /** ENVOI on a form: the store validates and submits it. */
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
}

/**
 * Minitel keys as the game's verbs. Pure: given a page and a key it returns
 * what should happen, with no access to signals.
 *
 * SOMMAIRE   index
 * GUIDE      help (the store charges a unit for it)
 * SUITE      next page of a paged view
 * RETOUR     previous page of a paged view, else back in history
 * ENVOI      commit: open the selected case, or submit the current form
 * CORRECTION open the correction form for the case in view
 * ANNULATION open the annulation confirm for the case in view; on a form, cancel
 * REPETITION redisplay
 */
export function navigate(
  current: PageRef,
  key: MinitelKey,
  ctx: NavContext,
): NavOutcome {
  switch (key) {
    case 'SOMMAIRE':
      return { kind: 'page', page: { id: 'SOMMAIRE' } };

    case 'GUIDE':
      return { kind: 'page', page: { id: 'GUIDE' } };

    case 'REPETITION':
      return { kind: 'repeat' };

    case 'SUITE': {
      if (current.id === 'CASE' && current.caseId) {
        const last = Math.max(0, ctx.caseViewLength(current.caseId) - 1);
        const index = Math.min((current.index ?? 0) + 1, last);
        return { kind: 'page', page: { ...current, index } };
      }
      if (current.id === 'SOMMAIRE') {
        return { kind: 'page', page: { id: 'BULLETIN' } };
      }
      if (current.id === 'BULLETIN') {
        return { kind: 'page', page: { id: 'LOG' } };
      }
      if (current.id === 'LOG') {
        return { kind: 'page', page: { id: 'MAILBOX' } };
      }
      return { kind: 'none' };
    }

    case 'RETOUR': {
      if (current.id === 'CASE' && (current.index ?? 0) > 0) {
        return { kind: 'page', page: { ...current, index: (current.index ?? 0) - 1 } };
      }
      return { kind: 'back' };
    }

    case 'ENVOI': {
      if (isFormPage(current.id)) return { kind: 'commit', page: current };
      if (current.id === 'SOMMAIRE') {
        return { kind: 'page', page: { id: 'BULLETIN' } };
      }
      if (current.id === 'BULLETIN') {
        const caseId = ctx.selectedCaseId ?? ctx.caseIds[0];
        if (!caseId) return { kind: 'none' };
        return { kind: 'page', page: { id: 'CASE', caseId, index: 0 } };
      }
      if (current.id === 'RESOLUTION') {
        return { kind: 'page', page: { id: 'BULLETIN' } };
      }
      return { kind: 'none' };
    }

    case 'CORRECTION': {
      const caseId = current.caseId ?? ctx.selectedCaseId;
      if (!caseId) return { kind: 'none' };
      return { kind: 'page', page: { id: 'CORRECTION', caseId } };
    }

    case 'ANNULATION': {
      if (isFormPage(current.id)) return { kind: 'back' };
      const caseId = current.caseId ?? ctx.selectedCaseId;
      if (!caseId) return { kind: 'none' };
      return { kind: 'page', page: { id: 'ANNULATION', caseId } };
    }
  }
}
