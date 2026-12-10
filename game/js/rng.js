// rng.js — a tiny seeded generator: one seed, one pass, one quest.
// Every region, clue, gear cache and beast in a run derives from the seed
// printed on screen, so a run can be shared and replayed exactly.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  s ^= s >> 16; s = Math.imul(s, 2246822519); s ^= s >> 13; // mix: small seeds must not all roll the same quest
  s = Math.imul(s, 3266489917); s ^= s >> 16; s >>>= 0;
  const next = () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    range: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}
export const hashSeed = (seed, salt) => {
  let h = (seed ^ Math.imul(salt + 1, 2654435761)) >>> 0;
  h ^= h >> 15; h = Math.imul(h, 2246822519); h ^= h >> 13;
  return h >>> 0;
};
