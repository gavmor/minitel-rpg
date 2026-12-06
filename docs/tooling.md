# Lint and formatting

`pnpm run lint` runs Oxlint and, temporarily, Biome's recommended **lint**
rules. Biome remains deliberately installed: Oxlint's correctness defaults are
not a translation of Biome's recommended JavaScript and CSS rules. The existing
Biome import restrictions remain in place, and Oxlint independently enforces
them, including all game restrictions inside `src/game/structure`. This is not a
claim of rule parity; keep the compatibility check until its remaining rules
have been inventoried and replaced or explicitly retired.

`pnpm run format:check` checks with Oxfmt; `pnpm run format` writes with Oxfmt.
Its Biome-converted settings preserve the configured indentation and JS quote
style, but formatting is not byte-identical. Oxfmt checks additional supported
formats including Markdown, HTML and YAML. Its import and package sorting are
explicitly disabled: Biome's organize-imports assist is not currently replaced,
so import organization is a known gap. `format` no longer applies lint fixes;
review Oxlint's `--fix` separately when needed.

The pre-commit hook checks staged supported files with Oxlint, Oxfmt and Biome
lint; existing i18n, typecheck, build and test jobs remain. Full-tree formatting
was already failing under Biome before migration and was not rewritten as part
of this tooling change. Oxfmt may report a different set of files; run the
non-writing check before choosing a separate formatting-only change.
