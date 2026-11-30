# Minitel RPG

A roleplaying game played entirely through French Videotex (Minitel/Teletel).
No world outside the terminal: every scene is a 40x25 screen, every verb a Minitel key.

Source texts: Philip K. Dick (Calibre library, `~/cubby/lib-of-al`). See `docs/pkd-interfaces.md`.

## Install

```sh
npm install        # also runs `lefthook install` via `prepare`
```

That second half matters. There is no CI on this repository, so the commit
hook is the only thing standing between a translated catalog and a row that
falls off the 40-column screen. If you cloned before the hook existed, or you
ever see commits going through without it, run `npx lefthook install` once.

Staging a locale catalog, `src/i18n/schema.ts`, `src/game/content.ts` or
`src/ui/format.ts` makes `git commit` run `npm run i18n:verify` (key parity
and ICU), `npm run check:types` (every id has a constraint in the manifest)
and `npm run check:i18n` (fold, width, line budget) — about 2.5 s. Every other
commit skips the hook in about 20 ms. `lefthook.yml` says why.

Note for non-Linux machines: `@formatjs/cli` and `lefthook` both ship native
binaries as optional per-platform packages, so install from your own machine
rather than copying someone else's `node_modules`.

## Status

Concept stage. Candidate premises live in `docs/premises/`.
