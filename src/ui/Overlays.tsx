/**
 * Interactive overlays laid over each videotex page via RFC-001 Containment
 * (`<PageFrame>`, `<FormFrame>`, `<KeycapBar>`, `<ChoicePill>`).
 *
 * Two voices here, and the split is deliberate. A `Menu` item is drawn as grid
 * cells inside the `Screen`, so its label is the Bureau's folded ASCII and it
 * comes out of `src/ui/pages/` already folded. An `aria-label` and a zone's
 * `label` are read by a person or a screen reader, never printed, so they come
 * straight from `t()` with their accents on.
 */
import { type FunctionKeyName, Menu, Title } from 'videotex-ui';

import { locale, t } from '../i18n';
import {
  ChoicePill,
  type InteractiveChoice,
  type PageArchetype,
  PageFrame,
} from './containment/Containment';
import { type FormFieldSpec, FormFrame } from './containment/FormFrame';
import { Dialer } from './Dialer';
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

export interface Handlers {
  onKey: (name: FunctionKeyName) => void;
  onToggleInfo: () => void;
  onDraftChange: (values: Record<string, string>) => void;
  onSommaire: (index: number) => void;
  onBulletin: (index: number) => void;
  onCaseAction: (index: number) => void;
  onMailbox: (index: number) => void;
  onInboxItemAction: (index: number) => void;
  onKiosque: (index: number) => void;
}

/** Form field specs for every generic 1-to-2 field form (RFC-004 Gesture scope). */
function formFieldsFor(m: ScreenModel): readonly FormFieldSpec[] | null {
  switch (m.page.id) {
    case 'SWEEPSTAKES':
      return [
        {
          key: 'name',
          label: t('aria.zone.sweepstakesName'),
          size: 30,
          row: ROW.CORRECTION_FIELD,
          ...TOUCH.CORRECTION_FIELD,
          autoFocus: true,
        },
      ];
    case 'SERVICE_ANNU':
      return [
        {
          key: 'query',
          label: t('aria.zone.annuQuery'),
          size: 28,
          row: ROW.CORRECTION_FIELD,
          ...TOUCH.CORRECTION_FIELD,
          autoFocus: true,
        },
      ];
    case 'SERVICE_TAXI':
    case 'SERVICE_FLEURS':
    case 'SERVICE_STAGE':
      return [
        {
          key: 'target',
          label: t('aria.zone.serviceTarget'),
          size: 30,
          row: ROW.INTERVENTION_NAME,
          ...TOUCH.INTERVENTION_NAME,
          autoFocus: true,
        },
        {
          key: 'when',
          label: t('aria.zone.serviceWhen'),
          size: 14,
          row: ROW.INTERVENTION_CODE,
          ...TOUCH.INTERVENTION_CODE,
        },
      ];
    case 'MESSAGE':
      return [
        {
          key: 'to',
          label: t('aria.zone.recipient'),
          size: 20,
          row: ROW.MESSAGE_TO,
          col: COL.MESSAGE_TO,
          ...TOUCH.MESSAGE_TO,
          autoFocus: true,
        },
        {
          key: 'body',
          label: t('aria.zone.messageBody'),
          size: 38,
          row: ROW.MESSAGE_BODY,
          ...TOUCH.MESSAGE_BODY,
        },
      ];
    case 'CORRECTION':
      return [
        {
          key: 'body',
          label: t('aria.zone.correctionReason'),
          size: 38,
          row: ROW.CORRECTION_FIELD,
          ...TOUCH.CORRECTION_FIELD,
          autoFocus: true,
        },
      ];
    case 'INTERVENTION':
      return [
        {
          key: 'name',
          label: t('aria.zone.subjectName'),
          size: 30,
          row: ROW.INTERVENTION_NAME,
          ...TOUCH.INTERVENTION_NAME,
          autoFocus: true,
        },
        {
          key: 'code',
          label: t('aria.zone.placeCode'),
          size: 14,
          row: ROW.INTERVENTION_CODE,
          ...TOUCH.INTERVENTION_CODE,
        },
      ];
    default:
      return null;
  }
}

/** Interactive row-24 `<Choice>` buttons matching the active screen's Minitel verbs. */
function pageChoices(m: ScreenModel, h: Handlers): InteractiveChoice[] {
  const key = (name: FunctionKeyName) => () => h.onKey(name);
  switch (m.page.id) {
    case 'SOMMAIRE':
      if (m.mode.kind === 'INBOX_CHECK') {
        return [
          {
            key: 'ENVOI',
            label: m.sweepstakesEntered ? '3615 PRECOG' : t('keycap.open'),
            onTrigger: key('send'),
          },
          { key: '?', label: t('keycap.keys'), onTrigger: h.onToggleInfo },
        ];
      }
      return [
        { key: 'ENVOI', label: t('keycap.open'), onTrigger: key('send') },
        { key: '?', label: t('keycap.keys'), onTrigger: h.onToggleInfo },
      ];

    case 'BULLETIN':
      if (m.bulletin.length === 0) {
        return [
          {
            key: 'SOMMAIRE',
            label: t('keycap.index'),
            onTrigger: key('index'),
          },
        ];
      }
      if (!m.capabilities.log) {
        return [
          { key: 'ENVOI', label: t('keycap.open'), onTrigger: key('send') },
          {
            key: 'SOMMAIRE',
            label: t('keycap.index'),
            onTrigger: key('index'),
          },
          { key: '?', label: t('keycap.keys'), onTrigger: h.onToggleInfo },
        ];
      }
      return [
        { key: 'ENVOI', label: t('keycap.open'), onTrigger: key('send') },
        { key: 'SUITE', label: t('keycap.next'), onTrigger: key('next') },
        { key: 'SOMMAIRE', label: t('keycap.index'), onTrigger: key('index') },
      ];

    case 'CASE': {
      const c = m.currentCase;
      const list: InteractiveChoice[] = [
        { key: 'SUITE', label: t('keycap.next'), onTrigger: key('next') },
        { key: 'RETOUR', label: t('keycap.back'), onTrigger: key('back') },
      ];
      if (c?.status === 'PENDING' && m.capabilities.correction) {
        list.push({
          key: 'CORR.',
          label: '',
          onTrigger: key('correction'),
        });
      }
      if (c?.status === 'PENDING' && m.capabilities.annulation) {
        list.push({
          key: 'ANNUL.',
          label: '',
          onTrigger: key('cancel'),
        });
      }
      list.push({
        key: 'SOMMAIRE',
        label: t('keycap.index'),
        onTrigger: key('index'),
      });
      return list;
    }

    case 'LOG':
      return m.capabilities.mailbox
        ? [
            { key: 'SUITE', label: t('keycap.next'), onTrigger: key('next') },
            { key: 'RETOUR', label: t('keycap.back'), onTrigger: key('back') },
            {
              key: 'SOMMAIRE',
              label: t('keycap.index'),
              onTrigger: key('index'),
            },
          ]
        : [
            {
              key: 'SOMMAIRE',
              label: t('keycap.index'),
              onTrigger: key('index'),
            },
            { key: 'RETOUR', label: t('keycap.back'), onTrigger: key('back') },
          ];

    case 'MAILBOX':
      return [
        { key: 'ENVOI', label: t('keycap.open'), onTrigger: key('send') },
        { key: 'SOMMAIRE', label: t('keycap.index'), onTrigger: key('index') },
        { key: '?', label: t('keycap.keys'), onTrigger: h.onToggleInfo },
      ];

    case 'INBOX_ITEM': {
      const item = m.inboxItems.find((x) => x.id === m.page.inboxItemId);
      const list: InteractiveChoice[] = [];
      if (item && item.pages.length > 1) {
        list.push({
          key: 'SUITE',
          label: t('keycap.next'),
          onTrigger: key('next'),
        });
      }
      list.push(
        { key: 'ANNUL.', label: t('keycap.delete'), onTrigger: key('cancel') },
        { key: 'RETOUR', label: t('keycap.back'), onTrigger: key('back') },
      );
      return list;
    }

    case 'KIOSQUE':
      return [
        { key: 'ENVOI', label: t('keycap.open'), onTrigger: key('send') },
        { key: 'ANNUL.', label: t('keycap.back'), onTrigger: key('cancel') },
      ];

    case 'GUIDE':
      return [
        { key: 'RETOUR', label: t('keycap.back'), onTrigger: key('back') },
        { key: 'SOMMAIRE', label: t('keycap.index'), onTrigger: key('index') },
      ];

    case 'RESOLUTION':
      return [
        { key: 'ENVOI', label: t('keycap.open'), onTrigger: key('send') },
        { key: 'SOMMAIRE', label: t('keycap.index'), onTrigger: key('index') },
      ];

    default:
      // All form pages (`SWEEPSTAKES`, `SERVICE_*`, `MESSAGE`, `CORRECTION`, `ANNULATION`, `INTERVENTION`)
      return [
        { key: 'ENVOI', label: t('keycap.open'), onTrigger: key('send') },
        { key: 'ANNUL.', label: t('keycap.back'), onTrigger: key('cancel') },
      ];
  }
}

function pageArchetype(m: ScreenModel): PageArchetype {
  switch (m.page.id) {
    case 'SOMMAIRE':
    case 'BULLETIN':
    case 'MAILBOX':
    case 'KIOSQUE':
      return 'menu';
    case 'CASE':
      return 'dossier';
    case 'INBOX_ITEM':
      return 'paged';
    case 'LOG':
    case 'GUIDE':
    case 'RESOLUTION':
      return 'notice';
    default:
      return 'form';
  }
}

/**
 * The interactive parts of each page, wrapped in RFC-001 `<PageFrame>`.
 */
export function overlay(
  m: ScreenModel,
  dialerCode: string,
  onDialerChange: (code: string) => void,
  h: Handlers,
) {
  const choices = pageChoices(m, h);
  const archetype = pageArchetype(m);
  const formKey = `${m.page.id}:${m.page.caseId ?? ''}:${m.mode.kind}`;
  const fields = formFieldsFor(m);

  let body = null;
  if (fields) {
    body = (
      <FormFrame
        formKey={formKey}
        fields={fields}
        onDraftChange={h.onDraftChange}
      />
    );
  } else {
    switch (m.page.id) {
      case 'SOMMAIRE': {
        const isHome = m.mode.kind === 'INBOX_CHECK';
        body = (
          <>
            <Title level={1} row={ROW.SOMMAIRE_TITLE} col={COL.TITLE}>
              {verbatim(
                t(isHome ? 'title.home' : 'title.service'),
                locale.value,
                TITLE_WIDTH,
              )}
            </Title>
            {isHome && (
              <>
                <Dialer
                  row={8}
                  touchUp={2}
                  touchDown={2}
                  value={dialerCode}
                  onChange={onDialerChange}
                />
                <ChoicePill
                  row={8}
                  col={COL.TEXT + 18}
                  width={7}
                  label="ENVOI"
                  onTrigger={() => h.onKey('send')}
                />
              </>
            )}
            <Menu
              aria-label={t('aria.menu.index')}
              items={sommaireItems(
                m.capabilities,
                m.mode,
                m.sweepstakesEntered,
              )}
              row={isHome ? 12 : ROW.SOMMAIRE_MENU}
              col={COL.MENU}
              onSelect={h.onSommaire}
            />
          </>
        );
        break;
      }

      case 'BULLETIN':
        if (m.bulletin.length > 0) {
          body = (
            <Menu
              aria-label={t('aria.menu.bulletin')}
              items={bulletinItems(m.bulletin)}
              row={ROW.BULLETIN_FIRST}
              col={COL.MENU}
              spacing={ROW.BULLETIN_SPACING}
              onSelect={h.onBulletin}
            />
          );
        }
        break;

      case 'CASE': {
        const items = caseItems(m.currentCase);
        if (items.length > 0) {
          body = (
            <Menu
              aria-label={t('aria.menu.case')}
              items={items}
              row={ROW.CASE_MENU}
              col={COL.MENU}
              onSelect={h.onCaseAction}
            />
          );
        }
        break;
      }

      case 'MAILBOX':
        if (m.mode.kind === 'INBOX_CHECK') {
          const entries = inboxMenuEntries(m.inboxItems, m.sweepstakesEntered);
          if (entries.length > 0) {
            body = (
              <Menu
                aria-label={t('aria.menu.mailbox')}
                items={entries.map((e) => e.label)}
                row={7}
                col={COL.MENU}
                onSelect={h.onMailbox}
              />
            );
          }
        } else {
          body = (
            <Menu
              aria-label={t('aria.menu.mailbox')}
              items={mailboxItems()}
              row={ROW.MAILBOX_MENU}
              col={COL.MENU}
              onSelect={h.onMailbox}
            />
          );
        }
        break;

      case 'INBOX_ITEM': {
        const item = m.inboxItems.find((x) => x.id === m.page.inboxItemId);
        const entries = inboxItemMenuEntries(item, m.page.index ?? 0);
        if (entries.length > 0) {
          body = (
            <Menu
              aria-label={t('aria.menu.inboxItem')}
              items={entries.map((e) => e.label)}
              row={18}
              col={COL.MENU}
              onSelect={h.onInboxItemAction}
            />
          );
        }
        break;
      }

      case 'KIOSQUE':
        body = (
          <>
            <Dialer
              row={ROW.CORRECTION_FIELD}
              value={dialerCode}
              onChange={onDialerChange}
              {...TOUCH.CORRECTION_FIELD}
            />
            <ChoicePill
              row={ROW.CORRECTION_FIELD}
              col={COL.TEXT + 18}
              width={7}
              label="ENVOI"
              onTrigger={() => h.onKey('send')}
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
        break;

      default:
        body = null;
    }
  }

  return (
    <PageFrame pageId={m.page.id} archetype={archetype} choices={choices}>
      {body}
    </PageFrame>
  );
}
