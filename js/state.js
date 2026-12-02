// Save / load / reset via localStorage. Every storage access is guarded,
// since storage can be unavailable (private mode, blocked site data).
import { SAVE_KEY, SAVE_VERSION, KINDRED, SKILLS, RELICS, LEGACY_SLOT_MAP, SLOTS } from './data.js';
import { scoreStats, migrateItemStats } from './loot.js';
import { treeValid } from './classes.js';
import { newState } from './game.js';

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return migrate(JSON.parse(raw));
  } catch (e) {
    console.warn('Emberlight: could not load save', e);
    return null;
  }
}

export function saveState(st) {
  try {
    st.lastSeen = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(st));
    return true;
  } catch (e) {
    return false;
  }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}

// Fill in any fields added after a save was written, so old saves keep working.
export function migrate(st) {
  const base = newState();
  const out = { ...base, ...st };
  out.stats = { ...base.stats, ...(st.stats || {}) };
  out.hero = { ...base.hero, ...(st.hero || {}), tree: { ...((st.hero && st.hero.tree) || {}) } };
  out.combat = { ...base.combat };
  // v1 -> v2: old gear slots (wick/glass/chain/charm) become RPG slots.
  out.inventory = (Array.isArray(st.inventory) ? st.inventory : []).map(it => {
    const slot = LEGACY_SLOT_MAP[it.slot] || it.slot;
    const legacy = it.stats && ('tap' in it.stats || 'dps' in it.stats);
    const stats = legacy ? migrateItemStats({ ...it, family: it.family || 'sword' }) : (it.stats || {});
    return { ...it, slot, stats, family: it.family || 'sword', score: scoreStats(stats) };
  }).filter(it => SLOTS.some(s => s.id === it.slot));
  out.equipped = { ...base.equipped };
  for (const [slot, id] of Object.entries(st.equipped || {})) {
    const to = LEGACY_SLOT_MAP[slot] || slot;
    if (to in out.equipped && id != null && out.inventory.some(it => it.id === id)) out.equipped[to] = id;
  }
  out.relics = { ...base.relics, ...(st.relics || {}) };
  out.skills = { ...base.skills };
  for (const s of SKILLS) if (st.skills && st.skills[s.id]) out.skills[s.id] = { ...st.skills[s.id] };
  out.autoTap = !!st.autoTap;
  out.dev = { ...base.dev, ...(st.dev || {}) };
  out.audio = { ...base.audio, ...(st.audio || {}) };
  // v2 -> v3: trees became diagrams with prerequisites; refund trees that no longer fit.
  if (!treeValid(out.hero)) { out.hero.tree = {}; out.hero.treeRefunded = true; }
  out.kindred = KINDRED.map((_, i) => (st.kindred && st.kindred[i]) || 0);
  for (const r of RELICS) if (typeof out.relics[r.id] !== 'number') out.relics[r.id] = 0;
  out.v = SAVE_VERSION;
  return out;
}

export function exportSave(st) {
  return btoa(unescape(encodeURIComponent(JSON.stringify(st))));
}

export function importSave(text) {
  const st = JSON.parse(decodeURIComponent(escape(atob(text.trim()))));
  if (typeof st !== 'object' || st === null || typeof st.stage !== 'number') throw new Error('Not an Emberlight save');
  return migrate(st);
}
