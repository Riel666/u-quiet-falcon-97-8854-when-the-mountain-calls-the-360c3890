// render.js — the map reads at a glance: one ASCII glyph per tile, colour
// only to separate rock, ice, danger and gear. The side panel always names
// the seed, the region (of 9), the one quest, the true clue and the gear
// carried, so a screenshot shows the whole run's state.
import { W, H, REGIONS } from './world.js';
import { GEAR, gearWarning } from './gear.js';
import { FOES, intentOf } from './combat.js';

const CELL = 24, OX = 18, OY = 92;
const TILE_COLOR = {
  '#': '#5b6b7d', '^': '#d7e6f5', 'T': '#3f9e63', '.': '#3a5068', ':': '#7d8ea3',
  '~': '#7fd4e8', 'x': '#bfe9f5', 'V': '#0a0f16', '=': '#c98f4e', '*': '#ffd75e',
  '+': '#ffd75e', '>': '#7dff9a', '%': '#a9744f', '&': '#e8f4ff', 'A': '#ffd75e',
};
const TILE_BG = { '~': '#123a4a', 'x': '#1a4a5e', 'V': '#05080d', '=': '#3a2a16', '&': '#2a3d55' };

function text(ctx, s, x, y, size, color, bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? '700 ' : ''}${size}px ui-monospace, Menlo, Consolas, monospace`;
  ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, max, size, color, lh = size + 5) {
  const words = s.split(' '); let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > max) { text(ctx, line.trim(), x, y, size, color); y += lh; line = w; }
    else line += ' ' + w;
  }
  if (line.trim()) { text(ctx, line.trim(), x, y, size, color); y += lh; }
  return y;
}

export function draw(ctx, run) {
  ctx.fillStyle = '#0d141f'; ctx.fillRect(0, 0, 1280, 800);
  text(ctx, 'WHEN THE MOUNTAIN CALLS', 18, 38, 30, '#ffd75e', true);
  text(ctx, 'an ASCII roguelike · one @ · nine regions · one quest per seed', 18, 64, 16, '#8fa6bd');
  text(ctx, `seed ${run.seed}`, 1060, 38, 20, '#7fd4e8', true);
  // The region grid.
  const dark = run.region === 7 && !run.gear.has('lantern');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = run.tiles[y][x], px = OX + x * CELL, py = OY + y * CELL;
    const far = dark && Math.abs(x - run.x) + Math.abs(y - run.y) > 4;
    if (TILE_BG[t]) { ctx.fillStyle = TILE_BG[t]; ctx.fillRect(px, py - 19, CELL, CELL); }
    text(ctx, far ? ' ' : t, px + 4, py, 20, far ? '#0d141f' : (TILE_COLOR[t] || '#cfe3f5'), t === '+' || t === '>');
  }
  for (const it of run.items) {
    const g = it.ration ? '!' : GEAR[it.gear].glyph;
    text(ctx, g, OX + it.x * CELL + 4, OY + it.y * CELL, 20, '#7dff9a', true);
  }
  if (run.objective) {
    const o = run.objective;
    ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2;
    ctx.strokeRect(OX + o.x * CELL + 1, OY + o.y * CELL - 20, CELL - 2, CELL - 2);
    text(ctx, o.glyph, OX + o.x * CELL + 3, OY + o.y * CELL, 21, '#ffd75e', true);
  }
  for (const f of run.foes) {
    const danger = /lunges|charges|fires|swings|pounces/.test(intentOf(run, f));
    if (danger) { ctx.fillStyle = 'rgba(255,70,70,0.25)'; ctx.fillRect(OX + f.x * CELL, OY + f.y * CELL - 19, CELL, CELL); }
    text(ctx, FOES[f.kind].glyph, OX + f.x * CELL + 4, OY + f.y * CELL, 21, danger ? '#ff6b6b' : '#ff9d5c', true);
    if (danger) text(ctx, '!', OX + f.x * CELL + 15, OY + f.y * CELL - 14, 16, '#ff6b6b', true);
  }
  ctx.fillStyle = 'rgba(255,215,94,0.20)';
  ctx.fillRect(OX + run.x * CELL, OY + run.y * CELL - 19, CELL, CELL);
  text(ctx, '@', OX + run.x * CELL + 3, OY + run.y * CELL, 22, '#ffffff', true);
  // Footer strip under the map: the latest turns, large enough to read.
  let ly = OY + H * CELL + 30;
  for (const line of run.log.slice(-4)) ly = wrap(ctx, line, 18, ly, 66, 16, '#cfe3f5', 21);
  drawPanel(ctx, run);
  if (run.banner) banner(ctx, run.banner, run.bannerSub || '');
  if (run.done) endScreen(ctx, run);
}

function drawPanel(ctx, run) {
  const x = 862; let y = 96;
  ctx.fillStyle = '#111c2a'; ctx.fillRect(850, 78, 412, 640);
  ctx.strokeStyle = '#2c4258'; ctx.strokeRect(850, 78, 412, 640);
  text(ctx, `REGION ${run.region + 1} / 9`, x, y, 17, '#8fa6bd', true); y += 26;
  text(ctx, REGIONS[run.region], x, y, 25, '#ffffff', true); y += 30;
  // 3x3 pass map: visited regions lit, current ringed, target marked.
  for (let i = 0; i < 9; i++) {
    const gx = x + (i % 3) * 44, gy = y + ((i / 3) | 0) * 34;
    ctx.fillStyle = i === run.region ? '#ffd75e' : run.visited.has(i) ? '#2c5a7a' : '#1a2839';
    ctx.fillRect(gx, gy, 38, 28);
    text(ctx, String(i + 1), gx + 14, gy + 20, 17, i === run.region ? '#0d141f' : '#cfe3f5', true);
    if (i === run.target && !run.returned) text(ctx, run.quest.glyph, gx + 24, gy + 20, 15, '#ff6b6b', true);
  }
  text(ctx, run.returned ? 'RETURN to gate > (region 1)' : `quest waits in region ${run.target + 1}`, x + 146, y + 22, 15, '#ffd75e');
  y += 116;
  text(ctx, 'QUEST', x, y, 16, '#8fa6bd', true); y += 24;
  y = wrap(ctx, `${run.quest.glyph}  ${run.quest.verb}${run.returned ? ' — DONE, now get home alive' : ''}`, x, y, 34, 19, '#ffd75e', 24);
  y = wrap(ctx, run.clue, x, y + 2, 36, 16, '#7fd4e8', 21);
  const warn = gearWarning(run, run.region);
  if (warn) y = wrap(ctx, warn, x, y + 2, 36, 16, '#ff9d5c', 21);
  y += 8;
  text(ctx, `HP ${'█'.repeat(Math.max(0, run.hp))}${'░'.repeat(Math.max(0, run.maxHp - run.hp))} ${run.hp}/${run.maxHp}`, x, y, 17, run.hp <= 6 ? '#ff6b6b' : '#7dff9a', true); y += 26;
  text(ctx, `stamina ${run.stamina} · stones ${run.stones} (F) · rations ${run.rations} (E)`, x, y, 16, '#cfe3f5'); y += 24;
  text(ctx, `turn ${run.turn} · foes felled ${run.kills}`, x, y, 16, '#cfe3f5'); y += 28;
  text(ctx, 'GEAR CARRIED — decides where you may go', x, y, 16, '#8fa6bd', true); y += 24;
  if (!run.gear.size) { text(ctx, '(none yet — raid the side regions)', x, y, 16, '#cfe3f5'); y += 22; }
  for (const g of run.gear) {
    y = wrap(ctx, `${GEAR[g].glyph} ${GEAR[g].name}: ${GEAR[g].opens}`, x, y, 38, 15, '#7dff9a', 20);
  }
  y += 6;
  text(ctx, 'FOES HERE — their next move, told true', x, y, 16, '#8fa6bd', true); y += 24;
  if (!run.foes.length) { text(ctx, '(quiet snow)', x, y, 16, '#cfe3f5'); y += 22; }
  for (const f of run.foes.slice(0, 3)) { if (y > 650) break;
    y = wrap(ctx, `${FOES[f.kind].glyph} ${FOES[f.kind].name} hp${f.hp}: ${intentOf(run, f)}`, x, y, 38, 15,
      /lunges|charges|fires|swings|pounces/.test(intentOf(run, f)) ? '#ff6b6b' : '#ff9d5c', 20);
  }
  y += 6;
  if (y < 640) y = wrap(ctx, 'CHOICE: step aside / . brace / F stone / Q bell / E eat / bump to strike.', x, y, 38, 15, '#cfe3f5', 20);
  text(ctx, 'Art: pure ASCII drawn in code —', x, 692, 14, '#8fa6bd');
  text(ctx, 'no external asset pack used.', x, 712, 14, '#8fa6bd');
}

function banner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(10,15,22,0.88)'; ctx.fillRect(60, 292, 720, 140);
  ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 3; ctx.strokeRect(60, 292, 720, 140);
  text(ctx, title, 92, 344, 34, '#ffd75e', true);
  wrap(ctx, sub, 92, 380, 56, 18, '#ffffff', 23);
}
function endScreen(ctx, run) {
  ctx.fillStyle = 'rgba(8,12,18,0.92)'; ctx.fillRect(40, 180, 760, 380);
  ctx.strokeStyle = run.won ? '#7dff9a' : '#ff6b6b'; ctx.lineWidth = 3; ctx.strokeRect(40, 180, 760, 380);
  text(ctx, run.won ? 'THE PASS LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU', 84, 248, 38, run.won ? '#7dff9a' : '#ff6b6b', true);
  let y = 292;
  const lines = run.won
    ? [`Quest complete: ${run.quest.verb}.`, 'You crossed the changed pass and came down alive.']
    : [`Death ends the run — ${run.deathBy || 'the cold'} finished @ in ${REGIONS[run.region]}.`,
       `Quest unfulfilled: ${run.quest.verb}.`];
  for (const l of lines) y = wrap(ctx, l, 84, y, 56, 20, '#ffffff', 27);
  y += 8;
  for (const l of [`seed ${run.seed} · turns ${run.turn} · foes felled ${run.kills} · regions seen ${run.visited.size}/9`,
    `gear carried: ${[...run.gear].map((g) => GEAR[g].name).join(', ') || 'none'}`,
    'Press R for a new seed — a new quest, a new true clue.']) {
    y = wrap(ctx, l, 84, y, 58, 18, '#cfe3f5', 25);
  }
}
