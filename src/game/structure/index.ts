/**
 * Narrative structure layer — `docs/design/narrative-structure.md`.
 *
 * Pure data and pure functions: no UI import, no i18n formatter, no signal.
 * Text is held as `TextRef`. The patterns of "Standard patterns in
 * choice-based games" become typed structures whose claims the conformance
 * checks can falsify.
 *
 * One spec per operating mode — `layer0.ts`, `briefing.ts`, `live.ts` — all
 * registered in `registry.ts` and held to their claims by `conformance.ts`.
 * The conventions the specs are written in are set out at the top of
 * `layer0.ts`.
 */
export * from './briefing.js';
export * from './capabilities.js';
export * from './conformance.js';
export * from './diagram.js';
export * from './entry.js';
export * from './graph.js';
export * from './guards.js';
export * from './layer0.js';
export * from './live.js';
export * from './regions.js';
export * from './registry.js';
export * from './thresholds.js';
export * from './types.js';
