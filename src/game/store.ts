import { batch, computed, signal } from '@preact/signals-core';
import type { ReadonlySignal, Signal } from '@preact/signals-core';

import { formatStamp, systemClock, type Clock } from './clock.js';
import { buildPlayerCase, seedCases } from './content.js';
import { navigate, type NavContext, type NavOutcome } from './navigation.js';
import { countActorEntries, predictionRisk } from './prediction.js';
import { NO_ACTIVITY, resolveCase, type CaseActivity } from './resolution.js';
import { mulberry32, type Rng } from './rng.js';
import type { MessageId, TextRef } from '../i18n/ids';
import type {
  AccessLogEntry,
  ActionResult,
  Annulment,
  CaseResolution,
  Correction,
  InterventionRequest,
  LogKind,
  Message,
  MinitelKey,
  PageRef,
  PrecogCase,
  RefusalReason,
  ResolutionReport,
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
} as const;

/** Allowance granted at the start of each issue. Unspent units carry over. */
export const UNITS_PER_ISSUE = 30;
export const STARTING_UNITS = 30;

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
  readonly playerName: string;

  // --- state signals -------------------------------------------------------
  /** Minutes of connection time left. */
  units: Signal<number>;
  issue: Signal<number>;
  cases: Signal<PrecogCase[]>;
  accessLog: Signal<AccessLogEntry[]>;
  mailbox: Signal<Message[]>;
  corrections: Signal<Correction[]>;
  annulments: Signal<Annulment[]>;
  interventions: Signal<InterventionRequest[]>;
  page: Signal<PageRef>;
  history: Signal<PageRef[]>;
  selectedCaseId: Signal<string | null>;
  /** Bumped by REPETITION so a view can redraw without any state change. */
  repaints: Signal<number>;
  lastResolution: Signal<ResolutionReport | null>;

  // --- computed ------------------------------------------------------------
  /** Chance the Bureau names the player in the next issue. */
  risk: ReadonlySignal<number>;
  /** Cases published up to and including the current issue. */
  bulletin: ReadonlySignal<PrecogCase[]>;
  currentCase: ReadonlySignal<PrecogCase | null>;
  /** Log entries for the current issue, newest last. */
  currentLog: ReadonlySignal<AccessLogEntry[]>;

  // --- queries -------------------------------------------------------------
  getCase(caseId: string): PrecogCase | undefined;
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
  openGuide(): ActionResult<undefined>;
  resolveIssue(): ResolutionReport;

  // --- navigation ----------------------------------------------------------
  select(caseId: string | null): void;
  goto(page: PageRef): void;
  back(): void;
  press(key: MinitelKey): NavOutcome;
}

export function createGame(options: GameOptions = {}): Game {
  const playerName = options.playerName ?? 'DURAND';
  const rng = options.rng ?? mulberry32(0x3615);
  const clock = options.clock ?? systemClock;

  const units = signal(options.startingUnits ?? STARTING_UNITS);
  const issue = signal(1);
  const cases = signal<PrecogCase[]>(options.cases ?? seedCases());
  const accessLog = signal<AccessLogEntry[]>([]);
  const mailbox = signal<Message[]>([]);
  const corrections = signal<Correction[]>([]);
  const annulments = signal<Annulment[]>([]);
  const interventions = signal<InterventionRequest[]>([]);
  const page = signal<PageRef>({ id: 'SOMMAIRE' });
  const history = signal<PageRef[]>([]);
  const selectedCaseId = signal<string | null>(null);
  const repaints = signal(0);
  const lastResolution = signal<ResolutionReport | null>(null);

  let seq = 0;
  let nextCaseNumber = 4420;
  const nextSeq = () => (seq += 1);
  const stamp = () => formatStamp(clock());

  const risk = computed(() =>
    predictionRisk(accessLog.value, issue.value, playerName),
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
    actor = playerName,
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
    return {
      reads,
      corrected,
      annulled,
      intervention: filed.length > 0,
      validIntervention: filed.some((x) => x.valid),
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
                  values: { version: x.version + 1, actor: playerName },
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

  function openGuide(): ActionResult<undefined> {
    if (units.value < COSTS.GUIDE) return refuse('UNITS');
    batch(() => {
      spend(COSTS.GUIDE);
      pushPage({ id: 'GUIDE' });
    });
    return { ok: true, cost: COSTS.GUIDE, value: undefined };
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
    const byId = new Map(changes.map((r) => [r.caseId, r]));

    const currentRisk = risk.value;
    const roll = rng();
    const playerNamed = roll < currentRisk;
    const reads = countActorEntries(
      accessLog.value,
      closing,
      playerName,
      'CONSULTE',
    );

    const newCases: PrecogCase[] = [];
    if (playerNamed) {
      newCases.push(
        buildPlayerCase({
          id: `PC-${nextCaseNumber++}`,
          name: playerName,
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
        pushPage(target);
        return outcome;
      }
    }
  }

  return {
    playerName,
    units,
    issue,
    cases,
    accessLog,
    mailbox,
    corrections,
    annulments,
    interventions,
    page,
    history,
    selectedCaseId,
    repaints,
    lastResolution,
    risk,
    bulletin,
    currentCase,
    currentLog,
    getCase,
    caseView,
    caseActivity,
    readCase,
    sendMessage,
    fileCorrection,
    annul,
    requestIntervention,
    openGuide,
    resolveIssue,
    select,
    goto,
    back,
    press,
  };
}
