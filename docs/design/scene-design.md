# Scene Design & Environmental Storytelling: Missing Affordances

Status: Architecture & Design Principle
Date: 2026-12-01

## 1. Thesis: Patronizing Text Is a Missing-Scene Bug

When a 40×25 Minitel screen tells the player:

- *"Calls outside 3615 PRECOG leave no Bureau access-log trace."*
- *"Sends a courier to the place code — puts a witness on scene."*
- *"Dispatches a cab to the place code (or books an alibi under your name)."*
- *"Books a witnessed training session — establishes an alibi."*

that is **not** merely a copywriting or `i18n` tone problem. Rewriting those strings to sound colder without changing the game just replaces a patronizing tutorial with an opaque guessing game.

Those lines exist because **the game is missing the scenes and environmental affordances that would let the player deduce each rule themselves**.

> **Design Rule:** Never delete an explanatory line until the *scene pair* that makes the rule observable through play is actually built.

## 2. Theoretical Grounding

1. **Don Carson — *Environmental Storytelling* (2000):**
   Show cause and effect in the environment rather than hanging signage. A knocked-over chair communicates a struggle; a signed delivery receipt on a closed case communicates a witness.
2. **Henry Jenkins — *Game Design as Narrative Architecture* (2004):**
   *Embedded narrative* works only when the player performs the detective work of linking separated records. Stating the exploit on the service screen collapses an embedded discovery into a tooltip.
3. **Harvey Smith & Matthias Worch — *What Happened Here?* (GDC 2010):**
   Arrange **incomplete, diegetically honest artifacts** across scenes so the player's own pattern-matching closes the gap (*player-completed meaning*). Every screen must pass the **in-world authorship test**: who in 1986 France paid 40×25 screen space to print this?
4. **Lucas Pope — *Papers, Please* / *Return of the Obra Dinn*:**
   **Institutional indifference + friction** is the teacher. The machine never explains its own loopholes or praises the player; the player discovers the gap between institutions by operating them and watching what changes (and what does not change) in the records.

## 3. The Scene-Design Unit: Setup → Friction → Payoff

Every mechanical rule in **3615 PRECOG** must be taught by a **three-beat scene chain** rather than a sentence:

1. **Setup Scene (Plant the artifact):** An indifferent 1986 host, archived file, amendment, or reading displays a concrete institutional fact (no mechanical jargon).
2. **Friction / Observation Scene (Make cause & effect visible):** The player performs an action or inspects a second record and *sees* the physical/institutional consequence (a meter ticks or holds at `0 mn`; a log entry appears or conspicuously does *not* appear; a closed case shows *why* an offence aborted).
3. **Payoff Scene (Player-completed exploit):** In live play, the player combines the two facts on their own to solve a case or protect themselves.

## 4. Missing Affordances & Scene Matrix

| Rule | Current Crutch (to remove once scenes exist) | Missing Affordance | Setup Scene (Plant) | Friction / Observation Scene | Payoff Scene (Live Exploit) |
|---|---|---|---|---|---|
| **1. Elementary Minitel verbs** (`ENVOI`, `SUITE`/`RETOUR`, `<Zone>` + `CORR.`/`ANNUL.`, `SOMMAIRE`, `<Dialer>`) | Inline key hints & instructional Row 0 sentences | Constrained single-verb artifacts with progressive Row 24 `<KeycapBar>` lighting | Cold-boot / local domestic artifact at `LOCAL · 0 mn` | Inert keys emit bare machine state (`INACTIF`, `DEBUT`, `FIN`, `REFUSE`); only valid Row 24 pills light up | Effortless desktop & one-finger touch operation across all hosts |
| **2. `LOCAL 0 mn` vs. Toll-free `3611` vs. Metered `3615`** | Tariff prose & warning banners | Offline transmission refusal + toll-free `3611` host (`tollFree: true`) + first visible `-1 mn` tick | Attempted transmission on `LOCAL` (`HORS LIGNE — NON TRANSMIS`, `0 mn`) | Dial `3611` (`0 mn` holds steady on live carrier), then dial `3615` (meter flips `COMPTEUR ACTIF` and ticks `-1 mn`) | Player budgets minutes instinctively and uses `ANNULATION` as a free escape |
| **3. Bureau Access Log & Self-Incrimination** | *"Every consultation is entered in the log"* repeated on multiple screens | Immediate visual link between opening a file and seeing your own name stamped at the bottom of `JOURNAL D'ACCES` | `BRIEFING 3` (`PC-4412`) shows `LAMBERT` in `JOURNAL D'ACCES` right beside his self-caused prediction | Player opens a file, then visits `JOURNAL D'ACCES` and sees their own `subscriberName` freshly stamped with the timestamp | Player realizes reading `SELF_CAUSED` files or over-consulting puts their own name on the next bulletin |
| **4. The Bureau Bypass (`3615 KIOSQUE` / Third-Party Hosts)** | `prose.kiosque.notice`: *"Calls outside 3615 PRECOG leave no Bureau access-log trace."* | A scene that prompts an external `3611` / `3615` call followed by inspecting `JOURNAL D'ACCES` | `3615 KIOSQUE` states only the commercial fact: *"Kiosque public. Serveurs tiers. Facturation sur ligne abonné."* | Player looks up an address on `3611 ANNU` (or orders on `3615`), returns to `3615 PRECOG`, opens `JOURNAL D'ACCES` — **zero new entries** | Player deduces that `Institution.keepsAccessLog === false` hosts bypass Bureau surveillance |
| **5. Witness Disruption (`3615 FLEURS` on `PRIVATE` crimes)** | `prose.service.fleurs`: *"Sends a courier — puts a witness on scene."* | An archived/example case amendment or reading showing a private act aborted by an unexpected delivery at the predicted hour | `3615 FLEURS` states only: *"Livraison en main propre au code lieu. Récépissé signé sur place."* + a case reading emphasizes solitude (*"alone on the landing — if a door opens, he stops"*) | An earlier closed file or briefing resolution mentions an aborted offence: *"Interruption 19h35 — livreur présent sur palier (récépissé signé)."* | Player connects a `PRIVATE` crime reading to `3615 FLEURS` and sends a bouquet to the place code at the predicted minute |
| **6. Subject Relocation (`3615 TAXI` by place code)** | `prose.service.taxi`: *"Dispatches a cab (or books an alibi under your name)."* | A reading or archived resolution showing a subject leaving the predicted location early when a radio cab arrives | `3615 TAXI` states only: *"Central radio. Prise en charge au code lieu ou au nom de l’abonné."* | Case readings show a subject waiting impatiently for transport, or a closed case notes *"Sujet absent à l’heure prévue — course radio 19h20."* | Player dispatches a cab to the place code to pull the subject away before the predicted minute |
| **7. Alibi (`3615 TAXI` / `3615 STAGE` by subscriber name)** | `prose.service.stage`: *"Books a witnessed training session — establishes an alibi."* | An in-world artifact showing the Bureau rejecting/clearing a prediction when a time-stamped third-party receipt proves presence elsewhere | `3615 STAGE`: *"Feuille d’émargement obligatoire. Attestation horodatée délivrée."* + `3615 CIVIC-SHIELD` ad referencing stamped receipts & signed registers | A prior case amendment or resolution notes *"Dossier classé : attestation horodatée produite (tiers)."* | When the player's own name appears on the bulletin, they book `3615 STAGE` or `3615 TAXI` under their own name at the predicted time |

## 5. Scene-Design Gherkin Specifications (`docs/design/scenes/`)

Each missing scene has a standalone Gherkin specification mapping both its **standard 1986 diegetic use** and its **story-advancing / systemic payoff**:

| Spec | Rule / Affordance | Standard Diegetic Use | Story-Advancing Usage |
|---|---|---|---|
| [01-bureau-bypass.feature](scenes/01-bureau-bypass.feature) | Bureau bypass (`3615 KIOSQUE` / `3611 ANNU`) | Neutral PTT switchboard & free phone lookup | Inspecting `JOURNAL D'ACCES` after a `3611` call reveals zero new entries |
| [02-witness-delivery.feature](scenes/02-witness-delivery.feature) | Witness disruption (`3615 FLEURS`) | 30-min Paris bouquet with signed receipt | Closed precedent (`livreur présent sur palier`) + `PRIVATE` reading → off-log disruption |
| [03-radio-dispatch.feature](scenes/03-radio-dispatch.feature) | Relocation / travel voucher (`3615 TAXI`) | Plain radio-cab booking by place or name | Closed precedent (`course radio 19h20`) → subject relocation or subscriber voucher |
| [04-attendance-register.feature](scenes/04-attendance-register.feature) | Third-party alibi (`3615 STAGE`) | Continuing-education mandatory sign-in sheet | Dismissed precedent (`attestation horodatée`) → refutes self-named prediction |
| [05-offline-vs-metered.feature](scenes/05-offline-vs-metered.feature) | Three-tier carrier economy (`LOCAL` / `3611` / `3615`) | Local memory, free directory, metered host | `HORS LIGNE` at `0 mn`, live `3611` at `0 mn`, visible `-mn` vs free `ANNULATION` |

## 6. Implementation Order (How We Actually Fix This)

1. **Build the missing affordances first:**
   - Ensure `3611 ANNU` is reachable at `0 mn` (`tollFree: true`) and produces a real lookup result without touching `accessLog`.
   - Seed at least one **archived / closed precedent record** (in the bulletin, mailbox, or briefing) whose visible amendment trail demonstrates a signed-receipt interruption (`WITNESS`), a radio-cab departure (`RELOCATE`), and a time-stamped third-party certificate (`ALIBI`).
   - Surface the `JOURNAL D'ACCES` delta naturally after an external `3611`/`3615` call so the player *sees* the silence in the Bureau log.
2. **Only then strip the explanatory crutches** from `src/i18n/fr.json` and `src/i18n/en.json` (`prose.kiosque.notice`, `prose.service.taxi|fleurs|stage`, `prose.mode.*`, `prose.tutorial.*`) so every host speaks exclusively in its authentic 1986 institutional register.
3. **Evaluate onboarding RFCs (`007`, `008`, `009`) as scenes, not tutorials:** Every screen must justify its existence by the **affordance it plants** and the **later scene that pays it off**.
