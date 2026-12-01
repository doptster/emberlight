// Boot: load save, apply offline progress, run the loop, wire input.
import { Game, newState } from './game.js';
import { loadState, saveState, clearSave, exportSave, importSave } from './state.js';
import { applyOffline } from './offline.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { SKILLS } from './data.js';
import { initDev } from './dev.js';
import { initAudio } from './audio.js';

const STEP = 1 / 30;            // fixed simulation step
const MAX_LIVE_GAP = 5;         // seconds; longer gaps use the offline sim
const OFFLINE_POPUP_MIN = 60;   // only show the popup for real absences
const AUTOSAVE_MS = 10000;

let game, renderer, ui;

// Import and reset reload the page, so boot only ever runs once.
function boot(state) {
  game = new Game(state);
  renderer = new Renderer(document.getElementById('canvas'), game);
  ui = new UI(game, hooks);
  // Debug/test handle (used by tools/e2e.js).
  window.emberlight = { game, ui, renderer, applyOffline: s => doOffline(s, true), save };
  window.emberlight.dev = initDev(game, ui, hooks);
  window.emberlight.audio = initAudio(game, renderer, ui, hooks);
}

const hooks = {
  save: () => save(),
  reset: () => { clearSave(); location.reload(); },
  exportSave: () => { save(); return exportSave(game.st); },
  importSave: text => { const st = importSave(text); saveState(st); location.reload(); },
};

function save() { saveState(game.st); }

function doOffline(seconds, forcePopup = false) {
  const sum = applyOffline(game, seconds);
  if (forcePopup || (seconds >= OFFLINE_POPUP_MIN && (sum.gold > 0 || sum.kills > 0))) ui.showOfflineSummary(sum);
  save();
  return sum;
}

// ----- start -----
const loaded = loadState();
const bootState = loaded || newState();
boot(bootState);
if (loaded) {
  const away = (Date.now() - (loaded.lastSeen || Date.now())) / 1000;
  if (away > MAX_LIVE_GAP) doOffline(away);
} else {
  ui.modal(`<h2>🏮 Emberlight</h2>
    <p>The world has gone quiet under the <b>Hush</b>, a living fog that swallows every light.</p>
    <p>You are one of the last <b>Lightbearers</b>, carrying a lantern ember into the dark. Strike down the fog creatures, rescue the <b>Kindred</b> fire spirits, and keep the night at bay, even while you sleep.</p>`,
  [{ label: 'Light the way', cls: 'btn', fn: () => { setTimeout(() => ui.showClassPicker(), 0); } }]);
}
ui.update(true);

// ----- loop -----
let last = performance.now();
let acc = 0;
let uiAcc = 0;
function loop(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > MAX_LIVE_GAP) {
    doOffline(dt);
    dt = 0;
  }
  acc += Math.min(dt, MAX_LIVE_GAP);
  while (acc >= STEP) { game.tick(STEP); acc -= STEP; }
  renderer.draw(Math.min(dt, 0.1));
  ui.frame();
  uiAcc += dt;
  if (uiAcc > 0.2) {
    uiAcc = 0;
    ui.update();
    // A hero needs a class: on a new game, an old save, or right after a Dawn.
    const h = game.st.hero;
    if ((!h.cls || h.switchPending) && !ui.modalOpen) ui.showClassPicker(!!h.cls);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(t => { last = t; requestAnimationFrame(loop); });

// Background tabs pause rAF; account for that time when we come back.
let hiddenAt = null;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); save(); }
  else if (hiddenAt) {
    const away = (Date.now() - hiddenAt) / 1000;
    hiddenAt = null;
    last = performance.now();
    if (away > MAX_LIVE_GAP) doOffline(away);
  }
});
window.addEventListener('pagehide', save);
window.addEventListener('beforeunload', save);
setInterval(save, AUTOSAVE_MS);

// ----- input -----
const arena = document.getElementById('arena');
arena.addEventListener('pointerdown', e => {
  if (ui.modalOpen) return;
  e.preventDefault();
  const r = arena.getBoundingClientRect();
  game.tap(e.clientX - r.left, e.clientY - r.top);
});
arena.addEventListener('contextmenu', e => e.preventDefault());

window.addEventListener('keydown', e => {
  if (ui.modalOpen) { if (e.key === 'Escape') ui.closeModal(); return; }
  if (e.target.closest && e.target.closest('textarea, input')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) game.tap(null, null);
  } else if (e.key === 'a' || e.key === 'A') {
    game.setAutoTap(!game.st.autoTap);
  } else if (/^[1-4]$/.test(e.key)) {
    game.useSkill(SKILLS[Number(e.key) - 1].id);
  }
});
