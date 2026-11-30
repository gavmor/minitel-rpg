# Minitel RPG

A roleplaying game played entirely through French Videotex (Minitel/Teletel).
No world outside the terminal: every scene is a 40x25 screen, every verb a Minitel key.

Source texts: Philip K. Dick (Calibre library, `~/cubby/lib-of-al`). See `docs/pkd-interfaces.md`.

## Install

```sh
pnpm install       # also runs `lefthook install` via `prepare`
```

That second half matters. There is no CI on this repository, so the commit
hook is the only thing standing between a translated catalog and a row that
falls off the 40-column screen. If you cloned before the hook existed, or you
ever see commits going through without it, run `pnpm exec lefthook install` once.

Staging a locale catalog, `src/i18n/schema.ts`, `src/game/content.ts` or
`src/ui/format.ts` makes `git commit` run `pnpm run i18n:verify` (key parity
and ICU), `pnpm run check:types` (every id has a constraint in the manifest)
and `pnpm run check:i18n` (fold, width, line budget) — about 2.5 s. Every other
commit skips the hook in about 20 ms. `lefthook.yml` says why.

Note for non-Linux machines: `@formatjs/cli` and `lefthook` both ship native
binaries as optional per-platform packages, so install from your own machine
rather than copying someone else's `node_modules`.

## Languages

French (`src/i18n/fr.json`) is the base catalog. Precedence at boot is
`?lang=` > localStorage (the switcher) > `navigator.language` > `fr`.

The English catalog (`src/i18n/en.json`) is an UNREVIEWED FIRST DRAFT. It keeps
the Bureau's terse voice but has not been tightened by a human. Read it on the
rendered 40x25 screens (`pnpm run dev`) before any deploy.

## Status

Concept stage. Candidate premises live in `docs/premises/`.
