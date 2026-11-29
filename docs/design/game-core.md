# Game core (src/game) — contract for the UI layer

Framework-agnostic. Nothing under `src/game` imports a UI library; state lives in
`@preact/signals-core` signals, which are the same signal objects
`@preact/signals` hands to Preact components, so UI code can subscribe directly.

```ts
import { game } from './game';          // singleton for the app
import { createGame } from './game';    // isolated instance for tests
```

## Signals

| Signal | Type | Meaning |
| --- | --- | --- |
| `units` | `number` | Minutes of connection left. Everything costs. |
| `issue` | `number` | Current issue of 3615 PRECOG (starts at 1). |
| `cases` | `PrecogCase[]` | All pages ever published. |
| `bulletin` | computed | Cases with `issue <= current` — what the bulletin prints. |
| `accessLog` | `AccessLogEntry[]` | Public log, oldest first. |
| `currentLog` | computed | Log entries of the current issue. |
| `mailbox` / `corrections` / `annulments` / `interventions` | arrays | Filed items. |
| `page` | `PageRef` | `{ id, caseId?, index? }` — the screen to render. |
| `currentCase` | computed | Case referenced by `page.caseId`, or null. |
| `selectedCaseId` | `string \| null` | Highlighted row on the bulletin. |
| `risk` | computed `number` | Chance the Bureau names the player next issue. |
| `repaints` | `number` | Bumped by REPETITION; redraw without state change. |
| `lastResolution` | `ResolutionReport \| null` | Feeds the resolution page. |

`game.caseView(caseId)` returns the SUITE-reachable screens of a case:
majority report pages, then one page per precog reading (dissenting ones are
marked `(MINORITAIRE)`), then an amendments page when the page has a version
trail. `PrecogCase.truth` is hidden GM state — **never render it**.

## Pages

`SOMMAIRE`, `BULLETIN`, `CASE`, `LOG`, `MAILBOX`, `MESSAGE`, `CORRECTION`,
`ANNULATION`, `INTERVENTION`, `RESOLUTION`, `GUIDE`.

`MESSAGE`, `CORRECTION`, `ANNULATION` and `INTERVENTION` are form pages: ENVOI
commits them, ANNULATION cancels them.

## Keys

`game.press(key)` runs the whole transition and returns a `NavOutcome`:

| Key | Behaviour |
| --- | --- |
| `ENVOI` | Bulletin: open the selected case (**charges a read and logs it**). Form: returns `{ kind: 'commit', page }` — the UI then calls the matching action with the typed values. Resolution: back to the bulletin. |
| `SUITE` | Next screen of a case (free); otherwise SOMMAIRE→BULLETIN→LOG→MAILBOX. |
| `RETOUR` | Previous screen of a case, else pop the page history. |
| `SOMMAIRE` | Index. |
| `GUIDE` | Help — **costs a unit**. |
| `REPETITION` | `{ kind: 'repeat' }`, bumps `repaints`. |
| `CORRECTION` | Correction form for the case in view. |
| `ANNULATION` | On a form: cancel. On a case: the annulation confirm page. |

`{ kind: 'none' }` means the key did nothing (a Minitel beep) — including when
an action was refused for lack of units.

## Actions

All return `ActionResult<T>`: `{ ok: true, cost, value }` or
`{ ok: false, reason, cost: 0 }` with reason `UNITS | NO_SUCH_CASE |
CASE_CLOSED | EMPTY | ALREADY_ANNULLED`. A refusal changes nothing.

| Action | Cost (minutes) | Public trace |
| --- | --- | --- |
| `readCase(id)` | 2 | `CONSULTE PAR <name>` |
| `sendMessage(to, body)` | 1 | `MESSAGE DEPOSE PAR <name>` |
| `fileCorrection(id, body)` | 6 | `CORRECTION DEPOSEE PAR <name>`, plus a version bump and an amendment line on the page itself |
| `annul(id)` | 1 | `ANNULATION PAR <name>` |
| `requestIntervention(id, name, code)` | 3 | `INTERVENTION DEMANDEE PAR <name>` |
| `openGuide()` | 1 | none |
| `resolveIssue()` | — | closes the issue |

An intervention is `valid` only when the typed name **and** place code match the
page; the UI does not get told which part was wrong.

## Prediction

`risk = 0.05 + 0.12·reads + 0.2·corrections + 0.15·interventions +
0.05·annulments + 0.02·messages`, capped at 0.95, counted from the player's own
entries in the **current issue's public log**. The Bureau can only see what the
player can see. On `resolveIssue()` the injected RNG rolls once; under the risk,
a new page is published next issue naming the player, truth `SELF_CAUSED`.

## Hidden truth and resolution

| Truth | Outcome |
| --- | --- |
| `TRUE` | OCCURRED unless a matching intervention was filed. A correction is read as obstruction and does not help. |
| `FALSE` | OCCURRED (the page becomes the fact) unless a published correction withdraws it. |
| `SELF_CAUSED` | OCCURRED if the page was read or made louder by a correction; PREVENTED if annulled or left alone. |

Every seeded case carries a readable evidence trail, so the truth is inferable
rather than arbitrary:

- `PC-4417` version 1, no amendments, three precogs agree → honest.
- `PC-4418` version 3, time and place amended, two precogs dissent → fabricated.
- `PC-4419` the readings quote the bulletin page itself → self-caused.

`resolveIssue()` returns `{ issue, changes, risk, roll, playerNamed, newCases }`;
`changes` carries `from`/`to`/`reason` per case for the resolution screen, and
`units` gains the next issue's allowance (unspent units carry over).

## Tests

`npm test` → 50 Vitest tests in `src/game/*.test.ts`, node environment, no DOM.
Determinism comes from injectable `rng` and `clock` (`createGame({ rng, clock })`).
