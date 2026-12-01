// Gear drops, rarities and totals. No DOM.
import { RARITIES, SLOTS, ITEM_ADJ, ITEM_NOUNS, GEAR_STATS, INVENTORY_CAP } from './data.js';
import { classDef } from './classes.js';

export const INVENTORY_CAP_REF = INVENTORY_CAP;
const BASE_DROP = 0.02; // per normal kill

function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }

function pickRarity(rng, boss) {
  // Bosses roll with common removed half the time and better odds overall.
  const weights = RARITIES.map(r => r.weight * (boss && r.id !== 'common' ? 3 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let x = rng() * total;
  for (let i = 0; i < RARITIES.length; i++) { x -= weights[i]; if (x <= 0) return RARITIES[i]; }
  return RARITIES[0];
}

export const familyOf = st => (classDef(st && st.hero && st.hero.cls) || { family: 'sword' }).family;

function rollStat(s, rarity, stageScale, rng) {
  const roll = 0.75 + rng() * 0.5;
  const scale = s.id === 'crit' || s.id === 'boss' ? Math.sqrt(stageScale) : stageScale;
  const v = s.base * rarity.mult * roll * scale;
  return s.pct ? Math.round(v * 1000) / 1000 : Math.round(v * 10) / 10;
}

export function makeItem(stage, rng, boss = false, family = 'sword') {
  const rarity = pickRarity(rng, boss);
  const slot = pick(SLOTS, rng);
  const stageScale = 1 + stage / 40;
  const stats = {};
  const pool = [...GEAR_STATS];
  // Primary stat for the slot (rings roll any stat), at 1.3× strength.
  const primaryId = slot.primary || pick(GEAR_STATS, rng).id;
  const prim = pool.splice(pool.findIndex(x => x.id === primaryId), 1)[0];
  const pv = rollStat(prim, rarity, stageScale, rng) * 1.3;
  stats[prim.id] = prim.pct ? Math.round(pv * 1000) / 1000 : Math.round(pv * 10) / 10;
  for (let n = 1; n < rarity.stats && pool.length; n++) {
    const s = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    stats[s.id] = rollStat(s, rarity, stageScale, rng);
  }
  const nouns = ITEM_NOUNS[slot.id][family] || ITEM_NOUNS[slot.id].sword;
  const name = `${pick(ITEM_ADJ[rarity.id], rng)} ${pick(nouns, rng)}`;
  return { slot: slot.id, rarity: rarity.id, name, stats, stage, family, score: scoreStats(stats) };
}

export function scoreStats(stats) {
  let s = 0;
  for (const [k, v] of Object.entries(stats)) {
    if (k === 'crit') s += v * 12;
    else if (k === 'boss') s += v * 0.08;
    else if (k === 'gold') s += v * 0.8;
    else s += v;
  }
  return Math.round(s * 1000) / 1000;
}

export function rollDrop(st, stats, boss, rng) {
  const chance = boss ? 1 : BASE_DROP * stats.dropMult;
  if (rng() >= chance) return null;
  return makeItem(st.stage, rng, boss, familyOf(st));
}

export function equippedItems(st) {
  const out = [];
  for (const id of Object.values(st.equipped)) {
    if (id == null) continue;
    const it = st.inventory.find(x => x.id === id);
    if (it) out.push(it);
  }
  return out;
}

export function gearTotals(st) {
  const t = { tap: 0, dps: 0, gold: 0, crit: 0, boss: 0 };
  for (const it of equippedItems(st)) for (const [k, v] of Object.entries(it.stats)) t[k] += v;
  for (const s of GEAR_STATS) if (s.cap != null) t[s.id] = Math.min(t[s.id], s.cap);
  return t;
}

// Salvage value: worth a handful of kills at the item's stage, scaled by rarity.
export function salvageValue(item, killGold) {
  const r = RARITIES.find(x => x.id === item.rarity);
  return Math.ceil(killGold * 3 * r.mult);
}

export function formatStat(id, v) {
  const s = GEAR_STATS.find(x => x.id === id);
  if (!s) return '';
  return s.pct ? `+${(v * 100).toFixed(v < 0.1 ? 1 : 0)}% ${s.name}` : `+${v}${s.unit || ''} ${s.name}`;
}
