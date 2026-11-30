# Onboarding & Operating Modes — Design Spec

Status: 3-layer OS-mode architecture (Layer 0 GUI basics → Layer 1 Vallois's desk handoff → Layer 2 Live sandbox & organic Call-to-Adventure).

References:
- `docs/reference/tutorial-level-design.md` (synthesized from *Practical Game Design*, *Fundamentals of Game Design*, *Play to Learn*, *Every Game Is an Island*).
- `docs/reference/environmental-storytelling.md` & `docs/reference/tutorial-worldbuilding.md`.
- `docs/design/userspace-services.md` (`3615` Kiosque userspace services unlocked in `LIVE` mode).
- Philip K. Dick, *The Minority Report* (institutional handoff) & *Ubik* (consumer noise on the same network).

---

## Architecture: Operating Modes, Not a Tutorial Module

Instead of a bolted-on `tutorial` subsystem, `3615 PRECOG` runs on a single operating system whose behavior is modified by its active **`ServiceMode`**:

1. **`INBOX_CHECK` (Layer 0 — Elementary GUI basics, zero plot):**
   - Teaches the raw Minitel-on-PC controls before any precog or crime appears.
   - **Fictional framing:** You sit down at a shared terminal clogged with tacky 1980s Teletel junk mail and a cheesy sweepstakes popup.
   - **Tasks:**
     - Open the mailbox from `SOMMAIRE` (**menu select + `ENVOI`**).
     - Read a 2-page junk-mail flyer (**paging with `SUITE` / `RETOUR`**) and clear the junk mail (**`ANNULATION`**).
     - Open the **Grand Tirage / Sweepstakes** form, type **your own name**, and submit (**data entry + `ENVOI`**). This sets your live `subscriberName` for the rest of the game (defaulting to `DURAND` if skipped).
   - Completing both tasks transitions the OS to `BRIEFING` Stage 1.

2. **`BRIEFING` Stages 1–3 (Layer 1 — Vallois's desk handoff, game rules):**
   - Now that the player already knows how to navigate, page, cancel, and fill forms, outgoing desk chief **Vallois** (working name) focuses purely on how Precrime works—one atomic verb per shift:
     - **Stage 1 (`PC-4410`, `BERNARD, LUC`, `TRUE`):** Read report + 3 agreeing precogs → `INTERVENTION`.
     - **Stage 2 (`PC-4411`, `MOREL, JEANNE`, `FALSE`):** Version drift + 2 dissenting precogs → `CORRECTION` (*"The system does not err, it amends"*).
     - **Stage 3 (`PC-4412`, `LAMBERT, PAUL`, `SELF_CAUSED`):** `ACCESS LOG` unlocks with a pre-existing `CONSULTE PAR LAMBERT` entry → `ANNULATION`.
   - Zero-penalty retries (`units` restored), `GUIDE` free, `predictionRisk()` paused, and newly unlocked footer hints highlighted in yellow.
   - **Clean handoff:** Passing Stage 3 switches the OS cleanly to `LIVE` mode—**no forced `PC-4416` (`DURAND`) yet**. Vallois signs off and leaves the desk to you.

3. **`LIVE` (Layer 2 — Sandbox → Organic Call-to-Adventure):**
   - **Issue 1 (`PC-4417`, `PC-4418`, `PC-4419`):** Full service, all verbs and mailbox unlocked, `predictionRisk()` active, and `Déconnexion — 3615 Kiosque` opens up off-log userspace services (`docs/design/userspace-services.md`, foreshadowed by Layer 0's consumer `3615` junk mail). The player juggles a full multi-file issue on their own, managing their 30-minute budget and deciding what to read or leave unread.
   - **Issue 2+:** The player's own name (entered during the Layer 0 sweepstakes!) surfaces organically on a `SELF_CAUSED` Precrime dossier as a real consequence of their live Access Log consultations.

---

## Skipping & Persistence

* Experienced players can jump straight to `LIVE` mode at any time via `SOMMAIRE` (`Passer la prise en main` / `Skip onboarding`), `?mode=live` (or `?tutorial=off`), or `localStorage` (`precog.onboarding-done`).
* Browser storage & URL parsing live in `src/ui/mode.ts` alongside `src/ui/display.ts`, keeping `src/game/` 100% pure and headless.
* All dossier & junk-mail content lives together in `src/game/content.ts`.
