// gear.js — the gear you carry is the decision. Each piece opens one kind
// of danger and is useless weight against the others, so the order you
// raid the side regions in shapes the whole run.
export const GEAR = {
  crampons: { glyph: 'c', name: 'iron crampons', opens: 'ice — no slipping on the tarn or in the cave' },
  lantern:  { glyph: 'L', name: 'storm lantern', opens: 'dark — the ice cave is lit, sprites cannot hide' },
  rope:     { glyph: 'r', name: 'hemp rope',     opens: 'chasm — a rope bridge crosses the gorge' },
  cloak:    { glyph: 'k', name: 'ember cloak',   opens: 'cold — the summit wind cannot drain you' },
  bell:     { glyph: 'b', name: 'silver bell',   opens: 'curse & beast — Q stuns what hunts you' },
};
// Which gear each region's danger demands, and where the caches sleep.
export const REGION_GEAR = { 2: 'ice', 5: 'chasm', 7: 'dark', 8: 'cold' };
export const HAZARD_GEAR = { ice: 'crampons', chasm: 'rope', dark: 'lantern', cold: 'cloak' };
export const CACHE_REGION = { crampons: 1, rope: 3, lantern: 4, cloak: 2, bell: 5 };
export const hazardOf = (regionIdx) => REGION_GEAR[regionIdx] || null;
export function gearWarning(run, regionIdx) {
  const hz = hazardOf(regionIdx);
  if (!hz) return null;
  const need = HAZARD_GEAR[hz];
  return run.gear.has(need) ? null
    : `⚠ ${hz.toUpperCase()} ahead: without the ${GEAR[need].name} this region will hurt you every few turns.`;
}
