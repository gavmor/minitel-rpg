/**
 * 3615 PRECOG — framework-agnostic game core.
 *
 * Nothing here imports a UI library. State is held in @preact/signals-core
 * signals, which are the same signal objects @preact/signals exposes to Preact
 * components, so the UI layer can subscribe directly without the core knowing
 * that a UI exists.
 *
 * Typical use from the UI:
 *
 *   import { game } from './game';
 *   game.press('ENVOI');
 *   game.bulletin.value;   // reactive
 */

export * from './apparatus.js';
export * from './clock.js';
export * from './content.js';
export * from './navigation.js';
export * from './prediction.js';
export * from './resolution.js';
export * from './rng.js';
export * from './services.js';
export * from './store.js';
export * from './structure/index.js';
export * from './types.js';

import { createGame } from './store.js';

/** The singleton the UI binds to. Tests build their own with createGame(). */
export const game = createGame();
