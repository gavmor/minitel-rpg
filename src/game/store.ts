import type { ReadonlySignal, Signal } from '@preact/signals-core';
import { batch, computed, signal } from '@preact/signals-core';
import type { MessageId, TextRef } from '../i18n/ids';
import { type Clock, formatStamp, systemClock } from './clock.js';
import {
  briefingCases,
  briefingSeedLog,
  buildPlayerCase,
  seedCases,
  seedDirectory,
  seedJunkMail,
} from './content.js';
import {
  capabilitiesForMode,
  type NavContext,
  type NavOutcome,
  navigate,
} from './navigation.js';
import { countActorEntries, predictionRisk } from './prediction.js';
import {
  type CaseActivity,
  matchesTimeWindow,
  NO_ACTIVITY,
  resolveCase,
} from './resolution.js';
import { mulberry32, type Rng } from './rng.js';
import type {
  AccessLogEntry,
  ActionResult,
  Annulment,
  BriefingStage,
  Capabilities,
  CaseResolution,
  Correction,
  DirectoryEntry,
  InboxItem,
  InterventionRequest,
  LogKind,
  Message,
  MinitelKey,
  PageId,
  PageRef,
  PrecogCase,
  RefusalReason,
  ResolutionReport,
  ServiceMode,
  WorldAction,
  WorldEffect,
} from './types.js';

/** Minutes online. Units are the only resource the player spends. */
export const COSTS = {
  READ_CASE: 2,
  MESSAGE: 1,
  CORRECTION: 6,
  ANNULATION: 1,
  INTERVENTION: 3,
  /** The premise charges for GUIDE on purpose: even help costs minutes. */
  GUIDE: 1,
  /** Userspace Kiosque services: higher minute cost, 0% Bureau log risk. */
  ANNU: 1,
  TAXI: 5,
  FLEURS: 5,
  STAGE: 4,
} as const;

/** Allowance granted at the start of each issue. Unspent units carry over. */
export const UNITS_PER_ISSUE = 30;
export const STARTING_UNITS = 30;
/** Free minutes granted by redeeming the Layer 0 Kiosque raffle coupon. */
export const SWEEPSTAKES_BONUS_MINUTES = 5;

export interface GameOptions {
  /** Subscriber name as it appears in the public access log. */
  playerName?: string;
  /** Injectable randomness; seed it in tests. */
  rng?: Rng;
  /** Injectable clock; the core never reads the wall clock directly. */
  clock?: Clock;
  /** Override the seeded issue-1 bulletin. */
  cases?: PrecogCase[];
  startingUnits?: number;
  /** Initial operating mode of the terminal (defaults to LIVE for tests). */
  mode?: ServiceMode;
}

/**
 * One block of a case screen, and how it may be set.
 *
 * The distinction is the whole reason the migration could drop `join('\n')`:
 * `prose` is re-flowed by `wrap()` at the render boundary, `verbatim` and
 * `rule` keep the shape they were given. A translation that grows re-wraps its
 * paragraphs and leaves the rules and the column-aligned header alone.
 */
export type CaseViewBlock =
  | { mode: 'prose'; text: TextRef }
  | { mode: 'verbatim'; text: TextRef }
  | { mode: 'rule' }
  | { mode: 'blank' };

/** One SUITE-reachable screen inside a case. */
export interface CaseViewPage {
  kind: 'REPORT' | 'READING' | 'AMENDMENTS';
  title: TextRef;
  body: CaseViewBlock[];
}

/** What the access log publishes for each kind of entry. */
const LOG_MESSAGE: Record<LogKind, MessageId> = {
  CONSULTE: 'log.consulte',
  CORRECTION: 'log.correction',
  ANNULATION: 'log.annulation',
  INTERVENTION: 'log.intervention',
  MESSAGE: 'log.message',
};

export interface Game {
  /** Current subscriber name (reactive via {@link subscriberName}). */
  readonly playerName: string;

  // --- state signals -------------------------------------------------------
  /** Subscriber name — updated if the player enters their name in the sweepstakes. */
  subscriberName: Signal<string>;
  /** Minutes of connection time left. */
  units: Signal<number>;
  issue: Signal<number>;
  cases: Signal<PrecogCase[]>;
  accessLog: Signal<AccessLogEntry[]>;
  mailbox: Signal<Message[]>;
  /** Junk-mail flyers waiting in the inbox during INBOX_CHECK mode. */
  inboxItems: Signal<InboxItem[]>;
  /** True once the player has entered the Layer 0 sweepstakes. */
  sweepstakesEntered: Signal<boolean>;
  corrections: Signal<Correction[]>;
  annulments: Signal<Annulment[]>;
  interventions: Signal<InterventionRequest[]>;
  /** Off-log real-world actions booked through Kiosque userspace services. */
  worldActions: Signal<WorldAction[]>;
  /** Most recent 3611 ANNU directory lookup query and results. */
  lastDirectoryQuery: Signal<string | null>;
  lastDirectoryResults: Signal<DirectoryEntry[]>;
  page: Signal<PageRef>;
  history: Signal<PageRef[]>;
  selectedCaseId: Signal<string | null>;
  /** Bumped by REPETITION so a view can redraw without any state change. */
  repaints: Signal<number>;
  lastResolution: Signal<ResolutionReport | null>;
  /** Active operating mode of the terminal (INBOX_CHECK, BRIEFING, or LIVE). */
  mode: Signal<ServiceMode>;

  // --- computed ------------------------------------------------------------
  /** Active feature gates for the current operating mode. */
  capabilities: ReadonlySignal<Capabilities>;
  /** Mode-specific notice for SOMMAIRE, or null in LIVE mode. */
  modeNotice: ReadonlySignal<TextRef | null>;
  /** Chance the Bureau names the player in the next issue. */
  risk: ReadonlySignal<number>;
  /** Cases published up to and including the current issue. */
  bulletin: ReadonlySignal<PrecogCase[]>;
  currentCase: ReadonlySignal<PrecogCase | null>;
  /** Log entries for the current issue, newest last. */
  currentLog: ReadonlySignal<AccessLogEntry[]>;

  // --- queries -------------------------------------------------------------
  getCase(caseId: string): PrecogCase | undefined;
  getInboxItem(itemId: string): InboxItem | undefined;
  caseView(caseId: string): CaseViewPage[];
  caseActivity(caseId: string, issue?: number): CaseActivity;

  // --- actions -------------------------------------------------------------
  readCase(caseId: string): ActionResult<AccessLogEntry>;
  sendMessage(to: string, body: string): ActionResult<Message>;
  fileCorrection(caseId: string, body: string): ActionResult<Correction>;
  annul(caseId: string): ActionResult<Annulment>;
  requestIntervention(
    caseId: string,
    name: string,
    code: string,
  ): ActionResult<InterventionRequest>;
  deleteInboxItem(itemId: string): ActionResult<undefined>;
  enterSweepstakes(name: string): ActionResult<string>;
  connectPrecog(): ActionResult<undefined>;
  dialService(code: string): ActionResult<PageId>;
  lookupDirectory(query: string): ActionResult<DirectoryEntry[]>;
  submitWorldAction(
    service: 'TAXI' | 'FLEURS' | 'STAGE',
    targetName: string,
    place: string,
    datetime: string,
  ): ActionResult<WorldAction>;
  openGuide(): ActionResult<undefined>;
  resolveIssue(): ResolutionReport;
  setMode(next: ServiceMode): void;

  // --- navigation ----------------------------------------------------------
  select(caseId: string | null): void;
  goto(page: PageRef): void;
  back(): void;
  press(key: MinitelKey): NavOutcome;
}

export function createGame(options: GameOptions = {}): Game {
  const rng = options.rng ?? mulberry32(0x3615);
  const clock = options.clock ?? systemClock;

  const startingUnits = options.startingUnits ?? STARTING_UNITS;
  const initialMode: ServiceMode = options.mode ?? { kind: 'LIVE' };
  const subscriberName = signal(options.playerName ?? 'DURAND');
  const mode = signal<ServiceMode>(initialMode);
  const units = signal(initialMode.kind === 'INBOX_CHECK' ? 0 : startingUnits);
  const issue = signal(1);
  const cases = signal<PrecogCase[]>(
    initialMode.kind === 'BRIEFING'
      ? briefingCases(initialMode.stage, 1)
      : initialMode.kind === 'INBOX_CHECK'
        ? []
        : (options.cases ?? seedCases()),
  );
  const inboxItems = signal<InboxItem[]>(
    initialMode.kind === 'INBOX_CHECK' ? seedJunkMail() : [],
  );
  const sweepstakesEntered = signal(false);

  let seq = 0;
  let nextCaseNumber = 4420;
  const nextSeq = () => (seq += 1);
  const stamp = () => formatStamp(clock());

  const accessLog = signal<AccessLogEntry[]>(
    initialMode.kind === 'BRIEFING'
      ? briefingSeedLog(initialMode.stage, 1, stamp(), nextSeq)
      : [],
  );
  const mailbox = signal<Message[]>([]);
  const corrections = signal<Correction[]>([]);
  const annulments = signal<Annulment[]>([]);
  const interventions = signal<InterventionRequest[]>([]);
  const worldActions = signal<WorldAction[]>([]);
  const lastDirectoryQuery = signal<string | null>(null);
  const lastDirectoryResults = signal<DirectoryEntry[]>([]);
  const directory = seedDirectory();
  const page = signal<PageRef>({ id: 'SOMMAIRE' });
  const history = signal<PageRef[]>([]);
  const selectedCaseId = signal<string | null>(null);
  const repaints = signal(0);
  const lastResolution = signal<ResolutionReport | null>(null);

  const capabilities = computed(() => capabilitiesForMode(mode.value));
  const modeNotice = computed<TextRef | null>(() => {
    const m = mode.value;
    if (m.kind === 'INBOX_CHECK') {
      return {
        id:
          units.value >= SWEEPSTAKES_BONUS_MINUTES
            ? 'prose.mode.inboxReady'
            : 'prose.mode.inboxCheck',
      };
    }
    if (m.kind === 'BRIEFING') {
      const ids: Record<BriefingStage, MessageId> = {
        1: 'prose.tutorial.stage1',
        2: 'prose.tutorial.stage2',
        3: 'prose.tutorial.stage3',
      };
      return { id: ids[m.stage] };
    }
    return null;
  });
  const risk = computed(() =>
    capabilities.value.riskActive
      ? predictionRisk(accessLog.value, issue.value, subscriberName.value)
      : 0,
  );
  const bulletin = computed(() =>
    cases.value.filter((c) => c.issue <= issue.value),
  );
  const currentLog = computed(() =>
    accessLog.value.filter((e) => e.issue === issue.value),
  );
  const currentCase = computed(() => {
    const id = page.value.caseId;
    return id ? (cases.value.find((c) => c.id === id) ?? null) : null;
  });

  const getCase = (caseId: string) => cases.value.find((c) => c.id === caseId);
  const getInboxItem = (itemId: string) =>
    inboxItems.value.find((item) => item.id === itemId);

  /**
   * The SUITE-reachable screens of a case: the majority report first, then one
   * screen per precog reading, then the amendment trail if there is one.
   *
   * Every screen is a list of blocks rather than a block of text. The report's
   * heading, rule and SUJET / FAIT PREVU / DATE lines are built here from the
   * case's own fields, so they are the same three lines in both languages and
   * the narrative under them is the only part `wrap()` re-flows.
   */
  function caseView(caseId: string): CaseViewPage[] {
    const c = getCase(caseId);
    if (!c) return [];
    const total = c.majorityReport.length;
    const pages: CaseViewPage[] = c.majorityReport.map((body, i) => {
      const heading: TextRef =
        i === 0
          ? { id: 'report.heading', values: { ref: c.id, version: c.version } }
          : { id: 'report.heading.continued', values: { ref: c.id } };
      const blocks: CaseViewBlock[] = [
        { mode: 'verbatim', text: heading },
        { mode: 'rule' },
      ];
      if (i === 0) {
        blocks.push(
          {
            mode: 'prose',
            text: { id: 'report.subject', values: { name: c.name } },
          },
          {
            mode: 'prose',
            text: { id: 'report.offence', values: { offence: c.offence } },
          },
          {
            mode: 'verbatim',
            text: {
              id: 'report.when',
              values: { date: c.datetime, place: c.place },
            },
          },
        );
      }
      blocks.push({ mode: 'blank' }, { mode: 'prose', text: body });
      return {
        kind: 'REPORT',
        title: {
          id: 'row.case.reportTitle',
          values: { ref: c.id, page: i + 1, total },
        },
        body: blocks,
      };
    });
    for (const r of c.precogReadings) {
      pages.push({
        kind: 'READING',
        title: {
          id: 'row.case.readingTitle',
          values: {
            ref: c.id,
            precog: r.precog,
            dissenting: r.dissenting ? 'yes' : 'no',
          },
        },
        body: [{ mode: 'prose', text: r.text }],
      });
    }
    if (c.amendments.length > 0) {
      pages.push({
        kind: 'AMENDMENTS',
        title: {
          id: 'row.case.amendmentsTitle',
          values: { ref: c.id, version: c.version },
        },
        body: c.amendments.map((text) => ({ mode: 'prose' as const, text })),
      });
    }
    return pages;
  }

  function log(
    kind: LogKind,
    caseId: string | null,
    actor = subscriberName.value,
  ): AccessLogEntry {
    const entry: AccessLogEntry = {
      seq: nextSeq(),
      issue: issue.value,
      caseId,
      kind,
      actor,
      timestamp: stamp(),
      text: { id: LOG_MESSAGE[kind], values: { actor } },
    };
    accessLog.value = [...accessLog.value, entry];
    return entry;
  }

  function spend(cost: number): boolean {
    if (units.value < cost) return false;
    units.value = units.value - cost;
    return true;
  }

  const refuse = <T>(reason: RefusalReason): ActionResult<T> => ({
    ok: false,
    reason,
    cost: 0,
  });

  function caseActivity(caseId: string, forIssue = issue.value): CaseActivity {
    const c = getCase(caseId);
    if (!c) return { ...NO_ACTIVITY };
    const reads = accessLog.value.filter(
      (e) =>
        e.issue === forIssue && e.caseId === caseId && e.kind === 'CONSULTE',
    ).length;
    const corrected = corrections.value.some(
      (x) => x.issue === forIssue && x.caseId === caseId,
    );
    const annulled = annulments.value.some(
      (x) => x.issue === forIssue && x.caseId === caseId,
    );
    const filed = interventions.value.filter(
      (x) => x.issue === forIssue && x.caseId === caseId,
    );
    const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, ' ');
    const casePlace = norm(c.place);
    const caseName = norm(c.name);
    const issueActions = worldActions.value.filter((w) => w.issue === forIssue);
    const witnessed = issueActions.some(
      (w) =>
        w.effect === 'WITNESS' &&
        norm(w.place) === casePlace &&
        matchesTimeWindow(c.datetime, w.datetime),
    );
    const relocated = issueActions.some(
      (w) =>
        w.effect === 'RELOCATE' &&
        norm(w.place) === casePlace &&
        matchesTimeWindow(c.datetime, w.datetime),
    );
    const alibi = issueActions.some(
      (w) =>
        (w.effect === 'ALIBI' ||
          (w.service === 'TAXI' && norm(w.targetName) === caseName)) &&
        norm(w.targetName) === caseName &&
        matchesTimeWindow(c.datetime, w.datetime),
    );
    return {
      reads,
      corrected,
      annulled,
      intervention: filed.length > 0,
      validIntervention: filed.some((x) => x.valid),
      witnessed,
      relocated,
      alibi,
    };
  }

  // --- actions ---------------------------------------------------------------

  function readCase(caseId: string): ActionResult<AccessLogEntry> {
    const c = getCase(caseId);
    if (!c) return refuse('NO_SUCH_CASE');
    if (units.value < COSTS.READ_CASE) return refuse('UNITS');
    let entry!: AccessLogEntry;
    batch(() => {
      spend(COSTS.READ_CASE);
      entry = log('CONSULTE', caseId);
      selectedCaseId.value = caseId;
      pushPage({ id: 'CASE', caseId, index: 0 });
    });
    return { ok: true, cost: COSTS.READ_CASE, value: entry };
  }

  function sendMessage(to: string, body: string): ActionResult<Message> {
    if (!to.trim() || !body.trim()) return refuse('EMPTY');
    if (units.value < COSTS.MESSAGE) return refuse('UNITS');
    let msg!: Message;
    batch(() => {
      spend(COSTS.MESSAGE);
      msg = {
        seq: nextSeq(),
        issue: issue.value,
        to: to.toUpperCase(),
        body,
        timestamp: stamp(),
      };
      mailbox.value = [...mailbox.value, msg];
      log('MESSAGE', null);
    });
    return { ok: true, cost: COSTS.MESSAGE, value: msg };
  }

  function fileCorrection(
    caseId: string,
    body: string,
  ): ActionResult<Correction> {
    const c = getCase(caseId);
    if (!c) return refuse('NO_SUCH_CASE');
    if (c.status !== 'PENDING') return refuse('CASE_CLOSED');
    if (!body.trim()) return refuse('EMPTY');
    if (units.value < COSTS.CORRECTION) return refuse('UNITS');
    let correction!: Correction;
    batch(() => {
      spend(COSTS.CORRECTION);
      correction = {
        seq: nextSeq(),
        issue: issue.value,
        caseId,
        body,
        published: true,
        timestamp: stamp(),
      };
      corrections.value = [...corrections.value, correction];
      // A correction is published: the page itself gains a version and an
      // amendment line, so every other subscriber can see it was contested.
      cases.value = cases.value.map((x) =>
        x.id === caseId
          ? {
              ...x,
              version: x.version + 1,
              amendments: [
                ...x.amendments,
                {
                  id: 'content.amendment.correction',
                  values: {
                    version: x.version + 1,
                    actor: subscriberName.value,
                  },
                },
              ],
            }
          : x,
      );
      log('CORRECTION', caseId);
    });
    return { ok: true, cost: COSTS.CORRECTION, value: correction };
  }

  function annul(caseId: string): ActionResult<Annulment> {
    const c = getCase(caseId);
    if (!c) return refuse('NO_SUCH_CASE');
    if (c.status !== 'PENDING') return refuse('CASE_CLOSED');
    if (
      annulments.value.some(
        (x) => x.caseId === caseId && x.issue === issue.value,
      )
    ) {
      return refuse('ALREADY_ANNULLED');
    }
    if (units.value < COSTS.ANNULATION) return refuse('UNITS');
    let annulment!: Annulment;
    batch(() => {
      spend(COSTS.ANNULATION);
      annulment = {
        seq: nextSeq(),
        issue: issue.value,
        caseId,
        timestamp: stamp(),
      };
      annulments.value = [...annulments.value, annulment];
      log('ANNULATION', caseId);
    });
    return { ok: true, cost: COSTS.ANNULATION, value: annulment };
  }

  function requestIntervention(
    caseId: string,
    name: string,
    code: string,
  ): ActionResult<InterventionRequest> {
    const c = getCase(caseId);
    if (!c) return refuse('NO_SUCH_CASE');
    if (c.status !== 'PENDING') return refuse('CASE_CLOSED');
    if (!name.trim() || !code.trim()) return refuse('EMPTY');
    if (units.value < COSTS.INTERVENTION) return refuse('UNITS');
    const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, ' ');
    let request!: InterventionRequest;
    batch(() => {
      spend(COSTS.INTERVENTION);
      request = {
        seq: nextSeq(),
        issue: issue.value,
        caseId,
        name: norm(name),
        code: norm(code),
        valid: norm(name) === norm(c.name) && norm(code) === norm(c.place),
        timestamp: stamp(),
      };
      interventions.value = [...interventions.value, request];
      log('INTERVENTION', caseId);
    });
    return { ok: true, cost: COSTS.INTERVENTION, value: request };
  }

  function deleteInboxItem(itemId: string): ActionResult<undefined> {
    if (!getInboxItem(itemId)) return refuse('NO_SUCH_CASE');
    batch(() => {
      inboxItems.value = inboxItems.value.filter((item) => item.id !== itemId);
      back();
    });
    return { ok: true, cost: 0, value: undefined };
  }

  function enterSweepstakes(name: string): ActionResult<string> {
    const cleaned = name.trim().toUpperCase().replace(/\s+/g, ' ');
    if (!cleaned) return refuse('EMPTY');
    batch(() => {
      subscriberName.value = cleaned;
      if (
        mode.value.kind === 'INBOX_CHECK' &&
        !sweepstakesEntered.value &&
        units.value < SWEEPSTAKES_BONUS_MINUTES
      ) {
        units.value = units.value + SWEEPSTAKES_BONUS_MINUTES;
      }
      sweepstakesEntered.value = true;
      if (mode.value.kind === 'INBOX_CHECK') {
        history.value = [];
        page.value = { id: 'SOMMAIRE' };
      } else {
        back();
      }
    });
    return { ok: true, cost: 0, value: cleaned };
  }

  function connectPrecog(): ActionResult<undefined> {
    if (mode.value.kind !== 'INBOX_CHECK') {
      return { ok: true, cost: 0, value: undefined };
    }
    if (units.value < SWEEPSTAKES_BONUS_MINUTES) return refuse('UNITS');
    setMode({ kind: 'BRIEFING', stage: 1 });
    return { ok: true, cost: 0, value: undefined };
  }

  function dialService(code: string): ActionResult<PageId> {
    const cleaned = code.trim().toUpperCase().replace(/\s+/g, ' ');
    if (!cleaned) return refuse('EMPTY');
    const short = cleaned.replace(/^361[15]\s*/, '');
    const map: Record<string, PageId> = {
      PRECOG: 'SOMMAIRE',
      '3615 PRECOG': 'SOMMAIRE',
      ANNU: 'SERVICE_ANNU',
      '3611': 'SERVICE_ANNU',
      TAXI: 'SERVICE_TAXI',
      FLEURS: 'SERVICE_FLEURS',
      STAGE: 'SERVICE_STAGE',
    };
    const target = map[short] ?? map[cleaned];
    if (!target) return refuse('NO_SUCH_CASE');
    pushPage({ id: target });
    return { ok: true, cost: 0, value: target };
  }

  function lookupDirectory(query: string): ActionResult<DirectoryEntry[]> {
    const q = query.trim().toUpperCase().replace(/\s+/g, ' ');
    if (!q) return refuse('EMPTY');
    if (units.value < COSTS.ANNU) return refuse('UNITS');
    const matches = directory.filter(
      (entry) =>
        entry.name.toUpperCase().includes(q) ||
        entry.place.toUpperCase().includes(q),
    );
    batch(() => {
      spend(COSTS.ANNU);
      lastDirectoryQuery.value = q;
      lastDirectoryResults.value = matches;
    });
    return { ok: true, cost: COSTS.ANNU, value: matches };
  }

  function submitWorldAction(
    service: 'TAXI' | 'FLEURS' | 'STAGE',
    targetName: string,
    place: string,
    datetime: string,
  ): ActionResult<WorldAction> {
    const norm = (s: string) => s.trim().toUpperCase().replace(/\s+/g, ' ');
    const name = norm(targetName);
    const placeCode = norm(place);
    const when = datetime.trim();
    if (!when) return refuse('EMPTY');
    if (service === 'FLEURS' && !placeCode) return refuse('EMPTY');
    if (service === 'STAGE' && !name) return refuse('EMPTY');
    if (service === 'TAXI' && !placeCode && !name) return refuse('EMPTY');

    const cost = COSTS[service];
    if (units.value < cost) return refuse('UNITS');

    const effect: WorldEffect =
      service === 'FLEURS'
        ? 'WITNESS'
        : service === 'STAGE'
          ? 'ALIBI'
          : placeCode
            ? 'RELOCATE'
            : 'ALIBI';

    let action!: WorldAction;
    batch(() => {
      spend(cost);
      action = {
        seq: nextSeq(),
        issue: issue.value,
        service,
        effect,
        targetName: name || subscriberName.value,
        place: placeCode,
        datetime: when,
        timestamp: stamp(),
      };
      worldActions.value = [...worldActions.value, action];
    });
    return { ok: true, cost, value: action };
  }

  function openGuide(): ActionResult<undefined> {
    const cost = capabilities.value.guideFree ? 0 : COSTS.GUIDE;
    if (units.value < cost) return refuse('UNITS');
    batch(() => {
      if (cost > 0) spend(cost);
      pushPage({ id: 'GUIDE' });
    });
    return { ok: true, cost, value: undefined };
  }

  function setMode(next: ServiceMode): void {
    batch(() => {
      mode.value = next;
      issue.value = 1;
      units.value = next.kind === 'INBOX_CHECK' ? 0 : startingUnits;
      mailbox.value = [];
      corrections.value = [];
      annulments.value = [];
      interventions.value = [];
      worldActions.value = [];
      lastDirectoryQuery.value = null;
      lastDirectoryResults.value = [];
      lastResolution.value = null;
      selectedCaseId.value = null;
      history.value = [];
      page.value = { id: 'SOMMAIRE' };

      if (next.kind === 'INBOX_CHECK') {
        cases.value = [];
        accessLog.value = [];
        inboxItems.value = seedJunkMail();
        sweepstakesEntered.value = false;
      } else if (next.kind === 'BRIEFING') {
        cases.value = briefingCases(next.stage, 1);
        accessLog.value = briefingSeedLog(next.stage, 1, stamp(), nextSeq);
        inboxItems.value = [];
      } else {
        cases.value = options.cases ?? seedCases();
        accessLog.value = [];
        inboxItems.value = [];
      }
    });
  }

  /**
   * Close the issue: resolve every pending case against its hidden truth and
   * the logged actions, let the Bureau roll against the access log, then open
   * the next issue on the resolution page.
   */
  function resolveIssue(): ResolutionReport {
    const closing = issue.value;
    const changes: CaseResolution[] = cases.value
      .filter((c) => c.issue <= closing)
      .map((c) => resolveCase(c, caseActivity(c.id, closing)));

    const activeMode = mode.value;
    if (activeMode.kind === 'BRIEFING') {
      const { stage } = activeMode;
      const passed =
        changes.length > 0 && changes.every((r) => r.to === 'PREVENTED');

      if (!passed) {
        const nextIssue = closing + 1;
        const nextCases = briefingCases(stage, nextIssue);
        const seeded = briefingSeedLog(stage, nextIssue, stamp(), nextSeq);
        const report: ResolutionReport = {
          issue: closing,
          changes,
          risk: 0,
          roll: 1,
          playerNamed: false,
          newCases: [],
          briefing: { stage, outcome: 'RETRY' },
        };
        batch(() => {
          cases.value = nextCases;
          if (seeded.length > 0) {
            accessLog.value = [...accessLog.value, ...seeded];
          }
          issue.value = nextIssue;
          units.value = startingUnits;
          lastResolution.value = report;
          selectedCaseId.value = null;
          pushPage({ id: 'RESOLUTION' });
        });
        return report;
      }

      if (stage < 3) {
        const nextStage = (stage + 1) as BriefingStage;
        const nextIssue = closing + 1;
        const nextCases = briefingCases(nextStage, nextIssue);
        const seeded = briefingSeedLog(nextStage, nextIssue, stamp(), nextSeq);
        const report: ResolutionReport = {
          issue: closing,
          changes,
          risk: 0,
          roll: 1,
          playerNamed: false,
          newCases: [],
          briefing: { stage, outcome: 'PASSED' },
        };
        batch(() => {
          mode.value = { kind: 'BRIEFING', stage: nextStage };
          cases.value = nextCases;
          if (seeded.length > 0) {
            accessLog.value = [...accessLog.value, ...seeded];
          }
          issue.value = nextIssue;
          units.value = startingUnits;
          lastResolution.value = report;
          selectedCaseId.value = null;
          pushPage({ id: 'RESOLUTION' });
        });
        return report;
      }

      // Stage 3 complete — clean handoff to LIVE sandbox (Issue 1).
      // No forced naming here: the player's own name surfaces organically
      // from their live Access Log consultations in Issue 2+.
      const report: ResolutionReport = {
        issue: closing,
        changes,
        risk: 0,
        roll: 1,
        playerNamed: false,
        newCases: [],
        briefing: { stage: 3, outcome: 'HANDOFF' },
      };
      batch(() => {
        mode.value = { kind: 'LIVE' };
        issue.value = 1;
        units.value = startingUnits;
        cases.value = options.cases ?? seedCases();
        accessLog.value = [];
        mailbox.value = [];
        corrections.value = [];
        annulments.value = [];
        interventions.value = [];
        lastResolution.value = report;
        selectedCaseId.value = null;
        pushPage({ id: 'RESOLUTION' });
      });
      return report;
    }

    const byId = new Map(changes.map((r) => [r.caseId, r]));

    const currentRisk = risk.value;
    const roll = rng();
    const playerNamed = roll < currentRisk;
    const reads = countActorEntries(
      accessLog.value,
      closing,
      subscriberName.value,
      'CONSULTE',
    );

    const newCases: PrecogCase[] = [];
    if (playerNamed) {
      newCases.push(
        buildPlayerCase({
          id: `PC-${nextCaseNumber++}`,
          name: subscriberName.value,
          issue: closing + 1,
          reads,
        }),
      );
    }

    const report: ResolutionReport = {
      issue: closing,
      changes,
      risk: currentRisk,
      roll,
      playerNamed,
      newCases,
    };

    batch(() => {
      cases.value = [
        ...cases.value.map((c) => {
          const r = byId.get(c.id);
          return r && r.to !== c.status ? { ...c, status: r.to } : c;
        }),
        ...newCases,
      ];
      issue.value = closing + 1;
      units.value = units.value + UNITS_PER_ISSUE;
      lastResolution.value = report;
      selectedCaseId.value = null;
      pushPage({ id: 'RESOLUTION' });
    });

    return report;
  }

  // --- navigation ------------------------------------------------------------

  function pushPage(next: PageRef): void {
    history.value = [...history.value, page.value];
    page.value = next;
  }

  function goto(next: PageRef): void {
    pushPage(next);
  }

  function back(): void {
    const stack = history.value;
    const previous = stack[stack.length - 1];
    if (!previous) return;
    batch(() => {
      history.value = stack.slice(0, -1);
      page.value = previous;
    });
  }

  function select(caseId: string | null): void {
    selectedCaseId.value = caseId;
  }

  const navContext = (): NavContext => ({
    caseIds: bulletin.value.map((c) => c.id),
    selectedCaseId: selectedCaseId.value,
    caseViewLength: (caseId: string) => caseView(caseId).length,
    inboxItemLength: (itemId: string) =>
      getInboxItem(itemId)?.pages.length ?? 1,
    capabilities: capabilities.value,
    modeKind: mode.value.kind,
  });

  /**
   * Press a Minitel key. Side effects that cost units (opening a case from the
   * bulletin, GUIDE) are charged here, so the key *is* the verb: pressing ENVOI
   * on a case is consulting it, and consulting it is logged publicly.
   */
  function press(key: MinitelKey): NavOutcome {
    const from = page.value;
    const outcome = navigate(from, key, navContext());

    switch (outcome.kind) {
      case 'repeat':
        repaints.value = repaints.value + 1;
        return outcome;

      case 'back':
        back();
        return outcome;

      case 'none':
      case 'commit':
        return outcome;

      case 'page': {
        const target = outcome.page;
        // Opening a case from the bulletin is a consultation: charge and log.
        if (
          target.id === 'CASE' &&
          from.id !== 'CASE' &&
          target.caseId !== undefined
        ) {
          const result = readCase(target.caseId);
          return result.ok ? outcome : { kind: 'none' };
        }
        if (target.id === 'GUIDE' && from.id !== 'GUIDE') {
          const result = openGuide();
          return result.ok ? outcome : { kind: 'none' };
        }
        if (target.id === 'CASE' && from.id === 'CASE') {
          // Paging inside a case with SUITE/RETOUR is free; the read is paid for.
          page.value = target;
          return outcome;
        }
        if (target.id === 'INBOX_ITEM' && from.id === 'INBOX_ITEM') {
          page.value = target;
          return outcome;
        }
        pushPage(target);
        return outcome;
      }
    }
  }

  return {
    get playerName() {
      return subscriberName.value;
    },
    subscriberName,
    units,
    issue,
    cases,
    accessLog,
    mailbox,
    inboxItems,
    sweepstakesEntered,
    corrections,
    annulments,
    interventions,
    worldActions,
    lastDirectoryQuery,
    lastDirectoryResults,
    page,
    history,
    selectedCaseId,
    repaints,
    lastResolution,
    mode,
    capabilities,
    modeNotice,
    risk,
    bulletin,
    currentCase,
    currentLog,
    getCase,
    getInboxItem,
    caseView,
    caseActivity,
    readCase,
    sendMessage,
    fileCorrection,
    annul,
    requestIntervention,
    deleteInboxItem,
    enterSweepstakes,
    connectPrecog,
    dialService,
    lookupDirectory,
    submitWorldAction,
    openGuide,
    resolveIssue,
    setMode,
    select,
    goto,
    back,
    press,
  };
}
