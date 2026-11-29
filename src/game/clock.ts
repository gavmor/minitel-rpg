/** Injectable clock. The core never calls Date.now() directly. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

/**
 * A clock that starts at `start` and advances by `stepMs` on every read.
 * Gives tests stable, ordered, human-looking timestamps.
 */
export function steppingClock(start: Date, stepMs = 60_000): Clock {
  let t = start.getTime() - stepMs;
  return () => {
    t += stepMs;
    return new Date(t);
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Minitel-style stamp: "JJ/MM HH:MM". */
export function formatStamp(d: Date): string {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}`;
}
