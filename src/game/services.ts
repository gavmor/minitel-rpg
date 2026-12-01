/**
 * Declarative registry of dialed Teletel services (`3611`, `3614`, `3615`).
 *
 * Single source of truth for dial codes, tariff prefixes, costs, world-action
 * semantics, and i18n message IDs. Adding a new dialed service means adding one
 * entry to {@link SERVICES} (plus its catalog strings), rather than editing
 * parallel switches across `store.ts`, `status.ts`, `kiosque.ts`, and `App.tsx`.
 */
import type { MessageId } from '../i18n/ids';
import {
  type ApparatusReach,
  INSTITUTIONS,
  type Institution,
} from './apparatus.js';
import type { PageId, WorldEffect } from './types.js';

export type ServiceId = 'PRECOG' | 'ANNU' | 'TAXI' | 'FLEURS' | 'STAGE';
export type WorldActionServiceId = 'TAXI' | 'FLEURS' | 'STAGE';
export type ServicePrefix = '3611' | '3614' | '3615';

export interface WorldActionSpec {
  targetKind: 'PLACE' | 'NAME' | 'PLACE_OR_NAME';
  /** Fixed effect, or `RELOCATE_OR_ALIBI` (place -> RELOCATE, name -> ALIBI). */
  effect: WorldEffect | 'RELOCATE_OR_ALIBI';
}

export interface ServiceSpec {
  id: ServiceId;
  prefix: ServicePrefix;
  /** Mnemonic Teletel code typed after the prefix (e.g. `FLEURS`, `PRECOG`). */
  code: string;
  /** Additional accepted dial inputs (e.g. `3611` alone for the directory). */
  aliases?: readonly string[];
  /** Target page reached when dialing this service. */
  pageId: PageId;
  /** Cost in minutes per action on this service (0 for bureau entry). */
  cost: number;
  /** True when the service may be reached even at 0 min line credit. */
  tollFree?: boolean;
  /** Fictional institution standing behind this host (RFC-005). */
  institution: Institution;
  /** Mediation reach of actions taken through this host (RFC-005). */
  reach: ApparatusReach;
  kind: 'BUREAU' | 'DIRECTORY' | 'WORLD_ACTION';
  worldAction?: WorldActionSpec;
  i18n: {
    channel: MessageId;
    menu: MessageId;
    header: MessageId;
    targetLabel?: MessageId;
    explain?: MessageId;
    done?: MessageId;
  };
}

/**
 * All known Teletel services, in Kiosque menu order.
 */
export const SERVICES: readonly ServiceSpec[] = [
  {
    id: 'ANNU',
    prefix: '3611',
    code: 'ANNU',
    aliases: ['3611'],
    pageId: 'SERVICE_ANNU',
    cost: 1,
    institution: INSTITUTIONS.DIRECTORY,
    reach: {
      home: 'SERVICE',
      via: INSTITUTIONS.DIRECTORY,
      reaches: 'INSTITUTION',
    },
    kind: 'DIRECTORY',
    i18n: {
      channel: 'status.channel.annu',
      menu: 'menu.item.kiosque.annu',
      header: 'header.title.serviceAnnu',
      done: 'status.done.annu',
    },
  },
  {
    id: 'TAXI',
    prefix: '3615',
    code: 'TAXI',
    pageId: 'SERVICE_TAXI',
    cost: 5,
    institution: INSTITUTIONS.TAXI_FIRM,
    reach: {
      home: 'SERVICE',
      via: INSTITUTIONS.TAXI_FIRM,
      reaches: 'WORLD',
    },
    kind: 'WORLD_ACTION',
    worldAction: {
      targetKind: 'PLACE_OR_NAME',
      effect: 'RELOCATE_OR_ALIBI',
    },
    i18n: {
      channel: 'status.channel.taxi',
      menu: 'menu.item.kiosque.taxi',
      header: 'header.title.serviceTaxi',
      targetLabel: 'form.label.service.placeOrName',
      explain: 'prose.service.taxi',
      done: 'status.done.taxi',
    },
  },
  {
    id: 'FLEURS',
    prefix: '3615',
    code: 'FLEURS',
    pageId: 'SERVICE_FLEURS',
    cost: 5,
    institution: INSTITUTIONS.FLORIST,
    reach: {
      home: 'SERVICE',
      via: INSTITUTIONS.FLORIST,
      reaches: 'WORLD',
    },
    kind: 'WORLD_ACTION',
    worldAction: {
      targetKind: 'PLACE',
      effect: 'WITNESS',
    },
    i18n: {
      channel: 'status.channel.fleurs',
      menu: 'menu.item.kiosque.fleurs',
      header: 'header.title.serviceFleurs',
      targetLabel: 'form.label.service.place',
      explain: 'prose.service.fleurs',
      done: 'status.done.fleurs',
    },
  },
  {
    id: 'STAGE',
    prefix: '3615',
    code: 'STAGE',
    pageId: 'SERVICE_STAGE',
    cost: 4,
    institution: INSTITUTIONS.TRAINING_CENTER,
    reach: {
      home: 'SERVICE',
      via: INSTITUTIONS.TRAINING_CENTER,
      reaches: 'WORLD',
    },
    kind: 'WORLD_ACTION',
    worldAction: {
      targetKind: 'NAME',
      effect: 'ALIBI',
    },
    i18n: {
      channel: 'status.channel.stage',
      menu: 'menu.item.kiosque.stage',
      header: 'header.title.serviceStage',
      targetLabel: 'form.label.service.name',
      explain: 'prose.service.stage',
      done: 'status.done.stage',
    },
  },
  {
    id: 'PRECOG',
    prefix: '3615',
    code: 'PRECOG',
    pageId: 'SOMMAIRE',
    cost: 0,
    institution: INSTITUTIONS.BUREAU,
    reach: {
      home: 'SERVICE',
      via: INSTITUTIONS.BUREAU,
      reaches: 'INSTITUTION',
    },
    kind: 'BUREAU',
    i18n: {
      channel: 'status.service',
      menu: 'menu.item.kiosque.precog',
      header: 'header.title.index',
    },
  },
];

export const SERVICE_BY_ID: Readonly<Record<ServiceId, ServiceSpec>> = {
  ANNU: SERVICES[0] as ServiceSpec,
  TAXI: SERVICES[1] as ServiceSpec,
  FLEURS: SERVICES[2] as ServiceSpec,
  STAGE: SERVICES[3] as ServiceSpec,
  PRECOG: SERVICES[4] as ServiceSpec,
};

/** Resolve a typed dial string (`3615 FLEURS`, `FLEURS`, `3611`, etc.) to its service spec. */
export function resolveDialCode(raw: string): ServiceSpec | undefined {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, ' ');
  if (!cleaned) return undefined;
  const short = cleaned.replace(/^361[145]\s*/, '');
  return SERVICES.find(
    (s) =>
      cleaned === `${s.prefix} ${s.code}` ||
      cleaned === s.code ||
      short === s.code ||
      (s.aliases?.includes(cleaned) ?? false),
  );
}

/** Look up a non-Bureau service by its dedicated `SERVICE_*` page ID. */
export function serviceByPageId(pageId: PageId): ServiceSpec | undefined {
  if (pageId === 'SOMMAIRE') return undefined;
  return SERVICES.find((s) => s.pageId === pageId);
}
