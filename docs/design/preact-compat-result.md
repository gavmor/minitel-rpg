# videotex-ui under preact/compat — result

**Verdict: the kit works under `preact/compat`. No fallback to the framework-free core
was needed.** All React components (`Screen`, `Menu`, `FunctionKeys`, `Title`,
`StatusRow`) render and stay interactive, with Preact rendering and `@preact/signals`
for state.

Prediction and risk assessment made *before* building: `docs/design/videotex-ui-survey.md`.

## Stack

| | |
| --- | --- |
| Build | Vite 8.4.0 + `@preact/preset-vite` 2.10.6 |
| Runtime | Preact 10.29.8, `@preact/signals` 2.11.4 |
| UI kit | `videotex-ui` 0.1.0 (plain npm dependency — nothing copied or rebuilt) |
| Font | `@fontsource/vt323` 5.3.0, imported in `src/main.tsx` |
| Types | TypeScript 5.9.3, `jsxImportSource: preact`, `react*` mapped to `preact/compat` via `paths` |
| Tests | Vitest 5.1.2 + jsdom + `@testing-library/preact` |

Aliases live in `vite.config.ts` (`resolve.alias`) and `tsconfig.json`
(`compilerOptions.paths`): `react`, `react-dom`, `react-dom/test-utils`,
`react/jsx-runtime`, `react/jsx-dev-runtime`.

## Two things that bit, and the fixes

### 1. npm auto-installs the kit's React peers

`videotex-ui` declares `peerDependencies: { react: ">=18", react-dom: ">=18" }`, so npm 7+
silently installs **real React 19.3.1** (`"peer": true` in `package-lock.json`). It is dead
weight — the aliases win in the app bundle — but see the next point for where it is not
harmless.

### 2. Vitest externalized the kit and bypassed the aliases

First test run failed with:

```
TypeError: Cannot read properties of null (reading 'useRef')
 ❯ process.env.NODE_ENV.exports.useRef node_modules/react/cjs/react.development.js:1306:33
 ❯ useRef node_modules/videotex-ui/src/react/Screen.tsx:113:19
 ❯ constructor node_modules/preact/src/diff/index.js:692:14
```

Preact was rendering, but inside the kit `react` had resolved to the auto-installed React
copy (null dispatcher). Cause: Vitest externalizes `node_modules` packages and lets Node
resolve them, which skips Vite's `resolve.alias`. Fix in `vite.config.ts`:

```ts
ssr: { noExternal: ['videotex-ui'] },
test: { server: { deps: { inline: ['videotex-ui'] } } },
```

This is a Vitest-only issue; `vite build` and `vite dev` were never affected.

## Why compat is safe here

The kit's React surface is small and fully covered by `preact/compat`. From
`grep -rn "from 'react'" src`:

- Hooks: `useState useEffect useMemo useRef useLayoutEffect useContext useReducer useCallback`
- Other values: `createContext`, `memo` (and `StrictMode` in the upstream demo only)
- Types only: `HTMLAttributes CSSProperties ReactNode ReactElement KeyboardEvent RefObject`

No `createPortal`, `forwardRef`, `useId`, `useSyncExternalStore`, `flushSync`,
`useImperativeHandle`, or `React.*` namespace access.

## Verification

### `npm test` — 3 passed

```
> vitest run

 RUN  v5.1.2 /home/user/code/minitel-rpg

 Test Files  1 passed (1)
      Tests  3 passed (3)
   Duration  872ms
```

Covering the framework-free core (`PageBuilder`, 25x40 grid, `pageToText`,
`revealSchedule` at 1200 baud), the React components rendering under compat, and state
crossing the boundary (Menu `onSelect` -> signal -> `StatusRow`; `FunctionKeys` `onKey`).

### `npm run build` — clean (`tsc --noEmit && vite build`)

```
> tsc --noEmit && vite build

vite v8.4.0 building client environment for production...
✓ 37 modules transformed.
dist/index.html                                          0.39 kB │ gzip:  0.26 kB
dist/assets/vt323-vietnamese-400-normal-D_5Q7Vcv.woff    4.71 kB
dist/assets/vt323-vietnamese-400-normal-D0VnvwZ9.woff2   7.93 kB
dist/assets/vt323-latin-ext-400-normal-DqOq58ri.woff     9.63 kB
dist/assets/vt323-latin-400-normal-Dqn9ZSPj.woff         9.75 kB
dist/assets/vt323-latin-ext-400-normal-iUdYUaX4.woff2   16.37 kB
dist/assets/vt323-latin-400-normal-wDgJuOC9.woff2       17.93 kB
dist/assets/index-Byyk7WZM.css                           8.88 kB │ gzip:  2.77 kB
dist/assets/index-D9FatqVX.js                           43.70 kB │ gzip: 17.02 kB

✓ built in 78ms
```

No React in the output: `grep -c "react-stack-bottom-frame\|__SECRET_INTERNALS"` on the
bundle returns 0, and 43.7 kB total is Preact-sized (React + react-dom alone are ~140 kB
minified).

### `npm run dev` — serving

```
> vite --port 5177 --strictPort

  VITE v8.4.0  ready in 329 ms
  ➜  Local:   http://localhost:5177/
```

`GET / -> HTTP 200`, `GET /src/main.tsx -> HTTP 200`.

### Real browser (Chrome against the dev server)

```json
{
 "hasScreen": true,
 "screenClass": "vtx-screen vtx-palette-color vtx-crt",
 "cellCount": 1142,
 "h1": "PRECRIME",
 "buttons": ["1 PRECOG CHAMBER", "2 BALL ROOM", "3 CONTAINMENT", "4 SCRUB THE FEED",
             "Index", "Cancel", "Back", "Repeat", "Guide", "Correction", "Next", "Send"],
 "font": "VT323, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
 "errors": null
}
```

The 40x25 grid, CRT effect, color palette, VT323 face, the numbered `Menu` and all eight
`FunctionKeys` are live. Clicking *Ball Room* then *Guide* drove the signal through to
`StatusRow`'s live region, which read `GUIDE` — hooks, context and signals all cross the
compat boundary in a real browser, with no console errors.

## Open items for the integration task

- `vite.config.ts` has **no `base`** set. GitHub Pages at `/minitel-rpg/` needs
  `base: '/minitel-rpg/'` (or `--base`); the deploy task owns that.
- `react`/`react-dom` 19.3.1 sit in `node_modules` as auto-installed peers of the kit.
  Harmless (aliased away everywhere), but worth an `overrides` entry if the dependency
  tree should be React-free on paper too.
