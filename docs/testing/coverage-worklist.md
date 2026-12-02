# Gherkin coverage worklist — baseline and uncovered-path classification

Task `t_926f4a58` (qa). Companion to `t_7605085b` (dev), which built the
harness this worklist is measured with.

> **Measured, not estimated.** Every number below comes from one clean run of
> `pnpm run e2e:coverage` on `main` at commit `64d3eed` (working tree clean),
> 607 scenarios across both Playwright projects and both catalogs, exit 0.
> The classification is derived from that run's `coverage/coverage-final.json`,
> item by item; the rulebook that assigns each item its bucket is reproduced
> in §3, so any row here can be re-derived rather than taken on trust.

---

## 1. Baseline numbers

> **Pending re-measurement — these are the `64d3eed` run, not the current
> reading.** The Gherkin suite has grown since (`42da614`, `071c9b5`,
> `430a712` added feature files), and decision 0001 takes two more files out
> of the denominator by glob. Both the percentages and the exclusion counts
> below are therefore stale. The authoritative post-exclusion baseline at
> HEAD is published by `t_886f695a`; until it lands, re-run
> `pnpm run e2e:coverage` and read the register it prints rather than
> interpolating from this table. The classification in §§3–7 is unaffected —
> it is per-item, not per-percentage.

| Metric | Baseline at `64d3eed` |
| --- | --- |
| Statements | **58.78 %** |
| Branches | **41.87 %** |
| Functions | **63.61 %** |
| Lines | **60.19 %** |
| Files reported | 53 |
| Files with a gap | 43 |
| Uncovered statement lines | 1 043 |
| Uncovered functions | 199 |
| Uncovered branch arms | 1 052 |
| Exclusion count (globs) | 8 patterns in `vite.config.ts` |
| Exclusion count (files under `src/`) | **33** — 30 `*.test.*`, plus `fixtures.ts`, `capabilities.snapshot.ts`, `onboarding/harness.tsx` |
| Wall time | 89 s vs 69 s for plain `pnpm run e2e` (8 workers) |

For comparison, the same command one commit earlier (`805db71`, before
`src/onboarding/**` landed) printed **79.40 / 65.93 / 74.89 / 82.58**. The
drop is almost entirely the three onboarding tracks: 2 250 lines of Preact
that read 1.84 % statements because no Gherkin scenario boots them. Score
against `64d3eed`; say so when quoting a number.

## 2. Denominator — what the percentage is over

| Set | Count |
| --- | --- |
| `.ts` / `.tsx` under `src/` | 91 |
| — excluded by glob (`*.test.*`, `fixtures.ts`, `*.snapshot.ts`, `harness.tsx`) | 33 |
| — instrumented and shipped, therefore reported | **53** |
| — instrumented but never reported | 5 |

The five instrumented-but-unreported files reconcile the earlier 51-file
bundle closure measured at `805db71`:

| File | Why it has no row |
| --- | --- |
| `src/i18n/check.ts` | Row-budget checker driven by `pnpm run check:i18n`; never imported by the app. |
| `src/i18n/schema.ts` | Catalog manifest for `check.ts` and the i18n specs; not in the bundle. |
| `src/game/structure/index.ts` | Re-export barrel: no runtime statement for Istanbul to count. |
| `src/ui/terminal/index.ts` | Re-export barrel, same reason. |
| `src/game/types.ts` | Types only. |

51 reachable (at `805db71`) − 3 with no countable statement + 5 new
`src/onboarding/**` modules = 53. The exclusion globs are declared once, at
the top of `vite.config.ts`, and `nyc` runs with no config of its own.

## 3. Buckets, and the rules that assign them

1. **Dead code** — no caller, no path. Delete it or stop shipping it; do not
   write a scenario.
2. **Defensive branch for an impossible state** — a guard against a state the
   app cannot construct. Leave it, justify it, do not chase the branch.
3. **Reachable behaviour needing a scenario** — a player can get here and no
   Gherkin scenario does. This is the work; grouped by game area in §6.
4. **Genuinely user-unreachable** — environment guards, debug URL seeds, and
   input events the harness cannot produce.

Three standing rules decide the cases that would otherwise be argued twice:

- **Unexercised default parameter** (`default-arg arm 1/1`) → bucket 2. Every
  in-app call site passes the argument; the default exists for the unit tests
  and for the public API shape, so no scenario can take the arm.
- **Debug URL seed** (`?case=`, `?entry=`, a non-numeric seed param,
  `?tutorial=`) → bucket 4. The address bar is an input the suite *can*
  drive, so these are cheap to turn green with negative-seed scenarios — but
  no **user** path reaches them, and a scenario asserting a boot crash is not
  user behaviour. Flip them to bucket 3 on an explicit decision, not silently.

  > **Flipped, `t_612b247c`.** `?case=`, `?entry=` and the non-numeric seed
  > arms are now bucket 3 and are covered by `e2e/features/deep-link.feature`.
  > The decision that moved them: the refusal **is** user behaviour, because
  > the link is the reader's whole experience of a seeded session, and a
  > contract that says "a bad link refuses to boot" is worth asserting exactly
  > as much as one that says a good link lands. `?tutorial=` was not flipped —
  > it is a dead alias, and is `t_cf0ed85d`'s.

- **Consequential arms.** When a function is never called, the guards inside
  it are uncovered too. The function gets the bucket that describes *why it
  is not called*; a guard that would stay uncovered even after the scenario
  lands keeps its own bucket 2. That is why some files appear in both.

## 4. Totals — every uncovered item has exactly one bucket

| Bucket | Statement lines | Functions | Branch arms | Total |
| --- | --- | --- | --- | --- |
| 1 — dead code | 233 | 105 | 165 | **503** |
| 2 — defensive / impossible state | 27 | 3 | 115 | **145** |
| 3 — reachable, needs a scenario | 770 | 88 | 746 | **1604** |
| 4 — user-unreachable | 13 | 3 | 26 | **42** |
| **All** | **1043** | **199** | **1052** | **2294** |

1 043 + 199 + 1 052 = 2 294, which is the full output of the run; nothing is
unclassified and nothing is counted twice.

> **Reclassified since.** Decision 0001 moves 328 of the bucket-1 items — all
> 256 of `conformance.ts` and all 72 of `graph.ts` — out of "dead code" and
> into test-only material under `src/`, excluded from the denominator by
> glob; see §5(b) and their entries in §7. This table is the classification
> as measured at `64d3eed` and has not been re-cut since.

> **The structure-layer residue, counted.** Decision 0001 estimated 129
> structure-layer items surviving its globs. Counted at `662961a` rather than
> projected, it is **146** in `src/game/structure/` — the extra 17 are
> `entry.ts` (13, not guards: `entryPage()`'s throw arms, `t_612b247c`'s lane),
> `capabilities.ts` (1) and small drift elsewhere — plus **8** in `store.ts`,
> not the 7 this table records. `0002-structure-layer-residue.md` proposes how
> to retire the 140 of those that are this residue, with measured before/after
> for each instrument.
>
> **Landed (`t_d687b4e8`), and all 140 are retired.** Decision 0002 was
> accepted with amendments and is on `main` as three commits — the extraction
> and dedupe into `src/game/structure/guards.ts` with a conformance test on
> its membership rule, the one glob that excludes it, and six whole-function
> `istanbul ignore` hints in `regions.ts`, `registry.ts` and `store.ts`. One
> full green run (697 scenarios, 0 failed; 366/366 Vitest) measured the
> result:
>
> | | % stmts | % branch | % funcs | % lines | denominator | uncovered |
> | --- | ---: | ---: | ---: | ---: | ---: | ---: |
> | before (`af3aeec`) | 66.62 | 49.02 | 73.11 | 67.17 | 4 816 | 1 873 |
> | **after** | **67.53** | **50.76** | **79.37** | **67.86** | **4 657** | **1 733** |
>
> Functions is the axis that moves, +6.26 pp, which is the right shape for a
> change whose subject is predicates nothing calls. Every file in the lane
> reads 100 % on all four axes; the 6 items left in `src/game/structure/` are
> `entry.ts` (5) and `capabilities.ts` (1) and belong to other cards.
>
> **These are not decision 0002's published numbers, and the difference is
> the baseline, not the instrument.** The record measured from `662961a`
> (66.27 / 48.25 / 72.35 / 66.91, denominator 4 823) and predicted
> 67.17 / 49.96 / 78.52 / 67.59 over 4 664. `main` has since gained
> `ce91ae1` (the deep-link scenarios) and `c6c851f` (the `start.accessLog`
> hint), which moved the baseline on their own. The instrument's own effect
> is identical to the record's to the item: **−159 denominator, −140
> uncovered, 140 of 140 retired**, in both measurements. Quote the `af3aeec`
> row above as the before, not 0001's.


## 5. Three root causes explain most of the gap

**(a) The onboarding tracks have no Gherkin at all — 1 462 items, 91 % of
bucket 3.** `src/onboarding/rfc-00{7,8,9}.tsx` are reachable at
`?onboarding=007|008|009` and are covered by Vitest RFC specs only. Until a
feature file boots one, every other percentage in this report is dominated by
their absence. This is one decision, not 1 462: either they are in scope for
the Gherkin suite (write the scenarios) or they are not (exclude them from the
denominator and say why). Do not spread it across the scenario tasks.

> ### Decision on §5(a) — recommended OUT, pending sign-off (`t_5d51245c`)
>
> **Recommendation: take `src/onboarding/**` out of the Gherkin denominator as
> unadopted design-bake-off code. Not yet executed — it needs Gavin's
> sign-off, because it is not permitted under `t_3c045b64`'s own rule 4.**
>
> *Shipped or prototype.* Prototype, on the repo's own wording.
> `docs/design/rfcs/README.md` files 007/008/009 under "**Candidate**
> Elementary Terminal Onboarding RFCs" as "three **competing** approaches",
> and each RFC header reads `Status: Draft (Candidate)`. The same README
> moves rejected RFCs to `archive/` (003, 006), so the bake-off resolves by
> keeping at most one. All three teach the identical verb set (`ENVOI`,
> `SUITE`/`RETOUR`/`SOMMAIRE`, `<Zone>` + `CORRECTION`/`ANNULATION`,
> `<Dialer>`, `0 mn` vs metered), so they are mutually exclusive by
> construction. The shipped onboarding is a different thing and is already
> walked by the suite: `docs/design/tutorial.md`'s three-layer `ServiceMode`
> ladder (`INBOX_CHECK` → `BRIEFING` → `LIVE`). That spec does not mention
> the tracks; they are candidate replacements for its Layer 0. There is no
> in-product entry point either — no menu item, no link, no default route, no
> i18n catalog entry — and `tutorial.md`'s list of supported URL overrides
> (`?mode=`, `?tutorial=`) does not include `?onboarding=`. It is reachable
> only by typing it.
>
> *Cost against value over the Vitest specs.* 1 447 of the 1 462 items are in
> the five `src/onboarding/**` files: three feature files, together about the
> size of every other scenario card combined, against 2 228 instrumented
> lines of which at most a third survives adoption. The behaviour is already
> asserted by 18 `vitest-bdd` specs that mount the real `<App/>` in jsdom and
> drive real key events, mirroring each RFC's own Gherkin. Playwright would
> add real-browser rendering, the phone project and the 40×25 fit — real, but
> second-order, and on draft code. The tracks also carry their own inline
> bilingual strings instead of using the i18n catalog, so scenarios against
> them would have to assert draft prose rather than catalog ids.
>
> *The honest case against, and why this needs sign-off.* The tracks are in
> the bundle, so by `vite.config.ts`'s stated principle — the denominator is
> "the code that ships", by construction — they belong in it, and this would
> be the first exclusion of code that actually ships. More directly,
> `t_3c045b64` rule 4 permits exclusions only for "genuinely user-unreachable
> code … as few as possible". `src/onboarding/**` is user-reachable, so the
> exclusion is not permitted as the rule stands. Ratifying OUT means amending
> rule 4 to admit a second class: unadopted design-bake-off prototypes with
> no in-product entry point. That is a product call, not a QA one.
>
> *Effect on the `t_3c045b64` 100 % target.* OUT → denominator 53 → 48 files
> and the target is measured against 79.24 / 65.60 / 74.62 (from §5's table).
> IN → three new per-track cards, and 100 % is unreachable until all three
> tracks are walked.
>
> *Residual under OUT, and it is not zero.* Excluding `src/onboarding/**`
> retires 1 447 of the 1 462 items. The other 15 stay in the denominator and
> stay unowned: `src/App.tsx` 414, 421–422, 424–425, 451, 459–462 (the
> `?onboarding=` mount, info overlay and handoff branch — 13 items) and
> `src/ui/Field.tsx` 71–72 (the digits-only zone, 2 items, rendered only by a
> track today). One short scenario that boots `?onboarding=007`, opens `?`
> and hands back covers the App branch; the `Field` arms then need either
> that same scenario or a bucket-1/4 reclassification.
>
> *Revisit trigger, if OUT is ratified.* When any RFC leaves
> `Draft (Candidate)`, the adopted track comes out of the exclusion and gets
> Gherkin; the losers go to `archive/` and their files leave `src/`. The
> reading in `e2e/README.md` that calls this gap "the work, not an artefact
> of the measurement" would also need updating.

**(b) The structure layer's checkers are Vitest-checked, not Gherkin-checked
— 328 items, excluded from the denominator; 129 more remain.** A `Guard`'s
`test()` is evaluated only by `edgesFrom()`; the only non-test caller of that
is `store.ts`'s `reachableEdges` computed; and no component subscribes to
`reachableEdges`, so the computed never runs. `graph.ts` therefore reads 0 %
of statements, branches and functions — the only file in the report that does
— and `conformance.ts` reads 3 %, which is its top-level constants at import
and nothing else. **No scenario can fix this**, and neither file is the
Gherkin suite's business: `conformance.test.ts` and `structure.test.ts`
already exercise both. They are excluded by name in `coverage.exclusions.ts`
as test-only material under `src/`, the same class as `fixtures.ts` and
`capabilities.snapshot.ts`.

> ### Decision on §5(b) — ratified (`t_95b4ce79`, decision 0001)
>
> Three corrections to the earlier wording of this section. **First, the
> structure layer as a whole is not idle**: `capabilitiesOf()` is live and
> load-bearing, deciding whether GUIDE is free, whether risk accrues and
> whether the journal, correction and annulation verbs are offered at all, and
> it derives from node and edge *presence* and the declared `pattern`, never
> from a guard. **Second,
> `conformance.ts` does not ship** — Rollup tree-shakes it out of the
> production bundle, and it appears in the instrumented build only because
> Istanbul's counters make the module side-effectful. `graph.ts` *does* ship,
> via `store.ts`'s import for the unsubscribed computed rather than via the
> `structure/index.ts` barrel, so this is an exclusion of shipped code
> justified by unreachability, not by absence from the bundle. **Third, these
> two files were mis-bucketed**: they are test-only material, not bucket-1 dead
> code, which is why excluding them does not need `t_3c045b64`'s rule 4 to be
> amended.
>
> What remains after the exclusion is 129 structure-layer items — the guard
> predicates in `layer0.ts`, `briefing.ts` and `live.ts`, the unread exports of
> `regions.ts` and `registry.ts`, the `structureState` / `reachableEdges`
> computeds and `types.ts`'s `ALWAYS.test()` — all inside files whose other
> half is live, so no glob can take them. See decision 0001; they are owned by
> a separate card. **Revisit trigger:** if a shipped consumer of
> `reachableEdges` is ever wired, the guards become scenario-reachable and both
> globs come out again.
>
> ### Decision on the residue — ratified (`t_00eaba0a`, decision 0002), landed (`t_d687b4e8`)
>
> The 129 were 140 when counted rather than projected, and they are retired.
> The guards are no longer scattered through files whose other half is live:
> `src/game/structure/guards.ts` holds every `Guard` and guard factory, and
> one glob takes that file. Naming the predicates once also deleted seven
> duplicate closures outright — that part is not an exclusion at all, and it
> is the half of the change that would be worth keeping if the glob were
> refused. Three placements no glob can reach by path — `spokeRegions` /
> `moduleRegions`, `structureById` / `structuresByPattern`, and the two
> `store.ts` computeds — carry six whole-function `istanbul ignore` hints
> instead. `store.test.ts`'s four `reachableEdges` tests still run: a hint
> changes what is counted, never what executes.
>
> The membership rule that makes the glob safe — guards and only guards, with
> nodes, edges and `effect.cost` staying in the spec files where
> `capabilitiesOf()` reads them — is enforced by `structure.test.ts`'s
> "guards.ts membership rule", not just stated in the file's header. An
> export that is not a `Guard`, a listed factory returning one, or one of the
> three named `StageCount` accessors fails the suite by name.
>
> **Revisit trigger (decision 0002, amendment 1 — the same one above, and it
> governs this work more directly).** If a shipped consumer of
> `reachableEdges` is ever wired — F5 adopting decision 0001's option 1 — the
> guard predicates become scenario-reachable and **every instrument of
> decision 0002 is void**: the `src/game/structure/guards.ts` glob comes out
> of `coverage.exclusions.ts`, and **all six** `istanbul ignore` hints come
> out of `regions.ts`, `registry.ts` and `store.ts`. The guards are precisely
> what such a consumer would begin evaluating, so the trigger binds the glob
> and the six hints at least as strongly as it binds decision 0001's two
> globs. The glob is a commit of its own — "Take the guard predicates out of
> the Gherkin denominator" — so that firing the trigger is a one-line
> `git revert` that leaves the extraction, the dedupe and the conformance
> test standing.


**(c) The harness always boots with `?baud=off` — 19 items.**
`e2e/pages/Terminal.ts` sets `baud=off` on every navigation (deliberately: a
scenario that waits out a 1200-baud reveal is a slow scenario). The
consequence is that the reveal machinery — `display.ts`'s parse-and-clamp,
`KeycapBar`'s two `revealing` guards, `Terminal`'s baud inheritance — is
never executed. One scenario that boots at a real baud would take all of it.

> **Done (`t_a3bf1a00`) — 16 of the 19, and a correction on the other 3.**
> `e2e/features/display-speed.feature` boots the terminal at a real baud and
> takes every item in `display.ts`, `KeycapBar.tsx` and `App.tsx`: the
> address-bar parse (`?baud=600`, `?baud=turbo`, `?baud=0`, and no `?baud=`
> at all), both `revealing` guards, the `I` keycap on the `?` page, and
> `setSkipReveal(false)` — the toggle back on, which nothing called.
> `BootOptions.baud` grew a `null` reading, "leave the parameter off", the
> way `seed` already spells the same idea.
>
> The remaining 3 — `Terminal.tsx:224`, the `<Page>` that inherits its baud
> from the `<Terminal>` context — are **bucket 1, not bucket 3, and this
> worklist had them wrong.** `effectiveBaud = baud !== undefined ? baud :
> (terminal?.baud ?? false)`, and `<Page>` has exactly two call sites, both
> in `App.tsx` (438 and 495), both of which pass `baud` explicitly;
> `rate = baud ?? display.baud.value` is `number | false` and never
> `undefined`. So the alternate arm cannot be taken from the browser at all,
> and the `?? false` inside it would additionally need a `<Page>` mounted
> outside a `<Terminal>`, which is bucket 2 on top. No scenario can reach
> any of the three. Flagged to `t_cf0ed85d`.

What the first two are worth, counted off the same `coverage-final.json`
rather than estimated — these are *denominator* changes, no new scenario:

| Denominator | Statements | Branches | Functions |
| --- | --- | --- | --- |
| As reported (53 files) | 58.79 % (1686/2868) | 41.88 % (758/1810) | 63.62 % (348/547) |
| − `src/onboarding/**` | 79.24 % (1672/2110) | 65.60 % (755/1151) | 74.62 % (347/465) |
| − `conformance.ts` + `graph.ts` | 63.24 % (1681/2658) | 44.17 % (758/1716) | 70.45 % (348/494) |
| − both | **87.74 %** (1667/1900) | **71.43 %** (755/1057) | **84.22 %** (347/412) |

(These recompute Istanbul's own counters with whole files dropped, so they
round a hundredth differently from `nyc`'s per-directory aggregation: `nyc`
prints 58.78 where the raw counters give 58.79.)

## 6. Bucket 3 — reachable behaviour needing a scenario, by game area

| Game area | Items | Distinct behaviours | Card that owns it |
| --- | --- | --- | --- |
| Onboarding tracks (RFC-007/008/009) | 1462 | 7 | `t_5d51245c` (qa) — scope decision, recommended OUT pending sign-off; see §5(a) |
| LIVE issue resolution | 53 | 16 | `t_92e43459` (qa) — LIVE issues, Kiosque, locales |
| Layer 0 | 34 | 4 | `t_5740b841` (qa) — Layer 0, handoff, briefing shifts |
| Terminal settings & boot defaults | 19 | 5 | `t_a3bf1a00` (qa) — **done**: 16 covered by `display-speed.feature`; the other 3 are bucket 1, see §5(c) |
| Handoff | 14 | 2 | `t_5740b841` (qa) — Layer 0, handoff, briefing shifts |
| Kiosque services | 9 | 3 | `t_92e43459` (qa) — LIVE issues, Kiosque, locales |
| Briefing shifts | 7 | 3 | `t_5740b841` (qa) — Layer 0, handoff, briefing shifts |
| Keyboard / touch | 5 | 3 | `t_5740b841` (qa) — “keyboard and touch variants where the worklist needs them” |
| Locales | 1 | 1 | `t_92e43459` (qa) — LIVE issues, Kiosque, locales |
| **Total** | **1604** | **44** | |

Bucket 1 is `t_cf0ed85d` (dev, delete it) and bucket 4 is `t_ef056fe9`
(dev, exclude it with a reason); bucket 2 is `t_cf0ed85d` as well, which
asks for the impossibility to be expressed in types rather than tested.

### Onboarding tracks (RFC-007/008/009)

Owner: `t_5d51245c` (qa) — scope decision, recommended OUT pending sign-off; see the Decision block in §5(a). Under OUT, the five `src/onboarding/**` entries below (1 447 items) leave the denominator and the remaining 15 — `src/App.tsx` and `src/ui/Field.tsx` — stay and need an owner.

**RFC-009 track: reachable at `?onboarding=009`, covered by Vitest RFC specs and by no Gherkin scenario.**

- 544 items — `src/onboarding/rfc-009.tsx` 154–156, 160–162, 169–170, 173–180, 182, 184–187, 189, 193–198, 200–203, 206, 208–211, 216, 223, 225–229, 231–234, 236–242, 246–250, 252, 254, 256–263, 265, 268–275, 277, 279–284, 286, 288–295, 297, 299–300, 303–307, 309–312, 314–320, 322, 324–325, 328–331, 333–336, 338–343, 345–346, 349–353, 355–358, 360–361, 364–368, 370–371, 374–378, 380–383, 385–391, 393, 395–396, 399–403, 405, 410–411, 413–414, 416–424, 426, 429–430, 432, 434–435, 437–438, 441–442, 445–446, 449–456, 458–459, 464–466, 470–471, 476–477, 481–484, 489–490, 494–495, 497–498, 500–502, 504–505, 507, 509–510, 513–514, 517, 519–520, 523–524, 527–528, 530–531, 534, 537–538, 540, 543–544, 546–547, 550–551, 554, 556–557, 560–561, 563–564, 567–568, 572–573, 575–576, 579, 581–582, 585, 587–588, 591, 593–594, 598, 601–602, 604–605, 607, 609–610, 613, 616, 619–620, 623, 625–626, 629, 631–632, 635, 638–640, 642–643, 646, 648–649, 652–653, 656, 658–659, 662, 664–665, 668, 671–672, 674, 677, 679–680, 683, 685–686, 689, 691–692, 695, 697–698, 701, 703–704, 707, 710–711, 713–714, 716, 718–719, 722, 724–725, 728, 730–731, 734, 736–737, 740, 742–743, 746, 749–750, 752–753, 755, 757–758, 761–762, 765–767, 769–770, 773, 776–777, 779–780, 782, 784–785, 788, 790–791, 794, 796–797, 800, 802–803, 806–807, 810, 814–816, 818, 834–836, 838–839, 845, 852–853, 857–859, 864–866, 874–876, 881–883, 890–891, 897–899, 910

**RFC-008 track: reachable at `?onboarding=008`, covered by Vitest RFC specs and by no Gherkin scenario.**

- 473 items — `src/onboarding/rfc-008.tsx` 107–108, 111–112, 115–119, 123–126, 132–144, 146, 150–151, 153–155, 158–159, 161–162, 165–166, 168–169, 172–173, 176–177, 180–181, 184, 186–187, 190, 193–194, 196, 199, 201–202, 205–206, 209–210, 213–214, 217–218, 221–222, 225–226, 229–230, 233–234, 237, 240–241, 243, 246–247, 250–251, 254, 256–257, 260, 262–263, 266–267, 270, 273–274, 277–278, 281, 284–285, 287, 290–291, 294, 296–297, 300, 303, 305–306, 309–310, 313, 315–316, 319–320, 323, 326–327, 329, 332–333, 336–337, 340–341, 343–344, 347–348, 351, 354–355, 357–358, 360–361, 364, 366–367, 370–371, 374–375, 378, 380–381, 384–385, 388, 391–392, 394, 397–398, 401–402, 405–406, 408–409, 412–413, 416, 418–419, 422, 426–427, 430–435, 437–440, 443–450, 452, 455–462, 464, 467–478, 480, 483–496, 499, 502–516, 519, 522–528, 530, 533–544, 547, 552–553, 555–556, 558–566, 568, 571, 573–574, 576–596, 598–602, 604–606, 610–611, 614–617, 620–621, 624–626, 630, 635, 640, 643–644, 648, 653, 658, 661–662, 665–666, 669–670, 674, 677–678, 682, 686–687, 693–694, 698, 700–701, 707, 713–714, 718, 720, 723–725, 738–739, 749–750

**RFC-007 track: reachable at `?onboarding=007`, covered by Vitest RFC specs and by no Gherkin scenario.**

- 421 items — `src/onboarding/rfc-007.tsx` 49–78, 86–87, 90, 93, 97–104, 106–114, 116, 119–129, 131–142, 145, 148–152, 154–157, 159–167, 169, 171–172, 175–180, 182–185, 187–196, 198, 200–201, 204–207, 209–212, 214–221, 223, 225–226, 229–232, 234–239, 241–242, 247–248, 250–259, 261, 264–265, 267–295, 298–299, 302–305, 309, 312–314, 318, 321, 325, 330, 333–334, 338, 343, 346–347, 351, 356, 361, 364–365, 369, 374, 381–387, 389, 391–392, 394–399, 402–405, 408–410, 413–415, 419, 422–423, 426–427, 430–431, 434–435, 438–440, 443, 446–447, 449–450, 453, 457, 460–463, 466–467, 470, 474–475, 478, 481, 484–485, 495, 498, 500, 502–503, 508–510, 515–517, 522–524, 531–532, 537–539

**The whole `?onboarding=` branch of `App` — mount, info overlay, handoff back to the game — has no Gherkin.**

- 13 items — `src/App.tsx` 414, 421–422, 424–425, 451, 459–462

**`?onboarding=007|008|009` mounts the elementary-terminal tracks; no Gherkin feature boots one, so the module is never executed past its import.**

- 8 items — `src/onboarding/index.tsx` 12, 16–22

**A digits-only zone (`type="digits"`, `inputMode="numeric"`) is only rendered by the onboarding tracks today.**

- 2 items — `src/ui/Field.tsx` 71–72

**Default/fallback in the track descriptor, taken only once a track is mounted.**

- 1 item — `src/onboarding/types.ts` 21


### LIVE issue resolution

Owner: `t_92e43459` (qa) — LIVE issues, Kiosque, locales

**Datetime parsing: no scenario submits a time-only (`14h05`) or out-of-range (`25h99`) datetime in a form.**

- 15 items — `src/game/resolution.ts` 50, 52–58, 61

**A `UNITS` refusal: no scenario spends the subscriber down below the cost of this verb.**

- 8 items — `src/game/store.ts` 542, 622, 647, 696, 721, 811, 847, 876

**LIVE-mode mailbox menu never selected: nothing opens the message composer from the LIVE mailbox.**

- 5 items — `src/App.tsx` 356–359

**The empty-BULLETIN page body and its single SOMMAIRE keycap.**

- 4 items — `src/ui/pages/bureau.ts` 85–86, 89–90

**The player's own dossier with an alibi is never resolved.**

- 3 items — `src/game/resolution.ts` 183–184

**The refusal arm of a verb's result: no scenario drives the subscriber out of minutes at this call site.**

- 2 items — `src/App.tsx` 242, 286

**The two filters that skip a log entry from another issue or another actor never skip: no scenario reaches an issue whose log carries a previous issue's entries.**

- 2 items — `src/game/prediction.ts` 49–50

**A relocation outcome is never resolved.**

- 2 items — `src/game/resolution.ts` 111–112

**An annulment outcome is never resolved.**

- 2 items — `src/game/resolution.ts` 139–140

**Resolving into an issue that seeds new access-log entries.**

- 2 items — `src/game/store.ts` 942–943

**Annul or intervene on a dossier a previous issue already closed.**

- 2 items — `src/game/store.ts` 688, 719

**The keycap set for an empty BULLETIN — an issue with no dossiers.**

- 2 items — `src/ui/Overlays.tsx` 174–175

**ENVOI on an empty BULLETIN — an issue with no dossier to open.**

- 1 item — `src/game/navigation.ts` 148

**An action dated a different day from the case it targets is never compared.**

- 1 item — `src/game/resolution.ts` 73

**ENVOI on an empty message form (no recipient or no body).**

- 1 item — `src/game/store.ts` 621

**A navigation whose paid commit is refused leaves the player where they were.**

- 1 item — `src/game/store.ts` 1131


### Layer 0

Owner: `t_5740b841` (qa) — Layer 0, handoff, briefing shifts

**The junk-inbox item menu (NEXT / PREV / DELETE / BACK) is never driven from the on-screen menu, only by keycaps.**

- 22 items — `src/App.tsx` 362–379

**SUITE pressed on SOMMAIRE: the index's own forward path is never walked in any mode.**

- 7 items — `src/game/navigation.ts` 110–113, 123

**Answering the summons with neither a raffle credit nor the minutes to pay for it.**

- 3 items — `src/game/store.ts` 777–778

**The "mailbox empty" row — every junk item deleted.**

- 2 items — `src/ui/pages/terminal.ts` 301–302


### Terminal settings & boot defaults

Owner: **unowned** — falls between the two scenario cards; see §5(c)

**`e2e/pages/Terminal.ts` always boots with `?baud=off`, so no scenario ever runs the reveal/baud machinery. Nothing parses a numeric `?baud=`, and nothing boots without the parameter at all.**

- 11 items — `src/ui/display.ts` 36–39, 84

**A `<Page>` that inherits its baud from the `<Terminal>` context instead of overriding it. `e2e/pages/Terminal.ts` always boots with `?baud=off`, so no scenario ever runs the reveal/baud machinery.**

- 3 items — `src/ui/terminal/Terminal.tsx` 224

**The `I` keycap on the `?` page (toggle the progressive reveal) is never triggered.**

- 2 items — `src/App.tsx` 408–409

**`e2e/pages/Terminal.ts` always boots with `?baud=off`, so no scenario ever runs the reveal/baud machinery. Row 24 during a reveal is never rendered.**

- 2 items — `src/ui/terminal/KeycapBar.tsx` 41, 131

**Turning the progressive reveal back on: `setSkipReveal(false)` is never called.**

- 1 item — `src/ui/display.ts` 89


### Handoff

Owner: `t_5740b841` (qa) — Layer 0, handoff, briefing shifts

**Booting with no `?mode=` so the stored `precog.onboarding-done` flag decides: a returning subscriber lands in LIVE. Every scenario pins the mode in the URL.**

- 9 items — `src/ui/mode.ts` 31–35, 52, 55

**Dialling 3615 PRECOG: from a later mode (no-op) and from Layer 0 before the raffle is answered.**

- 5 items — `src/game/store.ts` 774–775, 796–798


### Kiosque services

Owner: `t_92e43459` (qa) — LIVE issues, Kiosque, locales

**World-action matching by place / target / time window — a Kiosque booking that actually lines up with a dossier.**

- 5 items — `src/game/store.ts` 582–583, 588–590

**A Kiosque world-action form submitted with an empty target (NAME, or PLACE_OR_NAME with neither).**

- 3 items — `src/game/store.ts` 841–843

**A journal row for a Kiosque service action, which carries no case ref and falls back to the service label.**

- 1 item — `src/ui/pages/bureau.ts` 233


### Briefing shifts

Owner: `t_5740b841` (qa) — Layer 0, handoff, briefing shifts

**The RESOLUTION page opened before any issue has been resolved.**

- 5 items — `src/ui/pages/bureau.ts` 383–385, 388–389

**SUITE on BULLETIN in a shift whose structure has no LOG page (briefing 1 and 2 declare `log: false`).**

- 1 item — `src/game/navigation.ts` 116

**SUITE on LOG in a shift with no MAILBOX (briefing 3 declares `mailbox: false`).**

- 1 item — `src/game/navigation.ts` 120


### Keyboard / touch

Owner: `t_5740b841` (qa) — “keyboard and touch variants where the worklist needs them”

**The ENVOI keycap on this overlay is never tapped or triggered.**

- 2 items — `src/ui/Overlays.tsx` 349

**Enter / Space while the focus sits on an interactive control (a keycap button), which must not fire the Minitel key.**

- 2 items — `src/ui/shortcuts.ts` 138, 142

**Pressing a Minitel function key while the `?` info page is open.**

- 1 item — `src/ui/shortcuts.ts` 137


### Locales

Owner: `t_92e43459` (qa) — LIVE issues, Kiosque, locales

**Arriving with `?lang=` as the only parameter: scrubbing it leaves a bare URL with no query string.**

- 1 item — `src/i18n/locale.ts` 121


## 7. Every uncovered item, by file

Each file lists its items grouped by the bucket and justification that
applies to them. The groups partition the file: every uncovered statement
line, function and branch arm Istanbul reported appears in exactly one.

### `src/App.tsx`

65 uncovered items.

**Bucket 2 — defensive / impossible state** (10 items)

> Early-return guard on a menu index / id the UI cannot produce: the verb is only offered where the value exists.

- **branch arms** (10): `137:8 if-path`; `146:8 if-path`; `151:8 if-path`; `160:8 if-path`; `194:8 if-path`; `282:4 if-path`; `330:4 if-path`; `337:4 if-path`; `346:6 if-path`; `385:4 if-path`

**Bucket 2 — defensive / impossible state** (6 items)

> `??` fallback for a value the store always supplies.

- **branch arms** (6): `74:20 binary-expr arm 2/2`; `130:32 binary-expr arm 2/2`; `130:46 binary-expr arm 2/2`; `153:50 binary-expr arm 2/2`; `270:47 binary-expr arm 2/2`; `502:60 binary-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (2 items)

> Exhaustive `switch` default over a closed union of page refs; TypeScript proves no twelfth kind exists.

- **lines** (1): 213
- **branch arms** (1): `212:6 switch arm 12/12`

**Bucket 2 — defensive / impossible state** (1 item)

> Defensive default/guard; see the per-item rule above.

- **branch arms** (1): `73:59 default-arg arm 1/1`

**Bucket 3 — reachable, needs a scenario** · _Layer 0_ (22 items)

> The junk-inbox item menu (NEXT / PREV / DELETE / BACK) is never driven from the on-screen menu, only by keycaps.

- **lines** (13): 363–366, 368–369, 371–372, 374–375, 377–379
- **functions** (2): `362 onInboxItemAction`; `363 (anonymous_23)`
- **branch arms** (7): `364:45 binary-expr arm 1/2`; `364:61 binary-expr arm 2/2`; `365:4 if-path`; `367:6 switch arm 1/4`; `370:6 switch arm 2/4`; `373:6 switch arm 3/4`; `376:6 switch arm 4/4`

**Bucket 3 — reachable, needs a scenario** · _Onboarding tracks (RFC-007/008/009)_ (13 items)

> The whole `?onboarding=` branch of `App` — mount, info overlay, handoff back to the game — has no Gherkin.

- **lines** (4): 422, 460–462
- **functions** (2): `414 (anonymous_30)`; `459 (anonymous_32)`
- **branch arms** (7): `414:11 cond-expr arm 1/2`; `421:2 if-path`; `424:9 binary-expr arm 1/2`; `425:10 binary-expr arm 2/2`; `451:31 cond-expr arm 1/2`; `451:53 cond-expr arm 2/2`; `461:14 if-path`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (5 items)

> LIVE-mode mailbox menu never selected: nothing opens the message composer from the LIVE mailbox.

- **lines** (4): 356–359
- **branch arms** (1): `356:4 if-path`

**Bucket 3 — reachable, needs a scenario** · _Terminal settings & boot defaults_ (2 items)

> The `I` keycap on the `?` page (toggle the progressive reveal) is never triggered.

- **lines** (1): 409
- **functions** (1): `408 (anonymous_29)`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (2 items)

> The refusal arm of a verb's result: no scenario drives the subscriber out of minutes at this call site.

- **branch arms** (2): `242:28 cond-expr arm 2/2`; `286:28 cond-expr arm 2/2`

**Bucket 4 — user-unreachable** (2 items)

> SSR guard: `typeof window === 'undefined'`; the app only ever runs in a browser.

- **branch arms** (2): `81:10 cond-expr arm 1/2`; `92:40 cond-expr arm 1/2`

### `src/game/apparatus.ts`

7 uncovered items.

**Bucket 1 — dead code** (7 items)

> `isValidMediation()` has no caller anywhere outside `*.test.ts`; it is a shipped, unused export.

- **lines** (4): 56–59
- **functions** (1): `55 isValidMediation`
- **branch arms** (2): `59:9 binary-expr arm 1/2`; `59:38 binary-expr arm 2/2`

### `src/game/caseView.ts`

1 uncovered item.

**Bucket 2 — defensive / impossible state** (1 item)

> `if (!c) return []` — every caller resolves the case first; a missing case is not constructible from the UI.

- **branch arms** (1): `35:2 if-path`

### `src/game/clock.ts`

1 uncovered item.

**Bucket 2 — defensive / impossible state** (1 item)

> Unexercised default parameter: every in-app call site passes `stepMs`.

- **branch arms** (1): `10:52 default-arg arm 1/1`

### `src/game/navigation.ts`

21 uncovered items.

**Bucket 2 — defensive / impossible state** (10 items)

> `??` fallback or index guard for a value the store always supplies.

- **lines** (2): 144, 157
- **branch arms** (8): `85:35 binary-expr arm 2/2`; `101:49 binary-expr arm 2/2`; `105:66 binary-expr arm 2/2`; `107:49 binary-expr arm 2/2`; `129:26 binary-expr arm 2/2`; `133:55 binary-expr arm 2/2`; `173:39 binary-expr arm 2/2`; `174:6 if-path`

**Bucket 2 — defensive / impossible state** (1 item)

> `!caps.guide` — every registered structure declares a GUIDE page, so the capability is never false.

- **branch arms** (1): `92:6 if-path`

**Bucket 3 — reachable, needs a scenario** · _Layer 0_ (7 items)

> SUITE pressed on SOMMAIRE: the index's own forward path is never walked in any mode.

- **lines** (4): 111–113, 123
- **branch arms** (3): `110:6 if-path`; `111:8 if-path`; `112:8 if-path`

**Bucket 3 — reachable, needs a scenario** · _Briefing shifts_ (1 item)

> SUITE on BULLETIN in a shift whose structure has no LOG page (briefing 1 and 2 declare `log: false`).

- **branch arms** (1): `116:8 if-path`

**Bucket 3 — reachable, needs a scenario** · _Briefing shifts_ (1 item)

> SUITE on LOG in a shift with no MAILBOX (briefing 3 declares `mailbox: false`).

- **branch arms** (1): `120:8 if-path`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (1 item)

> ENVOI on an empty BULLETIN — an issue with no dossier to open.

- **branch arms** (1): `148:8 if-path`

### `src/game/prediction.ts`

2 uncovered items.

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (2 items)

> The two filters that skip a log entry from another issue or another actor never skip: no scenario reaches an issue whose log carries a previous issue's entries.

- **branch arms** (2): `49:4 if-path`; `50:4 if-path`

### `src/game/resolution.ts`

25 uncovered items.

**Bucket 2 — defensive / impossible state** (2 items)

> Guard on a shape the regex above already proved, or a null pair the callers cannot build.

- **branch arms** (2): `48:27 binary-expr arm 2/2`; `72:2 if-path`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (15 items)

> Datetime parsing: no scenario submits a time-only (`14h05`) or out-of-range (`25h99`) datetime in a form.

- **lines** (9): 50, 52–58, 61
- **branch arms** (6): `53:2 if-path`; `57:4 if-path`; `57:8 binary-expr arm 1/4`; `57:18 binary-expr arm 2/4`; `57:28 binary-expr arm 3/4`; `57:38 binary-expr arm 4/4`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (3 items)

> The player's own dossier with an alibi is never resolved.

- **lines** (1): 184
- **branch arms** (2): `183:6 if-path`; `183:24 binary-expr arm 2/2`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (2 items)

> A relocation outcome is never resolved.

- **lines** (1): 112
- **branch arms** (1): `111:6 if-path`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (2 items)

> An annulment outcome is never resolved.

- **lines** (1): 140
- **branch arms** (1): `139:6 if-path`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (1 item)

> An action dated a different day from the case it targets is never compared.

- **branch arms** (1): `73:2 if-path`

### `src/game/rng.ts`

12 uncovered items.

**Bucket 1 — dead code** (12 items)

> `constantRng` / `scriptedRng` are deterministic test doubles: the only non-test importer is `src/onboarding/harness.tsx`, which is itself excluded.

- **lines** (6): 20, 25–29
- **functions** (4): `19 constantRng`; `20 (anonymous_3)`; `24 scriptedRng`; `26 (anonymous_5)`
- **branch arms** (2): `27:14 binary-expr arm 1/2`; `27:56 binary-expr arm 2/2`

### `src/game/services.ts`

1 uncovered item.

**Bucket 2 — defensive / impossible state** (1 item)

> `if (!cleaned) return undefined` — the caller trims and rejects empty input before this point.

- **branch arms** (1): `191:2 if-path`

### `src/game/store.ts`

73 uncovered items.

**Bucket 1 — dead code** (7 items)

> `structureState` / `reachableEdges` are published on the game API and read by nobody. It is the **guards** that are never evaluated, not the structure layer: `capabilitiesOf()` is live and load-bearing at `store.ts:443` — it decides whether GUIDE is free, whether risk accrues, and whether the journal / correction / annulation verbs are offered — and it derives from node and edge *presence* and the declared `pattern`, never from a guard. The only evaluator of a guard is `edgesFrom()`, whose only non-test caller is this `reachableEdges` computed, which no component subscribes to; signals compute lazily, so it never runs.

- **lines** (3): 511–513
- **functions** (2): `483 (anonymous_18)`; `510 (anonymous_19)`
- **branch arms** (2): `513:18 cond-expr arm 1/2`; `513:69 cond-expr arm 2/2`

> **`t_d687b4e8` — 8 items (the count at `662961a`; this table's 7 was
> measured at `64d3eed`), retired by two whole-function `istanbul ignore`
> hints on the `structureState` and `reachableEdges` computeds.** Istanbul
> files coverage by path and these two cannot leave `store.ts`, so the
> `guards.ts` glob cannot reach them; a hint on the whole computed is the
> only instrument at the right granularity. **`store.test.ts`'s four
> `reachableEdges` tests are untouched and still execute** — the hint
> changes what is counted, never what runs, so the declared-graph-vs-live-
> store check survives intact.
>
> **Revisit trigger:** both hints come out with the `guards.ts` glob if a
> shipped consumer of `reachableEdges` is wired — which is exactly what
> would make these two bodies run. See §5(b).


**Bucket 1 — dead code** (2 items)

> `playerName` getter on the public game object: no reader in `src/`.

- **lines** (1): 1150
- **functions** (1): `1149 (anonymous_89)`

**Bucket 2 — defensive / impossible state** (10 items)

> Defensive guard on an id / amount the caller has already resolved.

- **branch arms** (10): `470:57 binary-expr arm 2/2`; `555:4 if-path`; `608:4 if-path`; `644:4 if-path`; `687:4 if-path`; `718:4 if-path`; `742:4 if-path`; `833:4 if-path`; `1075:4 if-path`; `1091:44 binary-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (8 items)

> No in-game transition returns to Layer 0 (`INBOX_CHECK`); the arm guards a mode switch the UI never performs.

- **lines** (5): 767, 894–897
- **branch arms** (3): `766:13 else-path`; `888:50 cond-expr arm 1/2`; `893:6 if-path`

**Bucket 2 — defensive / impossible state** (5 items)

> Throw on a `?case=` deep link naming a dossier that is not on the opening bulletin; no in-UI action can select one.

- **lines** (2): 415, 417
- **functions** (1): `415 (anonymous_7)`
- **branch arms** (2): `413:2 if-path`; `415:4 binary-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (1 item)

> `risk` is only read by the status row, which is only painted where `riskActive` is on.

- **branch arms** (1): `460:8 cond-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (1 item)

> Unexercised default parameter: every in-app call site passes the argument.

- **branch arms** (1): `553:51 default-arg arm 1/1`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (8 items)

> A `UNITS` refusal: no scenario spends the subscriber down below the cost of this verb.

- **branch arms** (8): `542:4 if-path`; `622:4 if-path`; `647:4 if-path`; `696:4 if-path`; `721:4 if-path`; `811:4 if-path`; `847:4 if-path`; `876:4 if-path`

**Bucket 3 — reachable, needs a scenario** · _Handoff_ (5 items)

> Dialling 3615 PRECOG: from a later mode (no-op) and from Layer 0 before the raffle is answered.

- **lines** (3): 775, 797–798
- **branch arms** (2): `774:4 if-path`; `796:6 if-path`

**Bucket 3 — reachable, needs a scenario** · _Kiosque services_ (5 items)

> World-action matching by place / target / time window — a Kiosque booking that actually lines up with a dossier.

- **branch arms** (5): `582:8 binary-expr arm 2/3`; `583:8 binary-expr arm 3/3`; `588:35 binary-expr arm 3/5`; `589:8 binary-expr arm 4/5`; `590:8 binary-expr arm 5/5`

**Bucket 3 — reachable, needs a scenario** · _Layer 0_ (3 items)

> Answering the summons with neither a raffle credit nor the minutes to pay for it.

- **lines** (1): 778
- **branch arms** (2): `777:4 if-path`; `777:37 binary-expr arm 2/2`

**Bucket 3 — reachable, needs a scenario** · _Kiosque services_ (3 items)

> A Kiosque world-action form submitted with an empty target (NAME, or PLACE_OR_NAME with neither).

- **lines** (1): 843
- **branch arms** (2): `841:4 if-path`; `842:4 if-path`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (2 items)

> Resolving into an issue that seeds new access-log entries.

- **lines** (1): 943
- **branch arms** (1): `942:10 if-path`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (2 items)

> Annul or intervene on a dossier a previous issue already closed.

- **branch arms** (2): `688:4 if-path`; `719:4 if-path`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (1 item)

> ENVOI on an empty message form (no recipient or no body).

- **branch arms** (1): `621:4 if-path`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (1 item)

> A navigation whose paid commit is refused leaves the player where they were.

- **branch arms** (1): `1131:39 cond-expr arm 2/2`

**Bucket 4 — user-unreachable** (9 items)

> `createGame()` seed option (`start.accessLog` / `start.selectedCaseId`): set programmatically or by `?case=`, never by any UI affordance.

- **lines** (2): 315–316
- **functions** (1): `314 (anonymous_3)`
- **branch arms** (6): `315:18 binary-expr arm 1/2`; `315:33 binary-expr arm 2/2`; `319:14 binary-expr arm 1/2`; `319:30 binary-expr arm 2/2`; `381:44 binary-expr arm 2/2`; `382:10 cond-expr arm 1/2`

> **`t_612b247c` — 2 covered, 7 still open.** The two `selectedCaseId` arms
> (`381:44`, `382:10`; live `378:44` / `379:10`) are covered:
> `?entry=CASE&case=PC-4418` opens the session on that dossier. The other
> seven are the `start.accessLog` map, and **no URL can reach them.**
> `startSeedFromLocation()` (`src/ui/seed.ts:76`) reads exactly `units`,
> `entry` and `case`; `src/main.tsx:9` is the only browser construction of a
> `Game` and passes nothing but `gameOptionsFromLocation(location.search)`;
> the only other `createGame` call sites under `src/` are the unsubscribed
> `src/game/index.ts:31` singleton (no options) and
> `src/onboarding/harness.tsx:39` (a Vitest harness, already excluded by
> glob), neither of which sets `accessLog`. The one place in the repository
> that does is `src/game/store.test.ts:107`, which is out of the e2e
> denominator. So these seven need either a URL spelling for the seeded log —
> a product decision, not a test one — or an exclusion with a reason. Filed
> as `t_a65d92db` (dev).
>
> **`t_a65d92db` — closed, all 9 now accounted for.** The seven took the
> exclusion, not the URL spelling. The gap is real but it is a gap in a
> development hook: nobody has asked to send a `?log=` link, the syntax would
> have to be invented, and growing user-facing surface to turn a coverage line
> green is the mistake `t_ef056fe9` exists to prevent. So
> `/* istanbul ignore next -- … */` sits on the `.map()` callback in
> `src/game/store.ts` carrying the evidence above, and the reason prints in the
> exclusion register at the end of every `pnpm run e2e:coverage`.
>
> One product finding handed on rather than acted on: `?entry=CASE&case=…`
> already ships a mid-case start, and such a session arrives with an empty
> access log — so `risk`, which is computed over that log, reads as if nobody
> had touched the dossier. Half the fiction `src/game/store.ts` says a seeded
> entry is for. Worth a design decision if anyone wants mid-case links to read
> as history; not worth inventing a parameter for a number.

### `src/game/structure/briefing.ts`

25 uncovered items.

**Bucket 1 — dead code** (25 items)

> Declarative guard predicate, never evaluated. It is the **guards** that are never evaluated, not the structure layer: `capabilitiesOf()` is live and load-bearing at `store.ts:443` and derives from node and edge *presence* and the declared `pattern`, never from a guard, so this file's nodes, edges and `effect.cost` are read every time the terminal decides what it offers. The only evaluator of a guard is `edgesFrom()`, whose only non-test caller is `store.ts`'s `reachableEdges` computed, which no component subscribes to; signals compute lazily, so it never runs.

- **lines** (6): 86, 117, 127, 139, 268, 274
- **functions** (9): `67 (anonymous_1)`; `72 (anonymous_3)`; `80 (anonymous_5)`; `85 (anonymous_6)`; `117 (anonymous_7)`; `127 (anonymous_8)`; `139 (anonymous_9)`; `268 (anonymous_13)`; `274 (anonymous_14)`
- **branch arms** (10): `67:32 binary-expr arm 1/2`; `67:44 binary-expr arm 2/2`; `72:32 binary-expr arm 1/2`; `72:44 binary-expr arm 2/2`; `80:34 binary-expr arm 1/2`; `80:45 binary-expr arm 2/2`; `268:37 binary-expr arm 1/2`; `268:54 binary-expr arm 2/2`; `274:37 binary-expr arm 1/2`; `274:54 binary-expr arm 2/2`

> **`t_d687b4e8` — zero left; the file reads 100 % on all four axes.** Every
> item above was a guard predicate and every one moved to `guards.ts`. Three
> of them were duplicates of predicates `live.ts` also wrote out and are
> simply gone: `filed` / `unfiled` / `affords` / `hasSelection` /
> `onLaterPage` / `onFirstPage` are written once now. What stays here is the
> stage table, its nodes and its edges, which `capabilitiesOf()` reads and
> the suite exercises.


### `src/game/structure/capabilities.ts`

1 uncovered item.

**Bucket 2 — defensive / impossible state** (1 item)

> `(e.effect?.cost ?? 0)` — every opening edge in the five registered specs declares a cost, so the fallback cannot be taken.

- **branch arms** (1): `74:67 binary-expr arm 2/2`

### `src/game/structure/conformance.ts`

256 uncovered items.

**Excluded — test-only material under `src/`** (256 items)

> Structure-conformance checker: imported only by `conformance.test.ts`. It
> does **not** ship — Rollup tree-shakes it from the production bundle, and it
> appears in the instrumented build only because Istanbul's counters make the
> module side-effectful. Excluded by glob in `coverage.exclusions.ts`; see
> decision 0001.

- **lines** (145): 156, 165–166, 177, 181, 186, 196–198, 207–210, 212, 227–230, 232, 260–263, 265–266, 274–276, 286–290, 300–303, 312–313, 326–336, 338–339, 347–348, 359–363, 376, 388–390, 392–393, 400, 402–403, 411, 414–416, 424, 427–432, 441–442, 453, 466–468, 470–471, 478–479, 488–491, 502–504, 506–507, 518, 526–529, 531–533, 551–553, 555–557, 562, 568–570, 573–578, 592–595, 598–599, 601, 605–606, 617, 640–641, 645, 649, 651–653, 658, 670, 678, 684, 686–687
<details><summary><b>functions</b> (34) — click to list</summary>

`155 inputForSpec`; `159 violation`; `176 edgeName`; `180 quoteList`; `181 (anonymous_4)`; `185 plural`; `195 checkReachability`; `210 (anonymous_7)`; `211 (anonymous_8)`; `226 checkDeadEnds`; `230 (anonymous_10)`; `231 (anonymous_11)`; `259 checkGauntlet`; `289 (anonymous_13)`; `387 checkSpokeAndHub`; `429 (anonymous_15)`; `430 (anonymous_16)`; `465 checkLoopAndGrow`; `489 (anonymous_18)`; `503 (anonymous_19)`; `504 (anonymous_20)`; `525 modulesOf`; `529 (anonymous_22)`; `532 (anonymous_23)`; `533 (anonymous_24)`; `550 checkFloatingModules`; `562 (anonymous_26)`; `599 (anonymous_27)`; `639 checkStructure`; `644 (anonymous_29)`; `669 checkSpec`; `677 formatReport`; `686 (anonymous_32)`; `687 (anonymous_33)`

</details>
<details><summary><b>branch arms</b> (77) — click to list</summary>

`163:55 default-arg arm 1/1`; `186:42 cond-expr arm 1/2`; `186:47 cond-expr arm 2/2`; `197:2 if-path`; `208:25 binary-expr arm 1/2`; `208:55 binary-expr arm 2/2`; `210:20 binary-expr arm 1/2`; `210:40 binary-expr arm 2/2`; `236:40 cond-expr arm 1/2`; `236:70 cond-expr arm 2/2`; `262:17 binary-expr arm 1/2`; `262:38 binary-expr arm 2/2`; `265:2 if-path`; `273:9 else-path`; `275:6 if-path`; `289:6 if-path`; `302:4 if-path`; `312:4 if-path`; `318:42 cond-expr arm 1/2`; `318:72 cond-expr arm 2/2`; `326:16 binary-expr arm 1/2`; `326:44 binary-expr arm 2/2`; `331:4 if-path`; `331:8 binary-expr arm 1/2`; `331:28 binary-expr arm 2/2`; `336:6 if-path`; `336:10 binary-expr arm 1/2`; `336:29 binary-expr arm 2/2`; `338:4 if-path`; `347:11 else-path`; `347:11 if-path`; `359:19 binary-expr arm 1/2`; `359:43 binary-expr arm 2/2`; `361:18 binary-expr arm 1/2`; `361:39 binary-expr arm 2/2`; `362:4 if-path`; `392:2 if-path`; `402:2 if-path`; `414:18 binary-expr arm 1/2`; `414:39 binary-expr arm 2/2`; `415:2 if-path`; `431:4 if-path`; `441:4 if-path`; `470:2 if-path`; `478:9 else-path`; `478:9 if-path`; `487:9 else-path`; `490:4 if-path`; `504:5 binary-expr arm 1/2`; `504:23 binary-expr arm 2/2`; `506:2 if-path`; `527:18 binary-expr arm 1/2`; `527:39 binary-expr arm 2/2`; `528:2 if-path`; `555:21 binary-expr arm 1/2`; `555:42 binary-expr arm 2/2`; `556:2 if-path`; `562:31 cond-expr arm 1/2`; `562:69 cond-expr arm 2/2`; `575:4 if-path`; `576:4 if-path`; `577:4 if-path`; `594:4 if-path`; `594:8 binary-expr arm 1/2`; `594:31 binary-expr arm 2/2`; `601:8 binary-expr arm 1/4`; `602:8 binary-expr arm 2/4`; `603:9 binary-expr arm 3/4`; `603:31 binary-expr arm 4/4`; `605:4 if-path`; `644:8 binary-expr arm 1/2`; `644:45 binary-expr arm 2/2`; `651:2 if-path`; `664:36 cond-expr arm 1/2`; `664:41 cond-expr arm 2/2`; `679:6 cond-expr arm 1/2`; `680:6 cond-expr arm 2/2`

</details>

### `src/game/structure/entry.ts`

12 uncovered items.

**Bucket 2 — defensive / impossible state** (4 items)

> Throw on a missing or mode-handover entry node; every registered spec is held to the invariant by the conformance suite.

- **lines** (2): 62, 67
- **branch arms** (2): `61:2 if-path`; `66:2 if-path`

**Bucket 2 — defensive / impossible state** (1 item)

> Unexercised default parameter: every in-app call site passes the argument.

- **branch arms** (1): `41:26 default-arg arm 1/1`

**Bucket 4 — user-unreachable** (7 items)

> `withEntry()` happy path: reachable only through the `?entry=` debug seed, which no UI affordance produces.

- **lines** (3): 30–31, 35
- **functions** (2): `29 withEntry`; `30 (anonymous_1)`
- **branch arms** (2): `30:2 if-path`; `43:46 cond-expr arm 2/2`

> **`t_612b247c` — all seven covered** by `e2e/features/deep-link.feature`,
> which needs both halves of the parameter: `?entry=CASE` reaches the happy
> return on line 35, `?entry=NOPE` reaches the throw on 30–31. The other
> items in this file (lines 62, 67 and branches `61:2`, `66:2`) are
> `entryPage()`'s two throws and belong to no card yet.

### `src/game/structure/graph.ts`

72 uncovered items.

**Excluded — test-only material under `src/`** (72 items)

> Graph query helpers, exercised by `structure.test.ts`. Called from
> `conformance.ts` (test-only) and from `store.ts`'s `reachableEdges` computed,
> which nothing subscribes to — so the file reads 0 % on every measure, the
> only file in the report that does, and no user action executes a line of it.
> It *does* ship, via that computed; the exclusion is justified by
> unreachability, not by absence from the bundle. See decision 0001.

- **lines** (36): 26, 34, 51–52, 61–63, 75, 84, 96, 112–120, 123, 140–149, 152, 157–159, 167–168
- **functions** (19): `25 nodeIds`; `26 (anonymous_1)`; `30 nodeById`; `34 (anonymous_3)`; `47 nodeForPage`; `51 (anonymous_5)`; `57 edgeIsOpen`; `70 edgesFrom`; `75 (anonymous_8)`; `79 edgesTo`; `84 (anonymous_10)`; `91 reachableFrom`; `107 distanceFrom`; `134 reachableWithout`; `156 regionsOf`; `158 (anonymous_15)`; `159 (anonymous_16)`; `163 sinkNodes`; `167 (anonymous_18)`
- **branch arms** (17): `52:11 binary-expr arm 1/2`; `52:39 binary-expr arm 2/2`; `61:2 if-path`; `62:2 if-path`; `75:39 binary-expr arm 1/2`; `75:58 binary-expr arm 2/2`; `84:39 binary-expr arm 1/2`; `84:54 binary-expr arm 2/2`; `116:18 binary-expr arm 1/2`; `116:39 binary-expr arm 2/2`; `118:6 if-path`; `141:2 if-path`; `147:6 if-path`; `147:10 binary-expr arm 1/2`; `147:31 binary-expr arm 2/2`; `157:10 binary-expr arm 1/2`; `157:31 binary-expr arm 2/2`

### `src/game/structure/guards.ts`

**Excluded — guard predicates, no user path** (85 items counted before the
glob, 66 of them uncovered)

> Every `Guard` and guard factory in the structure layer, collected so this
> reason can be stated once instead of 112 times. A `Guard`'s `test()` is
> evaluated only by `edgesFrom()`, whose only non-test caller is `store.ts`'s
> unsubscribed `reachableEdges` computed, so no user action executes one.
> Same class as `conformance.ts` and `graph.ts` and the same rule-4 ground.
> Excluded by glob in `coverage.exclusions.ts`; see decision 0002.
>
> The glob also discards 19 *covered* items — the factories and the
> `const … = guard(…)` initialisers do run at module load — which **lowers**
> the reported percentage rather than flattering it. That is the price, and
> it is paid in the right direction.
>
> What may live behind the glob is not left to the file's header:
> `structure.test.ts`'s "guards.ts membership rule" fails on any export that
> is not a `Guard`, a listed factory returning one, or one of the three named
> `StageCount` accessors.
>
> **Revisit trigger:** wire a shipped consumer of `reachableEdges` and this
> glob comes out, along with the six hints below. See §5(b).

### `src/game/structure/layer0.ts`

45 uncovered items.

**Bucket 1 — dead code** (45 items)

> Declarative guard predicate, never evaluated. It is the **guards** that are never evaluated, not the structure layer: `capabilitiesOf()` is live and load-bearing at `store.ts:443` and derives from node and edge *presence* and the declared `pattern`, never from a guard, so this file's nodes, edges and `effect.cost` are read every time the terminal decides what it offers. The only evaluator of a guard is `edgesFrom()`, whose only non-test caller is `store.ts`'s `reachableEdges` computed, which no component subscribes to; signals compute lazily, so it never runs.

- **lines** (11): 77, 191, 197, 210, 216, 222, 228, 267, 277, 287, 297
- **functions** (12): `72 (anonymous_0)`; `76 (anonymous_1)`; `191 (anonymous_2)`; `197 (anonymous_3)`; `210 (anonymous_4)`; `216 (anonymous_5)`; `222 (anonymous_6)`; `228 (anonymous_7)`; `267 (anonymous_8)`; `277 (anonymous_9)`; `287 (anonymous_10)`; `297 (anonymous_11)`
- **branch arms** (22): `72:42 binary-expr arm 1/2`; `72:53 binary-expr arm 2/2`; `77:9 binary-expr arm 1/2`; `77:34 binary-expr arm 2/2`; `77:43 binary-expr arm 1/2`; `77:54 binary-expr arm 2/2`; `191:43 binary-expr arm 1/2`; `191:63 binary-expr arm 2/2`; `216:37 binary-expr arm 1/2`; `216:54 binary-expr arm 2/2`; `222:37 binary-expr arm 1/2`; `222:54 binary-expr arm 2/2`; `228:37 binary-expr arm 1/2`; `228:54 binary-expr arm 2/2`; `267:38 binary-expr arm 1/2`; `267:49 binary-expr arm 2/2`; `277:38 binary-expr arm 1/2`; `277:49 binary-expr arm 2/2`; `287:38 binary-expr arm 1/2`; `287:49 binary-expr arm 2/2`; `297:38 binary-expr arm 1/2`; `297:49 binary-expr arm 2/2`

> **`t_d687b4e8` — zero left; the file reads 100 % on all four axes.** All
> 45 were guard predicates and all 45 moved to `guards.ts`. Four of the
> twelve functions were copies of `affords(cost)` written out per service
> tariff; the four `SERVICE_*` edges now share one factory. The spec — its
> nodes, its edges and its `effect.cost` — stays here and stays counted.


### `src/game/structure/live.ts`

34 uncovered items.

**Bucket 1 — dead code** (34 items)

> Declarative guard predicate, never evaluated. It is the **guards** that are never evaluated, not the structure layer: `capabilitiesOf()` is live and load-bearing at `store.ts:443` and derives from node and edge *presence* and the declared `pattern`, never from a guard, so this file's nodes, edges and `effect.cost` are read every time the terminal decides what it offers. The only evaluator of a guard is `edgesFrom()`, whose only non-test caller is `store.ts`'s `reachableEdges` computed, which no component subscribes to; signals compute lazily, so it never runs.

- **lines** (6): 73, 80, 86, 102, 190, 196
- **functions** (8): `67 (anonymous_1)`; `71 (anonymous_2)`; `72 (anonymous_3)`; `79 (anonymous_4)`; `85 (anonymous_5)`; `101 (anonymous_7)`; `190 (anonymous_8)`; `196 (anonymous_9)`
- **branch arms** (20): `67:34 binary-expr arm 1/2`; `67:45 binary-expr arm 2/2`; `72:3 binary-expr arm 1/2`; `72:14 binary-expr arm 2/2`; `73:11 binary-expr arm 1/2`; `73:40 binary-expr arm 2/2`; `86:3 binary-expr arm 1/2`; `86:10 binary-expr arm 1/2`; `86:21 binary-expr arm 2/2`; `86:34 binary-expr arm 2/2`; `86:40 binary-expr arm 1/2`; `86:51 binary-expr arm 2/2`; `102:5 binary-expr arm 1/2`; `102:12 binary-expr arm 1/2`; `102:23 binary-expr arm 2/2`; `102:37 binary-expr arm 2/2`; `190:37 binary-expr arm 1/2`; `190:54 binary-expr arm 2/2`; `196:37 binary-expr arm 1/2`; `196:54 binary-expr arm 2/2`

> **`t_d687b4e8` — zero left; the file reads 100 % on all four axes.** All
> 34 moved to `guards.ts`, and this is the file where the duplication was
> plainest: `affords` and `hasSelection` were written here *and* in
> `briefing.ts`, character for character, and lines 190 / 196 were two of
> the seven copies of the two pagination predicates. The LIVE spec keeps its
> nodes and edges.

### `src/game/structure/regions.ts`

11 uncovered items.

**Bucket 1 — dead code** (11 items)

> `spokeRegions` / `moduleRegions` have no caller outside `*.test.ts`.

- **lines** (3): 43, 48–49
- **functions** (4): `42 spokeRegions`; `43 (anonymous_3)`; `47 moduleRegions`; `48 (anonymous_5)`
- **branch arms** (4): `43:10 binary-expr arm 1/2`; `43:31 binary-expr arm 2/2`; `48:10 binary-expr arm 1/2`; `48:31 binary-expr arm 2/2`

> **`t_d687b4e8` — 12 items (the count at `662961a`), retired by two
> whole-function `istanbul ignore` hints, and the bucket was wrong.** These
> are not dead code: `conformance.ts` and `specs.test.ts` read them, which
> makes them test-only material under `src/` — the same class as
> `conformance.ts` itself. They stay in this file rather than moving into
> `specs.test.ts` because `regions.ts` exists to centralise the spoke /
> module prefix convention that `conformance.ts` also reads; scattering that
> to save four counters is a worse trade than two reversible hints.
> Decision 0002 §5 weighed the move and declined it. The file now reads
> 100 % on all four axes.
>
> **Revisit trigger:** both hints come out with the `guards.ts` glob if a
> shipped consumer of `reachableEdges` is wired. See §5(b).

### `src/game/structure/registry.ts`

6 uncovered items.

**Bucket 1 — dead code** (6 items)

> `structureById` / `structuresByPattern` have no caller outside `*.test.ts`.

- **lines** (2): 71, 83
- **functions** (4): `70 structureById`; `71 (anonymous_2)`; `80 structuresByPattern`; `83 (anonymous_5)`

> **`t_d687b4e8` — 8 items (the count at `662961a`), retired by two
> whole-function hints, same reclassification as `regions.ts` above:
> test-only material, not dead code.** `structureForMode` sits between the
> two and is live — the store boots through it — so it is deliberately left
> counted. The file now reads 100 % on all four axes.
>
> **Revisit trigger:** both hints come out with the `guards.ts` glob. See §5(b).

### `src/game/structure/types.ts`

1 uncovered item.

**Bucket 1 — dead code** (1 item)

> `ALWAYS.test()` — the always-open guard; nothing evaluates guards at runtime. It is the **guards** that are never evaluated, not the structure layer: `capabilitiesOf()` is live and load-bearing at `store.ts:443` and derives from node and edge *presence* and the declared `pattern`, never from a guard. The only evaluator of a guard is `edgesFrom()`, whose only non-test caller is `store.ts`'s `reachableEdges` computed, which no component subscribes to; signals compute lazily, so it never runs.

- **functions** (1): `204 (anonymous_3)`

> **`t_d687b4e8` — zero left.** `ALWAYS` is a guard, so it moved to
> `guards.ts` with the others. `types.ts` keeps the `Guard` interface and
> the `guard()` constructor and loses the only value it built; it reads
> 100 % on all four axes.


### `src/i18n/index.ts`

19 uncovered items.

**Bucket 1 — dead code** (6 items)

> `missingTranslations` / `formatDate` / `formatNumber` are exported and never called in `src/`.

- **lines** (3): 65, 150, 158
- **functions** (3): `64 missingTranslations`; `146 formatDate`; `154 formatNumber`

**Bucket 2 — defensive / impossible state** (12 items)

> The missing-translation warning path: `pnpm run check:i18n` enforces catalog parity, so no id can be absent at runtime.

- **lines** (7): 69–73, 77, 79
- **functions** (1): `68 (anonymous_1)`
- **branch arms** (4): `69:2 if-path`; `71:4 if-path`; `71:8 binary-expr arm 1/2`; `71:28 binary-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (1 item)

> The rich-text chunk arm of `formatMessage`; this app interleaves no elements, so a message is always a string.

- **branch arms** (1): `119:49 cond-expr arm 2/2`

### `src/i18n/locale.ts`

8 uncovered items.

**Bucket 2 — defensive / impossible state** (1 item)

> `setLocale` with a code that does not normalise; the only callers pass a `Locale`.

- **branch arms** (1): `139:44 binary-expr arm 2/2`

**Bucket 3 — reachable, needs a scenario** · _Locales_ (1 item)

> Arriving with `?lang=` as the only parameter: scrubbing it leaves a bare URL with no query string.

- **branch arms** (1): `121:49 cond-expr arm 2/2`

**Bucket 4 — user-unreachable** (6 items)

> SSR / private-mode guard: `navigator`, `location`, `history` and `document` are always present under Playwright Chromium, and `localStorage` only throws in Safari private mode.

- **lines** (1): 64
- **branch arms** (5): `82:2 if-path`; `103:43 cond-expr arm 1/2`; `112:2 if-path`; `113:2 if-path`; `155:2 if-path`

### `src/onboarding/index.tsx`

8 uncovered items.

**Bucket 3 — reachable, needs a scenario** · _Onboarding tracks (RFC-007/008/009)_ (8 items)

> `?onboarding=007|008|009` mounts the elementary-terminal tracks; no Gherkin feature boots one, so the module is never executed past its import.

- **lines** (4): 16, 18, 20, 22
- **functions** (1): `12 OnboardingTrack`
- **branch arms** (3): `17:4 switch arm 1/3`; `19:4 switch arm 2/3`; `21:4 switch arm 3/3`

### `src/onboarding/rfc-007.tsx`

421 uncovered items.

**Bucket 3 — reachable, needs a scenario** · _Onboarding tracks (RFC-007/008/009)_ (421 items)

> RFC-007 track: reachable at `?onboarding=007`, covered by Vitest RFC specs and by no Gherkin scenario.

- **lines** (214): 50, 52, 54, 56, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76, 78, 87, 97–104, 106–107, 109–112, 114, 116, 120–127, 129, 132–140, 142, 145, 149–152, 154–157, 159–165, 167, 169, 171–172, 176–180, 182–185, 187–194, 196, 198, 200–201, 204–207, 209–212, 214–219, 221, 223, 225–226, 230–232, 234–239, 241–242, 247–248, 250–254, 261, 264, 267, 269–271, 273–275, 277–279, 281–283, 285–288, 290–293, 295, 298–299, 302–303, 305, 309, 313, 318, 325, 330, 334, 338, 343, 347, 351, 356, 361, 365, 369, 374, 381, 389, 391–392, 394, 396–399, 403–404, 408–409, 414, 419, 423, 426, 430–431, 435, 438–439, 443, 447, 453, 457, 461–462, 466, 470, 474–475, 478, 481, 484–485, 509–510, 523–524, 538–539
<details><summary><b>functions</b> (28) — click to list</summary>

`49 formatFlash`; `86 normalizeCode`; `90 Onboarding007`; `106 (anonymous_3)`; `150 (anonymous_4)`; `178 (anonymous_5)`; `205 (anonymous_6)`; `235 (anonymous_7)`; `250 (anonymous_8)`; `251 (anonymous_9)`; `299 (anonymous_10)`; `302 (anonymous_11)`; `309 (anonymous_12)`; `318 (anonymous_13)`; `325 (anonymous_14)`; `330 (anonymous_15)`; `338 (anonymous_16)`; `343 (anonymous_17)`; `351 (anonymous_18)`; `356 (anonymous_19)`; `361 (anonymous_20)`; `369 (anonymous_21)`; `374 (anonymous_22)`; `391 (anonymous_23)`; `478 (anonymous_24)`; `508 (anonymous_25)`; `522 (anonymous_26)`; `537 (anonymous_27)`

</details>
<details><summary><b>branch arms</b> (179) — click to list</summary>

`51:4 switch arm 1/14`; `52:18 cond-expr arm 1/2`; `52:34 cond-expr arm 2/2`; `53:4 switch arm 2/14`; `54:18 cond-expr arm 1/2`; `54:36 cond-expr arm 2/2`; `55:4 switch arm 3/14`; `56:18 cond-expr arm 1/2`; `56:32 cond-expr arm 2/2`; `57:4 switch arm 4/14`; `58:18 cond-expr arm 1/2`; `58:34 cond-expr arm 2/2`; `59:4 switch arm 5/14`; `60:18 cond-expr arm 1/2`; `60:34 cond-expr arm 2/2`; `61:4 switch arm 6/14`; `62:18 cond-expr arm 1/2`; `62:37 cond-expr arm 2/2`; `63:4 switch arm 7/14`; `64:18 cond-expr arm 1/2`; `64:36 cond-expr arm 2/2`; `65:4 switch arm 8/14`; `66:18 cond-expr arm 1/2`; `66:47 cond-expr arm 2/2`; `67:4 switch arm 9/14`; `68:18 cond-expr arm 1/2`; `68:34 cond-expr arm 2/2`; `69:4 switch arm 10/14`; `70:18 cond-expr arm 1/2`; `70:42 cond-expr arm 2/2`; `71:4 switch arm 11/14`; `72:18 cond-expr arm 1/2`; `72:47 cond-expr arm 2/2`; `73:4 switch arm 12/14`; `74:18 cond-expr arm 1/2`; `74:38 cond-expr arm 2/2`; `75:4 switch arm 13/14`; `76:18 cond-expr arm 1/2`; `76:38 cond-expr arm 2/2`; `77:4 switch arm 14/14`; `78:18 cond-expr arm 1/2`; `78:42 cond-expr arm 2/2`; `93:11 default-arg arm 1/1`; `108:6 switch arm 1/5`; `109:8 if-path`; `113:15 else-path`; `119:6 switch arm 2/5`; `120:8 if-path`; `121:10 if-path`; `124:17 else-path`; `124:17 if-path`; `126:17 else-path`; `126:17 if-path`; `128:17 else-path`; `131:15 else-path`; `132:10 if-path`; `135:17 else-path`; `135:17 if-path`; `139:17 else-path`; `139:17 if-path`; `141:17 else-path`; `148:6 switch arm 3/5`; `149:8 if-path`; `154:8 if-path`; `159:8 if-path`; `160:10 if-path`; `166:17 else-path`; `175:6 switch arm 4/5`; `176:8 if-path`; `177:10 if-path`; `182:10 if-path`; `187:10 if-path`; `189:12 if-path`; `191:19 else-path`; `191:19 if-path`; `195:19 else-path`; `204:8 if-path`; `209:8 if-path`; `214:8 if-path`; `216:10 if-path`; `216:14 binary-expr arm 1/2`; `216:40 binary-expr arm 2/2`; `220:17 else-path`; `229:6 switch arm 5/5`; `230:8 if-path`; `234:8 if-path`; `252:6 if-path`; `253:6 if-path`; `253:10 binary-expr arm 1/3`; `253:23 binary-expr arm 2/3`; `253:36 binary-expr arm 3/3`; `254:6 if-path`; `255:8 binary-expr arm 1/5`; `256:8 binary-expr arm 2/5`; `257:8 binary-expr arm 3/5`; `258:8 binary-expr arm 4/5`; `259:8 binary-expr arm 5/5`; `264:8 binary-expr arm 1/2`; `265:8 binary-expr arm 2/2`; `268:8 switch arm 1/7`; `272:8 switch arm 2/7`; `276:8 switch arm 3/7`; `280:8 switch arm 4/7`; `284:8 switch arm 5/7`; `285:10 if-path`; `289:8 switch arm 6/7`; `290:10 if-path`; `294:8 switch arm 7/7`; `304:6 switch arm 1/5`; `312:6 switch arm 2/5`; `314:12 cond-expr arm 1/2`; `321:12 cond-expr arm 2/2`; `333:6 switch arm 3/5`; `346:6 switch arm 4/5`; `364:6 switch arm 5/5`; `382:8 cond-expr arm 1/2`; `383:10 cond-expr arm 1/2`; `384:10 cond-expr arm 2/2`; `385:8 cond-expr arm 2/2`; `386:10 cond-expr arm 1/2`; `387:10 cond-expr arm 2/2`; `389:28 cond-expr arm 1/2`; `389:53 cond-expr arm 2/2`; `395:6 switch arm 1/5`; `398:35 cond-expr arm 1/2`; `398:48 cond-expr arm 2/2`; `402:6 switch arm 2/5`; `403:41 cond-expr arm 1/2`; `403:49 cond-expr arm 2/2`; `405:15 cond-expr arm 1/2`; `405:42 cond-expr arm 2/2`; `408:8 if-path`; `410:17 cond-expr arm 1/2`; `410:43 cond-expr arm 2/2`; `413:15 else-path`; `415:17 cond-expr arm 1/2`; `415:41 cond-expr arm 2/2`; `422:6 switch arm 3/5`; `423:41 cond-expr arm 1/2`; `423:52 cond-expr arm 2/2`; `427:15 cond-expr arm 1/2`; `427:43 cond-expr arm 2/2`; `434:6 switch arm 4/5`; `435:41 cond-expr arm 1/2`; `435:60 cond-expr arm 2/2`; `438:8 if-path`; `440:17 cond-expr arm 1/2`; `440:37 cond-expr arm 2/2`; `446:15 else-path`; `449:16 cond-expr arm 1/2`; `450:16 cond-expr arm 2/2`; `460:6 switch arm 5/5`; `463:15 cond-expr arm 1/2`; `463:38 cond-expr arm 2/2`; `467:15 cond-expr arm 1/2`; `467:41 cond-expr arm 2/2`; `484:37 cond-expr arm 1/2`; `484:45 cond-expr arm 2/2`; `485:66 cond-expr arm 1/2`; `485:70 cond-expr arm 2/2`; `495:23 cond-expr arm 1/2`; `495:44 cond-expr arm 2/2`; `498:26 cond-expr arm 1/2`; `498:31 cond-expr arm 2/2`; `500:20 cond-expr arm 1/2`; `500:37 cond-expr arm 2/2`; `502:7 binary-expr arm 1/2`; `503:8 binary-expr arm 2/2`; `510:12 if-path`; `515:7 binary-expr arm 1/3`; `515:33 binary-expr arm 2/3`; `516:8 binary-expr arm 3/3`; `517:22 cond-expr arm 1/2`; `517:41 cond-expr arm 2/2`; `524:12 if-path`; `531:7 binary-expr arm 1/3`; `531:33 binary-expr arm 2/3`; `532:8 binary-expr arm 3/3`; `539:12 if-path`

</details>

### `src/onboarding/rfc-008.tsx`

473 uncovered items.

**Bucket 3 — reachable, needs a scenario** · _Onboarding tracks (RFC-007/008/009)_ (473 items)

> RFC-008 track: reachable at `?onboarding=008`, covered by Vitest RFC specs and by no Gherkin scenario.

- **lines** (222): 108, 112, 116, 124–126, 133–144, 146, 151, 153, 155, 161, 165–166, 172, 176, 180, 184, 190, 194, 199, 205, 209, 213, 217, 221, 225, 229, 233, 237, 241, 246, 250, 254, 260, 266, 270, 273, 277, 281, 285, 290, 294, 300, 303, 309, 313, 319, 323, 327, 332, 336, 340–341, 347, 351, 355, 360, 364, 370, 374, 378, 384, 388, 392, 397, 401, 405–406, 412, 416, 422, 426–427, 431–435, 437–440, 443–444, 446–448, 450, 452, 456–460, 462, 464, 468–476, 478, 480, 484–494, 496, 499, 503–514, 516, 519, 523–526, 528, 530, 534–542, 544, 547, 552–553, 555–556, 558–561, 568, 571, 573, 576, 578–580, 582–584, 586–588, 590–592, 594–596, 598, 600–602, 604, 606, 610–611, 614–615, 617, 621, 626, 630, 635, 640, 644, 648, 653, 658, 662, 666, 670, 674, 678, 682, 687, 693–694, 698, 700–701
<details><summary><b>functions</b> (28) — click to list</summary>

`107 normalizeDial`; `111 isPrecogCode`; `115 is3611Code`; `123 drawBanner`; `132 drawKeycaps`; `150 buildStepPage`; `430 Onboarding008`; `437 (anonymous_7)`; `443 (anonymous_8)`; `485 (anonymous_9)`; `507 (anonymous_10)`; `538 (anonymous_11)`; `558 (anonymous_12)`; `559 (anonymous_13)`; `611 (anonymous_14)`; `614 (anonymous_15)`; `621 (anonymous_16)`; `630 (anonymous_17)`; `635 (anonymous_18)`; `640 (anonymous_19)`; `648 (anonymous_20)`; `653 (anonymous_21)`; `658 (anonymous_22)`; `666 (anonymous_23)`; `674 (anonymous_24)`; `682 (anonymous_25)`; `687 (anonymous_26)`; `693 (anonymous_27)`

</details>
<details><summary><b>branch arms</b> (223) — click to list</summary>

`112:9 binary-expr arm 1/2`; `112:41 binary-expr arm 2/2`; `117:4 binary-expr arm 1/3`; `118:4 binary-expr arm 2/3`; `119:4 binary-expr arm 3/3`; `123:58 default-arg arm 1/1`; `137:31 cond-expr arm 1/2`; `137:64 cond-expr arm 2/2`; `139:4 if-path`; `142:4 if-path`; `154:4 switch arm 1/7`; `158:12 cond-expr arm 1/2`; `159:12 cond-expr arm 2/2`; `162:13 cond-expr arm 1/2`; `162:47 cond-expr arm 2/2`; `168:12 cond-expr arm 1/2`; `169:12 cond-expr arm 2/2`; `173:13 cond-expr arm 1/2`; `173:46 cond-expr arm 2/2`; `177:13 cond-expr arm 1/2`; `177:46 cond-expr arm 2/2`; `181:13 cond-expr arm 1/2`; `181:34 cond-expr arm 2/2`; `186:12 cond-expr arm 1/2`; `187:12 cond-expr arm 2/2`; `193:4 switch arm 2/7`; `196:13 cond-expr arm 1/2`; `196:40 cond-expr arm 2/2`; `201:12 cond-expr arm 1/2`; `202:12 cond-expr arm 2/2`; `206:13 cond-expr arm 1/2`; `206:38 cond-expr arm 2/2`; `210:13 cond-expr arm 1/2`; `210:45 cond-expr arm 2/2`; `214:13 cond-expr arm 1/2`; `214:39 cond-expr arm 2/2`; `218:13 cond-expr arm 1/2`; `218:46 cond-expr arm 2/2`; `222:13 cond-expr arm 1/2`; `222:43 cond-expr arm 2/2`; `226:13 cond-expr arm 1/2`; `226:38 cond-expr arm 2/2`; `230:13 cond-expr arm 1/2`; `230:43 cond-expr arm 2/2`; `234:13 cond-expr arm 1/2`; `234:45 cond-expr arm 2/2`; `240:4 switch arm 3/7`; `243:13 cond-expr arm 1/2`; `243:40 cond-expr arm 2/2`; `247:13 cond-expr arm 1/2`; `247:42 cond-expr arm 2/2`; `251:13 cond-expr arm 1/2`; `251:42 cond-expr arm 2/2`; `256:12 cond-expr arm 1/2`; `257:12 cond-expr arm 2/2`; `262:12 cond-expr arm 1/2`; `263:12 cond-expr arm 2/2`; `267:13 cond-expr arm 1/2`; `267:45 cond-expr arm 2/2`; `270:40 cond-expr arm 1/2`; `270:54 cond-expr arm 2/2`; `274:13 cond-expr arm 1/2`; `274:44 cond-expr arm 2/2`; `278:13 cond-expr arm 1/2`; `278:46 cond-expr arm 2/2`; `284:4 switch arm 4/7`; `287:13 cond-expr arm 1/2`; `287:39 cond-expr arm 2/2`; `291:13 cond-expr arm 1/2`; `291:39 cond-expr arm 2/2`; `296:12 cond-expr arm 1/2`; `297:12 cond-expr arm 2/2`; `300:39 cond-expr arm 1/2`; `300:56 cond-expr arm 2/2`; `305:12 cond-expr arm 1/2`; `306:12 cond-expr arm 2/2`; `310:13 cond-expr arm 1/2`; `310:45 cond-expr arm 2/2`; `315:12 cond-expr arm 1/2`; `316:12 cond-expr arm 2/2`; `320:13 cond-expr arm 1/2`; `320:47 cond-expr arm 2/2`; `326:4 switch arm 5/7`; `329:13 cond-expr arm 1/2`; `329:37 cond-expr arm 2/2`; `333:13 cond-expr arm 1/2`; `333:40 cond-expr arm 2/2`; `337:13 cond-expr arm 1/2`; `337:46 cond-expr arm 2/2`; `343:12 cond-expr arm 1/2`; `344:12 cond-expr arm 2/2`; `348:13 cond-expr arm 1/2`; `348:38 cond-expr arm 2/2`; `354:4 switch arm 6/7`; `357:13 cond-expr arm 1/2`; `357:43 cond-expr arm 2/2`; `358:13 cond-expr arm 1/2`; `358:23 cond-expr arm 2/2`; `361:13 cond-expr arm 1/2`; `361:44 cond-expr arm 2/2`; `366:12 cond-expr arm 1/2`; `367:12 cond-expr arm 2/2`; `371:13 cond-expr arm 1/2`; `371:45 cond-expr arm 2/2`; `375:13 cond-expr arm 1/2`; `375:43 cond-expr arm 2/2`; `380:12 cond-expr arm 1/2`; `381:12 cond-expr arm 2/2`; `385:13 cond-expr arm 1/2`; `385:37 cond-expr arm 2/2`; `391:4 switch arm 7/7`; `394:13 cond-expr arm 1/2`; `394:46 cond-expr arm 2/2`; `398:13 cond-expr arm 1/2`; `398:48 cond-expr arm 2/2`; `402:13 cond-expr arm 1/2`; `402:43 cond-expr arm 2/2`; `408:12 cond-expr arm 1/2`; `409:12 cond-expr arm 2/2`; `413:13 cond-expr arm 1/2`; `413:45 cond-expr arm 2/2`; `418:12 cond-expr arm 1/2`; `419:12 cond-expr arm 2/2`; `445:6 switch arm 1/7`; `446:8 if-path`; `449:15 else-path`; `455:6 switch arm 2/7`; `456:8 if-path`; `459:15 else-path`; `459:15 if-path`; `461:15 else-path`; `467:6 switch arm 3/7`; `468:8 if-path`; `471:15 else-path`; `471:15 if-path`; `475:15 else-path`; `475:15 if-path`; `477:15 else-path`; `483:6 switch arm 4/7`; `484:8 if-path`; `487:15 else-path`; `487:15 if-path`; `490:15 else-path`; `490:15 if-path`; `491:10 if-path`; `495:17 else-path`; `502:6 switch arm 5/7`; `503:8 if-path`; `506:15 else-path`; `506:15 if-path`; `508:15 else-path`; `508:15 if-path`; `510:10 if-path`; `513:17 else-path`; `513:17 if-path`; `515:17 else-path`; `522:6 switch arm 6/7`; `523:8 if-path`; `527:15 else-path`; `533:6 switch arm 7/7`; `534:8 if-path`; `537:15 else-path`; `537:15 if-path`; `539:15 else-path`; `539:15 if-path`; `541:10 if-path`; `543:17 else-path`; `560:6 if-path`; `561:6 if-path`; `562:8 binary-expr arm 1/5`; `563:8 binary-expr arm 2/5`; `564:8 binary-expr arm 3/5`; `565:8 binary-expr arm 4/5`; `566:8 binary-expr arm 5/5`; `573:8 binary-expr arm 1/3`; `574:9 binary-expr arm 2/3`; `574:39 binary-expr arm 3/3`; `577:8 switch arm 1/7`; `581:8 switch arm 2/7`; `585:8 switch arm 3/7`; `589:8 switch arm 4/7`; `593:8 switch arm 5/7`; `594:10 if-path`; `599:8 switch arm 6/7`; `600:10 if-path`; `605:8 switch arm 7/7`; `616:6 switch arm 1/7`; `620:24 cond-expr arm 1/2`; `620:37 cond-expr arm 2/2`; `624:6 switch arm 2/7`; `625:6 switch arm 3/7`; `643:6 switch arm 4/7`; `661:6 switch arm 5/7`; `665:24 cond-expr arm 1/2`; `665:33 cond-expr arm 2/2`; `669:6 switch arm 6/7`; `677:6 switch arm 7/7`; `686:24 cond-expr arm 1/2`; `686:33 cond-expr arm 2/2`; `698:35 cond-expr arm 1/2`; `698:62 cond-expr arm 1/2`; `698:69 cond-expr arm 2/2`; `698:77 cond-expr arm 2/2`; `700:28 cond-expr arm 1/2`; `700:33 cond-expr arm 1/2`; `700:52 cond-expr arm 2/2`; `700:71 cond-expr arm 2/2`; `707:31 cond-expr arm 1/2`; `707:39 cond-expr arm 2/2`; `713:12 cond-expr arm 1/2`; `714:12 cond-expr arm 2/2`; `718:30 cond-expr arm 1/2`; `718:35 cond-expr arm 2/2`; `720:20 cond-expr arm 1/2`; `720:37 cond-expr arm 2/2`; `723:7 binary-expr arm 1/2`; `724:8 binary-expr arm 2/2`; `725:22 cond-expr arm 1/2`; `725:36 cond-expr arm 2/2`; `738:7 binary-expr arm 1/2`; `739:8 binary-expr arm 2/2`; `749:7 binary-expr arm 1/2`; `750:8 binary-expr arm 2/2`

</details>

### `src/onboarding/rfc-009.tsx`

544 uncovered items.

**Bucket 3 — reachable, needs a scenario** · _Onboarding tracks (RFC-007/008/009)_ (544 items)

> RFC-009 track: reachable at `?onboarding=009`, covered by Vitest RFC specs and by no Gherkin scenario.

- **lines** (270): 155–156, 160–162, 170, 174–180, 184–187, 189, 194–198, 200–203, 206, 208–211, 223, 225–229, 231–234, 236–242, 246, 252, 254, 256–257, 259–261, 263, 265, 269–273, 275, 277, 279–282, 284, 286, 288–293, 295, 297, 299–300, 304–307, 309–312, 314–318, 320, 322, 324–325, 329–331, 333–336, 338–343, 345–346, 350–353, 355–358, 360–361, 365–368, 370–371, 375–378, 380–383, 385–389, 391, 393, 395–396, 400–403, 405, 410–411, 413–414, 416–419, 426, 429–430, 432, 434, 437–438, 441–442, 445–446, 449–451, 453, 455–456, 458–459, 464, 466, 471, 477, 482, 484, 490, 494–495, 497–498, 500, 502, 507, 513, 517, 523, 527–528, 534, 538, 543–544, 550, 554, 560–561, 568, 573, 579, 585, 591, 598, 602, 607, 613, 616, 619, 623, 629, 635, 639–640, 646, 652–653, 656, 662, 668, 672, 677, 683, 689, 695, 701, 707, 711, 716, 722, 728, 734, 740, 746, 750, 755, 761, 765–767, 773, 777, 782, 788, 794, 800, 806, 810, 814–816, 818, 834, 838–839, 865–866, 882–883, 898–899, 910
- **functions** (24): `154 drawHeader`; `169 drawRule`; `173 drawKeycapBar`; `193 drawFeedback`; `216 Onboarding009`; `228 (anonymous_5)`; `236 (anonymous_6)`; `237 (anonymous_7)`; `256 (anonymous_8)`; `305 (anonymous_9)`; `334 (anonymous_10)`; `351 (anonymous_11)`; `376 (anonymous_12)`; `416 (anonymous_13)`; `417 (anonymous_14)`; `446 (anonymous_15)`; `449 (anonymous_16)`; `450 (anonymous_17)`; `450 (anonymous_18)`; `497 (anonymous_19)`; `864 (anonymous_20)`; `881 (anonymous_21)`; `897 (anonymous_22)`; `910 (anonymous_23)`
<details><summary><b>branch arms</b> (250) — click to list</summary>

`160:2 if-path`; `177:31 cond-expr arm 1/2`; `177:50 cond-expr arm 2/2`; `179:4 if-path`; `182:10 binary-expr arm 1/2`; `182:21 binary-expr arm 2/2`; `185:4 if-path`; `194:2 if-path`; `196:2 if-path`; `201:2 if-path`; `201:6 binary-expr arm 1/2`; `201:20 binary-expr arm 2/2`; `209:28 cond-expr arm 1/2`; `209:38 cond-expr arm 2/2`; `229:29 cond-expr arm 1/2`; `229:37 cond-expr arm 2/2`; `238:6 if-path`; `238:10 binary-expr arm 1/2`; `238:16 binary-expr arm 2/2`; `239:6 if-path`; `239:10 binary-expr arm 1/2`; `239:16 binary-expr arm 2/2`; `240:6 if-path`; `240:10 binary-expr arm 1/2`; `240:17 binary-expr arm 2/2`; `241:6 if-path`; `241:10 binary-expr arm 1/2`; `241:17 binary-expr arm 2/2`; `247:6 cond-expr arm 1/2`; `248:8 cond-expr arm 1/2`; `249:8 cond-expr arm 2/2`; `250:6 cond-expr arm 2/2`; `254:26 cond-expr arm 1/2`; `254:31 cond-expr arm 1/2`; `254:50 cond-expr arm 2/2`; `254:69 cond-expr arm 2/2`; `258:6 switch arm 1/8`; `259:8 if-path`; `262:15 else-path`; `268:6 switch arm 2/8`; `269:8 if-path`; `270:10 if-path`; `274:17 else-path`; `279:8 if-path`; `280:10 if-path`; `283:17 else-path`; `288:8 if-path`; `289:10 if-path`; `289:14 binary-expr arm 1/2`; `289:33 binary-expr arm 2/2`; `292:17 else-path`; `292:17 if-path`; `294:17 else-path`; `303:6 switch arm 3/8`; `304:8 if-path`; `309:8 if-path`; `314:8 if-path`; `315:34 cond-expr arm 1/2`; `315:42 cond-expr arm 2/2`; `316:10 if-path`; `319:17 else-path`; `328:6 switch arm 4/8`; `329:8 if-path`; `333:8 if-path`; `338:8 if-path`; `349:6 switch arm 5/8`; `350:8 if-path`; `351:43 cond-expr arm 1/2`; `351:51 cond-expr arm 2/2`; `355:8 if-path`; `364:6 switch arm 6/8`; `365:8 if-path`; `374:6 switch arm 7/8`; `375:8 if-path`; `380:8 if-path`; `385:8 if-path`; `387:10 if-path`; `387:14 binary-expr arm 1/2`; `387:39 binary-expr arm 2/2`; `390:17 else-path`; `399:6 switch arm 8/8`; `400:8 if-path`; `418:6 if-path`; `419:6 if-path`; `420:8 binary-expr arm 1/5`; `421:8 binary-expr arm 2/5`; `422:8 binary-expr arm 3/5`; `423:8 binary-expr arm 4/5`; `424:8 binary-expr arm 5/5`; `430:6 if-path`; `434:8 binary-expr arm 1/2`; `435:8 binary-expr arm 2/2`; `437:6 if-path`; `437:10 binary-expr arm 1/3`; `437:21 binary-expr arm 2/3`; `437:42 binary-expr arm 3/3`; `452:6 switch arm 1/8`; `454:6 switch arm 2/8`; `455:8 if-path`; `458:8 if-path`; `465:6 switch arm 3/8`; `470:6 switch arm 4/8`; `476:6 switch arm 5/8`; `481:6 switch arm 6/8`; `483:6 switch arm 7/8`; `489:6 switch arm 8/8`; `494:28 cond-expr arm 1/2`; `494:33 cond-expr arm 2/2`; `495:29 cond-expr arm 1/2`; `495:34 cond-expr arm 2/2`; `501:6 switch arm 1/8`; `504:15 cond-expr arm 1/2`; `504:40 cond-expr arm 2/2`; `505:15 cond-expr arm 1/2`; `505:25 cond-expr arm 2/2`; `509:14 cond-expr arm 1/2`; `510:14 cond-expr arm 2/2`; `514:15 cond-expr arm 1/2`; `514:43 cond-expr arm 2/2`; `519:14 cond-expr arm 1/2`; `520:14 cond-expr arm 2/2`; `524:15 cond-expr arm 1/2`; `524:47 cond-expr arm 2/2`; `530:14 cond-expr arm 1/2`; `531:14 cond-expr arm 2/2`; `537:6 switch arm 2/8`; `540:15 cond-expr arm 1/2`; `540:35 cond-expr arm 2/2`; `543:8 if-path`; `546:16 cond-expr arm 1/2`; `547:16 cond-expr arm 2/2`; `551:17 cond-expr arm 1/2`; `551:45 cond-expr arm 2/2`; `556:16 cond-expr arm 1/2`; `557:16 cond-expr arm 2/2`; `560:10 if-path`; `563:18 cond-expr arm 1/2`; `564:18 cond-expr arm 2/2`; `567:17 else-path`; `568:40 cond-expr arm 1/2`; `568:56 cond-expr arm 2/2`; `572:15 else-path`; `575:16 cond-expr arm 1/2`; `576:16 cond-expr arm 2/2`; `581:16 cond-expr arm 1/2`; `582:16 cond-expr arm 2/2`; `587:16 cond-expr arm 1/2`; `588:16 cond-expr arm 2/2`; `593:16 cond-expr arm 1/2`; `594:16 cond-expr arm 2/2`; `601:6 switch arm 3/8`; `604:15 cond-expr arm 1/2`; `604:38 cond-expr arm 2/2`; `605:15 cond-expr arm 1/2`; `605:25 cond-expr arm 2/2`; `609:14 cond-expr arm 1/2`; `610:14 cond-expr arm 2/2`; `613:34 cond-expr arm 1/2`; `613:50 cond-expr arm 2/2`; `620:15 cond-expr arm 1/2`; `620:43 cond-expr arm 2/2`; `625:14 cond-expr arm 1/2`; `626:14 cond-expr arm 2/2`; `631:14 cond-expr arm 1/2`; `632:14 cond-expr arm 2/2`; `638:6 switch arm 4/8`; `642:14 cond-expr arm 1/2`; `643:14 cond-expr arm 2/2`; `648:14 cond-expr arm 1/2`; `649:14 cond-expr arm 2/2`; `652:34 cond-expr arm 1/2`; `652:47 cond-expr arm 2/2`; `658:14 cond-expr arm 1/2`; `659:14 cond-expr arm 2/2`; `664:14 cond-expr arm 1/2`; `665:14 cond-expr arm 2/2`; `671:6 switch arm 5/8`; `674:15 cond-expr arm 1/2`; `674:38 cond-expr arm 2/2`; `679:14 cond-expr arm 1/2`; `680:14 cond-expr arm 2/2`; `685:14 cond-expr arm 1/2`; `686:14 cond-expr arm 2/2`; `691:14 cond-expr arm 1/2`; `692:14 cond-expr arm 2/2`; `697:14 cond-expr arm 1/2`; `698:14 cond-expr arm 2/2`; `703:14 cond-expr arm 1/2`; `704:14 cond-expr arm 2/2`; `710:6 switch arm 6/8`; `713:15 cond-expr arm 1/2`; `713:37 cond-expr arm 2/2`; `714:15 cond-expr arm 1/2`; `714:25 cond-expr arm 2/2`; `718:14 cond-expr arm 1/2`; `719:14 cond-expr arm 2/2`; `724:14 cond-expr arm 1/2`; `725:14 cond-expr arm 2/2`; `730:14 cond-expr arm 1/2`; `731:14 cond-expr arm 2/2`; `736:14 cond-expr arm 1/2`; `737:14 cond-expr arm 2/2`; `742:14 cond-expr arm 1/2`; `743:14 cond-expr arm 2/2`; `749:6 switch arm 7/8`; `752:15 cond-expr arm 1/2`; `752:33 cond-expr arm 2/2`; `753:15 cond-expr arm 1/2`; `753:25 cond-expr arm 2/2`; `757:14 cond-expr arm 1/2`; `758:14 cond-expr arm 2/2`; `762:15 cond-expr arm 1/2`; `762:47 cond-expr arm 2/2`; `769:14 cond-expr arm 1/2`; `770:14 cond-expr arm 2/2`; `776:6 switch arm 8/8`; `779:15 cond-expr arm 1/2`; `779:34 cond-expr arm 2/2`; `780:15 cond-expr arm 1/2`; `780:24 cond-expr arm 2/2`; `784:14 cond-expr arm 1/2`; `785:14 cond-expr arm 2/2`; `790:14 cond-expr arm 1/2`; `791:14 cond-expr arm 2/2`; `796:14 cond-expr arm 1/2`; `797:14 cond-expr arm 2/2`; `802:14 cond-expr arm 1/2`; `803:14 cond-expr arm 2/2`; `807:15 cond-expr arm 1/2`; `807:40 cond-expr arm 2/2`; `835:6 cond-expr arm 1/2`; `836:6 cond-expr arm 2/2`; `838:27 cond-expr arm 1/2`; `838:44 cond-expr arm 2/2`; `845:25 cond-expr arm 1/2`; `845:33 cond-expr arm 2/2`; `852:25 cond-expr arm 1/2`; `852:30 cond-expr arm 2/2`; `853:28 cond-expr arm 1/2`; `853:66 cond-expr arm 2/2`; `857:7 binary-expr arm 1/2`; `858:8 binary-expr arm 2/2`; `859:22 cond-expr arm 1/2`; `859:37 cond-expr arm 2/2`; `874:7 binary-expr arm 1/2`; `875:8 binary-expr arm 2/2`; `876:22 cond-expr arm 1/2`; `876:34 cond-expr arm 2/2`; `890:7 binary-expr arm 1/2`; `891:8 binary-expr arm 2/2`

</details>

### `src/onboarding/types.ts`

1 uncovered item.

**Bucket 3 — reachable, needs a scenario** · _Onboarding tracks (RFC-007/008/009)_ (1 item)

> Default/fallback in the track descriptor, taken only once a track is mounted.

- **branch arms** (1): `21:2 if-path`

### `src/ui/Dialer.tsx`

2 uncovered items.

**Bucket 2 — defensive / impossible state** (2 items)

> Unexercised default parameter: every call site passes the touch-target bias.

- **branch arms** (2): `29:12 default-arg arm 1/1`; `30:14 default-arg arm 1/1`

### `src/ui/Field.tsx`

5 uncovered items.

**Bucket 2 — defensive / impossible state** (2 items)

> Unexercised default parameter: every call site passes the touch-target bias.

- **branch arms** (2): `55:12 default-arg arm 1/1`; `56:14 default-arg arm 1/1`

**Bucket 2 — defensive / impossible state** (1 item)

> `slack === 0` — the shipped layout always leaves slack, so the divide-by-zero arm cannot be taken.

- **branch arms** (1): `66:38 cond-expr arm 1/2`

**Bucket 3 — reachable, needs a scenario** · _Onboarding tracks (RFC-007/008/009)_ (2 items)

> A digits-only zone (`type="digits"`, `inputMode="numeric"`) is only rendered by the onboarding tracks today.

- **branch arms** (2): `71:21 cond-expr arm 1/2`; `72:26 cond-expr arm 1/2`

### `src/ui/Overlays.tsx`

5 uncovered items.

**Bucket 2 — defensive / impossible state** (1 item)

> `??` fallback for a page index the store always supplies.

- **branch arms** (1): `430:67 binary-expr arm 2/2`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (2 items)

> The keycap set for an empty BULLETIN — an issue with no dossiers.

- **lines** (1): 175
- **branch arms** (1): `174:6 if-path`

**Bucket 3 — reachable, needs a scenario** · _Keyboard / touch_ (2 items)

> The ENVOI keycap on this overlay is never tapped or triggered.

- **lines** (1): 349
- **functions** (1): `349 (anonymous_6)`

### `src/ui/chrome.ts`

25 uncovered items.

**Bucket 1 — dead code** (13 items)

> `checkboxRow()` has no caller in `src/`; it is a shipped, unused page-builder helper.

- **lines** (5): 89–93
- **functions** (1): `81 checkboxRow`
- **branch arms** (7): `87:13 default-arg arm 1/1`; `89:24 cond-expr arm 1/2`; `89:32 cond-expr arm 2/2`; `90:48 cond-expr arm 1/2`; `90:58 cond-expr arm 2/2`; `94:18 cond-expr arm 1/2`; `94:28 cond-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (11 items)

> `??` colour/option fallback or unexercised default parameter: every call site passes the value.

- **branch arms** (11): `67:21 binary-expr arm 2/2`; `126:27 default-arg arm 1/1`; `128:2 if-path`; `129:30 binary-expr arm 2/2`; `159:27 default-arg arm 1/1`; `161:36 binary-expr arm 2/2`; `162:34 binary-expr arm 2/2`; `163:32 binary-expr arm 2/2`; `189:75 default-arg arm 1/1`; `194:24 binary-expr arm 2/2`; `201:66 binary-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (1 item)

> A menu item with no gloss label; every item the pages build has one.

- **branch arms** (1): `62:76 cond-expr arm 2/2`

### `src/ui/display.ts`

18 uncovered items.

**Bucket 1 — dead code** (4 items)

> `baudFromLocation()` is re-exported from `App.tsx` and called by nothing in `src/`.

- **lines** (1): 44
- **functions** (1): `43 baudFromLocation`
- **branch arms** (2): `44:9 binary-expr arm 1/2`; `44:33 binary-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (1 item)

> Unexercised default parameter: every in-app call site passes the argument.

- **branch arms** (1): `78:46 default-arg arm 1/1`

**Bucket 3 — reachable, needs a scenario** · _Terminal settings & boot defaults_ (11 items)

> `e2e/pages/Terminal.ts` always boots with `?baud=off`, so no scenario ever runs the reveal/baud machinery. Nothing parses a numeric `?baud=`, and nothing boots without the parameter at all.

- **lines** (2): 38–39
- **branch arms** (9): `36:2 if-path`; `37:25 binary-expr arm 2/2`; `39:9 binary-expr arm 1/2`; `39:36 binary-expr arm 2/2`; `39:49 cond-expr arm 1/2`; `39:58 cond-expr arm 2/2`; `84:19 binary-expr arm 2/2`; `84:38 cond-expr arm 1/2`; `84:46 cond-expr arm 2/2`

**Bucket 3 — reachable, needs a scenario** · _Terminal settings & boot defaults_ (1 item)

> Turning the progressive reveal back on: `setSkipReveal(false)` is never called.

- **branch arms** (1): `89:59 cond-expr arm 2/2`

**Bucket 4 — user-unreachable** (1 item)

> `localStorage` throws only in Safari private mode; not producible in the Chromium / Pixel-7 projects.

- **lines** (1): 64

### `src/ui/format.ts`

8 uncovered items.

**Bucket 2 — defensive / impossible state** (7 items)

> Unexercised default parameter: every in-app call site passes locale and width.

- **branch arms** (7): `184:51 default-arg arm 1/1`; `208:18 default-arg arm 1/1`; `209:18 default-arg arm 1/1`; `220:18 default-arg arm 1/1`; `221:18 default-arg arm 1/1`; `230:18 default-arg arm 1/1`; `252:30 default-arg arm 1/1`

**Bucket 2 — defensive / impossible state** (1 item)

> A word longer than the column width; no catalog string contains one.

- **branch arms** (1): `194:36 cond-expr arm 2/2`

### `src/ui/mode.ts`

20 uncovered items.

**Bucket 3 — reachable, needs a scenario** · _Handoff_ (9 items)

> Booting with no `?mode=` so the stored `precog.onboarding-done` flag decides: a returning subscriber lands in LIVE. Every scenario pins the mode in the URL.

- **lines** (3): 32–33, 55
- **functions** (1): `31 storedOnboardingDone`
- **branch arms** (5): `34:6 binary-expr arm 1/2`; `35:6 binary-expr arm 2/2`; `52:49 default-arg arm 1/1`; `55:34 cond-expr arm 1/2`; `55:53 cond-expr arm 2/2`

**Bucket 4 — user-unreachable** (10 items)

> `?tutorial=on|off` is a URL-only alias of `?mode=`; no UI affordance produces it and the suite uses `?mode=`.

- **lines** (4): 25–28
- **branch arms** (6): `26:2 if-path`; `26:6 binary-expr arm 1/2`; `26:23 binary-expr arm 2/2`; `27:2 if-path`; `27:6 binary-expr arm 1/2`; `27:22 binary-expr arm 2/2`

**Bucket 4 — user-unreachable** (1 item)

> `localStorage` throws only in private mode; not producible under the Playwright projects.

- **lines** (1): 38

### `src/ui/pages/bureau.ts`

19 uncovered items.

**Bucket 2 — defensive / impossible state** (8 items)

> `unknownCase` / out-of-range view guard: the verb is only offered where the dossier and page exist.

- **lines** (3): 147–149
- **branch arms** (5): `142:2 if-path`; `146:2 if-path`; `288:2 if-path`; `313:2 if-path`; `340:2 if-path`

**Bucket 2 — defensive / impossible state** (1 item)

> `??` fallback for an index the store always supplies.

- **branch arms** (1): `143:41 binary-expr arm 2/2`

**Bucket 3 — reachable, needs a scenario** · _Briefing shifts_ (5 items)

> The RESOLUTION page opened before any issue has been resolved.

- **lines** (4): 384–385, 388–389
- **branch arms** (1): `383:2 if-path`

**Bucket 3 — reachable, needs a scenario** · _LIVE issue resolution_ (4 items)

> The empty-BULLETIN page body and its single SOMMAIRE keycap.

- **lines** (3): 86, 89–90
- **branch arms** (1): `85:2 if-path`

**Bucket 3 — reachable, needs a scenario** · _Kiosque services_ (1 item)

> A journal row for a Kiosque service action, which carries no case ref and falls back to the service label.

- **branch arms** (1): `233:33 binary-expr arm 2/2`

### `src/ui/pages/shared.ts`

6 uncovered items.

**Bucket 2 — defensive / impossible state** (5 items)

> `unknownCase()` is only reached from the `!c` guards above, which are themselves unreachable from the UI.

- **lines** (4): 340–341, 345–346
- **functions** (1): `339 unknownCase`

**Bucket 2 — defensive / impossible state** (1 item)

> Row-budget break: no catalog text overflows the page it is printed on.

- **branch arms** (1): `236:4 if-path`

### `src/ui/pages/terminal.ts`

13 uncovered items.

**Bucket 2 — defensive / impossible state** (6 items)

> Unexercised default parameter: every page builder is called with caps, mode and raffle state.

- **branch arms** (6): `66:23 default-arg arm 1/1`; `67:22 default-arg arm 1/1`; `68:23 default-arg arm 1/1`; `123:23 default-arg arm 1/1`; `124:22 default-arg arm 1/1`; `125:23 default-arg arm 1/1`

**Bucket 2 — defensive / impossible state** (3 items)

> Guard on an inbox item the menu only offers where it exists.

- **branch arms** (3): `165:2 if-path`; `357:2 if-path`; `358:41 binary-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (2 items)

> Exhaustive `switch` default over a closed union of control ids.

- **lines** (1): 453
- **branch arms** (1): `452:4 switch arm 4/4`

**Bucket 3 — reachable, needs a scenario** · _Layer 0_ (2 items)

> The "mailbox empty" row — every junk item deleted.

- **lines** (1): 302
- **branch arms** (1): `301:4 if-path`

### `src/ui/seed.ts`

5 uncovered items.

**Bucket 2 — defensive / impossible state** (1 item)

> Unexercised default parameter: every in-app call site passes `search`.

- **branch arms** (1): `108:49 default-arg arm 1/1`

**Bucket 4 — user-unreachable** (4 items)

> `?entry=` / `?case=` / non-numeric seed params: debug hooks reachable only by hand-editing the query string.

- **branch arms** (4): `60:42 cond-expr arm 2/2`; `66:15 cond-expr arm 1/2`; `84:2 if-path`; `85:2 if-path`

> **`t_612b247c` — all four covered** by `e2e/features/deep-link.feature`.
> Hand-editing the query string is exactly what the suite can do, and the
> rules these arms encode are real contracts: a number the parser cannot read
> is absent rather than an error (`60:42`), and a non-blank `?entry=` /
> `?case=` is carried into the `StartSeed` (`66:15`, `84:2`, `85:2`).

### `src/ui/shortcuts.ts`

6 uncovered items.

**Bucket 2 — defensive / impossible state** (1 item)

> `if (!handler) continue` — every binding in the table has a handler.

- **branch arms** (1): `184:6 if-path`

**Bucket 3 — reachable, needs a scenario** · _Keyboard / touch_ (2 items)

> Enter / Space while the focus sits on an interactive control (a keycap button), which must not fire the Minitel key.

- **lines** (1): 142
- **branch arms** (1): `138:6 if-path`

**Bucket 3 — reachable, needs a scenario** · _Keyboard / touch_ (1 item)

> Pressing a Minitel function key while the `?` info page is open.

- **branch arms** (1): `137:6 if-path`

**Bucket 4 — user-unreachable** (2 items)

> Key auto-repeat and IME composition events: real-user behaviour that Playwright's input API cannot produce.

- **lines** (1): 193
- **branch arms** (1): `192:8 if-path`

### `src/ui/status.ts`

1 uncovered item.

**Bucket 2 — defensive / impossible state** (1 item)

> Unexercised default parameter: every call site passes the channel.

- **branch arms** (1): `155:21 default-arg arm 1/1`

### `src/ui/terminal/KeycapBar.tsx`

6 uncovered items.

**Bucket 2 — defensive / impossible state** (2 items)

> Unexercised default parameter: every call site passes the touch-target bias.

- **branch arms** (2): `118:12 default-arg arm 1/1`; `119:14 default-arg arm 1/1`

**Bucket 2 — defensive / impossible state** (1 item)

> A keycap bar that is not on row 24; the shipped layout only puts one there.

- **branch arms** (1): `45:62 cond-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (1 item)

> `slack === 0` — the shipped layout always leaves slack.

- **branch arms** (1): `136:38 cond-expr arm 1/2`

**Bucket 3 — reachable, needs a scenario** · _Terminal settings & boot defaults_ (2 items)

> `e2e/pages/Terminal.ts` always boots with `?baud=off`, so no scenario ever runs the reveal/baud machinery. Row 24 during a reveal is never rendered.

- **branch arms** (2): `41:2 if-path`; `131:2 if-path`

### `src/ui/terminal/Terminal.tsx`

8 uncovered items.

**Bucket 1 — dead code** (2 items)

> `useRubrique()` is re-exported from `ui/terminal/index.ts` and consumed by nothing.

- **lines** (1): 196
- **functions** (1): `195 useRubrique`

**Bucket 2 — defensive / impossible state** (2 items)

> `??` / `?:` fallback for host state that is always present inside a mounted Host.

- **branch arms** (2): `225:47 binary-expr arm 3/3`; `226:63 cond-expr arm 2/2`

**Bucket 2 — defensive / impossible state** (1 item)

> Unexercised default parameter.

- **branch arms** (1): `208:9 default-arg arm 1/1`

**Bucket 3 — reachable, needs a scenario** · _Terminal settings & boot defaults_ (3 items)

> A `<Page>` that inherits its baud from the `<Terminal>` context instead of overriding it. `e2e/pages/Terminal.ts` always boots with `?baud=off`, so no scenario ever runs the reveal/baud machinery.

> **Corrected by `t_a3bf1a00`: these three are bucket 1, not bucket 3.** Both `<Page>` call sites pass `baud` explicitly, so the alternate arm is dead; see §5(c).

- **branch arms** (3): `224:53 binary-expr arm 1/2`; `224:53 cond-expr arm 2/2`; `224:71 binary-expr arm 2/2`

### `src/ui/terminal/Zone.tsx`

2 uncovered items.

**Bucket 2 — defensive / impossible state** (2 items)

> `?? 2` touch-bias fallback; every `Field` passes the value explicitly.

- **branch arms** (2): `66:32 binary-expr arm 2/2`; `67:36 binary-expr arm 2/2`

## 8. Appendix — the run

```
$ git rev-parse HEAD
64d3eed08db58f86f0de616e8e62ba0eedefc1b6
$ git status --porcelain      # clean
$ pnpm run e2e:coverage       # 607 passed (1.3m), exit 0
```

`nyc`'s own per-file table from that run, verbatim:

```
--------------------|---------|----------|---------|---------|--------------------------------------
File                | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s                    
--------------------|---------|----------|---------|---------|--------------------------------------
All files           |   58.78 |    41.87 |   63.61 |   60.19 |                                      
 src                |   83.84 |    73.94 |   85.71 |   88.32 |                                      
  App.tsx           |    83.7 |    73.94 |   85.71 |    88.2 | 213,356-379,409,422-462              
  main.tsx          |     100 |      100 |     100 |     100 |                                      
 src/game           |   86.79 |    74.32 |   91.93 |   91.34 |                                      
  apparatus.ts      |   42.85 |        0 |      50 |   42.85 | 56-59                                
  caseView.ts       |   93.75 |    85.71 |     100 |     100 | 35                                   
  clock.ts          |     100 |        0 |     100 |     100 | 10                                   
  content.ts        |     100 |      100 |     100 |     100 |                                      
  index.ts          |     100 |      100 |     100 |     100 |                                      
  navigation.ts     |   81.15 |     75.4 |     100 |   89.09 | 111-113,123,144,157                  
  prediction.ts     |   83.33 |    66.66 |     100 |     100 | 49-50                                
  resolution.ts     |      75 |    69.04 |     100 |   77.77 | 50-61,112,140,184                    
  rng.ts            |   46.15 |        0 |   33.33 |      50 | 20-29                                
  services.ts       |   91.66 |    85.71 |     100 |     100 | 191                                  
  store.ts          |   90.33 |    75.86 |   94.44 |   94.75 | ...,778,797-798,843,894-897,943,1150 
 src/game/structure |   28.85 |    16.12 |   26.19 |   30.51 |                                      
  briefing.ts       |   82.35 |    61.53 |   47.05 |   86.66 | 86,117-139,268-274                   
  capabilities.ts   |     100 |       90 |     100 |     100 | 74                                   
  conformance.ts    |    3.03 |        0 |       0 |    3.33 | 156-617,640-687                      
  entry.ts          |      50 |    16.66 |      60 |      50 | 30-35,62,67                          
  graph.ts          |       0 |        0 |       0 |       0 | 26-168                               
  layer0.ts         |   36.84 |     4.34 |    7.69 |   38.88 | 77,191-297                           
  live.ts           |   55.55 |     4.76 |   27.27 |    62.5 | 73,80,86,102,190-196                 
  regions.ts        |      50 |        0 |   33.33 |   57.14 | 43-49                                
  registry.ts       |      50 |      100 |   33.33 |   66.66 | 71,83                                
  thresholds.ts     |     100 |      100 |     100 |     100 |                                      
  types.ts          |      90 |      100 |   83.33 |     100 |                                      
 src/i18n           |   79.16 |    65.71 |   78.94 |   82.81 |                                      
  ids.ts            |     100 |      100 |     100 |     100 |                                      
  index.ts          |   61.53 |    44.44 |      50 |      60 | 65,69-79,150-158                     
  locale.ts         |   88.88 |    69.56 |     100 |   97.36 | 64                                   
 src/onboarding     |    1.84 |     0.45 |    1.21 |    1.93 |                                      
  index.tsx         |       0 |        0 |       0 |       0 | 16-22                                
  rfc-007.tsx       |    1.31 |        0 |       0 |    1.38 | 50-78,87-539                         
  rfc-008.tsx       |    2.14 |        0 |       0 |     2.2 | 108-701                              
  rfc-009.tsx       |    0.69 |        0 |       0 |    0.73 | 155-910                              
  types.ts          |      80 |       75 |     100 |     100 | 21                                   
 src/ui             |   91.66 |    69.02 |   94.59 |   93.39 |                                      
  Dialer.tsx        |     100 |       60 |     100 |     100 | 29-30                                
  Field.tsx         |     100 |    44.44 |     100 |     100 | 55-72                                
  Overlays.tsx      |    97.5 |    96.66 |   91.66 |   97.36 | 175,349                              
  chrome.ts         |   90.16 |    56.81 |      90 |   91.37 | 89-93                                
  display.ts        |   77.27 |    43.47 |   85.71 |      80 | 38-44,64                             
  format.ts         |     100 |       50 |     100 |     100 | 184,194,208-252                      
  keys.ts           |     100 |      100 |     100 |     100 |                                      
  layout.ts         |     100 |      100 |     100 |     100 |                                      
  mode.ts           |      60 |    31.25 |      75 |   57.89 | 25-38,55                             
  seed.ts           |   92.59 |    64.28 |     100 |     100 | 60-66,84-85,108                      
  shortcuts.ts      |   92.45 |     86.2 |     100 |      96 | 142,193                              
  state.ts          |     100 |      100 |     100 |     100 |                                      
  status.ts         |     100 |       90 |     100 |     100 | 155                                  
 src/ui/pages       |   94.41 |    87.71 |   98.48 |   95.93 |                                      
  bureau.ts         |   90.96 |    83.63 |     100 |   93.33 | 86-90,147-149,384-389                
  index.ts          |     100 |      100 |     100 |     100 |                                      
  kiosque.ts        |     100 |      100 |     100 |     100 |                                      
  shared.ts         |   91.07 |    94.73 |   92.85 |   92.45 | 340-346                              
  terminal.ts       |   97.18 |    84.72 |     100 |   98.48 | 302,453                              
 src/ui/terminal    |   96.15 |       75 |   95.23 |   98.61 |                                      
  KeycapBar.tsx     |    93.1 |       70 |     100 |     100 | 41-45,118-136                        
  Terminal.tsx      |   97.22 |    78.57 |    90.9 |   96.96 | 196                                  
  Zone.tsx          |     100 |       75 |     100 |     100 | 66-67                                
--------------------|---------|----------|---------|---------|--------------------------------------
```

Artefacts the run writes: `coverage/index.html`, `coverage/lcov.info`,
`coverage/coverage-final.json` (all gitignored). To reproduce this document's
classification, re-run the command and re-read `coverage-final.json`: the
item set is the two lists the report prints after the table (every uncovered
function by name and declaration line, every uncovered branch arm as
`line:col <kind>`), plus the uncovered statement lines from the table itself.

