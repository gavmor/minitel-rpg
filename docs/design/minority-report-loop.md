# Minority Report on Teletel: core loop

Status: chosen premise for the POC. Design hypothesis, unplaytested.

Premise: all subscribers use one Teletel service, 3615 PRECOG. Pre-crimes are posted as pages with a name and date. The game is reading, filing, and contesting those pages. At some point your own name appears.

## Affordances (nothing else exists)
Numbered menus + ENVOI; typed fields on form pages; SUITE, RETOUR, SOMMAIRE, GUIDE, REPETITION, CORRECTION, ANNULATION; mailbox, bulletin board, live chat; per-minute cost, timestamps, versioned page numbers.

## Loop: one round = one issue
1. Issue: Bureau posts pages (ID, name, date/time, place code, status PENDING / PREVENTED / OCCURRED).
2. Read: choose a case, ENVOI, SUITE through majority report and the three precog readings. Costs minutes. Every read is logged publicly ("CONSULTE PAR ...").
3. Act: mailbox message, board post, CORRECTION (form, costlier, published), ANNULATION (logged), intervention request (name + code), live chat.
4. Resolve: dates tick; each case resolves against hidden GM truth and the logged actions.
5. Next issue: statuses change, new pages appear, the access log shows who read what.

## Hook
The Bureau predicts from the access log. Reading about a crime makes your name likelier to appear beside it. Pattern: cat-and-mouse (observe habits, generate counter, player varies tactics, system re-adapts).

## Decision each round
Read more (clarity, exposure) / act on partial information / stay quiet and risk being named / contest publicly (visibility).

## Hidden state
Each case is true, false, or self-caused by the prediction. Inferred from page version differences, precog disagreement, and what the log shows.

## Risks
Free reading removes hesitation; punishing log stops reading; unverifiable truth feels arbitrary (each case needs at least one evidence trail).
