/**
 * Core domain types for 3615 PRECOG.
 *
 * This module is framework-agnostic: nothing under src/game may import a UI
 * library. State lives in @preact/signals-core signals so that a Preact (or
 * any other) front end can subscribe without the core knowing about it.
 */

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
  /** Body text, one screen's worth. */
  text: string;
  /** True when this reading contradicts the majority report (minority report). */
  dissenting: boolean;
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
  status: CaseStatus;
  /** Issue in which the page first appeared. */
  issue: number;
  /** Page version counter; amendments bump it. */
  version: number;
  /** Visible amendment trail ("the evidence trail" each case is required to have). */
  amendments: string[];
  /** Majority report, split into 40x25-sized pages reachable with SUITE. */
  majorityReport: string[];
  precogReadings: PrecogReading[];
  /** Hidden; UI must not render this. */
  truth: CaseTruth;
  /** True when the subject is the player. */
  isPlayer: boolean;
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
  /** The published line, e.g. "CONSULTE PAR DURAND". */
  text: string;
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
  /** Index within a paged case view (majority report then precog readings). */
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
  /** Printable explanation for the resolution page. */
  reason: string;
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
}
