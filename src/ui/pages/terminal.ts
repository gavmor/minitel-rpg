/**
 * Generic civic OS / Home Terminal pages: Sommaire, Messagerie, Inbox flyers,
 * Sweepstakes, and the `?` keyboard-shortcut info screen.
 */
import { COLS, type FunctionKeyName, type Page } from 'videotex-ui';

import {
  ALL_CAPABILITIES,
  type Capabilities,
  COSTS,
  type InboxItem,
  type ServiceMode,
} from '../../game';
import { locale, type MessageId, type TextRef, t, text } from '../../i18n';
import {
  dialerChrome,
  framedBox,
  type KeycapItem,
  notePanel,
  pageDots,
} from '../chrome';
import {
  column,
  FoldingPageBuilder,
  minutes,
  prose,
  verbatim,
} from '../format';
import { COL, INFO_KEY_COLS, ROW, WIDTH } from '../layout';
import { SHORTCUTS, type ShortcutEntry } from '../shortcuts';
import {
  header,
  hint,
  issueTag,
  keyboardHint,
  keycapHint,
  lines,
  menuLabel,
  type ScreenModel,
  unknownCase,
} from './shared';

/** Messages the mailbox page has room for (four rows each). */
const MAILBOX_CAPACITY = 4;

export type SommaireAction =
  | 'CONNECT'
  | 'BULLETIN'
  | 'LOG'
  | 'MAILBOX'
  | 'MESSAGE'
  | 'CLOSE'
  | 'GUIDE'
  | 'KIOSQUE'
  | 'SKIP';

export interface SommaireEntry {
  action: SommaireAction;
  label: string;
}

const LIVE_MODE: ServiceMode = { kind: 'LIVE' };

/** The index menu entries, filtered by active operating mode & capabilities. */
export function sommaireEntries(
  caps: Capabilities = ALL_CAPABILITIES,
  mode: ServiceMode = LIVE_MODE,
  sweepstakesEntered = false,
): SommaireEntry[] {
  const entries: { action: SommaireAction; ref: TextRef }[] = [];
  if (mode.kind === 'INBOX_CHECK' && sweepstakesEntered) {
    entries.push({
      action: 'CONNECT',
      ref: { id: 'menu.item.index.connectPrecog' },
    });
  }
  if (caps.bulletin) {
    entries.push({
      action: 'BULLETIN',
      ref: { id: 'menu.item.index.bulletin' },
    });
  }
  if (caps.log) {
    entries.push({ action: 'LOG', ref: { id: 'menu.item.index.journal' } });
  }
  if (caps.mailbox) {
    entries.push({ action: 'MAILBOX', ref: { id: 'menu.item.index.mailbox' } });
    if (mode.kind === 'LIVE') {
      entries.push({
        action: 'MESSAGE',
        ref: { id: 'menu.item.index.message', values: { cost: COSTS.MESSAGE } },
      });
    }
  }
  if (caps.bulletin) {
    entries.push({ action: 'CLOSE', ref: { id: 'menu.item.index.close' } });
  }
  if (caps.guide) {
    entries.push({
      action: 'GUIDE',
      ref: caps.guideFree
        ? { id: 'menu.item.index.guideFree' }
        : { id: 'menu.item.index.guide', values: { cost: COSTS.GUIDE } },
    });
  }
  if (caps.kiosque) {
    entries.push({
      action: 'KIOSQUE',
      ref: { id: 'menu.item.index.kiosque' },
    });
  }
  if (mode.kind !== 'LIVE') {
    entries.push({
      action: 'SKIP',
      ref: { id: 'menu.item.index.skipTutorial' },
    });
  }
  return entries.map(({ action, ref }) => ({ action, label: menuLabel(ref) }));
}

/** The index menu labels. Indices match {@link sommaireEntries}. */
export function sommaireItems(
  caps: Capabilities = ALL_CAPABILITIES,
  mode: ServiceMode = LIVE_MODE,
  sweepstakesEntered = false,
): string[] {
  return sommaireEntries(caps, mode, sweepstakesEntered).map((e) => e.label);
}

export type InboxMenuEntry =
  | { kind: 'ITEM'; itemId: string; label: string }
  | { kind: 'SWEEPSTAKES'; label: string };

/** Mailbox menu entries while in Layer 0 (`INBOX_CHECK`) mode — personal mail only. */
export function inboxMenuEntries(
  items: readonly InboxItem[],
  sweepstakesEntered: boolean,
): InboxMenuEntry[] {
  const out: InboxMenuEntry[] = items.map((item) => ({
    kind: 'ITEM',
    itemId: item.id,
    label: menuLabel(item.subject),
  }));
  if (!sweepstakesEntered) {
    out.push({
      kind: 'SWEEPSTAKES',
      label: menuLabel({ id: 'menu.item.inbox.sweepstakes' }),
    });
  }
  return out;
}

export type InboxItemAction = 'NEXT' | 'PREV' | 'DELETE' | 'BACK';

export interface InboxItemMenuEntry {
  action: InboxItemAction;
  label: string;
}

/** Interactive action menu below a Layer 0 inbox flyer (mirrors CASE actions). */
export function inboxItemMenuEntries(
  item: InboxItem | undefined,
  index: number,
): InboxItemMenuEntry[] {
  if (!item) return [];
  const entries: { action: InboxItemAction; ref: TextRef }[] = [];
  if (index + 1 < item.pages.length) {
    entries.push({ action: 'NEXT', ref: { id: 'menu.item.inboxItem.next' } });
  } else if (index > 0) {
    entries.push({ action: 'PREV', ref: { id: 'menu.item.inboxItem.prev' } });
  }
  entries.push(
    { action: 'DELETE', ref: { id: 'menu.item.inboxItem.delete' } },
    { action: 'BACK', ref: { id: 'menu.item.inboxItem.back' } },
  );
  return entries.map(({ action, ref }) => ({ action, label: menuLabel(ref) }));
}

export function mailboxItems(): string[] {
  return [
    menuLabel({
      id: 'menu.item.index.message',
      values: { cost: COSTS.MESSAGE },
    }),
  ];
}

export function sommaire(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const isHome = m.mode.kind === 'INBOX_CHECK';
  header(
    b,
    t(isHome ? 'header.title.home' : 'header.title.index'),
    issueTag(m),
  );
  // Rows 3-4 carry the double-size Title component.
  if (!isHome) {
    b.moveTo(6, COL.TEXT).print(
      verbatim(t('row.index.subtitle'), loc, WIDTH.TEXT),
      { fg: 'cyan' },
    );
  }
  // The balance is printed flush right and the name is cut at whatever is
  // left, so a longer word for "subscriber" — or a four-figure balance —
  // eats into the name rather than colliding with the figure beside it.
  const balanceRow = isHome ? 5 : 7;
  const balance = verbatim(
    text({ id: 'row.index.balance', values: { amount: minutes(m.units) } }),
    loc,
    WIDTH.TEXT,
  );
  b.moveTo(balanceRow, COL.TEXT).print(
    verbatim(
      text({ id: 'row.index.subscriber', values: { name: m.playerName } }),
      loc,
      WIDTH.TEXT - balance.length - 1,
    ),
  );
  b.moveTo(balanceRow, COLS - balance.length).print(balance, { fg: 'yellow' });
  if (isHome) {
    // Row 7 carries the dialer prompt; row 8 carries `<Dialer />` + `[ENVOI]`
    // (staying within `ROW.FORM_FIELD_LIMIT = 8` for mobile keyboards).
    dialerChrome(b, 7, 8, COL.TEXT, t('form.label.kiosque.code'), WIDTH.TEXT);
  }
  // Rows 9-15 (or 12-15 on Home Terminal) carry the Menu component.
  const tallyRow = m.mode.kind === 'BRIEFING' ? 15 : 16;
  if (m.capabilities.bulletin) {
    b.moveTo(tallyRow, COL.TEXT).print(
      verbatim(
        text({
          id: 'row.index.bulletinCount',
          values: { count: m.bulletin.length },
        }),
        loc,
        WIDTH.TEXT,
      ),
      { fg: 'green' },
    );
  }
  if (m.capabilities.log) {
    b.moveTo(tallyRow + 1, COL.TEXT).print(
      verbatim(
        text({ id: 'row.index.journalCount', values: { count: m.log.length } }),
        loc,
        WIDTH.TEXT,
      ),
      {
        fg:
          m.mode.kind === 'BRIEFING' && m.mode.stage === 3 ? 'yellow' : 'green',
      },
    );
  }
  if (m.modeNotice) {
    const panelTitle =
      m.mode.kind === 'INBOX_CHECK'
        ? t('panel.title.publicNetwork')
        : t('panel.title.vallois');
    notePanel(b, 18, 5, panelTitle, text(m.modeNotice), {
      borderFg: m.mode.kind === 'INBOX_CHECK' ? 'magenta' : 'cyan',
      titleFg: 'yellow',
      bodyFg: 'white',
    });
  } else {
    lines(b, 19, COL.TEXT, prose(t('prose.index.notice'), loc, WIDTH.TEXT), {
      fg: 'magenta',
    });
  }
  if (isHome) {
    keycapHint(b, [
      {
        key: 'ENVOI',
        label: m.sweepstakesEntered ? '3615 PRECOG' : t('keycap.open'),
        bg: m.sweepstakesEntered ? 'yellow' : 'cyan',
      },
      { key: '?', label: t('keycap.keys'), bg: 'white' },
    ]);
    return b.build();
  }
  hint(
    b,
    m.mode.kind === 'BRIEFING'
      ? { id: 'footer.hint.indexTutorial' }
      : { id: 'footer.hint.index' },
  );
  return b.build();
}

export function mailbox(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.mailbox'), issueTag(m));
  if (m.mode.kind === 'INBOX_CHECK') {
    const count = inboxMenuEntries(m.inboxItems, m.sweepstakesEntered).length;
    b.moveTo(3, COL.TEXT).print(
      verbatim(
        text({ id: 'row.inbox.count', values: { count } }),
        loc,
        WIDTH.TEXT,
      ),
      { fg: 'cyan' },
    );
    if (count === 0) {
      b.moveTo(5, COL.TEXT).print(
        verbatim(t('row.mailbox.empty'), loc, WIDTH.TEXT),
      );
    }
    // Rows 7.. carry the inbox Menu component.
    keycapHint(b, [
      { key: 'ENVOI', label: t('keycap.open'), bg: 'cyan' },
      { key: 'SOMMAIRE', label: t('keycap.index'), bg: 'white' },
      { key: '?', label: t('keycap.keys'), bg: 'yellow' },
    ]);
    return b.build();
  }
  b.moveTo(3, COL.TEXT).print(
    verbatim(
      text({ id: 'row.mailbox.count', values: { count: m.mailbox.length } }),
      loc,
      WIDTH.TEXT,
    ),
    { fg: 'cyan' },
  );
  if (m.mailbox.length === 0) {
    b.moveTo(5, COL.TEXT).print(
      verbatim(t('row.mailbox.empty'), loc, WIDTH.TEXT),
    );
  } else {
    m.mailbox.slice(-MAILBOX_CAPACITY).forEach((msg, i) => {
      const row = 5 + i * 4;
      b.moveTo(row, COL.TEXT).print(
        verbatim(
          text({ id: 'row.mailbox.to', values: { name: msg.to } }),
          loc,
          COL.MAILBOX_STAMP - COL.TEXT - 1,
        ),
        { fg: 'yellow' },
      );
      b.moveTo(row, COL.MAILBOX_STAMP).print(b.fold(msg.timestamp), {
        fg: 'cyan',
      });
      // The body is what the subscriber typed: never translated, only wrapped.
      lines(
        b,
        row + 1,
        COL.TEXT + 1,
        prose(msg.body, loc, WIDTH.INDENTED).slice(0, 2),
      );
    });
  }
  // Row MAILBOX_MENU carries the Menu component.
  hint(b, { id: 'footer.hint.mailbox' });
  return b.build();
}

export function inboxItemPage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  const item = m.inboxItems.find((x) => x.id === m.page.inboxItemId);
  if (!item) return unknownCase(b, { id: 'header.title.inboxItem' });
  const index = Math.min(m.page.index ?? 0, Math.max(0, item.pages.length - 1));
  const dots = pageDots(index, item.pages.length);
  header(b, t('header.title.inboxItem'), `${index + 1}/${item.pages.length}`);

  // Framed promotional flyer box (rows 3..16), keeping ad copy pure diegetic text.
  framedBox(b, 3, 0, COLS, 14, { borderFg: 'magenta', bannerBg: 'magenta' });
  const innerWidth = COLS - 4;
  b.moveTo(4, 2).print(
    verbatim(text(item.sender), loc, innerWidth - dots.length - 1),
    { fg: 'yellow', bg: 'magenta' },
  );
  b.moveTo(4, COLS - 2 - dots.length).print(dots, {
    fg: 'white',
    bg: 'magenta',
  });
  b.moveTo(6, 2).print(verbatim(text(item.subject), loc, innerWidth), {
    fg: 'cyan',
  });
  const body = item.pages[index];
  if (body) {
    lines(b, 8, 2, prose(text(body), loc, innerWidth), undefined, 15);
  }

  // Rows 18..20 carry the interactive Menu component (`inboxItemMenuEntries`).
  const keycaps: KeycapItem[] =
    item.pages.length > 1
      ? [
          { key: 'SUITE', label: t('keycap.next'), bg: 'cyan' },
          { key: 'ANNUL.', label: t('keycap.delete'), bg: 'yellow' },
          { key: 'RETOUR', label: t('keycap.back'), bg: 'white' },
        ]
      : [
          { key: 'ANNUL.', label: t('keycap.delete'), bg: 'yellow' },
          { key: 'RETOUR', label: t('keycap.back'), bg: 'white' },
        ];
  keycapHint(b, keycaps);
  return b.build();
}

export function sweepstakesPage(m: ScreenModel, b: FoldingPageBuilder): Page {
  const loc = b.locale;
  header(b, t('header.title.sweepstakes'), issueTag(m));
  b.moveTo(ROW.CORRECTION_FIELD - 1, COL.TEXT).print(
    verbatim(t('form.label.sweepstakes.name'), loc, WIDTH.TEXT),
  );
  keyboardHint(b, ROW.CORRECTION_FIELD);
  lines(
    b,
    8,
    COL.TEXT,
    prose(t('prose.sweepstakes.explain'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
    12,
  );
  hint(b, { id: 'footer.hint.formConfirm' }, 'yellow');
  return b.build();
}

const INFO_KEY_ABBREV: Record<string, string> = {
  PageDown: 'PgDn',
  PageUp: 'PgUp',
  Backspace: 'Bksp',
};

const INFO_MINITEL_ID: Record<FunctionKeyName, MessageId> = {
  index: 'info.key.sommaire',
  guide: 'info.key.guide',
  next: 'info.key.suite',
  back: 'info.key.retour',
  repeat: 'info.key.repetition',
  correction: 'info.key.correction',
  cancel: 'info.key.annulation',
  send: 'info.key.envoi',
};

function infoKeyLabel(entry: ShortcutEntry): string {
  return entry.keys.map((k) => INFO_KEY_ABBREV[k] ?? k).join('/');
}

function infoDescription(entry: ShortcutEntry, skipReveal: boolean): string {
  if (entry.group === 'minitel' && entry.minitelKey) {
    return t(INFO_MINITEL_ID[entry.minitelKey]);
  }
  switch (entry.action) {
    case 'info':
      return t('info.action.info');
    case 'language':
      return `${t('control.language')}: ${t('control.language.name', {
        code: locale.value,
      })}`;
    case 'display':
      return `${t('control.display')}: ${t('control.display.value', {
        on: skipReveal ? 'yes' : 'no',
      })}`;
    default:
      return '';
  }
}

/**
 * The terminal's own three controls, as row 24 of the `?` page offers them.
 *
 * The `?` page used to end on a line of prose — "? or Esc to close" — and
 * carry no interactive element at all (`keys={[]}` in `src/App.tsx`). On a
 * phone that was a dead end in the strictest sense: the three settings it
 * documents are `tinykeys` bindings on `window`, a thumb has no keyboard to
 * reach them with, and the page it had just opened could not be closed. So
 * the page prints its own keycap bar instead, and `src/App.tsx` hangs the
 * same three verbs off it.
 *
 * The legends are the letters the page already prints in its own key column
 * (`?`, `L`, `I`) rather than translated words: they are what the binding is
 * called, in every catalog, which is what makes them a stable handle for the
 * end-to-end suite as well as for the reader.
 */
export type InfoControl = '?' | 'L' | 'I';

export function infoKeycaps(): KeycapItem[] {
  return [
    { key: '?', label: t('keycap.close'), bg: 'white' },
    { key: 'L', label: t('keycap.language'), bg: 'cyan' },
    { key: 'I', label: t('keycap.display'), bg: 'yellow' },
  ];
}

/**
 * Draw the `?` keyboard-shortcut page as a native 40x25 Videotex screen.
 *
 * Kept out of the game core's page stack so consulting shortcuts never
 * modifies game state, history, or unit balance.
 */
export function buildInfoPage(skipReveal: boolean): Page {
  const b = new FoldingPageBuilder(locale.value);
  const loc = b.locale;

  header(b, t('info.title'), '?');

  b.moveTo(3, COL.TEXT).print(
    verbatim(t('info.section.minitel'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  const minitel = SHORTCUTS.filter((s) => s.group === 'minitel');
  minitel.forEach((entry, i) => {
    const row = 5 + i;
    b.moveTo(row, COL.TEXT).print(
      column(infoKeyLabel(entry), INFO_KEY_COLS, loc),
      { fg: 'yellow' },
    );
    b.moveTo(row, COL.TEXT + INFO_KEY_COLS).print(
      verbatim(infoDescription(entry, skipReveal), loc, WIDTH.INFO_DESC),
    );
  });

  b.moveTo(14, COL.TEXT).print(
    verbatim(t('info.section.terminal'), loc, WIDTH.TEXT),
    { fg: 'cyan' },
  );
  const terminal = SHORTCUTS.filter((s) => s.group === 'terminal');
  terminal.forEach((entry, i) => {
    const row = 16 + i;
    b.moveTo(row, COL.TEXT).print(
      column(infoKeyLabel(entry), INFO_KEY_COLS, loc),
      { fg: 'yellow' },
    );
    b.moveTo(row, COL.TEXT + INFO_KEY_COLS).print(
      verbatim(infoDescription(entry, skipReveal), loc, WIDTH.INFO_DESC),
    );
  });

  // Row 24 is the keycap bar rather than a line of prose, because these three
  // keys have to be reachable by thumb as well as by keyboard.
  keycapHint(b, infoKeycaps());
  return b.build();
}
