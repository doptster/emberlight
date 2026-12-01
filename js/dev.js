// Developer mode: a hidden test panel for trying every class quickly.
//
// Turn on:  add #dev to the page URL, or tap the "Emberlight" title 5 times.
// Turn off: the panel's "Exit dev mode" button, or #nodev in the URL.
// The setting is remembered per browser.
import { CLASSES, ADVANCED, treeNodes } from './classes.js';
import { ITEM_NOUNS, ITEM_ADJ, SLOTS } from './data.js';
import { scoreStats } from './loot.js';
import { fmt } from './format.js';

const KEY = 'emberlight.dev';
const read = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
const write = on => { try { on ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (e) { /* ignore */ } };

const ROWS = [
  ['sword', null], ['sword', 'samurai'], ['sword', 'crusader'],
  ['mage', null], ['mage', 'wizard'], ['mage', 'witch'],
  ['thief', null], ['thief', 'assassin'], ['thief', 'trickster'],
];

export function initDev(game, ui, hooks) {
  let on = read();
  const hash = () => {
    if (location.hash === '#dev') { on = true; write(true); }
    if (location.hash === '#nodev') { on = false; write(false); }
    apply();
  };

  // floating button, HUD badge and the sheet
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'dev-btn'; btn.className = 'dev-btn'; btn.title = 'Developer panel'; btn.textContent = '🛠';
  const badge = document.createElement('span');
  badge.className = 'dev-badge'; badge.id = 'dev-badge'; badge.textContent = 'DEV';
  document.querySelector('.hud-title').appendChild(badge);
  const sheet = document.createElement('div');
  sheet.id = 'dev-sheet'; sheet.className = 'dev-sheet'; sheet.hidden = true;
  sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-label', 'Developer panel');
  document.body.append(btn, sheet);

  btn.addEventListener('click', () => { sheet.hidden = !sheet.hidden; btn.hidden = !sheet.hidden; render(); });

  // 5 quick taps on the title toggles dev mode on
  let taps = [];
  document.querySelector('.hud-title').addEventListener('click', () => {
    const now = Date.now();
    taps = taps.filter(t => now - t < 2000); taps.push(now);
    if (taps.length >= 5 && !on) { taps = []; on = true; write(true); apply(); ui.toast('🛠 Developer mode on. Tap 🛠 for the test panel.'); }
  });

  function apply() {
    btn.hidden = !on; badge.hidden = !on;
    if (!on) sheet.hidden = true;
  }

  const act = (label, fn, cls = 'btn small ghost') => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.textContent = label;
    b.addEventListener('click', () => { fn(); hooks.save(); ui.update(true); render(); });
    return b;
  };

  function maxSkills() {
    const h = game.st.hero;
    const need = treeNodes(h).reduce((a, n) => a + n.max - (h.tree[n.id] || 0), 0);
    game.st.dev.spBonus += Math.max(0, need - game.skillPoints());
    game.refresh();
    // keep buying in prerequisite order until nothing more can be learned
    for (let pass = 0; pass < 20; pass++) {
      let bought = false;
      for (const n of treeNodes(h)) while (game.buyNode(n.id)) bought = true;
      if (!bought) break;
    }
  }

  function epicSet() {
    const fam = CLASSES[game.st.hero.cls] ? CLASSES[game.st.hero.cls].family : 'sword';
    const prim = { weapon: 'tap', helmet: 'crit', armor: 'dps', boots: 'gold', ring: 'tap' };
    const val = { tap: 0.8, dps: 0.8, gold: 0.6, crit: 0.03 };
    for (const s of SLOTS) {
      const nouns = ITEM_NOUNS[s.id][fam];
      const name = `${ITEM_ADJ.epic[Math.floor(Math.random() * ITEM_ADJ.epic.length)]} ${nouns[Math.floor(Math.random() * nouns.length)]}`;
      const stats = { [prim[s.id]]: val[prim[s.id]] };
      game.addItem({ slot: s.id, rarity: 'epic', name, stats, stage: game.st.stage, family: fam, score: scoreStats(stats) });
      game.equip(game.st.inventory[game.st.inventory.length - 1].id);
    }
  }

  function jump(stage) {
    const st = game.st;
    st.stage = stage; st.maxStage = Math.max(st.maxStage, stage); st.enemyIdx = 0; st.farming = false;
    if (stage > st.stats.bestStage) st.stats.bestStage = stage;
    game.spawn(0.2);
  }

  function render() {
    if (sheet.hidden) return;
    const h = game.st.hero;
    sheet.innerHTML = `<div class="dev-head"><b>🛠 Developer panel</b><span class="help">Test only. Changes your save.</span></div>
      <div class="dev-label">Class: one tap switches, with a fresh skill tree</div><div class="dev-grid" id="dev-classes"></div>
      <div class="dev-label">Skills: <b>${h.cls ? game.skillPoints() : 0}</b> points left</div><div class="dev-row" id="dev-skills"></div>
      <div class="dev-label">Power: stage ${game.st.stage} · gold ${fmt(game.st.gold)}</div><div class="dev-row" id="dev-power"></div>
      <div class="dev-row dev-foot" id="dev-foot"></div>`;
    const grid = sheet.querySelector('#dev-classes');
    for (const [cls, adv] of ROWS) {
      const def = adv ? ADVANCED[adv] : CLASSES[cls];
      const cur = h.cls === cls && (h.adv || null) === adv;
      const b = act(`${cur ? '✓ ' : ''}${def.icon} ${def.name}`, () => { game.devSetClass(cls, adv); ui.toast(`🛠 Now a ${def.name}`); }, cur ? 'btn small' : 'btn small ghost');
      b.dataset.cls = cls; b.dataset.adv = adv || '';
      grid.appendChild(b);
    }
    sheet.querySelector('#dev-skills').append(
      act('↺ Reset skills', () => game.respec()),
      act('+10 skill points', () => { game.st.dev.spBonus += 10; game.refresh(); game.emit('tree'); }),
      act('★ Max all skills', () => { maxSkills(); game.emit('tree'); }),
    );
    sheet.querySelector('#dev-power').append(
      act('+ Gold', () => { game.st.gold += Math.max(1e9, game.st.gold * 100); }),
      act('Stage 50', () => jump(50)),
      act('Stage 100', () => jump(100)),
      act('Kindred Lv 50', () => { game.st.kindred = game.st.kindred.map(l => Math.max(l, 50)); game.refresh(); }),
      act('Epic gear set', () => epicSet()),
    );
    sheet.querySelector('#dev-foot').append(
      act('Close', () => { sheet.hidden = true; btn.hidden = !on; }),
      act('Exit dev mode', () => { on = false; write(false); apply(); ui.toast('Developer mode off'); }, 'btn small danger'),
    );
  }

  game.on('class', () => render());
  game.on('tree', () => render());
  window.addEventListener('hashchange', hash);
  hash();
  return { get on() { return on; } };
}
