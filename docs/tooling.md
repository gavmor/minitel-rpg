# Lint and formatting

`pnpm run lint` runs Oxlint and nothing else. Biome is gone — config, dev
dependency and the pre-commit compatibility job. The `src/game` and
`src/game/structure` import restrictions that used to live in `biome.json`
overrides are now `no-restricted-imports` overrides in `.oxlintrc.json`, so the
framework-agnostic and pure-data boundaries are still enforced.

What Biome covered and Oxlint does not, accepted deliberately: the rest of its
`recommended` JavaScript preset beyond Oxlint's `correctness` defaults, and its
CSS lint rules — nothing lints CSS now. This is a cutover, not a rule-by-rule
translation.

`pnpm run format:check` checks with Oxfmt; `pnpm run format` writes with Oxfmt.
Its Biome-converted settings preserve the configured indentation and JS quote
style, but formatting is not byte-identical. Oxfmt checks additional supported
formats including Markdown, HTML and YAML. Its import and package sorting are
explicitly disabled, so Biome's organize-imports assist has no replacement and
import organization is a known gap. `format` does not apply lint fixes; review
Oxlint's `--fix` separately when needed.

The pre-commit hook checks staged supported files with Oxlint and Oxfmt;
existing i18n, typecheck, build and test jobs remain. Full-tree formatting was
already failing under Biome before the migration and was not rewritten as part
of this tooling change. Oxfmt may report a different set of files; run the
non-writing check before choosing a separate formatting-only change.
