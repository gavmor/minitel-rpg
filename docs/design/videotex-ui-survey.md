# videotex-ui source survey

Done **before** any code was written for this repo, to make sure we build on the kit
instead of re-inventing it.

- Upstream: <https://github.com/Gleaming0427/videotex-ui>
- Commit surveyed: `0899d3b649dd4452165cc4905a6fdc0d3f315daf` (main, 2026-11-28)
- npm: `videotex-ui@0.1.0` (published 2026-11-27), MIT, `type: module`,
  peer deps `react >=18`, `react-dom >=18`, styles exported separately at
  `videotex-ui/styles.css`.

## What was searched

Shallow clone of the upstream repo into a scratch dir, then:

| What | How |
| --- | --- |
| Full file inventory | `find src -type f`, `ls demo`, `ls docs`, GitHub trees API (recursive) |
| Public API surface | `cat src/index.ts src/core/index.ts src/bundle.ts` |
| Every exported symbol | `grep -rn "^export " src --include=*.ts --include=*.tsx` |
| React-compat risk surface | `grep -rn "from 'react'" src demo`, `grep -rhno "import {...} from 'react'"` |
| Hard-to-polyfill React APIs | `grep -rn "createPortal\|forwardRef\|useId\|useSyncExternalStore\|flushSync\|useLayoutEffect\|useImperativeHandle\|React\."` |
| Component props | read `src/react/{Screen,Menu,FunctionKeys,Title,StatusRow,InputField,Frame}.tsx` |
| Baud reveal | read `src/core/reveal.ts` |
| Builder API | `grep -n "^  [a-zA-Z]*(" src/core/builder.ts` |
| Packaging | `npm view videotex-ui ...`, `cat package.json` |

## What already exists upstream (do not rebuild)

### React layer — `src/react/`

| File | Export | Notes |
| --- | --- | --- |
| `Screen.tsx` | `Screen` | The 40x25 surface. Props: `page`, `palette` (`color`/`monochrome`), `crt`, `baud` (number or `false`), `revealKey`, `scale` (`auto` or dots), `blink`, `onRevealEnd`. Children positioned on the grid by `row`/`col`, hidden during the progressive draw. |
| `FunctionKeys.tsx` | `FunctionKeys` | All 8 Minitel keys as real buttons: `onIndex onGuide onCancel onCorrection onBack onNext onRepeat onSend`, plus `onKey` fired first. `layout: 'faithful' \| 'compact'`, `labels: 'en' \| 'fr' \| custom`, `shortcuts` (window-level, off by default; skips text fields, key repeats, modifier combos). |
| `Menu.tsx` | `Menu` | Numbered choices. `items`, `onSelect(index)`, `start`, `fg`, `numberFg`, `row`, `col`, `spacing`. Arrow keys, digit jump, Enter/click, roving tabindex. |
| `InputField.tsx` | `InputField` | `label`, `size`, controlled `value`/`onChange(value)`, `onSubmit` on Enter, `type: 'text' \| 'digits'`, `fg`/`bg`, `placeholderChar` (default `.`), `autoFocus` (waits for the reveal to end), `row`/`col`. Marked `data-vtx-field` so FunctionKeys shortcuts behave inside it. |
| `Title.tsx` | `Title` | Double-size heading. `level 1-6`, `size`, `fg` (default yellow), `bg`, `blink`, `row`/`col`. |
| `StatusRow.tsx` | `StatusRow` | Minitel service row (row 0). `left`, `message` (centered, announced as a live region), `right`, `fg`, `messageFg`. |
| `Frame.tsx` | `Frame` | Mosaic border + optional `title`, `fg`, `fill`, `row`/`col`/`height`/`width`. |
| `Mosaic.tsx` | `Mosaic` | Mosaic graphics component. |
| `cells.tsx` | `CellGrid`, `gridArea`, `useScreen` | Internal grid plumbing; `useScreen()` is how a child knows it is on a Screen. |
| `mosaicDom.ts` | `convertImage`, `imagePixels`, `loadImage`, `mosaicToPng` | Image -> mosaic in the browser. |
| `mosaicStyle.ts` | `mosaicStyle` | |

### Framework-free core — `src/core/` (re-exported from the package root)

| File | What |
| --- | --- |
| `builder.ts` | `PageBuilder` with `moveTo attr reset print mosaic mosaicBlock mosaicImage fill build`, plus `Attributes`/`DEFAULT_ATTRIBUTES`. This is the page-composition API. |
| `page.ts` | `Page`, `createPage`, `cellAt`, `cropPage`, `pageToText`, `pageToPlainText`. |
| `grid.ts` | `COLS=40`, `ROWS=25`, `SERVICE_ROW=0`, `FIRST_PAGE_ROW=1`, `LAST_ROW`, `CELL_WIDTH=8`, `CELL_HEIGHT=10`, `isInside`, `assertInside`. |
| `keys.ts` | `FUNCTION_KEYS` (index, cancel, back, repeat, guide, correction, next, send), `FUNCTION_KEY_LABELS` (en/fr), `FUNCTION_KEY_CODES`, `SEP=0x13`, `DEFAULT_SHORTCUTS`, `resolveShortcuts`, `keyFromEvent`. |
| `reveal.ts` | **The progressive baud reveal**: `revealSchedule(page, baud = MINITEL_BAUD /* 1200 */)` -> `{ delays[], duration }`; `BITS_PER_CHARACTER = 10` (start + 7 data + even parity + stop, STUM 1B). Empty cells cost nothing; a full page at 1200 baud is ~8.3 s. |
| `regions.ts` | `titleRegion`, `statusRegion`, `fieldRegion`, `menuItemRegion`, `frameRegion` — the same primitives as the React components, as plain page regions. |
| `mosaic.ts` | Sixel masks (`SIXEL_EMPTY/FULL/LEFT/RIGHT`), `maskToG1Code`, `g1CodeToMask`, `maskToUnicode`, `maskFromRows`, `bitmapToMasks`. |
| `palette.ts` | 8 colors, `toColor`, `COLOR_RGB`, `GREY_LEVELS`, `LUMINANCE_ORDER`, `paletteOf('color'\|'monochrome')`. |
| `cell.ts`, `image.ts` | Cell model; image -> mosaic conversion (`mosaicSize`, `RgbaImage`, `MosaicImage`, ...). |

### Demo and docs

`demo/App.tsx`, `demo/pages.ts` (page composition with `PageBuilder`), `demo/NotFound.tsx`
(404 page: `PageBuilder` background + `Title` + `FunctionKeys`), `demo/TwoModes.tsx`
(same components rendered as web page or Videotex screen), `demo/sound.ts` (V.23 modem and
key beeps via Web Audio, off by default), `docs/SPECS.md`, `docs/LEGAL.md`.

## Conclusion for this repo

Everything on the "primitives" list already exists upstream. Nothing is copied or rebuilt
here: `videotex-ui` is a plain npm dependency and this repo only composes it.

What this repo still has to supply is game logic, not UI chrome: scene/page definitions
built with `PageBuilder`, the state machine behind the function keys, and the Minority
Report core loop in `docs/design/minority-report-loop.md`.

## preact/compat risk assessment (done before choosing the stack)

The React surface the kit actually touches is small and entirely covered by
`preact/compat`:

- Hooks: `useState`, `useEffect`, `useMemo`, `useRef`, `useLayoutEffect`, `useContext`,
  `useReducer`, `useCallback`.
- Other: `createContext`, `memo`, `StrictMode` (demo only).
- Types only: `HTMLAttributes`, `CSSProperties`, `ReactNode`, `ReactElement`,
  `KeyboardEvent`, `DragEvent`, `RefObject`.
- **No** `createPortal`, `forwardRef`, `useId`, `useSyncExternalStore`, `flushSync`,
  `useImperativeHandle`, or any `React.*` namespace access.

`Screen.tsx` picks `useEffect` over `useLayoutEffect` when `window` is undefined, which is
the only environment-sensitive branch. Prediction before building: the kit works under
compat with a plain alias and no fallback to the framework-free core. See
`docs/design/preact-compat-result.md` for what actually happened.
