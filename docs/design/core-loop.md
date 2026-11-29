# Core loop: consult the half-life (Loop Builder mode)

Method: gameplay-mechanism-designer (qiuaoru-coder/game-design-agent-skills), applied to `docs/premises/ubik-half-life-network.md`.
Status: design hypothesis, unplaytested. The framework structures reasoning; it does not establish fun.

## GMT
- Player goal: extract a true fact from a half-lifer before the line (or the half-lifer) fails.
- Experience goal: guilt-laced dependence; reading degraded pages under a ticking meter.
- Design goal: every rule is legible as a Minitel screen or key.

## Coordinate
- WHAT: information (07) + resource (05) on the half-lifer's remaining span.
- HOW: reveal, consume, lock/remove.
- WHERE: the service page of one half-lifer; carrier = their span counter, shown on the page.

## Chain (adapted, not verbatim from source)
Source rows consulted: H046 (reveal a cell, get neighbouring-danger info, scalar change), H003 (consumable use), H008 (object destruction: detect, scalar change, lock, remove).
Original synthesis: choose question -> pay units (line cost) -> reveal answer page -> half-lifer span decreases (adapted from H046 + H003) -> page quality degrades with span -> at threshold, lock questions -> remove half-lifer (H008).
Carried state per arrow: question list; units; answer text; span; page fidelity; lock flag.

## Loop pattern
Primary: 人情账 (choose, leave a record, delayed response, change future relationship).
Returns to next round: span left (a debt owed to the dead), the log of what you took, fidelity of future answers, who else read the log.
Reset: none within a scenario. Escalation: lower span means worse pages and fewer asks. Exit: question solved, half-lifer removed, or units exhausted.

## Changed decision each round
Last answer lowered fidelity and span, so: ask a sharper question, ask someone else, or spend units on Ubik to restore fidelity (not span).

## Network edge
Half-lifer span -> carrier: page fidelity -> reveal rule -> clue legibility -> player choice.
Player log -> carrier: public message board -> interference (truth + noise + decoy) -> other players' trust.
Check: is noise verifiable by evidence? If only by guessing, cut it.

## Risks
- Span too generous: asking is free, no moral cost.
- Fidelity loss too fast: answers unreadable, feels unfair.
- Ubik repair too strong: removes the dilemma.

## Smallest prototype
One half-lifer, 8 questions of fixed price, a span of 100, fidelity bands at 75/50/25. Success: players hesitate before asking at low span; at least one player stops asking voluntarily.

## Unresolved
- Does span restore ever? (decides debt vs. sacrifice)
- Who writes the decoy pages: GM or other players?
- Next validation step: paper-test the 8-question table with two players and a GM.
