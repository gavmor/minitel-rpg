# Worldbuilding in Tutorials — Tools & Approaches

> **Sources:** Synthesized from the local Calibre library (`lib-of-al`) and diegetic onboarding literature:
> - *Kobold Guide to Game Design: Adventures* — Wolfgang Baur, Nicolas Logue et al. (2017) [`#1932`] (Ch. 5 *Worldbuilding*, Ch. 9 *Stagecraft*)
> - *Fundamentals of Game Design, Third Edition* — Ernest Adams (2019) [`#1802`] (Ch. 8 *Game Worlds*)
> - *Practical Game Design* — Adam Kramarzewski & Ennio De Nucci (Packt, 2018) [`#1760`]
> - *Storytelling in Video Games* — Amy M. Green (2017) [`#1763`]
> - Diegetic onboarding design patterns (*Portal*, *Dark Souls*, *Subnautica*, *Dead Space*)

---

## 1. Core Principles

* **"Hide your work; let players skim the cream."** (*Kobold Guide: Adventures*, Ch. 5) — Do the deep worldbuilding behind the scenes so every detail has internal logic, then surface only the sharpest ~10%. Never dump backstory in lumps; players are there for **action and character first, setting second**.
* **"The-same-but-different" hook.** (*Kobold Guide: Adventures*, Ch. 5) — Anchor the opening in a core concept that is immediately graspable yet distinctive. Avoid both generic clichés and jargon-heavy exposition that demands a glossary before play begins.
* **The world must serve the mechanics.** (*Fundamentals of Game Design*, Ch. 8) — A game world's physical, temporal, cultural, emotional, and ethical dimensions should motivate and justify *why* the mechanics work the way they do.
* **Start with an inciting incident, not exposition.** (*Kobold Guide: Adventures*, Ch. 9) — Frame the tutorial around a concrete, immediate dramatic conflict ("the pebble that starts the avalanche") so learning controls feels like reacting to the world.

---

## 2. Approaches & Tools

### A. Diegetic Framing (Give the Tutorial an In-World Reason to Exist)
Instead of a detached "Tutorial Mode," bake onboarding into the fiction:
* **Training / Calibration / Intake:** *Portal*'s Aperture test chambers or a terminal boot/orientation sequence—constrained rooms and system prompts become worldbuilding rather than UI intrusion.
* **Crisis / Recovery:** *Subnautica*'s damaged lifepod or waking up stripped of gear—every repair or survival step teaches a core loop while establishing stakes and tone.
* **Ludonarrative resonance:** Align the player's unfamiliarity with the protagonist's situation (a newcomer, trainee, amnesiac, or someone operating unfamiliar equipment).

### B. The "Teach–Practice–Test" Narrative Loop
Embed each mechanic inside a micro-story beat:
1. **World problem (Setup):** The setting poses a concrete, in-world obstacle (*"The relay is dead; restore power"*).
2. **Scoped space (Teach):** The immediate area contains *only* the tool or interface needed to solve it.
3. **Safe interaction (Practice):** Zero fail-state; the player tests the action and watches the world respond.
4. **Consequence (Test):** The space opens up or pressure arrives, requiring the same mechanic with real stakes.

### C. Diegetic Artifacts as Dual-Purpose Manuals
Replace pause-menu tutorials and lore dumps with in-world artifacts that simultaneously **teach a mechanic** and **reveal who came before**:
* Field manuals, terminal readouts, system error messages, graffiti, or a predecessor's notes.
* Example: A half-corrupted operator's memo explaining a command/mechanic while hinting at the bureaucracy, danger, or fate of the previous user.

### D. Progressive World Disclosure ("Iceberg" Layering)
Layer tutorial worldbuilding so nobody is overwhelmed while curious players are rewarded:
1. **Surface (Mandatory):** What you need *right now* to act—clear goal, immediate tone, one unmistakable setting hook.
2. **Ambient (Environmental):** Overheard chatter, signage, UI voice/formatting, wear-and-tear, and soundscapes that imply a larger society without pausing play.
3. **Deep (Optional):** Inspectable objects, codex/terminal entries, or side interactions for players who want to dig deeper.

### E. Interface-as-Worldbuilding
* Treat the **UI itself** as an in-world artifact: terminology, error messages, menus, latency, branding, and phrasing communicate the culture, era, and power structure of the setting before a single paragraph of backstory is written.
* Pair with **visual/environmental breadcrumbs** (contrast, lighting, visual hierarchy, or highlighted prompts) so players never miss a mechanic because the diegetic framing was too subtle.

---

## 3. Common Pitfalls

* **The "Too Subtle" trap:** Purely diegetic cues can cause players to overlook a core mechanic. Always pair subtle world clues with a timed or state-triggered fallback hint if the player stalls.
* **The "Lore Tax":** Never gate basic controls behind multi-screen backstory. Earn curiosity through play first, then reward it with lore.
* **Tone/mechanic mismatch:** If the opening text promises urgency or danger while the tutorial forces slow, passive lecturing, immersion breaks immediately.

---

## Quick Design Check

- [ ] Does the tutorial have an in-world reason for its constraints and prompts?
- [ ] Does every diegetic note/artifact teach a mechanic *or* advance an immediate question (ideally both)?
- [ ] Is mandatory exposition kept minimal (~10% rule), with deeper lore tucked into optional inspection?
- [ ] Does the UI's own voice, formatting, and feedback reinforce the setting's culture and era?
- [ ] If a player misses a subtle world clue, is there a graceful fallback hint?
