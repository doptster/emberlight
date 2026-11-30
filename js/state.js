// Save / load / reset via localStorage. Every storage access is guarded,
// since storage can be unavailable (private mode, blocked site data).
import { SAVE_KEY, SAVE_VERSION, KINDRED, SKILLS, RELICS } from './data.js';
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
  out.equipped = { ...base.equipped, ...(st.equipped || {}) };
  out.relics = { ...base.relics, ...(st.relics || {}) };
  out.skills = { ...base.skills };
  for (const s of SKILLS) if (st.skills && st.skills[s.id]) out.skills[s.id] = { ...st.skills[s.id] };
  out.kindred = KINDRED.map((_, i) => (st.kindred && st.kindred[i]) || 0);
  out.inventory = Array.isArray(st.inventory) ? st.inventory : [];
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
