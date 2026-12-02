/**
 * The two keyboard states a real reader produces and `page.keyboard` cannot.
 *
 * Playwright's high-level input API synthesises one clean press per call:
 * every `keydown` it sends has `repeat: false` and `isComposing: false`, and
 * there is no option to change either. Both are states an ordinary person
 * reaches without trying —
 *
 *   - **auto-repeat**: hold a key down and the operating system sends a
 *     stream of further `keydown`s with `event.repeat === true`;
 *   - **IME composition**: type a name on a Japanese, Chinese, Korean or
 *     Vietnamese keyboard and every key you press until you accept the
 *     candidate carries `event.isComposing === true`, Enter included, because
 *     that Enter means *accept the candidate* and not *send the form*.
 *
 * `src/ui/shortcuts.ts` drops both in its `ignore` predicate, so without
 * these two helpers the suite could not press a key the way either reader
 * does and the guard would have no scenario behind it.
 *
 * ## Why CDP
 *
 * Chrome DevTools Protocol is the layer underneath `page.keyboard` — the same
 * `Input.dispatchKeyEvent` Playwright itself calls, with the two parameters it
 * does not expose. So this is not a second input mechanism bolted on beside
 * the real one; it is the same one, asked for a flag. `Input.imeSetComposition`
 * is the composition half, and it is what Chromium's own IME tests use.
 *
 * That makes it Chromium-only, which costs nothing here: both Playwright
 * projects are Chromium (`Desktop Chrome` and `Pixel 7`). A project on another
 * engine would fail at `newCDPSession` with Playwright's own message rather
 * than silently reporting a press that was never a hold, and that is the right
 * failure — a silent downgrade would turn these scenarios into ones that pass
 * without testing anything.
 *
 * One session per page, cached: `newCDPSession` is a real attach and a
 * scenario that holds two keys should not pay for it twice.
 */
import type { CDPSession, Page as PwPage } from '@playwright/test';

const sessions = new WeakMap<PwPage, Promise<CDPSession>>();

function session(page: PwPage): Promise<CDPSession> {
  let pending = sessions.get(page);
  if (!pending) {
    pending = page.context().newCDPSession(page);
    sessions.set(page, pending);
  }
  return pending;
}

/**
 * Windows virtual-key codes for the physical keys a scenario may hold down.
 *
 * `Input.dispatchKeyEvent` defaults this to 0, and a `keydown` with
 * `keyCode === 0` is not a key any operating system ever sent. `tinykeys`
 * matches on `event.key` and `event.code` and would not notice, but a
 * scenario whose subject is what a real keyboard does should not hand the
 * page a half-built event — so the keys this harness can hold are listed,
 * and asking for one that is not is an error rather than a zero.
 *
 * The eight function keys are the whole list because `KEYBOARD`
 * (`pages/Keys.ts`) binds every Minitel verb to one of them.
 */
const VIRTUAL_KEY: Readonly<Record<string, number>> = {
  F1: 112,
  F2: 113,
  F3: 114,
  F4: 115,
  F5: 116,
  F6: 117,
  F7: 118,
  F8: 119,
};

/**
 * How many auto-repeat events one hold sends.
 *
 * A keyboard repeats at roughly 30 Hz after its initial delay, so this is
 * about a sixth of a second of holding — comfortably more than the one extra
 * event it takes to turn a page twice, and small enough that the scenario
 * costs nothing.
 */
const REPEATS = 5;

/**
 * Hold a physical key down: one genuine press, then the operating system's
 * auto-repeat, then the release.
 *
 * The first `keydown` goes through `page.keyboard` and is exactly the event
 * every other scenario sends — a hold is a press that did not stop, and the
 * press half of it should not be a different kind of event from the one the
 * rest of the suite uses. Only the repeats need CDP.
 */
export async function holdKey(
  page: PwPage,
  key: string,
  repeats: number = REPEATS,
): Promise<void> {
  const code = VIRTUAL_KEY[key];
  if (code === undefined) {
    throw new Error(
      `No virtual-key code for "${key}". The harness can hold: ${Object.keys(VIRTUAL_KEY).join(', ')}`,
    );
  }
  const cdp = await session(page);
  await page.keyboard.down(key);
  for (let i = 0; i < repeats; i += 1) {
    await cdp.send('Input.dispatchKeyEvent', {
      type: 'keyDown',
      key,
      code: key,
      windowsVirtualKeyCode: code,
      nativeVirtualKeyCode: code,
      autoRepeat: true,
    });
  }
  await page.keyboard.up(key);
}

/**
 * Start composing text into whatever currently has the focus, and leave the
 * composition open.
 *
 * Open is the point. The text is in the field and the reader can see it, but
 * it has not been accepted yet, so every key pressed from here until they do
 * accept it carries `isComposing`. A scenario calls this and then presses
 * Enter through the ordinary step, which is precisely the keystroke a reader
 * on an IME makes to accept a candidate.
 */
export async function composeText(page: PwPage, text: string): Promise<void> {
  const cdp = await session(page);
  await cdp.send('Input.imeSetComposition', {
    text,
    selectionStart: text.length,
    selectionEnd: text.length,
  });
}
