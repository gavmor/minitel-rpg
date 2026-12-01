# Scale-ladder RFCs for the pattern-language DSL

Six candidate scale ladders were drafted to compare architectural spines. Four remain active (`001`, `002`, `004`, `005`); two have been moved to `archive/` (`003`, `006`). See also `../scale-ladders.html` (the first-draft report).

## Active RFCs

| RFC | Ladder | Rungs (largest first, unless noted) | Adoption plan |
|---|---|---|---|
| [001](rfc-001-containment.md) | Containment | Campaign, Structure, Region, Page, Choice (Content is a floor below the ladder) | Adopt as higher-order Preact components (`<Campaign>`, `<Structure>`, `<Region>`, `<PageFrame>`, `<Choice>`) |
| [002](rfc-002-clock.md) | Clock | Draw, Beat, Act, Issue, Regime, Campaign (smallest first) | Adopt as higher-order Preact components (`<DrawClock>`, `<ActCommit>`, `<IssueLoop>`, `<Regime>`) |
| [004](rfc-004-state.md) | State lifetime | Gesture, Cursor, Issue, Shift, Standing (shortest-lived first; audience is a separate typed axis) | Active / exploratory — classify state lifetimes & visibility (`terminal`, `subscriber`, `published`, `sealed`) once stack ownership is settled |
| [005](rfc-005-apparatus.md) | Apparatus | World, Institution, Service, Network, Terminal | Represent explicitly in the service/institution model (`Institution`, `keepsAccessLog`, channel/host boundaries) |

## Archived RFCs (`archive/`)

| RFC | Ladder | Status & reason |
|---|---|---|
| [003](archive/rfc-003-layers.md) | Layer cake | Archived — redundant with existing framework separation; replace with a few Biome `noRestrictedImports` rules |
| [006](archive/rfc-006-enforcement.md) | Enforcement | Archived — rejected; crams oblique tooling/test concerns into game-scale vocabulary |

## Citation status

Every quote was checked against the Calibre full-text index (library `lib-of-al`) by matching the normalised quote, ignoring case and punctuation, against full-text-search snippets of the cited book.

- Exact match of the whole quote: most citations.
- Eight longer quotes matched only on their first and last ten words, because a snippet is shorter than the quote: RFC-002 A1, A4, G3; RFC-005 A1, D3; RFC-006 A1, D1, G2.
- Five quotes first reported as not found were rechecked by hand and found: RFC-001 D4, RFC-003 G2, RFC-004 G1, RFC-006 D2, D3, G3. The checker had hit a Calibre library lock or split "2.1" into two tokens.

Checked means the words occur in the cited book. It does not mean the rationale sentence beside each quote is a fair reading of it; that is for the reader to judge.

## Known gaps shared by all six

- The DSL sketches were not type-checked.
- Several authors read only parts of `briefing.ts`, `navigation.ts`, `services.ts`, `pages.ts` and `store.ts`; each RFC's section 12 says which.
- Game-design citations come mostly from two books (Adams, Bogost). No other Alexander book is cited. Calibre lock contention blocked broader searches.
