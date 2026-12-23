// Deterministic, forkable PRNG (xmur3 + mulberry32).
// Pure TypeScript: zero DOM, window, Canvas, or WebAudio imports.

export interface Rng {
  next(): number;
  nextInt(min: number, max: number): number;
  pick<T>(arr: readonly T[]): T;
  getState(): number;
}

export function hashSeed(seed: string): number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
}

export function createRng(initialState: number): Rng {
  let state = initialState >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function nextInt(min: number, max: number): number {
    if (max <= min) {
      return min;
    }
    return min + Math.floor(next() * (max - min + 1));
  }

  function pick<T>(arr: readonly T[]): T {
    if (arr.length === 0) {
      throw new Error('Cannot pick from an empty array.');
    }
    return arr[nextInt(0, arr.length - 1)];
  }

  function getState(): number {
    return state >>> 0;
  }

  return { next, nextInt, pick, getState };
}
