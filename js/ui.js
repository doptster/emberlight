// DOM UI: HUD, skills, tabs (Kindred, Gear, Dawn, More), toasts and modals.
// Lists are built once and updated in place, so buttons never get replaced
// under the player's finger mid-click.
import {
  KINDRED, SKILLS, RELICS, SLOTS, RARITIES, ENEMIES_PER_STAGE, DAWN_UNLOCK_STAGE,
  KINDRED_COST_GROWTH, TAP_COST_BASE, TAP_COST_GROWTH, MILESTONES,
} from './data.js';
import {
  regionFor, isBossStage, seriesCost, maxAffordable, kindredBaseDps, relicCost,
  relicLevel, shardsForDawn, skillActive, milestoneMult,
} from './game.js';
import { formatStat, equippedItems } from './loot.js';
import { fmt, fmtTime, pct } from './format.js';

const $ = id => document.getElementById(id);
const h = (tag, attrs = {}, html = '') => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  if (html) el.innerHTML = html;
  return el;
};
const rarity = id => RARITIES.find(r => r.id === id);
const slotDef = id => SLOTS.find(s => s.id === id);

function nextMilestone(level) {
  for (const [lv] of MILESTONES) if (level < lv) return lv;
  return Math.ceil((level + 1) / 100) * 100;
}

export class UI {
  constructor(game, hooks) {
    this.game = game;
    this.hooks = hooks; // { save, reset, exportSave, importSave }
    this.buyMult = 1;
    this.tab = 'upgrades';
    this.gearDirty = true;
    this.pressing = false;
    this.seenItems = new Set(game.st.inventory.map(i => i.id));

    this.buildSkills();
    this.buildUpgrades();
    this.buildRelics();
    this.buildMore();
    this.bindStatic();

    game.on('loot', it => {
      this.gearDirty = true;
      const r = rarity(it.rarity);
      if (r.id !== 'common' || this.tab === 'gear') this.toast(`🎁 <b style="color:${r.color}">${it.name}</b> (${r.name})`);
    });
    game.on('gear', () => { this.gearDirty = true; });
    game.on('bossFail', () => this.toast('⏳ The boss endured. Farming the stage before it. Grow stronger and try again!'));
    game.on('stage', s => {
      const reg = regionFor(s);
      if (reg.from === s && s > 1) this.toast(`🗺️ New region: <b>${reg.name}</b>`);
      const unlocked = SKILLS.find(sk => sk.unlock === s);
      if (unlocked && s >= game.st.maxStage) this.toast(`${unlocked.icon} New skill: <b>${unlocked.name}</b>`);
      if (s === DAWN_UNLOCK_STAGE) this.toast('🌅 <b>Dawn</b> is unlocked! See the Dawn tab.');
    });
    game.on('kill', d => { if (d.boss) this.toast(`👑 Defeated <b>${d.name}</b>!`); });
    game.on('dawn', n => { this.toast(`🌅 Dawn breaks. +${fmt(n)} 🌟 Starshards`); this.gearDirty = true; });
    game.on('autoSalvage', () => { this.gearDirty = true; });

    const panel = document.querySelector('.panel');
    panel.addEventListener('pointerdown', () => { this.pressing = true; });
    window.addEventListener('pointerup', () => { this.pressing = false; });
    window.addEventListener('pointercancel', () => { this.pressing = false; });
  }

  // ---------- static bindings ----------
  bindStatic() {
    document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => this.showTab(b.dataset.tab)));
    document.querySelectorAll('.offline-toggle .seg').forEach(b => b.addEventListener('click', () => {
      this.game.st.offlineMode = b.dataset.mode;
      this.toast(b.dataset.mode === 'push'
        ? '🔥 Push: while you are away your Kindred clear new stages until they hit a wall, then farm.'
        : '🌾 Farm: while you are away your Kindred farm your current stage for steady gold.');
      this.hooks.save();
    }));
    $('btn-offline-info').addEventListener('click', () => this.offlineHelp());
    $('btn-boss').addEventListener('click', () => {
      const st = this.game.st;
      if (st.farming) this.game.fightBoss(); else st.farming = true;
    });
  }

  showTab(tab) {
    this.tab = tab;
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    for (const t of ['upgrades', 'gear', 'relics', 'more']) $(`tab-${t}`).hidden = t !== tab;
    if (tab === 'gear') {
      this.gearDirty = true;
      for (const it of this.game.st.inventory) this.seenItems.add(it.id);
    }
    this.update(true);
  }

  // ---------- skills ----------
  buildSkills() {
    const wrap = $('skills');
    this.skillEls = SKILLS.map(s => {
      const b = h('button', { type: 'button', class: 'skill', title: s.desc },
        `<span class="ic">${s.icon}</span><span class="nm">${s.name}</span><div class="cd"></div><div class="cdt"></div>`);
      b.addEventListener('click', () => {
        const st = this.game.st;
        if (st.maxStage < s.unlock) { this.toast(`${s.icon} ${s.name} unlocks at stage ${s.unlock}. ${s.desc}`); return; }
        this.game.useSkill(s.id);
      });
      wrap.appendChild(b);
      return { s, b, cd: b.querySelector('.cd'), cdt: b.querySelector('.cdt') };
    });
  }

  // ---------- upgrades tab ----------
  buildUpgrades() {
    const root = $('tab-upgrades');
    const head = h('div', { class: 'row-head' }, '<h3>Lantern & Kindred</h3>');
    const mult = h('div', { class: 'mult' });
    for (const m of [1, 10, 25, 'max']) {
      const b = h('button', { type: 'button', 'data-m': m }, m === 'max' ? 'Max' : `×${m}`);
      b.addEventListener('click', () => { this.buyMult = m; this.update(true); });
      mult.appendChild(b);
    }
    head.appendChild(mult);
    root.appendChild(head);
    this.multBtns = [...mult.children];

    const mkRow = (icon, name, onBuy) => {
      const card = h('div', { class: 'card' });
      card.innerHTML = `<div class="ic">${icon}</div><div class="mid"><div class="nm"><span class="n">${name}</span><span class="lv"></span></div><div class="sub"></div><div class="mbar"><div></div></div></div>`;
      const btn = h('button', { type: 'button', class: 'btn' });
      btn.addEventListener('click', onBuy);
      card.appendChild(btn);
      root.appendChild(card);
      return { card, btn, lv: card.querySelector('.lv'), sub: card.querySelector('.sub'), bar: card.querySelector('.mbar div'), name: card.querySelector('.n') };
    };
    this.tapRow = mkRow('🏮', 'The Lantern', () => this.game.buyTap(this.buyMult));
    this.kRows = KINDRED.map((k, i) => mkRow(k.icon, k.name, () => this.game.buyKindred(i, this.buyMult)));
  }

  plan(base, growth, level) {
    const gold = this.game.st.gold;
    let n = this.buyMult;
    if (n === 'max') n = Math.max(1, maxAffordable(base, growth, level, gold));
    return { n, cost: seriesCost(base, growth, level, n) };
  }

  updateUpgrades() {
    const st = this.game.st, stats = this.game.stats;
    this.multBtns.forEach(b => b.classList.toggle('on', String(this.buyMult) === b.dataset.m));
    // tap row
    {
      const r = this.tapRow, lv = st.tapLevel;
      const p = this.plan(TAP_COST_BASE, TAP_COST_GROWTH, lv - 1);
      r.lv.textContent = `Lv ${lv}`;
      r.sub.textContent = `${fmt(stats.tap)} per tap · next boost ×2 at Lv ${nextMilestone(lv)}`;
      r.btn.innerHTML = `<span>+${p.n} Lv</span><span class="c">🪙 ${fmt(p.cost)}</span>`;
      r.btn.disabled = p.cost > st.gold;
      const nm = nextMilestone(lv);
      r.bar.style.width = `${Math.min(100, (lv / nm) * 100)}%`;
    }
    // kindred rows: show hired ones plus the next one to rescue
    let shownLocked = false;
    KINDRED.forEach((k, i) => {
      const r = this.kRows[i], lv = st.kindred[i];
      const p = this.plan(k.cost, KINDRED_COST_GROWTH, lv);
      const locked = lv === 0;
      if (locked && shownLocked) { r.card.hidden = true; return; }
      r.card.hidden = false;
      if (locked) shownLocked = true;
      r.card.classList.toggle('locked', locked && p.cost > st.gold);
      r.name.textContent = locked && p.cost > st.gold ? `??? (${k.name})` : k.name;
      r.lv.textContent = locked ? '' : `Lv ${lv}`;
      const dpsNow = kindredBaseDps(i, lv) * (stats.dps / Math.max(1e-9, this.baseDpsTotal()));
      const nm = nextMilestone(lv);
      r.sub.textContent = locked
        ? `Rescue to gain ${fmt(k.dps)} damage/s`
        : `${fmt(isFinite(dpsNow) ? dpsNow : 0)}/s · ×${milestoneMult(nm) / milestoneMult(lv)} at Lv ${nm}`;
      r.btn.innerHTML = locked
        ? `<span>Rescue</span><span class="c">🪙 ${fmt(p.cost)}</span>`
        : `<span>+${p.n} Lv</span><span class="c">🪙 ${fmt(p.cost)}</span>`;
      r.btn.disabled = p.cost > st.gold;
      r.bar.style.width = `${Math.min(100, (lv / nm) * 100)}%`;
    });
  }

  baseDpsTotal() {
    const st = this.game.st;
    let t = 0;
    for (let i = 0; i < KINDRED.length; i++) t += kindredBaseDps(i, st.kindred[i]);
    return t;
  }

  // ---------- gear tab ----------
  renderGear() {
    const root = $('tab-gear');
    const st = this.game.st;
    const eqIds = new Set(Object.values(st.equipped).filter(x => x != null));
    root.innerHTML = '';

    root.appendChild(h('div', { class: 'row-head' }, `<h3>Equipped</h3><span class="help">${st.inventory.length} / 20 items</span>`));
    const slots = h('div', { class: 'slots' });
    for (const s of SLOTS) {
      const id = st.equipped[s.id];
      const it = id != null ? st.inventory.find(x => x.id === id) : null;
      const el = h('div', { class: 'slot' + (it ? ' filled' : '') });
      if (it) {
        const r = rarity(it.rarity);
        el.innerHTML = `<div class="sl">${s.icon} ${s.name}</div><div class="in" style="color:${r.color}">${it.name}</div><div class="item-stats">${Object.entries(it.stats).map(([k, v]) => `<div>${formatStat(k, v)}</div>`).join('')}</div>`;
        el.title = 'Tap to unequip';
        el.style.cursor = 'pointer';
        el.addEventListener('click', () => this.game.unequip(s.id));
      } else {
        el.innerHTML = `<div class="sl">${s.icon} ${s.name}</div><div class="help">Empty. Enemies sometimes drop gear, and bosses always do.</div>`;
      }
      slots.appendChild(el);
    }
    root.appendChild(slots);

    const others = st.inventory.filter(it => !eqIds.has(it.id)).sort((a, b) => b.score - a.score);
    const head = h('div', { class: 'row-head' }, `<h3>Bag</h3>`);
    if (others.length) {
      const sAll = h('button', { type: 'button', class: 'btn small ghost' }, 'Salvage all');
      sAll.addEventListener('click', () => this.confirm('Salvage all unequipped gear?', 'Each item turns into gold. This cannot be undone.', () => {
        const g = this.game.salvageAllUnequipped();
        this.toast(`♻️ Salvaged for 🪙 ${fmt(g)}`);
      }));
      head.appendChild(sAll);
    }
    root.appendChild(head);
    if (!others.length) root.appendChild(h('p', { class: 'help' }, 'Your bag is empty. Keep burning back the Hush!'));

    for (const it of others) {
      const r = rarity(it.rarity);
      const curId = st.equipped[it.slot];
      const cur = curId != null ? st.inventory.find(x => x.id === curId) : null;
      const better = !cur || it.score > cur.score;
      const card = h('div', { class: 'card' });
      card.innerHTML = `<div class="ic">${slotDef(it.slot).icon}</div><div class="mid"><div class="nm"><span style="color:${r.color}">${it.name}</span>${better ? '<span class="up">▲</span>' : ''}${!this.seenItems.has(it.id) ? '<span class="badge">new</span>' : ''}</div><div class="item-stats">${Object.entries(it.stats).map(([k, v]) => `<div>${formatStat(k, v)}</div>`).join('')}</div></div>`;
      const acts = h('div', { class: 'gear-actions' });
      const eq = h('button', { type: 'button', class: 'btn small' }, 'Equip');
      eq.addEventListener('click', () => this.game.equip(it.id));
      const sv = h('button', { type: 'button', class: 'btn small ghost' }, 'Salvage');
      sv.addEventListener('click', () => { const g = this.game.salvage(it.id); this.toast(`♻️ +🪙 ${fmt(g)}`); });
      acts.append(eq, sv);
      card.appendChild(acts);
      root.appendChild(card);
    }
    if (this.tab === 'gear') for (const it of st.inventory) this.seenItems.add(it.id);
    this.gearDirty = false;
  }

  // ---------- relics / dawn tab ----------
  buildRelics() {
    const root = $('tab-relics');
    const box = h('div', { class: 'dawn-box' });
    box.innerHTML = `<div class="row-head"><h3>🌅 Dawn</h3><span class="big" id="dawn-gain">0 🌟</span></div>
      <p id="dawn-desc"></p>`;
    const btn = h('button', { type: 'button', class: 'btn shard' }, 'Let the Dawn break');
    btn.addEventListener('click', () => this.confirmDawn());
    box.appendChild(btn);
    root.appendChild(box);
    this.dawnBtn = btn;
    root.appendChild(h('div', { class: 'row-head' }, '<h3>Relics</h3><span class="help">Permanent. Kept through every Dawn.</span>'));
    this.relicRows = RELICS.map(r => {
      const card = h('div', { class: 'card' });
      card.innerHTML = `<div class="ic">${r.icon}</div><div class="mid"><div class="nm"><span>${r.name}</span><span class="lv"></span></div><div class="sub">${r.desc}</div></div>`;
      const b = h('button', { type: 'button', class: 'btn shard' });
      b.addEventListener('click', () => this.game.buyRelic(r.id));
      card.appendChild(b);
      root.appendChild(card);
      return { r, b, lv: card.querySelector('.lv') };
    });
  }

  updateRelics() {
    const st = this.game.st;
    const gain = shardsForDawn(st);
    $('dawn-gain').textContent = `+${fmt(gain)} 🌟`;
    $('dawn-desc').innerHTML = this.game.canDawn()
      ? `Reset stage, gold, Lantern and Kindred levels to gain <b>${fmt(gain)}</b> Starshards. You keep gear, relics and Starshards. Each Dawn also grants +5% Kindred damage (${st.dawns} so far). Reaching higher stages before a Dawn gives more shards.`
      : `Reach stage <b>${DAWN_UNLOCK_STAGE}</b> to unlock Dawn (best this run: ${st.maxStage}). Dawn resets your run in exchange for Starshards, which buy permanent Relics.`;
    this.dawnBtn.disabled = !this.game.canDawn();
    for (const row of this.relicRows) {
      const lv = relicLevel(st, row.r.id);
      const maxed = row.r.max && lv >= row.r.max;
      const cost = relicCost(row.r.id, lv);
      row.lv.textContent = lv ? `Lv ${lv}${row.r.max ? ` / ${row.r.max}` : ''}` : '';
      row.b.innerHTML = maxed ? 'MAX' : `<span>${lv ? 'Upgrade' : 'Buy'}</span><span class="c">🌟 ${fmt(cost)}</span>`;
      row.b.disabled = maxed || st.shards < cost;
    }
  }

  confirmDawn() {
    const gain = shardsForDawn(this.game.st);
    this.confirm('Let the Dawn break?', `You will gain <b>${fmt(gain)} 🌟 Starshards</b>.<br>Your stage, gold, Lantern level and Kindred reset. Gear, relics and Starshards are kept.`, () => {
      this.game.dawn();
      this.hooks.save();
      this.update(true);
    }, 'Dawn');
  }

  // ---------- more tab ----------
  buildMore() {
    const root = $('tab-more');
    root.innerHTML = `
      <div class="row-head"><h3>Stats</h3></div>
      <div class="stat-grid" id="stat-grid"></div>
      <div class="row-head"><h3>Save</h3><span class="help" id="save-note"></span></div>
      <div class="btn-row">
        <button type="button" class="btn small ghost" id="btn-save">💾 Save now</button>
        <button type="button" class="btn small ghost" id="btn-export">📤 Export</button>
        <button type="button" class="btn small ghost" id="btn-import">📥 Import</button>
        <button type="button" class="btn small danger" id="btn-reset">🗑️ Hard reset</button>
      </div>
      <div class="help">
        <h4>How to play</h4>
        <p>Tap the fog creature (or press <b>Space</b>) to flare it with your Lantern. Spend gold to level the Lantern (tap damage) and to rescue and level Kindred, who burn enemies every second, even while you're away.</p>
        <p>Every ${ENEMIES_PER_STAGE} kills you move to the next stage. Every 5th stage is a <b>boss</b> you must beat before the timer runs out. If you fail, you farm the stage before it until you press <b>Fight boss</b>.</p>
        <p>Skills (keys <b>1–4</b>) unlock as you go deeper. Gear drops from enemies; equip the best piece for each slot (▲ means it's an upgrade).</p>
        <p>From stage ${DAWN_UNLOCK_STAGE}, you can let the <b>Dawn</b> break: you restart, but earn Starshards for permanent Relics, and every run goes further.</p>
        <h4>While you're away</h4>
        <p><b>🔥 Push</b>: your Kindred keep clearing new stages and bosses as far as their damage alone allows, then farm at the wall. <b>🌾 Farm</b>: they loop your current stage for safe, steady gold. Offline runs at ${pct(0.6)} efficiency for up to 12h, and Relics improve both.</p>
      </div>`;
    $('btn-save').addEventListener('click', () => { this.hooks.save(); this.toast('💾 Saved'); });
    $('btn-export').addEventListener('click', () => {
      const code = this.hooks.exportSave();
      this.modal(`<h2>📤 Export save</h2><p>Copy this code somewhere safe. You can import it on another device.</p><textarea readonly id="exp-text">${code}</textarea>`,
        [{ label: 'Copy', cls: 'btn', fn: () => { try { navigator.clipboard.writeText(code); this.toast('Copied!'); } catch (e) { /* ignore */ } return false; } },
         { label: 'Close', cls: 'btn ghost' }]);
      const ta = $('exp-text'); if (ta) ta.select();
    });
    $('btn-import').addEventListener('click', () => {
      this.modal(`<h2>📥 Import save</h2><p>Paste an exported save code. This replaces your current progress.</p><textarea id="imp-text"></textarea>`,
        [{ label: 'Cancel', cls: 'btn ghost' },
         { label: 'Import', cls: 'btn', fn: () => {
           try { this.hooks.importSave($('imp-text').value); this.toast('✅ Save imported'); }
           catch (e) { this.toast('❌ That code is not a valid save'); return false; }
         } }]);
    });
    $('btn-reset').addEventListener('click', () => this.confirm('Hard reset?', 'This erases <b>all</b> progress, including relics and Starshards. This cannot be undone.', () => this.hooks.reset(), 'Erase everything', 'btn danger'));
  }

  updateMore() {
    const st = this.game.st, s = this.game.stats;
    const rows = [
      ['Best stage', st.stats.bestStage], ['Dawns', st.dawns], ['Kills', fmt(st.stats.kills)],
      ['Bosses defeated', fmt(st.stats.bosses)], ['Taps', fmt(st.stats.taps)], ['Crits', fmt(st.stats.crits)],
      ['Gold earned', fmt(st.stats.goldEarned)], ['Play time', fmtTime(st.stats.playTime)],
      ['Crit damage', `×${s.critMult}`], ['Gold bonus', `×${(s.goldMult).toFixed(2)}`],
      ['Boss timer', `${s.bossTime.toFixed(1)}s`], ['Offline', `${pct(s.offlineEff)}, up to ${s.offlineCapH}h`],
    ];
    $('stat-grid').innerHTML = rows.map(([a, b]) => `<span>${a}</span><span>${b}</span>`).join('');
    $('save-note').textContent = 'Autosaves every 10s';
  }

  // ---------- per-frame / throttled updates ----------
  frame() {
    // Cheap things every frame: enemy bars.
    const st = this.game.st, e = st.enemy;
    if (e) {
      const k = Math.max(0, e.hp / e.maxHp);
      $('hp-fill').style.transform = `scaleX(${k})`;
      $('hp-text').textContent = `${fmt(Math.max(0, e.hp))} / ${fmt(e.maxHp)}`;
      const nameEl = $('enemy-name');
      nameEl.textContent = e.boss ? `👑 ${e.name}` : e.name;
      nameEl.classList.toggle('boss', e.boss);
      $('timer-bar').hidden = !e.boss;
      if (e.boss) {
        $('timer-fill').style.transform = `scaleX(${Math.max(0, e.timer / e.maxTimer)})`;
        $('timer-text').textContent = `${Math.max(0, e.timer).toFixed(1)}s`;
        $('timer-bar').classList.toggle('low', e.timer < 8);
      }
    }
    for (const el of this.skillEls) {
      const sk = st.skills[el.s.id];
      const locked = st.maxStage < el.s.unlock;
      const active = skillActive(st, el.s.id);
      const left = sk.readyAt - st.clock;
      el.b.classList.toggle('locked', locked);
      el.b.classList.toggle('active', active);
      el.b.classList.toggle('ready', !locked && left <= 0 && !active);
      if (locked) { el.cd.style.height = '100%'; el.cdt.textContent = `🔒${el.s.unlock}`; }
      else if (active) { el.cd.style.height = '0'; el.cdt.textContent = `${Math.ceil(sk.activeUntil - st.clock)}s`; }
      else if (left > 0) {
        const total = el.s.cooldown * this.game.stats.cdMult;
        el.cd.style.height = `${Math.min(100, (left / total) * 100)}%`;
        el.cdt.textContent = left > 60 ? `${Math.ceil(left / 60)}m` : `${Math.ceil(left)}s`;
      } else { el.cd.style.height = '0'; el.cdt.textContent = ''; }
    }
  }

  update(force = false) {
    const st = this.game.st, s = this.game.stats;
    $('hud-gold').textContent = fmt(st.gold);
    $('hud-shards').textContent = fmt(st.shards);
    const reg = regionFor(st.stage);
    $('stage-num').textContent = `Stage ${st.stage}`;
    $('region-name').textContent = reg.name;
    const boss = isBossStage(st.stage);
    $('stage-sub').textContent = boss ? 'Boss fight!' : st.farming ? `Farming · ${st.enemyIdx} / ${ENEMIES_PER_STAGE}` : `Enemy ${st.enemyIdx + 1} / ${ENEMIES_PER_STAGE}`;
    const bossBtn = $('btn-boss');
    if (boss) bossBtn.hidden = true;
    else {
      bossBtn.hidden = false;
      bossBtn.textContent = st.farming ? (isBossStage(st.stage + 1) ? '⚔️ Fight boss' : '▶️ Resume') : '🌾 Farm here';
      bossBtn.classList.toggle('ghost', !st.farming);
    }
    $('stat-tap').textContent = fmt(s.tap);
    $('stat-dps').textContent = fmt(s.dps);
    $('stat-crit').textContent = pct(s.critChance);
    document.querySelectorAll('.offline-toggle .seg').forEach(b => {
      const on = b.dataset.mode === st.offlineMode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on);
    });
    const unseen = st.inventory.filter(i => !this.seenItems.has(i.id)).length;
    $('gear-badge').hidden = unseen === 0;
    $('gear-badge').textContent = unseen;
    $('tap-hint').hidden = st.stats.taps > 15;

    if (this.tab === 'upgrades') this.updateUpgrades();
    if (this.tab === 'gear' && this.gearDirty && (!this.pressing || force)) this.renderGear();
    if (this.tab === 'relics') this.updateRelics();
    if (this.tab === 'more') this.updateMore();
  }

  // ---------- toasts & modals ----------
  toast(html, ms = 2800) {
    const wrap = $('toasts');
    const t = h('div', { class: 'toast' }, html);
    wrap.appendChild(t);
    while (wrap.children.length > 4) wrap.firstChild.remove();
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 450); }, ms);
  }

  modal(html, actions = [{ label: 'OK', cls: 'btn' }]) {
    $('modal-body').innerHTML = html;
    const act = $('modal-actions');
    act.innerHTML = '';
    for (const a of actions) {
      const b = h('button', { type: 'button', class: a.cls || 'btn' }, a.label);
      b.addEventListener('click', () => { const keep = a.fn && a.fn() === false; if (!keep) this.closeModal(); });
      act.appendChild(b);
    }
    $('modal').hidden = false;
    const last = act.lastElementChild; if (last) last.focus();
  }
  closeModal() { $('modal').hidden = true; }
  get modalOpen() { return !$('modal').hidden; }

  confirm(title, body, fn, okLabel = 'Yes', okCls = 'btn') {
    this.modal(`<h2>${title}</h2><p>${body}</p>`, [{ label: 'Cancel', cls: 'btn ghost' }, { label: okLabel, cls: okCls, fn }]);
  }

  offlineHelp() {
    this.modal(`<h2>While you're away</h2>
      <p><b>🔥 Push</b>: your Kindred keep fighting into new stages, including bosses, as long as their damage alone can beat them in time. At the first wall they farm the last stage they cleared.</p>
      <p><b>🌾 Farm</b>: they stay on your current stage and farm it for safe, steady gold.</p>
      <p>Offline progress uses Kindred damage only (no taps or skills), at ${pct(this.game.stats.offlineEff)} efficiency for up to ${this.game.stats.offlineCapH}h. The Night Watch and Long Night relics improve this.</p>`);
  }

  showOfflineSummary(sum) {
    const r = sum.items.map(it => { const rr = rarity(it.rarity); return `<div style="color:${rr.color}">${slotDef(it.slot).icon} ${it.name}</div>`; }).join('');
    const stages = sum.endStage - sum.startStage;
    this.modal(`<h2>🌙 While you were away…</h2>
      <p>${sum.mode === 'push' ? '🔥 Your Kindred pushed into the Hush.' : '🌾 Your Kindred farmed steadily.'}</p>
      <div class="sum">
        <span>Time away</span><span>${fmtTime(sum.seconds)}${sum.capped ? ' (capped)' : ''}</span>
        <span>Enemies burned</span><span>${fmt(sum.kills)}</span>
        <span>Gold earned</span><span>🪙 ${fmt(sum.gold)}</span>
        <span>Stages gained</span><span>${stages > 0 ? '+' + stages : '0'} (now ${sum.endStage})</span>
      </div>
      ${sum.wall ? `<p>🧱 Your Kindred could not beat the boss at stage ${sum.wall} alone. Help them out!</p>` : ''}
      ${sum.items.length ? `<p>Gear found:</p><div class="loot-list">${r}</div>` : ''}`,
    [{ label: 'Welcome back!', cls: 'btn' }]);
  }
}
