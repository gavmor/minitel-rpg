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
 *
 * The `reason` of each outcome is a message id, not a sentence: the resolution
 * page prints it in whatever language the reader has chosen, including for a
 * report that was produced several language switches ago.
 */
export function resolveCase(c: PrecogCase, a: CaseActivity): CaseResolution {
  const base = { caseId: c.id, name: c.name, from: c.status, truth: c.truth };

  if (c.status !== 'PENDING') {
    return {
      ...base,
      to: c.status,
      reason: { id: 'prose.resolution.reason.closed' },
    };
  }

  switch (c.truth) {
    case 'TRUE': {
      if (a.validIntervention) {
        return {
          ...base,
          to: 'PREVENTED',
          reason: { id: 'prose.resolution.reason.prevented' },
        };
      }
      if (a.intervention) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: { id: 'prose.resolution.reason.wrongIntervention' },
        };
      }
      if (a.corrected) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: { id: 'prose.resolution.reason.correctionRejected' },
        };
      }
      if (a.annulled) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: { id: 'prose.resolution.reason.annulledOccurred' },
        };
      }
      return {
        ...base,
        to: 'OCCURRED',
        reason: { id: 'prose.resolution.reason.noIntervention' },
      };
    }

    case 'FALSE': {
      if (a.corrected) {
        return {
          ...base,
          to: 'PREVENTED',
          reason: { id: 'prose.resolution.reason.correctionPublished' },
        };
      }
      if (a.intervention) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: { id: 'prose.resolution.reason.unfoundedIntervention' },
        };
      }
      return {
        ...base,
        to: 'OCCURRED',
        reason: { id: 'prose.resolution.reason.uncontested' },
      };
    }

    case 'SELF_CAUSED': {
      if (a.annulled) {
        return {
          ...base,
          to: 'PREVENTED',
          reason: { id: 'prose.resolution.reason.annulledPrevented' },
        };
      }
      if (a.corrected) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: { id: 'prose.resolution.reason.correctionSpread' },
        };
      }
      if (a.reads > 0) {
        return {
          ...base,
          to: 'OCCURRED',
          reason: { id: 'prose.resolution.reason.read' },
        };
      }
      return {
        ...base,
        to: 'PREVENTED',
        reason: { id: 'prose.resolution.reason.unread' },
      };
    }
  }
}
