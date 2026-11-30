/**
 * Interactive overlays laid over each videotex page.
 *
 * Two voices here, and the split is deliberate. A `Menu` item is drawn as grid
 * cells inside the `Screen`, so its label is the Bureau's folded ASCII and it
 * comes out of `src/ui/pages.ts` already folded. An `aria-label` and a zone's
 * `label` are read by a person or a screen reader, never printed, so they come
 * straight from `t()` with their accents on.
 */
import { Menu, Title } from 'videotex-ui';

import { locale, t } from '../i18n';
import { Dialer } from './Dialer';
import { Field } from './Field';
import { verbatim } from './format';
import { COL, ROW, TITLE_WIDTH } from './layout';
import {
  bulletinItems,
  caseItems,
  inboxItemMenuEntries,
  inboxMenuEntries,
  kiosqueEntries,
  mailboxItems,
  type ScreenModel,
  sommaireItems,
  TOUCH,
} from './pages';
import type { UiState } from './state';

export interface Handlers {
  onSommaire: (index: number) => void;
  onBulletin: (index: number) => void;
  onCaseAction: (index: number) => void;
  onMailbox: (index: number) => void;
  onInboxItemAction: (index: number) => void;
  onKiosque: (index: number) => void;
}

/**
 * The interactive parts of each page, positioned on the grid.
 */
export function overlay(m: ScreenModel, ui: UiState, h: Handlers) {
  switch (m.page.id) {
    case 'SOMMAIRE': {
      const isHome = m.mode.kind === 'INBOX_CHECK';
      return (
        <>
          <Title level={1} row={ROW.SOMMAIRE_TITLE} col={COL.TITLE}>
            {verbatim(
              t(isHome ? 'title.home' : 'title.service'),
              locale.value,
              TITLE_WIDTH,
            )}
          </Title>
          {isHome && (
            <Dialer
              row={10}
              value={ui.kiosqueCode.value}
              onChange={(v) => (ui.kiosqueCode.value = v)}
            />
          )}
          <Menu
            aria-label={t('aria.menu.index')}
            items={sommaireItems(m.capabilities, m.mode, m.sweepstakesEntered)}
            row={isHome ? 12 : ROW.SOMMAIRE_MENU}
            col={COL.MENU}
            onSelect={h.onSommaire}
          />
        </>
      );
    }

    case 'BULLETIN':
      if (m.bulletin.length === 0) return null;
      return (
        <Menu
          aria-label={t('aria.menu.bulletin')}
          items={bulletinItems(m.bulletin)}
          row={ROW.BULLETIN_FIRST}
          col={COL.MENU}
          spacing={ROW.BULLETIN_SPACING}
          onSelect={h.onBulletin}
        />
      );

    case 'CASE': {
      const items = caseItems(m.currentCase);
      if (items.length === 0) return null;
      return (
        <Menu
          aria-label={t('aria.menu.case')}
          items={items}
          row={ROW.CASE_MENU}
          col={COL.MENU}
          onSelect={h.onCaseAction}
        />
      );
    }

    case 'MAILBOX':
      if (m.mode.kind === 'INBOX_CHECK') {
        const entries = inboxMenuEntries(m.inboxItems, m.sweepstakesEntered);
        if (entries.length === 0) return null;
        return (
          <Menu
            aria-label={t('aria.menu.mailbox')}
            items={entries.map((e) => e.label)}
            row={7}
            col={COL.MENU}
            onSelect={h.onMailbox}
          />
        );
      }
      return (
        <Menu
          aria-label={t('aria.menu.mailbox')}
          items={mailboxItems()}
          row={ROW.MAILBOX_MENU}
          col={COL.MENU}
          onSelect={h.onMailbox}
        />
      );

    case 'INBOX_ITEM': {
      const item = m.inboxItems.find((x) => x.id === m.page.inboxItemId);
      const entries = inboxItemMenuEntries(item, m.page.index ?? 0);
      if (entries.length === 0) return null;
      return (
        <Menu
          aria-label={t('aria.menu.inboxItem')}
          items={entries.map((e) => e.label)}
          row={18}
          col={COL.MENU}
          onSelect={h.onInboxItemAction}
        />
      );
    }

    case 'SWEEPSTAKES':
      return (
        <Field
          label={t('aria.zone.sweepstakesName')}
          size={30}
          row={ROW.CORRECTION_FIELD}
          col={COL.TEXT}
          value={ui.sweepstakesName.value}
          onChange={(v) => (ui.sweepstakesName.value = v)}
          {...TOUCH.CORRECTION_FIELD}
          autoFocus
        />
      );

    case 'KIOSQUE':
      return (
        <>
          <Dialer
            row={ROW.CORRECTION_FIELD}
            value={ui.kiosqueCode.value}
            onChange={(v) => (ui.kiosqueCode.value = v)}
            {...TOUCH.CORRECTION_FIELD}
            autoFocus
          />
          <Menu
            aria-label={t('aria.menu.kiosque')}
            items={kiosqueEntries().map((e) => e.label)}
            row={ROW.SOMMAIRE_MENU}
            col={COL.MENU}
            onSelect={h.onKiosque}
          />
        </>
      );

    case 'SERVICE_ANNU':
      return (
        <Field
          label={t('aria.zone.annuQuery')}
          size={28}
          row={ROW.CORRECTION_FIELD}
          col={COL.TEXT}
          value={ui.annuQuery.value}
          onChange={(v) => (ui.annuQuery.value = v)}
          {...TOUCH.CORRECTION_FIELD}
          autoFocus
        />
      );

    case 'SERVICE_TAXI':
    case 'SERVICE_FLEURS':
    case 'SERVICE_STAGE':
      return (
        <>
          <Field
            label={t('aria.zone.serviceTarget')}
            size={30}
            row={ROW.INTERVENTION_NAME}
            col={COL.TEXT}
            value={ui.serviceTarget.value}
            onChange={(v) => (ui.serviceTarget.value = v)}
            {...TOUCH.INTERVENTION_NAME}
            autoFocus
          />
          <Field
            label={t('aria.zone.serviceWhen')}
            size={14}
            row={ROW.INTERVENTION_CODE}
            col={COL.TEXT}
            value={ui.serviceWhen.value}
            onChange={(v) => (ui.serviceWhen.value = v)}
            {...TOUCH.INTERVENTION_CODE}
          />
        </>
      );

    case 'MESSAGE':
      return (
        <>
          <Field
            label={t('aria.zone.recipient')}
            size={20}
            row={ROW.MESSAGE_TO}
            col={COL.MESSAGE_TO}
            value={ui.messageTo.value}
            onChange={(v) => (ui.messageTo.value = v)}
            {...TOUCH.MESSAGE_TO}
            autoFocus
          />
          <Field
            label={t('aria.zone.messageBody')}
            size={38}
            row={ROW.MESSAGE_BODY}
            col={COL.TEXT}
            value={ui.messageBody.value}
            onChange={(v) => (ui.messageBody.value = v)}
            {...TOUCH.MESSAGE_BODY}
          />
        </>
      );

    case 'CORRECTION':
      return (
        <Field
          label={t('aria.zone.correctionReason')}
          size={38}
          row={ROW.CORRECTION_FIELD}
          col={COL.TEXT}
          value={ui.correctionBody.value}
          onChange={(v) => (ui.correctionBody.value = v)}
          {...TOUCH.CORRECTION_FIELD}
          autoFocus
        />
      );

    case 'INTERVENTION':
      return (
        <>
          <Field
            label={t('aria.zone.subjectName')}
            size={30}
            row={ROW.INTERVENTION_NAME}
            col={COL.TEXT}
            value={ui.interventionName.value}
            onChange={(v) => (ui.interventionName.value = v)}
            {...TOUCH.INTERVENTION_NAME}
            autoFocus
          />
          <Field
            label={t('aria.zone.placeCode')}
            size={14}
            row={ROW.INTERVENTION_CODE}
            col={COL.TEXT}
            value={ui.interventionCode.value}
            onChange={(v) => (ui.interventionCode.value = v)}
            {...TOUCH.INTERVENTION_CODE}
          />
        </>
      );

    default:
      return null;
  }
}
