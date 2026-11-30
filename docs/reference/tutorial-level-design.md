# Tutorial Level Design — Literature Reference

> **Sources:** Synthesized from the local Calibre library (`lib-of-al`), primarily:
> - *Practical Game Design* — Adam Kramarzewski & Ennio De Nucci (Packt, 2018) [`#1760`]
> - *Fundamentals of Game Design, Third Edition* — Ernest Adams (2019) [`#1802`]
> - *Play to Learn* — Sharon Boller & Karl Kapp (2017) [`#1766`]
> - *Every Game Is an Island* — Riccardo Fassone (2016) [`#1767`]

---

## 1. Core Principle: Teach Through Play, Not Text

* **"Tell me and I forget, show me and I may remember, involve me and I learn."** (*Practical Game Design*)
  * A tutorial made of walls of text or sequential dialogue boxes fails—the more text a player is forced to read in quick succession, the less they retain.
* **Teach in context, right before use.** Explaining a mechanic without giving the player an immediate, relevant scenario to experiment with it (e.g., explaining how to parry before the player has a shield) ensures they will forget it by the time it matters (*Practical Game Design*).
* **Reduce tutorial load through good design.** Immediate goal clarity, clear gameplay/UI feedback, and legible affordances allow well-crafted mechanics to explain themselves in action (*Practical Game Design*; *Every Game Is an Island*).
* **Respect existing UI conventions.** If a genre convention exists, use it; if you invent a new UI or control scheme, you must build a more detailed tutorial and playtest it with both novices and experienced players (*Fundamentals of Game Design*, Ch. 12).

---

## 2. What to Teach (and What to Leave Out)

* **Teach atomic actions, not high-level strategies.** (*Fundamentals of Game Design*, Ch. 13 & 16)
  * Games present *explicit* challenges (victory conditions and low-level/atomic controls) and leave intermediate strategies as *implicit* challenges.
  * Tutorials should introduce each individual action/control and its direct effect, **not** how to combine them—let players work out combinations and tactics on their own.
* **Introduce features in an orderly sequence.** Start with the most general, frequently used actions and progress to more specialized, less frequent ones (*Fundamentals*, Ch. 16).
* **Disable unintroduced features.** Don't make all mechanics available at once; accidentally triggering an unexplained maneuver creates confusion. Unlock features as the tutorial introduces them (*Fundamentals*, Ch. 16).
* **Pace complex interfaces across multiple stages.** For deep UIs or economies, spread onboarding across two or three early levels instead of front-loading everything (*Fundamentals*, Ch. 16).
* **Make goals and scoring transparent.** In the opening tutorial, make win conditions and how player actions affect progress/score unmistakable, and foster a **mastery orientation** (improving skill) rather than early punishment (*Play to Learn*, Ch. 7).

---

## 3. Formats & In-Game Teaching Techniques

* **Explicit vs. Implicit tutorials** (*Fundamentals*, Ch. 16):
  * *Explicit:* A separate, optional training mode/level outside the main campaign (e.g., a training camp).
  * *Implicit:* The opening level(s) of the game itself, carefully crafted so the player learns naturally as they play.
* **Beginner's training (ring-fenced):** Gives full control over game state and gates progress until each task is completed. Keep it brisk—never lock controls for 20 seconds while an NPC lectures (*Practical Game Design*).
* **Context-sensitive triggers:** Break teaching into small chunks triggered by player state rather than firing everything upfront (e.g., only surfacing a crafting/fusion tip once the player has enough items and hasn't tried it yet) (*Practical Game Design*).
* **Optional training segments:** Side-quests, practice areas, or "learn more" prompts that veterans can bypass, paired with fail-safes in case a player skips prematurely (*Practical Game Design*).
* **Visual UI callouts:** Highlight referenced UI elements with an arrow, glow, or visual marker whenever explanatory text or a mentor refers to them—never make the player hunt across the screen (*Fundamentals*, Ch. 16).

---

## 4. Safe Failure & Respecting Experienced Players

* **Zero penalty for failure.** A tutorial level is *not* just a short, easy level—ordinary costs of mistakes (death, resource loss, setbacks) should be turned off so players can retry freely until the mechanic clicks (*Fundamentals*, Ch. 16). Adams also notes (Ch. 4) that "learn-by-dying" alienates players who want to know what is expected before taking risks.
* **Make tutorials optional (or rapidly skippable).** One of Adams's explicit *Design Rules* (Ch. 16): always allow experienced players to skip tutorial levels or dismiss mentor prompts/narration quickly.
* **Match onboarding to player commitment.** In free or low-commitment games, players can bounce within seconds—the tutorial must be fun, accessible, and promising right away (*Practical Game Design*).

---

## 5. Production Timing: "Start from the Middle"

Both *Fundamentals of Game Design* (Ch. 2) and *Practical Game Design* ("Pick the right moment to work on tutorials" & "Start from the middle") give the same workflow advice:

* **Don't build the tutorial first.** Start level design partway through the game (e.g., Level 3–4), where core mechanics are fully expressed at medium difficulty, then dial down for the opening once mechanics stabilize.
* **Build a tutorial plan.** Map a timeline of player progression against your list of core mechanics, assign a teaching technique to each, and verify you aren't clustering unrelated concepts together.

---

## 6. Out-of-Gameplay Support (Secondary Only)

*Practical Game Design* treats out-of-gameplay instruction as strictly supplementary—never a prerequisite for playing:

* **State-aware loading tips:** Tailor hints to current progression so late-game players aren't shown basic controls and beginners aren't shown endgame combos.
* **In-game knowledge banks / codices:** Keep reference material accessible inside the game without forcing players to leave it (*Practical Game Design*; *Fundamentals*, Ch. 16).
* **Skip standalone manuals:** Channel that effort directly into in-game teaching.

---

## Quick Review Checklist

- [ ] Is each mechanic introduced immediately before a safe space to practice it?
- [ ] Are unintroduced features/controls disabled until taught?
- [ ] Does the tutorial teach atomic actions while leaving combinations/tactics to discovery?
- [ ] Are referenced UI elements visually highlighted rather than only described in text?
- [ ] Are failure penalties disabled during tutorial beats?
- [ ] Can experienced players skip or breeze through without locked-control delays?
- [ ] Are win conditions and progress/scoring feedback immediately clear?
