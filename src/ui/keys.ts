/** The Minitel function keys, as the game core names them. */
import type { FunctionKeyName } from 'videotex-ui';
import type { MinitelKey } from '../game';

/**
 * videotex-ui names the keys in English (its `FunctionKeyName`); the game core
 * names them as they are printed on a Minitel 1B keyboard. One table, used by
 * both the on-screen buttons and the physical-keyboard shortcuts, since the kit
 * routes both through `onKey`.
 */
export const MINITEL_KEY: Readonly<Record<FunctionKeyName, MinitelKey>> = {
  index: 'SOMMAIRE',
  guide: 'GUIDE',
  cancel: 'ANNULATION',
  correction: 'CORRECTION',
  back: 'RETOUR',
  next: 'SUITE',
  repeat: 'REPETITION',
  send: 'ENVOI',
};
