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
  /** A userspace WITNESS (e.g. 3615 FLEURS) matched this case's place & window. */
  witnessed?: boolean;
  /** A userspace RELOCATE (e.g. 3615 TAXI) matched this case's place & window. */
  relocated?: boolean;
  /** A userspace ALIBI (e.g. 3615 STAGE / TAXI) matched this subject & window. */
  alibi?: boolean;
}

export const NO_ACTIVITY: CaseActivity = {
  reads: 0,
  corrected: false,
  annulled: false,
  validIntervention: false,
  intervention: false,
  witnessed: false,
  relocated: false,
  alibi: false,
};

/**
 * Parse `"DD/MM HH:MM"` or `"HH:MM"` into `{ day, minutes }` for window checks.
 * Accepts `:` or `h`/`H` separators (French Minitel style `19h35` or `19:35`).
 */
function parseTimeSpec(
  raw: string,
): { day: string | null; minutes: number } | null {
  const s = raw.trim();
  const full = /^(\d{1,2}\/\d{1,2})\s+(\d{1,2})[:hH](\d{2})$/.exec(s);
  if (full) {
    const [, day, hh, mm] = full;
    const h = Number(hh);
    const m = Number(mm);
    if (h >= 0 && h < 24 && m >= 0 && m < 60) {
      return { day: day ?? null, minutes: h * 60 + m };
    }
    return null;
  }
  const timeOnly = /^(\d{1,2})[:hH](\d{2})$/.exec(s);
  if (timeOnly) {
    const [, hh, mm] = timeOnly;
    const h = Number(hh);
    const m = Number(mm);
    if (h >= 0 && h < 24 && m >= 0 && m < 60) {
      return { day: null, minutes: h * 60 + m };
    }
  }
  return null;
}

/** True when `actionDatetime` falls within `±windowMinutes` of `caseDatetime`. */
export function matchesTimeWindow(
  caseDatetime: string,
  actionDatetime: string,
  windowMinutes = 30,
): boolean {
  const c = parseTimeSpec(caseDatetime);
  const a = parseTimeSpec(actionDatetime);
  if (!c || !a) return false;
  if (a.day !== null && c.day !== null && a.day !== c.day) return false;
  return Math.abs(c.minutes - a.minutes) <= windowMinutes;
}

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
      if (a.relocated) {
        return {
          ...base,
          to: 'PREVENTED',
          reason: { id: 'prose.resolution.reason.relocated' },
        };
      }
      if (a.witnessed && c.setting === 'PRIVATE') {
        return {
          ...base,
          to: 'PREVENTED',
          reason: { id: 'prose.resolution.reason.witnessed' },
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
      if (c.isPlayer && a.alibi) {
        return {
          ...base,
          to: 'PREVENTED',
          reason: { id: 'prose.resolution.reason.alibi' },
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
