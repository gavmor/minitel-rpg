/**
 * Page composition for 3615 PRECOG.
 *
 * Every screen is a 40x25 Videotex page built with videotex-ui's `PageBuilder`.
 * These functions are pure: they take a snapshot of the game state and return a
 * `Page`, so they can be tested without a DOM. Anything interactive (menus,
 * input zones, the service row, the function keys) is a kit component laid over
 * the page by src/App.tsx at the rows declared in {@link ROW}.
 *
 * Not a word of the service is written here. Every line comes out of the
 * catalogs through `t()` / `text()` and is then folded and measured by
 * src/ui/format.ts, in that order — fold, then wrap, then pad or fit, because
 * folding changes length. The page functions read `locale.value` (through the
 * defaults of `prose()`, `verbatim()`, `column()` and `FoldingPageBuilder`), so
 * calling {@link buildPage} inside a computed re-draws the whole screen when
 * the reader switches language, with no reload and no second source of truth
 * about which language that is.
 *
 * Two shapes of text, kept apart on purpose:
 *
 * - **Prose** — notices, explanations, precog readings, resolution reasons —
 *   is handed to `prose()` whole and wrapped at the column budget of the place
 *   it lands in. No catalog string is pre-wrapped; a longer English sentence
 *   re-flows instead of overrunning.
 * - **Verbatim** rows — rules, the bulletin's columns, the key legends of the
 *   guide, the DATE/LIEU line of a report — are `verbatim()` or `column()` and
 *   are never re-flowed, because their meaning is in their alignment.
 */
import type { Page } from 'videotex-ui';

import { locale } from '../../i18n';
import { FoldingPageBuilder } from '../format';
import {
  annulationForm,
  bulletin,
  casePage,
  correctionForm,
  guide,
  interventionForm,
  logPage,
  messageForm,
  resolution,
} from './bureau';
import { kiosquePage, serviceAnnuPage, worldServicePage } from './kiosque';
import type { ScreenModel } from './shared';
import { inboxItemPage, mailbox, sommaire, sweepstakesPage } from './terminal';

export { bulletinItems, caseItems } from './bureau';
export { type KiosqueEntry, kiosqueEntries } from './kiosque';
export {
  BULLETIN_CAPACITY,
  keyboardHintText,
  revealKeyOf,
  type ScreenModel,
  screenModel,
  TOUCH,
  TOUCH_ROWS,
} from './shared';
export {
  buildInfoPage,
  type InboxItemAction,
  type InboxItemMenuEntry,
  type InboxMenuEntry,
  type InfoControl,
  inboxItemMenuEntries,
  inboxMenuEntries,
  infoKeycaps,
  mailboxItems,
  type SommaireAction,
  type SommaireEntry,
  sommaireEntries,
  sommaireItems,
} from './terminal';

/**
 * Draw the page named by `model.page`.
 *
 * The language is `locale.value`, read here and nowhere else in the page
 * functions: it is both the language the text comes out of the catalogs in and
 * the language whose upper-casing rules the fold uses, and those can never be
 * two different answers. Page text is the only thing folded — the page title
 * and the ARIA labels in `src/App.tsx` are written for a human and stay as the
 * catalog wrote them.
 */
export function buildPage(model: ScreenModel): Page {
  const b = new FoldingPageBuilder(locale.value);
  switch (model.page.id) {
    case 'SOMMAIRE':
      return sommaire(model, b);
    case 'BULLETIN':
      return bulletin(model, b);
    case 'CASE':
      return casePage(model, b);
    case 'LOG':
      return logPage(model, b);
    case 'MAILBOX':
      return mailbox(model, b);
    case 'INBOX_ITEM':
      return inboxItemPage(model, b);
    case 'SWEEPSTAKES':
      return sweepstakesPage(model, b);
    case 'KIOSQUE':
      return kiosquePage(model, b);
    case 'SERVICE_ANNU':
      return serviceAnnuPage(model, b);
    case 'SERVICE_TAXI':
      return worldServicePage('TAXI', model, b);
    case 'SERVICE_FLEURS':
      return worldServicePage('FLEURS', model, b);
    case 'SERVICE_STAGE':
      return worldServicePage('STAGE', model, b);
    case 'MESSAGE':
      return messageForm(model, b);
    case 'CORRECTION':
      return correctionForm(model, b);
    case 'ANNULATION':
      return annulationForm(model, b);
    case 'INTERVENTION':
      return interventionForm(model, b);
    case 'RESOLUTION':
      return resolution(model, b);
    case 'GUIDE':
      return guide(model, b);
  }
}
