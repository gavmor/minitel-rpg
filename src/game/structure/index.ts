/**
 * Narrative structure layer — `docs/design/narrative-structure.md`.
 *
 * Pure data and pure functions: no UI import, no i18n formatter, no signal.
 * Text is held as `TextRef`. The patterns of "Standard patterns in
 * choice-based games" become typed structures whose claims the conformance
 * checks can falsify.
 */
export * from './conformance.js';
export * from './graph.js';
export * from './registry.js';
export * from './types.js';
