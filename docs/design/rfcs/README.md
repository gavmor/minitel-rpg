# Scale-ladder RFCs for the pattern-language DSL

Six candidate scale ladders, each argued by an independent author on its own terms. None is accepted. See also `../scale-ladders.html` (the first-draft report).

| RFC | Ladder | Rungs (largest first, unless noted) |
|---|---|---|
| 001 | Containment | Campaign, Structure, Region, Page, Choice (Content is a floor below the ladder) |
| 002 | Clock | Draw, Beat, Act, Issue, Regime, Campaign (smallest first) |
| 003 | Layer cake | Vocabulary, Declaration, Store, Render, Composition (dependency order; the Gate is a second root) |
| 004 | State lifetime | Gesture, Cursor, Issue, Shift, Standing (shortest-lived first; audience is a separate typed axis) |
| 005 | Apparatus | World, Institution, Service, Network, Terminal |
| 006 | Enforcement | Type, Catalog, Structure, Frame, Journey, Playthrough |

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
