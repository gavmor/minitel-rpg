import type { CaseResolution, PrecogCase } from './types.js';

/** Everything the resolver is allowed to know about what the player did. */
export interface CaseActivity {
  /** CONSULTE entries against this case this issue (by anyone). */
  reads: number;
  /** A published correction was filed against this case. */
  corrected: boolean;
  /** The page was annulled. */
  annulled: boolean;
  /** An intervention request was filed whose name + code both matched. */
  validIntervention: boolean;
  /** An intervention request was filed at all. */
  intervention: boolean;
}

export const NO_ACTIVITY: CaseActivity = {
  reads: 0,
  corrected: false,
  annulled: false,
  validIntervention: false,
  intervention: false,
};

/**
 * Resolve one case against its hidden truth and the logged actions.
 *
 * TRUE        honest prediction. Only a matching intervention stops it.
 *             A correction is read as obstruction and does not help.
 * FALSE       fabricated prediction. Unchallenged, the page becomes the fact;
 *             a published correction withdraws it.
 * SELF_CAUSED the page is the cause. Attention (a read, or the publicity of a
 *             correction) makes it happen; annulling or ignoring it does not.
 */
export function resolveCase(c: PrecogCase, a: CaseActivity): CaseResolution {
  const base = { caseId: c.id, name: c.name, from: c.status, truth: c.truth };

  if (c.status !== 'PENDING') {
    return { ...base, to: c.status, reason: 'DOSSIER CLOS. SANS CHANGEMENT.' };
  }

  switch (c.truth) {
    case 'TRUE': {
      if (a.validIntervention) {
        return {
          ...base,
          to: 'PREVENTED',
          reason: 'INTERVENTION RETENUE. FAIT EMPECHE.',
        };
      }
      if (a.intervention) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: 'INTERVENTION REJETEE: NOM OU CODE INEXACT.',
        };
      }
      if (a.corrected) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: 'CORRECTION REJETEE. FAIT CONSTATE.',
        };
      }
      if (a.annulled) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: 'PAGE ANNULEE. FAIT CONSTATE HORS REGISTRE.',
        };
      }
      return {
        ...base,
        to: 'OCCURRED',
        reason: 'AUCUNE INTERVENTION. FAIT CONSTATE.',
      };
    }

    case 'FALSE': {
      if (a.corrected) {
        return {
          ...base,
          to: 'PREVENTED',
          reason: 'CORRECTION PUBLIEE. PREVISION RETIREE.',
        };
      }
      if (a.intervention) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: 'INTERVENTION SUR PREVISION NON FONDEE. FAIT INSCRIT.',
        };
      }
      return {
        ...base,
        to: 'OCCURRED',
        reason: 'PREVISION NON CONTESTEE. FAIT INSCRIT.',
      };
    }

    case 'SELF_CAUSED': {
      if (a.annulled) {
        return {
          ...base,
          to: 'PREVENTED',
          reason: 'PAGE ANNULEE. PREVISION SANS SUPPORT.',
        };
      }
      if (a.corrected) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: 'CORRECTION PUBLIEE. PAGE DIFFUSEE. PREVISION REALISEE.',
        };
      }
      if (a.reads > 0) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: 'PAGE CONSULTEE. PREVISION REALISEE.',
        };
      }
      return {
        ...base,
        to: 'PREVENTED',
        reason: 'PAGE NON CONSULTEE. PREVISION SANS EFFET.',
      };
    }
  }
}
