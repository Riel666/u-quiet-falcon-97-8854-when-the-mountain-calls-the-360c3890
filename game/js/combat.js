// combat.js — ordinary encounters are the game. Every foe telegraphs its
// next move (a wolf's lunge line, a goat's charge lane, a sprite's shot),
// so each turn is a real choice: step aside, brace, throw a stone to
// stun, ring the bell, eat, or trade blows. No choice is free.
import { W, H, solid } from './world.js';

export const FOES = {
  w: { name: 'snow wolf', glyph: 'w', dmg: 3, tell: 'lunges next turn — step off its line!' },
  g: { name: 'ridge goat', glyph: 'g', dmg: 2, tell: 'charges in a straight lane — sidestep or brace' },
  s: { name: 'frost sprite', glyph: 's', dmg: 2, tell: 'fires a shard along its row/column — break the line' },
  b: { name: 'cave brute', glyph: 'b', dmg: 5, tell: 'swings wide: every adjacent tile is danger' },
  B: { name: 'Pale Beast', glyph: 'B', dmg: 5, tell: 'pounces two tiles — the bell (Q) breaks its nerve' },
};
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const aligned = (f, p) => f.x === p.x || f.y === p.y;

// What a foe will do next turn, written on the map and in the panel.
export function intentOf(run, f) {
  if (f.stunned > 0) return 'stunned — it loses this turn';
  const d = dist(f, run);
  if (f.kind === 'w' && d <= 3 && aligned(f, run)) return FOES.w.tell;
  if (f.kind === 'g' && d <= 4 && aligned(f, run)) return FOES.g.tell;
  if (f.kind === 's' && d <= 6 && aligned(f, run)) return FOES.s.tell;
  if (f.kind === 'b' && d <= 2) return FOES.b.tell;
  if (f.kind === 'B' && d <= 3) return FOES.B.tell;
  return d <= 6 ? 'closing in' : 'prowling';
}

function hurt(run, dmg, by) {
  if (run.braced) { dmg = Math.max(0, dmg - 2); run.log.push(`You brace — ${by} only grazes you for ${dmg}.`); }
  else run.log.push(`${by} hits you for ${dmg}.`);
  run.hp -= dmg;
  if (run.hp <= 0) { run.done = true; run.won = false; run.deathBy = by; }
}

export function foeTurn(run) {
  for (const f of run.foes) {
    if (run.done) return;
    if (f.stunned > 0) { f.stunned--; continue; }
    const d = dist(f, run), line = aligned(f, run);
    const sx = Math.sign(run.x - f.x), sy = Math.sign(run.y - f.y);
    if (f.kind === 'w' && d <= 3 && line) { // the telegraphed lunge
      f.x = run.x - sx; f.y = run.y - sy;
      hurt(run, FOES.w.dmg, 'The wolf lunges');
    } else if (f.kind === 'g' && d <= 4 && line) {
      f.x = run.x - sx; f.y = run.y - sy;
      hurt(run, FOES.g.dmg, 'The goat charges');
    } else if (f.kind === 's' && d <= 6 && line) {
      hurt(run, FOES.s.dmg, 'A frost shard');
    } else if ((f.kind === 'b' || f.kind === 'B') && d <= 1) {
      hurt(run, FOES[f.kind].dmg, `The ${FOES[f.kind].name}`);
    } else if (d <= 7) { // step toward the adventurer, around rock
      const tries = Math.abs(run.x - f.x) > Math.abs(run.y - f.y)
        ? [[sx, 0], [0, sy]] : [[0, sy], [sx, 0]];
      for (const [dx, dy] of tries) {
        const nx = f.x + dx, ny = f.y + dy;
        if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && !solid(run.tiles[ny][nx])
          && !(nx === run.x && ny === run.y)) { f.x = nx; f.y = ny; break; }
      }
      if (dist(f, run) === 1 && f.kind !== 's') hurt(run, 2, `The ${FOES[f.kind].name} snaps`);
    }
  }
  run.braced = false;
}

// Player verbs beyond walking: each costs something, each answers a tell.
export function throwStone(run) {
  if (run.stones <= 0) { run.log.push('No stones left. The mountain keeps its ammunition.'); return false; }
  const near = run.foes.filter((f) => dist(f, run) <= 4).sort((a, b) => dist(a, run) - dist(b, run))[0];
  if (!near) { run.log.push('No foe within stone range (4).'); return false; }
  run.stones--; near.hp -= 2; near.stunned = 1;
  run.log.push(`Stone cracks the ${FOES[near.kind].name} — stunned, its tell is wasted.`);
  return true;
}
export function ringBell(run) {
  if (!run.gear.has('bell')) { run.log.push('You carry no bell. The silver bell sleeps in the Rope Chasm.'); return false; }
  if (run.stamina < 2) { run.log.push('Too winded to ring the bell (needs 2 stamina).'); return false; }
  run.stamina -= 2;
  let n = 0;
  for (const f of run.foes) if (dist(f, run) <= 3) { f.stunned = Math.max(f.stunned, 2); n++; }
  run.log.push(n ? `The silver bell tolls — ${n} foe(s) cower, stunned.` : 'The bell tolls into empty snow.');
  return true;
}
export function bumpAttack(run, f) {
  f.hp -= 3;
  run.log.push(`You strike the ${FOES[f.kind].name} for 3 (hp ${Math.max(0, f.hp)}).`);
  if (f.hp <= 0) {
    run.foes = run.foes.filter((o) => o !== f); run.kills++;
    run.log.push(f.boss ? 'The Pale Beast flees over the ridge — driven out!' : `The ${FOES[f.kind].name} falls.`);
    return f.boss ? 'boss-down' : 'kill';
  }
  return 'hit';
}
