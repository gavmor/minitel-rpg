# Userspace Services (`3615` Kiosque) — design spec

Status: concept & systems design, ready for review.

## Premise

A real Minitel was never a single-purpose terminal; it was a dial-up **kiosque** (`3615 <CODE>`). Right now, `3615 PRECOG` treats the Bureau's dashboard as the entire universe—every problem is solved by pressing one of three Bureau buttons (`INTERVENTION`, `CORRECTION`, `ANNULATION`).

Adding a **disconnect / dialer** (`CONNEXION/FIN` → `3615 ____`) lets the player log out of `3615 PRECOG` and dial ordinary French Teletel services that act as **stubs for real-world activity**: calling a cab, ordering flowers, booking a training session, looking someone up in the electronic phone book.

This preserves the repository's core rule (*"No world outside the terminal: every scene is a 40×25 screen, every verb a Minitel key"*) while opening the physical city behind the glass—and creating a real alternative to leaving your name in the Bureau's public access log.

---

## Navigation: Logging out to the Kiosque

- From `3615 PRECOG`'s `SOMMAIRE`, a new menu entry (`Déconnexion — 3615 Kiosque` / `Log out — 3615 Kiosque`) disconnects from the Bureau and opens the **Kiosque** page (`KIOSQUE`).
- The Kiosque is a 40×25 France Télécom dialer screen:
  - A `3615` code input field (so players can dial codes they discover in dossiers, readings, or the directory), **plus** a short numbered menu of known services.
  - All services share the player's connection `units` (minutes on the France Télécom line).
  - Disconnecting from `3615 PRECOG` does **not** end the current issue; you can hop freely between `3615 PRECOG` and userspace services until you close the issue.

---

## Starter Userspace Services (1-screen Minitel stubs)

Every userspace service is a single 40×25 form (same pattern as `MESSAGE` / `INTERVENTION`) that costs `units`, prints a terse Teletel confirmation receipt, and records a structured `WorldAction` in the game store.

| Code | Service | Real-world stub | Effect tag | Bureau access-log trace? |
| --- | --- | --- | --- | --- |
| `3611 ANNU` | *Annuaire électronique* | Look up a name or place code → registered address, place code, occupation | `LOOKUP` | **None** |
| `3615 TAXI` | *Allô Taxi* | Dispatch a cab to a place code & time (for a subject or for `DURAND`) | `RELOCATE` / `ALIBI` | **None** |
| `3615 FLEURS` | *Téléfleurs* | Send flowers + short card to a name, place code & time | `WITNESS` / `DISTRACT` | **None** |
| `3615 STAGE` | *Formation / Habilitation* | Book a witnessed training session (for `DURAND` or another name) — *also a candidate home for the tutorial* | `ALIBI` / `SCHEDULE` | **None** |

*(Later issues can add services discovered through play—e.g. `3615 SNCF` for leaving town, `3615 MESS` for anonymous tip-offs—and escalate the Bureau's cat-and-mouse loop by eventually auditing France Télécom billing if you overuse one code.)*

---

## Rule-driven vs. Puzzle-driven: thinking it through

When the player sends flowers to `PL. 75015-C` at `19:35` and then closes the issue, **how does `resolveCase()` decide what happened?** There are three ways to design that engine:

### 1. Purely rule-driven (systemic / physics-like)
Every userspace service has a fixed mechanical rule that applies uniformly to *all* cases, just like *Portal*'s physics engine:
- `TAXI` at `(place, time)` always disrupts a `TRUE` crime at that place/time.
- `FLEURS` at `(place, time)` always places a witness there.
- `STAGE` for `DURAND` at `time` always creates an alibi.

**Worked example:**
- `PC-4417` (`MARCHAND`, `TRUE`, `12/03 19:40`, `PL. 75015-C`) → calling `3615 TAXI` or `3615 FLEURS` to `PL. 75015-C` around `19:40` prevents it with **0% Bureau risk** (no `INTERVENTION` logged).

**Strengths:**
- Scales to unlimited/procedural cases.
- Rewards player improvisation—if you understand the rule, your plan works.

**Failure mode ("Strategic collapse"):**
- If `3615 FLEURS` prevents *every* `TRUE` crime with zero Bureau risk, the optimal strategy collapses to: *"never use `INTERVENTION`, just spam `3615 FLEURS` on every pending address."* Every service stops feeling distinct.

---

### 2. Purely puzzle-driven (authored / adventure-game-like)
Each case has hand-scripted triggers written specifically for that story:
- `PC-4417` (`MARCHAND`): He goes upstairs to confront his neighbour at `19:40`. *Only* `3615 FLEURS` sent to the neighbour at `19:35` puts a courier on the landing; `3615 TAXI` does nothing because *"Marchand didn't call a cab."*
- `PC-4418` (`VERMEIL`): *Only* `3611 ANNU` exposes that she works at `75012` (proving `PL. 92044-A` was fabricated).
- `PC-4419` (`TOUSSAINT`): *No* userspace service stops a `SELF_CAUSED` loop once read; only `ANNULATION` works.

**Strengths:**
- Rich, memorable, story-specific solutions; impossible to cheese with one spam verb.

**Failure mode ("Moon logic" / brittle authoring):**
- If a player has a completely reasonable idea (*"I'll book Marchand a taxi at 19:10 so he misses his window"*) and the game silently ignores it because only flowers were scripted, the world feels fake and frustrating.
- Doesn't scale well to procedurally generated or open-ended sandbox issues.

---

### 3. Recommended synthesis: Systemic verbs + Case traits (how *Portal* & *Hitman* do it)

Separate **what a service does** (systemic, predictable rules) from **what a case is vulnerable to** (small, readable traits on `PrecogCase`, grounded in the prose):

1. **Every service produces one clear, systemic world effect:**
   - `3611 ANNU` → returns a **Directory Record** (`name`, `place`, `occupation`). Never modifies resolution directly; gives you **clean intelligence** outside `3615 PRECOG`'s access log.
   - `3615 FLEURS` → places a **`WITNESS`** at `(place, time window)`.
   - `3615 TAXI` → creates a **`RELOCATE`** at `(place, time window)` (or **`ALIBI`** if booked for `DURAND`).
   - `3615 STAGE` → creates a witnessed **`ALIBI`** / **`SCHEDULE`** conflict for `(name, time window)`.

2. **Every `PrecogCase` declares 1–2 readable traits** (which the precog readings naturally telegraph!):
   - `setting`: `'PRIVATE'` (needs isolation—disrupted by `WITNESS`, e.g. `FLEURS`) vs. `'PUBLIC'` (witnesses don't stop it—needs `INTERVENTION` or `RELOCATE`).
   - `timing`: `datetime` + `place` (world actions must match the place and fall within a clean window, e.g. `±30 min`).
   - `directory`: optional `3611 ANNU` entry (for `FALSE` cases, the directory's real place/occupation contradicts the amended dossier!).

3. **How the four Issue 1 cases play under this hybrid:**
   - **`PC-4417` (`MARCHAND`, `TRUE`, `PRIVATE` stairway at `19:40`):**
     - *Official route:* `INTERVENTION` on `3615 PRECOG` (`3 min`, `+15%` Bureau risk).
     - *Userspace route:* `3615 FLEURS` to `PL. 75015-C` (`19:10–19:40`) puts a `WITNESS` on the landing (`5 min`, **0% Bureau risk**). Costs more minutes, leaves no Bureau trace!
   - **`PC-4418` (`VERMEIL`, `FALSE`, amended to `PL. 92044-A`):**
     - *Official route:* Read on `3615 PRECOG` (`2 min`, `+12%` risk) → see V3 amendments + 2 minority reports → `CORRECTION` (`6 min`, `+20%` risk).
     - *Userspace assist:* Check `VERMEIL, SOLANGE` in `3611 ANNU` (`1 min`, **0% risk**) → see she lives/works at `PL. 75012-B`, confirming the bulletin's `PL. 92044-A` is bogus *before* you ever pay read exposure on `3615 PRECOG`! (You still need `CORRECTION` to officially withdraw the Bureau page.)
   - **`PC-4419` (`TOUSSAINT`, `SELF_CAUSED`):**
     - Userspace stubs cannot un-ring the bell once the page is read; only `ANNULATION` (or leaving it unread) prevents it.
   - **Player dossier (organic Call-to-Adventure in Issue 2+, `SELF_CAUSED` — under the name entered in the Layer 0 sweepstakes, default `DURAND`):**
     - *Official route:* `ANNULATION` (or don't open it).
     - *Userspace route:* Book `3615 STAGE` or `3615 TAXI` for your own name at the predicted time to establish an **`ALIBI`** (even if you *did* open your own page out of curiosity!).

**Why this hybrid avoids both traps:**
- **No spam collapse:** `FLEURS` only stops `PRIVATE` crimes; `ANNU` gives intel but doesn't withdraw a `FALSE` page; `STAGE`/`TAXI` create alibis/relocations; and userspace actions cost **more minutes** than Bureau buttons, trading phone-bill units for stealth.
- **No moon logic:** Any action whose systemic tag matches the case's traits works consistently across both hand-authored and future issues, and `RESOLUTION` prints a clear reason (*"Delivery witness on scene at 19:35. Offence averted."*).

---

## Relationship to Onboarding (`docs/design/tutorial.md`)

The 3-layer OS-mode onboarding (`INBOX_CHECK` → `BRIEFING` → `LIVE`) integrates userspace services naturally without needing a separate Kiosque tutorial:

1. **Layer 0 (`INBOX_CHECK` — GUI basics & Kiosque foreshadowing):**
   - The player starts on a shared terminal clogged with consumer `3615` junk mail and a `Grand Tirage 3615` sweepstakes form.
   - This establishes on frame one that the terminal is a multi-service network, not a single-purpose Bureau box.
   - One of the junk-mail flyers directly foreshadows a real Kiosque service (e.g., an ad for `3615 FLEURS` or `3615 TAXI` alongside the homeostatic coffee-maker)—a mundane ad the player deletes as clutter, then remembers later when they need an off-log tactic.
2. **Layer 1 (`BRIEFING` 1–3 — Vallois's desk handoff):**
   - Outgoing desk chief Vallois walks the player through the three official `3615 PRECOG` verbs (`INTERVENTION`, `CORRECTION`, `ANNULATION` + `ACCESS LOG`) and hands over the desk cleanly.
3. **Layer 2 (`LIVE` sandbox → organic Call-to-Adventure):**
   - On handoff to `LIVE` Issue 1 (`PC-4417..4419`), `Déconnexion — 3615 Kiosque` unlocks on `SOMMAIRE`, turning Issue 1 into a genuine sandbox of official vs. off-log tactics (`3611 ANNU`, `3615 TAXI`, `3615 FLEURS`, `3615 STAGE`) *before* the player's sweepstakes name surfaces organically on a Precrime dossier in Issue 2+.

---

## Core architecture sketch (`src/game/`)

Everything stays framework-agnostic and `TextRef`-based:

- **`WorldAction` (new type in `src/game/types.ts`):**
  ```ts
  export type UserspaceService = 'ANNU' | 'TAXI' | 'FLEURS' | 'STAGE';
  export type WorldEffect = 'LOOKUP' | 'WITNESS' | 'RELOCATE' | 'ALIBI';

  export interface WorldAction {
    seq: number;
    issue: number;
    service: UserspaceService;
    effect: WorldEffect;
    targetName: string;
    place: string;
    datetime: string;
    timestamp: string;
  }
  ```
- **New `PageId`s:** `'KIOSQUE'`, `'SERVICE_ANNU'`, `'SERVICE_TAXI'`, `'SERVICE_FLEURS'`, `'SERVICE_STAGE'`.
- **Store additions (`src/game/store.ts`):**
  - `worldActions: Signal<WorldAction[]>` (filtered by `issue` inside `caseActivity()`).
  - Pure lookup helper `lookupDirectory(query)` against seeded subscriber records (returns `DirectoryEntry[]`, costs `1 min`, logs nothing to `accessLog`).
  - `submitWorldAction(service, { targetName, place, datetime })` (charges service tariff, appends to `worldActions`, logs nothing to `accessLog`).
- **Resolution (`src/game/resolution.ts`):**
  - `CaseActivity` gains `witnessed: boolean`, `relocated: boolean`, `alibi: boolean`.
  - `resolveCase()` checks those alongside `validIntervention`, `corrected`, `annulled`, returning dedicated `TextRef` reasons for each userspace outcome.

---

## Open questions

1. **Hybrid engine check:** Does the **"Systemic verbs + Case traits"** model make sense for how `3615 TAXI`, `3615 FLEURS`, `3615 STAGE`, and `3611 ANNU` should interact with `resolveCase()`?
2. **Billing / surveillance escalation:** Should userspace services always have **0% Bureau risk** (pure trade of extra minutes for stealth), or should heavy userspace activity eventually draw Bureau attention in later issues?
3. **Layer 0 flyer swap:** Which starter service should the Layer 0 junk-mail flyer foreshadow—`3615 FLEURS` (directly actionable on `PC-4417` in Issue 1) or `3615 TAXI`?
