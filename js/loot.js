// Gear drops, rarities and totals. No DOM.
// Stats are League-style (AD, AP, penetration, attack speed...) and rolls are
// weighted toward what the hero's weapon family uses.
import { RARITIES, SLOTS, ITEM_ADJ, ITEM_NOUNS, GEAR_STATS, INVENTORY_CAP, FAMILY_STATS, PREFERRED, USELESS } from './data.js';
import { classDef } from './classes.js';

export const INVENTORY_CAP_REF = INVENTORY_CAP;
const BASE_DROP = 0.02; // per normal kill
const STAT = Object.fromEntries(GEAR_STATS.map(s => [s.id, s]));

function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }

function pickRarity(rng, boss) {
  const weights = RARITIES.map(r => r.weight * (boss && r.id !== 'common' ? 3 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let x = rng() * total;
  for (let i = 0; i < RARITIES.length; i++) { x -= weights[i]; if (x <= 0) return RARITIES[i]; }
  return RARITIES[0];
}

function weighted(weights, rng, exclude) {
  const ids = Object.keys(weights).filter(id => !exclude.has(id));
  const total = ids.reduce((a, id) => a + weights[id], 0);
  let x = rng() * total;
  for (const id of ids) { x -= weights[id]; if (x <= 0) return id; }
  return ids[ids.length - 1];
}

export const familyOf = st => (classDef(st && st.hero && st.hero.cls) || { family: 'sword' }).family;
export const pathOf = st => (st && st.hero && (st.hero.adv || st.hero.cls)) || 'sword';

function rollStat(id, rarity, stageScale, rng, boost = 1) {
  const s = STAT[id];
  const roll = 0.75 + rng() * 0.5;
  const scale = s.flat ? Math.sqrt(stageScale) * 0.6 + 0.4 : stageScale;
  const v = s.base * rarity.mult * roll * scale * boost;
  return s.pct ? Math.round(v * 1000) / 1000 : Math.round(v * 10) / 10;
}

export function makeItem(stage, rng, boss = false, family = 'sword') {
  const rarity = pickRarity(rng, boss);
  const slot = pick(SLOTS, rng);
  const stageScale = 1 + stage / 40;
  const weights = FAMILY_STATS[family] || FAMILY_STATS.sword;
  const used = new Set();
  const stats = {};
  const primary = (slot.primary && slot.primary[family]) || weighted(weights, rng, used);
  stats[primary] = rollStat(primary, rarity, stageScale, rng, 1.3);
  used.add(primary);
  for (let n = 1; n < rarity.stats; n++) {
    const id = weighted(weights, rng, used);
    used.add(id);
    stats[id] = rollStat(id, rarity, stageScale, rng);
  }
  const nouns = ITEM_NOUNS[slot.id][family] || ITEM_NOUNS[slot.id].sword;
  const name = `${pick(ITEM_ADJ[rarity.id], rng)} ${pick(nouns, rng)}`;
  return { slot: slot.id, rarity: rarity.id, name, stats, stage, family, score: scoreStats(stats) };
}

// Generic power estimate (used for auto-salvage).
const W = { ad: 1, ap: 1, aspd: 1.6, crit: 12, critDmg: 0.5, arpen: 1.2, mpen: 1.2, lethal: 0.6, summon: 0.8, poison: 0.5, gold: 0.6, boss: 0.08 };
export function scoreStats(stats) {
  let s = 0;
  for (const [k, v] of Object.entries(stats)) s += v * (W[k] || 1);
  return Math.round(s * 1000) / 1000;
}

// How good an item is for this hero's path: preferred stats count more,
// stats the family can't use count almost nothing.
export function scoreFor(item, path, family) {
  const pref = PREFERRED[path] || [];
  const useless = USELESS[family] || [];
  let s = 0;
  for (const [k, v] of Object.entries(item.stats)) {
    const w = (W[k] || 1) * (pref.includes(k) ? 1.6 : 1) * (useless.includes(k) ? 0.05 : 1);
    s += v * w;
  }
  return s;
}
export const isPreferred = (statId, path) => (PREFERRED[path] || []).includes(statId);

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
  const t = Object.fromEntries(GEAR_STATS.map(s => [s.id, 0]));
  for (const it of equippedItems(st)) for (const [k, v] of Object.entries(it.stats)) if (k in t) t[k] += v;
  for (const s of GEAR_STATS) if (s.cap != null) t[s.id] = Math.min(t[s.id], s.cap);
  return t;
}

// v2 items (tap/dps/gold/crit/boss) -> v3 stats.
export function migrateItemStats(it) {
  const out = {};
  const fam = it.family || 'sword';
  for (const [k, v] of Object.entries(it.stats || {})) {
    const to = k === 'tap' ? (fam === 'staff' ? 'ap' : 'ad') : k === 'dps' ? 'summon' : k;
    if (STAT[to]) out[to] = (out[to] || 0) + v;
  }
  return out;
}

export function salvageValue(item, killGold) {
  const r = RARITIES.find(x => x.id === item.rarity);
  return Math.ceil(killGold * 3 * r.mult);
}

export function formatStat(id, v) {
  const s = STAT[id];
  if (!s) return '';
  if (s.unit === '×') return `+${v.toFixed(2)}× ${s.name}`;
  return s.pct ? `+${(v * 100).toFixed(v < 0.1 ? 1 : 0)}% ${s.name}` : `+${v}${s.unit || ''} ${s.name}`;
}
