/**
 * Deterministic pseudo-random number generation.
 *
 * The demo dataset must be byte-identical on every machine, every build and
 * every CI run, so `Math.random` is never used for data generation. `mulberry32`
 * is a small, fast, well-distributed 32-bit generator that is entirely
 * sufficient for synthetic demonstration data.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeededRandom {
  /** Uniform float in [0, 1). */
  next(): number;
  /** Uniform float in [min, max). */
  float(min: number, max: number): number;
  /** Uniform integer in [min, max] inclusive. */
  int(min: number, max: number): number;
  /** Approximately normal via the sum of three uniforms, clamped to ±3σ. */
  normal(mean: number, stdDev: number): number;
  /** Uniform choice from a non-empty list. */
  pick<T>(items: readonly T[]): T;
  /** Weighted choice. Weights need not sum to 1. */
  weighted<T>(items: ReadonlyArray<{ value: T; weight: number }>): T;
  /** True with probability `p`. */
  chance(p: number): boolean;
}

export function createRandom(seed: number): SeededRandom {
  const next = mulberry32(seed);

  const float = (min: number, max: number) => min + next() * (max - min);

  return {
    next,
    float,
    int: (min, max) => Math.floor(float(min, max + 1)),
    normal: (mean, stdDev) => {
      const sum = next() + next() + next();
      // Sum of three U(0,1) has mean 1.5 and variance 0.25 -> sd 0.5.
      const z = (sum - 1.5) / 0.5;
      return mean + Math.max(-3, Math.min(3, z)) * stdDev;
    },
    pick: <T>(items: readonly T[]): T => {
      if (items.length === 0) throw new Error('pick() requires a non-empty list');
      return items[Math.floor(next() * items.length)] as T;
    },
    weighted: <T>(items: ReadonlyArray<{ value: T; weight: number }>): T => {
      if (items.length === 0) throw new Error('weighted() requires a non-empty list');
      const total = items.reduce((sum, item) => sum + item.weight, 0);
      let threshold = next() * total;
      for (const item of items) {
        threshold -= item.weight;
        if (threshold <= 0) return item.value;
      }
      return items[items.length - 1]!.value;
    },
    chance: (p) => next() < p,
  };
}

/** Master seed for the CasaVida demo dataset. Changing it changes every figure. */
export const DEMO_SEED = 20260630;

export function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
