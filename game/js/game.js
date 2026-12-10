// game.js — keyboard turns, region crossings, hazards, the quest's turning
// point and the changed way back. One keypress is one turn: you act, then
// every foe does exactly what its tell promised.
import { W, H, REGIONS, makeRun, genRegion, neighbours, solid } from './world.js';
import { GEAR, hazardOf, HAZARD_GEAR } from './gear.js';
import { foeTurn, throwStone, ringBell, bumpAttack } from './combat.js';
import { draw } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let run;

function enterRegion(idx, x, y) {
  run.region = idx; run.visited.add(idx);
  const g = genRegion(run, idx);
  run.tiles = g.tiles; run.foes = g.foes; run.items = g.items; run.objective = g.objective;
  run.x = x; run.y = y;
  run.log.push(`— Region ${idx + 1}/9: ${REGIONS[idx]}${run.returned ? ' (changed: rubble, storm, hungry wolves)' : ''}`);
}
function newRun(seed) {
  run = makeRun(seed);
  run.log = [`Seed ${seed}. ${run.quest.verb}.`, run.clue,
    'Gear caches sleep in the side regions. Cross at the + exits.'];
  enterRegion(0, 16, 17);
}
function questDone(how) {
  run.returned = true; run.objective = null;
  run.banner = 'THE PASS HAS CHANGED';
  run.bannerSub = `${how} Now get home: avalanche rubble, cracked ice, a fallen bridge plank, storm drifts and hungrier wolves wait on the way back to the gate > in region 1.`;
  run.log.push('Quest done. The pass changes behind you — return to the gate > in region 1.');
  const g = genRegion(run, run.region); // rebuild this region, changed
  run.tiles = g.tiles; run.foes = g.foes; run.items = g.items;
}
function hazardTick() {
  const hz = hazardOf(run.region);
  if (!hz || run.gear.has(HAZARD_GEAR[hz]) || run.turn % 3 !== 0) return;
  run.hp -= 2;
  run.log.push(`The ${hz} bites: -2 HP without the ${GEAR[HAZARD_GEAR[hz]].name}. Find it or leave.`);
  if (run.hp <= 0) { run.done = true; run.deathBy = `the ${hz}`; }
}
function afterTurn() {
  run.turn++; run.stamina = Math.min(6, run.stamina + 1);
  foeTurn(run); hazardTick();
  if (run.log.length > 40) run.log = run.log.slice(-40);
  draw(ctx, run);
}
function step(dx, dy) {
  if (run.done) return;
  run.banner = null;
  const nx = run.x + dx, ny = run.y + dy;
  const foe = run.foes.find((f) => f.x === nx && f.y === ny);
  if (foe) {
    if (bumpAttack(run, foe) === 'boss-down') { questDone('The Pale Beast is driven out.'); draw(ctx, run); return; }
    afterTurn(); return;
  }
  const t = run.tiles[ny]?.[nx];
  if (t === undefined || solid(t)) { run.log.push('Rock. The mountain says no.'); draw(ctx, run); return; }
  if (t === 'V') { run.log.push('The gorge. Only the rope bridge (=) crosses — bring the hemp rope.'); draw(ctx, run); return; }
  if (t === 'x' && run.region === 5) {
    if (!run.gear.has('rope')) { run.log.push('A bridge plank has fallen. With the hemp rope you could still cross.'); draw(ctx, run); return; }
    run.log.push('You rope across the fallen plank.');
  }
  if (t === '+' || nx === 0 || ny === 0 || nx === W - 1 || ny === H - 1) {
    const nb = neighbours(run.region);
    if (nx === 0 && nb.west !== undefined) enterRegion(nb.west, W - 2, run.y);
    else if (nx === W - 1 && nb.east !== undefined) enterRegion(nb.east, 1, run.y);
    else if (ny === 0 && nb.north !== undefined) enterRegion(nb.north, run.x, H - 2);
    else if (ny === H - 1 && nb.south !== undefined) enterRegion(nb.south, run.x, 1);
    afterTurn(); return;
  }
  run.x = nx; run.y = ny;
  if (t === '~' && !run.gear.has('crampons')) { run.hp -= 1; run.log.push('Ice! You slip without crampons (-1 HP).'); }
  if (t === 'x' && run.region !== 5) { run.hp -= 1; run.log.push('Cracked ice groans and cuts (-1 HP).'); }
  if (t === '&') run.log.push('A storm drift swallows your footprints.');
  const item = run.items.find((i) => i.x === nx && i.y === ny);
  if (item) {
    run.items = run.items.filter((i) => i !== item);
    if (item.ration) { run.rations++; run.log.push('Picked up a ration (!). E eats it for +7 HP.'); }
    else { run.gear.add(item.gear); run.log.push(`GEAR: ${GEAR[item.gear].name} — ${GEAR[item.gear].opens}.`); }
  }
  if (run.objective && nx === run.objective.x && ny === run.objective.y) {
    if (run.quest.kind === 'curse' && !run.gear.has('bell')) {
      run.log.push('The curse idol shrugs you off. Only the silver bell (Rope Chasm) breaks it.');
    } else {
      questDone(run.quest.kind === 'relic' ? 'The Sun Relic is warm in your pack.' : 'The curse breaks with a sound like ice.');
      draw(ctx, run); return;
    }
  }
  if (t === '>' && run.region === 0) {
    if (run.returned) { run.done = true; run.won = true; run.log.push('Home. The gate closes behind you.'); }
    else run.log.push('The gate home. Not yet — the quest first.');
  }
  if (run.hp <= 0 && !run.done) { run.done = true; run.deathBy = 'the mountain'; }
  afterTurn();
}

const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'r' || k === 'R') { newRun((Math.random() * 1e9) | 0); draw(ctx, run); return; }
  if (run.done) return;
  if (KEYS[k]) { e.preventDefault(); step(...KEYS[k]); }
  else if (k === '.') { run.banner = null; run.braced = true; run.log.push('You wait and brace — the next hit is blunted.'); afterTurn(); }
  else if (k === 'f' || k === 'F') { run.banner = null; if (throwStone(run)) afterTurn(); else draw(ctx, run); }
  else if (k === 'q' || k === 'Q') { run.banner = null; if (ringBell(run)) afterTurn(); else draw(ctx, run); }
  else if (k === 'e' || k === 'E') {
    run.banner = null;
    if (run.rations > 0) { run.rations--; run.hp = Math.min(run.maxHp, run.hp + 7); run.log.push('You eat a ration (+7 HP).'); afterTurn(); }
    else { run.log.push('No rations left.'); draw(ctx, run); }
  }
});

// Screenshot presets: real states of the game's own code, set up through
// the same enterRegion/questDone paths a player reaches by playing.
function preset(name) {
  newRun(20261210);
  if (name === 'cover') {
    run.gear.add('crampons'); run.gear.add('rope');
    enterRegion(2, 14, 12); run.visited = new Set([0, 1, 2, 3, 4]);
    run.foes = [{ kind: 'w', x: 14, y: 9, hp: 4, intent: '', stunned: 0 },
                { kind: 's', x: 22, y: 12, hp: 3, intent: '', stunned: 0 },
                { kind: 'g', x: 8, y: 15, hp: 3, intent: '', stunned: 0 }];
    run.log = ['Seed 20261210. ' + run.quest.verb + '.', run.clue,
      'Crampons bite the tarn ice; the wolf above telegraphs its lunge — step aside, brace, or stone it.'];
  } else if (name === 'encounter') {
    run.gear.add('crampons'); run.gear.add('bell'); run.hp = 14;
    enterRegion(6, 16, 11); run.visited = new Set([0, 1, 2, 3, 4, 5, 6]);
    run.foes = [{ kind: 'w', x: 16, y: 8, hp: 4, intent: '', stunned: 0 },
                { kind: 'w', x: 19, y: 11, hp: 4, intent: '', stunned: 0 },
                { kind: 'b', x: 13, y: 12, hp: 9, intent: '', stunned: 0 }];
    run.log = ['Two wolves telegraph lunges; the brute swings wide.',
      'Choice: step aside (free), . brace (-2 dmg), F stone-stun, Q bell, or trade blows.'];
  } else if (name === 'return') {
    run.gear.add('crampons'); run.gear.add('rope'); run.gear.add('cloak'); run.hp = 12; run.kills = 4; run.turn = 87;
    run.returned = true;
    enterRegion(1, 16, 12); run.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    run.banner = 'THE PASS HAS CHANGED';
    run.bannerSub = 'Avalanche rubble %, storm drifts & and hungrier wolves block the way back. Reach the gate > in region 1 — death still ends the run.';
    run.log = ['Quest done. The way back is not the way you came.', 'Rubble and storm have rewritten Pinefall.'];
  } else if (name === 'end') {
    run.gear.add('crampons'); run.gear.add('lantern'); run.gear.add('bell');
    run.hp = 0; run.turn = 112; run.kills = 6; run.done = true; run.won = false;
    run.deathBy = 'the wolf lunges'; run.visited = new Set([0, 1, 2, 3, 4, 6, 7]);
    enterRegion(6, 16, 10);
    run.log = ['The wolf lunges. Death ends the run.'];
  }
  draw(ctx, run);
}
const shot = new URLSearchParams(location.search).get('shot');
if (shot) preset(shot);
else { newRun(20261210); draw(ctx, run); }
