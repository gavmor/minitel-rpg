#!/usr/bin/env vite-node
/**
 * `pnpm run check:i18n` — do the catalogs still fit on the screen?
 *
 * A thin wrapper. Everything it knows lives in `src/i18n/check.ts`, which the
 * Vitest suite runs too, so `pnpm test` and this command cannot disagree.
 *
 * Run through `vite-node` rather than a bare runtime: `src/ui/format.ts`
 * reaches `videotex-ui` for `COLS` and `PageBuilder`, and that kit is a React
 * package aliased onto `preact/compat` in `vite.config.ts`. Going through
 * Vite's resolver means this script loads exactly the modules the app and the
 * suite do.
 */
import { checkCatalogs, report } from '../src/i18n/check';

const violations = checkCatalogs();

console.log(report(violations));
process.exitCode = violations.length === 0 ? 0 : 1;
