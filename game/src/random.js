// Seeded randomness for the world: a small mulberry32 generator, plus smooth value noise and
// fractal sums built on it. The same seed always grows the same pair of islands, which keeps the
// screenshot scenes (and a shared seed code) repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fast integer hash of a lattice point and a seed, in 0..1. */
function hash2(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);

/**
 * Smooth 2D value noise in 0..1: each integer cell gets a hashed value and every sample blends
 * the four around it, so heights roll instead of stepping.
 */
export function createNoise2D(random) {
  const seed = Math.floor(random() * 0x7fffffff);
  return function noise(x, y) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const a = hash2(x0, y0, seed);
    const b = hash2(x0 + 1, y0, seed);
    const c = hash2(x0, y0 + 1, seed);
    const d = hash2(x0 + 1, y0 + 1, seed);
    const top = a + (b - a) * fx;
    const bottom = c + (d - c) * fx;
    return top + (bottom - top) * fy;
  };
}

/** Three octaves of noise, still in 0..1, for terrain that reads as detail on top of shape. */
export function fbm2D(noise, x, y) {
  return noise(x, y) * 0.55 + noise(x * 2.1 + 11.3, y * 2.1 - 7.7) * 0.3 + noise(x * 4.3 - 3.1, y * 4.3 + 5.9) * 0.15;
}
