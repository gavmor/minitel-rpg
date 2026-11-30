/**
 * Core domain types for 3615 PRECOG.
 *
 * This module is framework-agnostic: nothing under src/game may import a UI
 * library. State lives in @preact/signals-core signals so that a Preact (or
 * any other) front end can subscribe without the core knowing about it.
 *
 * It is language-agnostic too. Everything the service will eventually *say* is
 * held as a {@link TextRef} — a message id plus its values — and never as a
 * finished sentence. The core therefore imports `src/i18n` for a type only
 * (erased by `verbatimModuleSyntax`), pulls in no formatter, and, more to the
 * point, cannot freeze a language into state: an access-log line written in
 * French re-letters itself into English the moment the reader asks, because
 * what was stored was the fact, not the wording.
 */
import type { TextRef } from '../i18n/ids';

export type { TextRef };

/** Public status of a predicted crime, as printed on the bulletin page. */
export type CaseStatus = 'PENDING' | 'PREVENTED' | 'OCCURRED';

/**
 * Hidden GM truth. Never rendered directly; the player infers it from page
 * version drift, precog disagreement and the public access log.
 *
 * - TRUE        the prediction is honest; the crime happens unless prevented.
 * - FALSE       the prediction is fabricated; it becomes "fact" unless contested.
 * - SELF_CAUSED the prediction creates the crime; attention is what makes it real.
 */
export type CaseTruth = 'TRUE' | 'FALSE' | 'SELF_CAUSED';

/** One of the three precogs of the Bureau (PKD's story names). */
export type PrecogName = 'DONNA' | 'MIKE' | 'JERRY';

export interface PrecogReading {
  precog: PrecogName;
  /** What the precog saw, as prose: one paragraph, wrapped at the boundary. */
  text: TextRef;
  /** True when this reading contradicts the majority report (minority report). */
  dissenting: boolean;
}

/** Whether a predicted crime requires isolation (disrupted by a witness) or happens in public. */
export type CaseSetting = 'PRIVATE' | 'PUBLIC';

/** Userspace Teletel services reachable from the 3615 Kiosque (outside 3615 PRECOG). */
export type UserspaceService = 'ANNU' | 'TAXI' | 'FLEURS' | 'STAGE';

/** Systemic real-world effect produced by a userspace service. */
export type WorldEffect = 'LOOKUP' | 'WITNESS' | 'RELOCATE' | 'ALIBI';

/** One subscriber record returned by 3611 ANNU (electronic phone directory). */
export interface DirectoryEntry {
  name: string;
  place: string;
  occupation: TextRef;
}

/** One off-log real-world action booked through a userspace service. */
export interface WorldAction {
  seq: number;
  issue: number;
  service: UserspaceService;
  effect: WorldEffect;
  targetName: string;
  place: string;
  datetime: string;
  timestamp: string;
}

export interface PrecogCase {
  /** Bulletin identifier, e.g. "PC-4417". */
  id: string;
  /** Subject named by the prediction, uppercase as the Bureau prints it. */
  name: string;
  /** Predicted date/time, Minitel style "JJ/MM HH:MM". */
  datetime: string;
  /** Teletel place code, e.g. "PL. 75015-C". */
  place: string;
  /** What the page predicts the subject will do ("FAIT PREVU"). */
  offence: TextRef;
  status: CaseStatus;
  /** Issue in which the page first appeared. */
  issue: number;
  /** Page version counter; amendments bump it. */
  version: number;
  /** Visible amendment trail ("the evidence trail" each case is required to have). */
  amendments: TextRef[];
  /**
   * Majority report, one entry per SUITE-reachable screen. Each is the prose
   * of that screen; the heading, the rule and the subject block above it are
   * composed at render time from the fields of this case, so a longer
   * translation re-wraps instead of running off the row.
   */
  majorityReport: TextRef[];
  precogReadings: PrecogReading[];
  /** Hidden; UI must not render this. */
  truth: CaseTruth;
  /** True when the subject is the player. */
  isPlayer: boolean;
  /** Optional environmental trait grounded in the readings (PRIVATE crimes are disrupted by a WITNESS). */
  setting?: CaseSetting;
}

/** Kinds of entry that appear in the public access log. */
export type LogKind =
  | 'CONSULTE'
  | 'CORRECTION'
  | 'ANNULATION'
  | 'INTERVENTION'
  | 'MESSAGE';

export interface AccessLogEntry {
  /** Monotonic sequence number, oldest first. */
  seq: number;
  issue: number;
  /** Case the entry refers to; null for service-level entries (mailbox). */
  caseId: string | null;
  kind: LogKind;
  /** Subscriber who caused the entry. */
  actor: string;
  /** "JJ/MM HH:MM" as printed. */
  timestamp: string;
  /** The published line, e.g. `log.consulte` with the subscriber's name. */
  text: TextRef;
}

export interface Message {
  seq: number;
  issue: number;
  to: string;
  body: string;
  timestamp: string;
}

export interface Correction {
  seq: number;
  issue: number;
  caseId: string;
  body: string;
  /** Corrections are published, not private. */
  published: true;
  timestamp: string;
}

export interface InterventionRequest {
  seq: number;
  issue: number;
  caseId: string;
  /** Name typed on the form; must match the case subject to be acted on. */
  name: string;
  /** Place code typed on the form; must match the case place code. */
  code: string;
  /** True when name + code both match the case. */
  valid: boolean;
  timestamp: string;
}

export interface Annulment {
  seq: number;
  issue: number;
  caseId: string;
  timestamp: string;
}

/** Page identifiers of the service. */
export type PageId =
  | 'SOMMAIRE'
  | 'BULLETIN'
  | 'CASE'
  | 'LOG'
  | 'MAILBOX'
  | 'INBOX_ITEM'
  | 'SWEEPSTAKES'
  | 'KIOSQUE'
  | 'SERVICE_ANNU'
  | 'SERVICE_TAXI'
  | 'SERVICE_FLEURS'
  | 'SERVICE_STAGE'
  | 'MESSAGE'
  | 'CORRECTION'
  | 'ANNULATION'
  | 'INTERVENTION'
  | 'RESOLUTION'
  | 'GUIDE';

export interface PageRef {
  id: PageId;
  /** Case the page is about, when the page needs one. */
  caseId?: string;
  /** Inbox junk-mail item id when reading an INBOX_ITEM page. */
  inboxItemId?: string;
  /** Index within a paged view (case view or multi-page inbox item). */
  index?: number;
}

/** The Minitel keys, used as the game's entire verb set. */
export type MinitelKey =
  | 'ENVOI'
  | 'SUITE'
  | 'RETOUR'
  | 'SOMMAIRE'
  | 'GUIDE'
  | 'REPETITION'
  | 'CORRECTION'
  | 'ANNULATION';

/** Why an action was refused. */
export type RefusalReason =
  | 'UNITS'
  | 'NO_SUCH_CASE'
  | 'CASE_CLOSED'
  | 'EMPTY'
  | 'ALREADY_ANNULLED';

export type ActionResult<T = undefined> =
  | { ok: true; cost: number; value: T }
  | { ok: false; reason: RefusalReason; cost: 0 };

/** What happened to one case when the issue resolved. */
export interface CaseResolution {
  caseId: string;
  name: string;
  from: CaseStatus;
  to: CaseStatus;
  truth: CaseTruth;
  /** Why, for the resolution page. */
  reason: TextRef;
}

/** Desk-handoff stage number during BRIEFING mode. */
export type BriefingStage = 1 | 2 | 3;

/** Operating mode of the 3615 PRECOG terminal. */
export type ServiceMode =
  | { kind: 'INBOX_CHECK' }
  | { kind: 'BRIEFING'; stage: BriefingStage }
  | { kind: 'LIVE' };

/** Outcome of closing an issue during BRIEFING mode. */
export type BriefingOutcome = 'PASSED' | 'RETRY' | 'HANDOFF';

/** One junk-mail flyer sitting in the inbox during INBOX_CHECK mode. */
export interface InboxItem {
  id: string;
  sender: TextRef;
  subject: TextRef;
  /** One entry per SUITE-reachable screen. */
  pages: TextRef[];
}

/** Feature gates active under the current ServiceMode; all true in LIVE mode. */
export interface Capabilities {
  bulletin: boolean;
  log: boolean;
  mailbox: boolean;
  kiosque: boolean;
  guide: boolean;
  guideFree: boolean;
  intervention: boolean;
  correction: boolean;
  annulation: boolean;
  riskActive: boolean;
}

export interface ResolutionReport {
  /** Issue that just closed. */
  issue: number;
  changes: CaseResolution[];
  /** Prediction risk used for the Bureau roll. */
  risk: number;
  /** The roll itself, kept for tests and for the GM. */
  roll: number;
  /** True when the Bureau named the player in the next issue. */
  playerNamed: boolean;
  /** Pages added for the next issue. */
  newCases: PrecogCase[];
  /** Present when this resolution closed a BRIEFING shift. */
  briefing?: {
    stage: BriefingStage;
    outcome: BriefingOutcome;
  };
}
