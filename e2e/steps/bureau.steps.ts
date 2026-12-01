/**
 * Step definitions: the Bureau's own verbs.
 *
 * Reading a dossier, correcting it, cancelling it and asking for an
 * intervention are the four things 3615 PRECOG is for, and each is several
 * presses long. They are steps rather than sequences spelled out in the
 * feature because the sequence is not what the scenarios are about: a
 * scenario about what a correction *costs*, or about what the access log says
 * afterwards, should say "files a correction" once and then assert the thing
 * it came to assert.
 *
 * Each of them names the dossier it acts on, and each checks it is acting on
 * that one — a form opened against the wrong reference would otherwise pass
 * every assertion downstream for the wrong reason.
 */
import { expect } from '@playwright/test';
import type { DataTable } from 'playwright-bdd';

import { Then, When } from '../fixtures';
import { chooseEntry } from '../pages/routes';
import type { Terminal } from '../pages/Terminal';
import { caseStateWords, menuEntry, zoneLabel } from '../pages/vocabulary';

/**
 * Open a dossier off the bulletin: highlight the row and send, which is the
 * charged read the whole economy of the service turns on.
 */
async function openDossier(terminal: Terminal, ref: string): Promise<void> {
  await terminal.currentPage.choose(ref);
  await terminal.expectText(ref);
}

/** Fail here, naming the reference, rather than three assertions later. */
async function expectAbout(terminal: Terminal, ref: string): Promise<void> {
  await terminal.expectText(ref);
}

// --- When ------------------------------------------------------------------

When(
  'the subscriber opens the dossier {ref}',
  async ({ terminal }, ref: string) => {
    await openDossier(terminal, ref);
  },
);

When(
  'the subscriber files a correction against {ref} reading {string}',
  async ({ terminal }, ref: string, reason: string) => {
    await terminal.keys.press('CORR.');
    await expectAbout(terminal, ref);
    await terminal
      .zone(zoneLabel('CORRECTION_REASON', terminal.locale))
      .type(reason);
    await terminal.keys.press('ENVOI');
  },
);

When('the subscriber annuls {ref}', async ({ terminal }, ref: string) => {
  await terminal.keys.press('ANNUL.');
  await expectAbout(terminal, ref);
  await terminal.keys.press('ENVOI');
});

When(
  'the subscriber requests an intervention on {ref} naming {string} at {string}',
  async ({ terminal }, ref: string, name: string, place: string) => {
    await chooseEntry(terminal, 'INTERVENTION');
    await expectAbout(terminal, ref);
    await terminal.zone(zoneLabel('SUBJECT_NAME', terminal.locale)).type(name);
    await terminal.zone(zoneLabel('PLACE_CODE', terminal.locale)).type(place);
    await terminal.keys.press('ENVOI');
  },
);

// --- Then ------------------------------------------------------------------

/**
 * The index's menu, entry by entry, named by what each one does.
 *
 * The order is the claim: the index is where the service says what this
 * reader may currently do, and the summons it posts after the raffle has to
 * reach the *top* of it. Asserting the whole list in order is also how a
 * capability that quietly appears — a Kiosque entry on a line with no credit
 * — gets noticed.
 */
Then('the index menu lists:', async ({ terminal }, table: DataTable) => {
  const expected = table
    .raw()
    .map(([key]) => key?.trim())
    .filter((key): key is string => Boolean(key))
    .map((key) => {
      const target = menuEntry(key, terminal.locale);
      if (target.kind !== 'label') {
        throw new Error(`"${key}" is not an index entry`);
      }
      return target.label;
    });

  await terminal.currentPage.expectEntries(expected);
});

/**
 * A dossier's public state, wherever it is listed — the bulletin, or the
 * end-of-issue page.
 *
 * Read off the row the reference is printed on, because that is where the
 * state is: the service lines the three columns up down the page, and a
 * state word found anywhere else on the screen would be another dossier's.
 */
Then(
  'the dossier {ref} is listed as {state}',
  async ({ terminal }, ref: string, state: string) => {
    const words = caseStateWords(state, terminal.locale);

    await expect
      .poll(
        async () => {
          const rows = await terminal.grid();
          return rows.filter((row) => row.includes(ref)).join(' | ');
        },
        {
          message: `dossier ${ref} should be listed as ${state} (${words.join(' or ')})`,
        },
      )
      .toMatch(new RegExp(words.join('|')));
  },
);
