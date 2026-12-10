// world.js — the seeded pass: nine connected regions in a 3x3 climb from
// the Gatehouse Steps to the Summit Cairn. One seed sets exactly one quest
// (relic, curse or beast), one true clue naming where it waits, and the
// gear caches that gate the ice, the chasm, the dark and the cold.
import { makeRng, hashSeed } from './rng.js';
import { CACHE_REGION } from './gear.js';

export const W = 34, H = 21;
export const REGIONS = [
  'Gatehouse Steps', 'Pinefall', 'Frozen Tarn',
  'Wind Shrine', 'Ember Hollow', 'Rope Chasm',
  'Wolf Den', 'Dark Ice Cave', 'Summit Cairn',
];
const QUESTS = [
  { kind: 'relic', verb: 'Recover the Sun Relic', glyph: 'Ω', spots: [8, 7, 5],
    clue: (r) => `True clue: a warm hum rises from ${REGIONS[r]} — the relic waits there, not elsewhere.` },
  { kind: 'curse', verb: 'Break the Hollow Curse', glyph: 'Ψ', spots: [8, 3, 7],
    clue: (r) => `True clue: every bell in the pass tolls toward ${REGIONS[r]} — the curse idol stands there.` },
  { kind: 'beast', verb: 'Drive out the Pale Beast', glyph: 'B', spots: [6, 8, 7],
    clue: (r) => `True clue: claw-marks three fingers deep lead to ${REGIONS[r]} — the beast dens there.` },
];

export function makeRun(seed) {
  const rng = makeRng(seed);
  const quest = QUESTS[rng.int(3)];
  const target = quest.spots[rng.int(quest.spots.length)];
  return {
    seed, quest, target, clue: quest.clue(target),
    region: 0, x: 16, y: 18, hp: 20, maxHp: 20, stamina: 6, rations: 2, stones: 5,
    gear: new Set(), turn: 0, kills: 0, braced: false, returned: false,
    done: false, won: false, deathBy: '', log: [], visited: new Set([0]),
    tiles: [], foes: [], items: [], objective: null,
  };
}

const SOLID = new Set(['#', '^', 'T', '%']);
export const solid = (t) => SOLID.has(t);

function scatter(rng, tiles, ch, n, avoid) {
  for (let i = 0; i < n; i++) {
    const x = rng.range(2, W - 3), y = rng.range(2, H - 3);
    if (tiles[y][x] === '.' && !avoid(x, y)) tiles[y][x] = ch;
  }
}

// Generate one region. `returned` rebuilds it changed: avalanche rubble,
// cracked ice, a fallen bridge plank and hungrier wolves — the way back
// is never the way you came.
export function genRegion(run, idx) {
  const rng = makeRng(hashSeed(run.seed, idx * 7 + (run.returned ? 101 : 3)));
  const tiles = Array.from({ length: H }, () => Array(W).fill('.'));
  for (let x = 0; x < W; x++) { tiles[0][x] = '#'; tiles[H - 1][x] = '#'; }
  for (let y = 0; y < H; y++) { tiles[y][0] = '#'; tiles[y][W - 1] = '#'; }
  const midX = W >> 1, midY = H >> 1;
  const avoid = (x, y) => Math.abs(x - midX) <= 1 || Math.abs(y - midY) <= 1;
  // Region character: pines low, peaks high, ice on the tarn and in the cave.
  scatter(rng, tiles, 'T', idx < 3 ? 44 : 16, avoid);
  scatter(rng, tiles, '^', idx > 5 ? 34 : 12, avoid);
  scatter(rng, tiles, '#', 24, avoid);
  scatter(rng, tiles, ':', 34, avoid);
  if (idx === 2 || idx === 7) scatter(rng, tiles, '~', 70, (x, y) => avoid(x, y) && rng.chance(0.6));
  if (idx === 5) { // the chasm: a gorge with one crossing
    for (let y = 1; y < H - 1; y++) for (let x = midX - 2; x <= midX + 2; x++) tiles[y][x] = 'V';
    for (let x = midX - 2; x <= midX + 2; x++) tiles[midY][x] = '=';
  }
  if (idx === 3) { tiles[midY - 3][midX] = '*'; tiles[midY - 3][midX - 2] = '*'; tiles[midY - 3][midX + 2] = '*'; }
  if (idx === 8) { tiles[3][midX] = 'A'; tiles[4][midX - 1] = '^'; tiles[4][midX + 1] = '^'; }
  if (idx === 0) tiles[H - 2][midX] = '>'; // the gate home
  // Exits to connected neighbours (3x3 grid): + on the shared edge.
  const col = idx % 3, row = (idx / 3) | 0;
  if (col > 0) tiles[midY][0] = '+';
  if (col < 2) tiles[midY][W - 1] = '+';
  if (row > 0) tiles[0][midX] = '+';
  if (row < 2) tiles[H - 1][midX] = '+';
  if (run.returned) { // the pass has changed
    scatter(rng, tiles, '%', 16, avoid);
    if (idx === 2 || idx === 7) scatter(rng, tiles, 'x', 26, avoid); // cracked ice
    if (idx === 5) tiles[midY][midX] = 'x'; // a bridge plank has fallen
    scatter(rng, tiles, '&', 10, avoid); // storm drifts
  }
  // Gear cache for this region, if one sleeps here and is not yet carried.
  const items = [];
  for (const [gear, home] of Object.entries(CACHE_REGION)) {
    if (home === idx && !run.gear.has(gear)) {
      items.push({ gear, x: rng.range(4, W - 5), y: rng.range(3, 6) });
      tiles[items[0].y][items[0].x] = '.';
    }
  }
  if (rng.chance(0.8)) items.push({ ration: true, x: rng.range(3, W - 4), y: rng.range(H - 6, H - 3) });
  // Foes: wolves low, goats and sprites high; more and hungrier on return.
  const foes = [];
  const kinds = idx < 3 ? ['w', 'w', 'g'] : idx < 6 ? ['w', 'g', 's'] : ['w', 's', 'b'];
  const count = (idx === 0 ? 1 : 2 + rng.int(2)) + (run.returned ? 2 : 0);
  for (let i = 0; i < count; i++) {
    const kind = kinds[rng.int(kinds.length)];
    foes.push({ kind, x: rng.range(3, W - 4), y: rng.range(2, 8), hp: kind === 'b' ? 9 : kind === 'w' ? 4 : 3,
      intent: 'prowling', stunned: 0, boss: false });
  }
  // The quest objective, in its true region only.
  let objective = null;
  if (idx === run.target && !run.returned) {
    objective = { glyph: run.quest.glyph, x: midX, y: 3, kind: run.quest.kind };
    tiles[3][midX] = '.';
    if (run.quest.kind === 'beast') {
      foes.push({ kind: 'B', x: midX, y: 4, hp: 16, intent: 'the Pale Beast watches you', stunned: 0, boss: true });
    }
  }
  return { tiles, foes, items, objective };
}
export const neighbours = (idx) => {
  const c = idx % 3, r = (idx / 3) | 0, out = {};
  if (c > 0) out.west = idx - 1;
  if (c < 2) out.east = idx + 1;
  if (r > 0) out.north = idx - 3;
  if (r < 2) out.south = idx + 3;
  return out;
};
