/** Deterministic, injectable randomness. Tests seed it; the game seeds it once. */
export type Rng = () => number;

/**
 * mulberry32 — small, fast, good enough for a Minitel bureau, and above all
 * reproducible: the same seed always yields the same sequence.
 */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An RNG that always returns the same value. Useful for forcing a branch. */
export function constantRng(value: number): Rng {
  return () => value;
}

/** An RNG that walks a fixed list, then repeats the last value. */
export function scriptedRng(values: readonly number[]): Rng {
  let i = 0;
  return () => {
    const v = values[Math.min(i, values.length - 1)] ?? 0;
    i += 1;
    return v;
  };
}
