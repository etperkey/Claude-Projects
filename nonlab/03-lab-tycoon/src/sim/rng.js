/**
 * Seeded randomness. The generator state lives on the game object (`s.rng`),
 * so a saved game resumes on exactly the same random stream and a seed plus a
 * list of player actions always replays to the same result.
 */

/** mulberry32 step. Returns a float in [0, 1). */
export function rand(s) {
  let t = (s.rng = (s.rng + 0x6d2b79f5) >>> 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const chance = (s, p) => rand(s) < p;

/** Integer in [lo, hi], both inclusive. */
export const randInt = (s, lo, hi) => lo + Math.floor(rand(s) * (hi - lo + 1));

export const pick = (s, arr) => arr[Math.floor(rand(s) * arr.length)];

/** Pick a key from a `{ key: weight }` table. */
export function weighted(s, table) {
  const keys = Object.keys(table);
  let total = 0;
  for (const k of keys) total += table[k];
  let r = rand(s) * total;
  for (const k of keys) {
    r -= table[k];
    if (r < 0) return k;
  }
  return keys[keys.length - 1];
}

/** Turn any string or number into a 32-bit seed (FNV-1a). */
export function hashSeed(input) {
  const str = String(input);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
