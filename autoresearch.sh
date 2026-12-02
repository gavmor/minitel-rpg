#!/usr/bin/env bash
# Benchmark: blank-subagent playthroughs of the built game, scored by an LLM
# evaluator on a fixed rubric. See harness/playtest/run.mjs.
#   PLAYTHROUGHS=2 MAX_ACTIONS=75 PLAYER_MODEL=openai-codex/gpt-6.1-terra
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || pnpm install --frozen-lockfile >&2
node harness/playtest/run.mjs
