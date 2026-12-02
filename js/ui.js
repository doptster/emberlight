// DOM UI: HUD, skills, tabs (Kindred, Gear, Dawn, More), toasts and modals.
// Lists are built once and updated in place, so buttons never get replaced
// under the player's finger mid-click.
import {
  KINDRED, SKILLS, RELICS, SLOTS, RARITIES, DAWN_UNLOCK_STAGE, GEAR_STATS,
  KINDRED_COST_GROWTH, TAP_COST_BASE, TAP_COST_GROWTH, MILESTONES,
} from './data.js';
import {
  regionFor, isBossStage, seriesCost, maxAffordable, kindredBaseDps, relicCost,
  relicLevel, shardsForDawn, skillActive, milestoneMult,
} from './game.js';
import { formatStat, equippedItems, scoreFor, isPreferred, familyOf, pathOf } from './loot.js';
import { stageTrait, bossTrait, stageCount, isTreasureStage, isAmbushStage, strongIn, STAGE_TRAITS, BOSS_TRAITS, REGION_TRAIT_TABLE } from './traits.js';
import { CLASSES, ADVANCED, ADVANCE_STAGE, AUTO_TAP_RATE, classDef, advDef, treeNodes, nodeUnlocked, missingReqs } from './classes.js';
import { drawHero, lookFromState } from './hero-art.js';
import { STYLES, drawStyledPortrait } from './art-styles.js';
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
    this.buildHero();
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
      if (s === ADVANCE_STAGE && game.canAdvance()) this.toast('⭐ <b>Class advancement</b> unlocked! Open the Hero tab.', 4500);
    });
    game.on('kill', d => { if (d.boss) this.toast(`👑 Defeated <b>${d.name}</b>!`); });
    game.on('dawn', n => { this.toast(`🌅 Dawn breaks. +${fmt(n)} 🌟 Starshards`); this.gearDirty = true; });
    game.on('autoSalvage', () => { this.gearDirty = true; });
    game.on('class', () => { this.heroDirty = true; this.gearDirty = true; });
    game.on('advance', id => { this.heroDirty = true; this.toast(`⭐ You are now a <b>${ADVANCED[id].name}</b>!`, 3500); });
    game.on('tree', () => { this.treeSig = ''; });
    game.on('jackpot', g => this.toast(`🎰 <b>Jackpot!</b> +${fmt(g)} gold`));
    if (game.st.hero.treeRefunded) {
      game.st.hero.treeRefunded = false;
      setTimeout(() => this.toast('🌳 The skill tree is now a diagram with prerequisites. Your skill points were refunded, so spend them again in the Hero tab.', 6000), 800);
    }
    this.heroDirty = true;

    const panel = document.querySelector('.panel');
    panel.addEventListener('pointerdown', () => { this.pressing = true; });
    window.addEventListener('pointerup', () => { this.pressing = false; });
    window.addEventListener('pointercancel', () => { this.pressing = false; });
  }

  // ---------- static bindings ----------
  bindStatic() {
    document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => this.showTab(b.dataset.tab)));
    $('btn-offline-info').addEventListener('click', () => this.offlineHelp());
    $('btn-boss').addEventListener('click', () => {
      const st = this.game.st;
      if (st.farming) this.game.fightBoss(); else st.farming = true;
    });
  }

  showTab(tab) {
    this.tab = tab;
    document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    for (const t of ['hero', 'upgrades', 'gear', 'relics', 'more']) $(`tab-${t}`).hidden = t !== tab;
    if (tab === 'hero') this.heroDirty = true;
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
    const auto = h('button', { type: 'button', class: 'skill auto', title: 'Auto: attack automatically at your class rhythm (key A)', 'aria-pressed': 'false' },
      `<span class="ic">🤖</span><span class="nm">Auto</span>`);
    auto.addEventListener('click', () => this.game.setAutoTap(!this.game.st.autoTap));
    wrap.appendChild(auto);
    this.autoBtn = auto;
  }

  // ---------- upgrades tab ----------
  buildUpgrades() {
    const root = $('tab-upgrades');
    const head = h('div', { class: 'row-head' }, '<h3>Hero & Kindred</h3>');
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
    this.tapRow = mkRow('🧝', 'Your Hero', () => this.game.buyTap(this.buyMult));
    this.tapRow.ic = this.tapRow.card.querySelector('.ic');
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
      const c = classDef(st.hero.cls), a = advDef(st.hero.adv);
      r.ic.textContent = (a || c || { icon: '🧝' }).icon;
      r.name.textContent = (a || c) ? `${(a || c).name}` : 'Your Hero';
      r.lv.textContent = `Lv ${lv}`;
      const toSp = 10 - (lv % 10);
      r.sub.textContent = `${fmt(stats.tap)} per hit · skill point in ${toSp} Lv · ×2 at Lv ${nextMilestone(lv)}`;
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
    const doll = h('div', { class: 'doll' });
    const portrait = h('div', { class: 'portrait' });
    const pc = h('canvas');
    portrait.appendChild(pc);
    doll.appendChild(portrait);
    for (const s of SLOTS) {
      const id = st.equipped[s.id];
      const it = id != null ? st.inventory.find(x => x.id === id) : null;
      const el = h('div', { class: 'slot' + (it ? ' filled' : '') });
      el.style.gridArea = s.id;
      if (it) {
        const r = rarity(it.rarity);
        el.style.borderColor = r.color;
        el.innerHTML = `<div class="sl">${s.icon} ${s.name}</div><div class="in" style="color:${r.color}">${it.name}</div><div class="item-stats">${this.statLines(it)}</div>`;
        el.title = 'Tap to unequip';
        el.style.cursor = 'pointer';
        el.addEventListener('click', () => this.game.unequip(s.id));
      } else {
        el.innerHTML = `<div class="sl">${s.icon} ${s.name}</div><div class="help">Empty</div>`;
      }
      doll.appendChild(el);
    }
    root.appendChild(doll);
    requestAnimationFrame(() => this.paintHero(pc, 0.86));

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
      const path = pathOf(st), fam = familyOf(st);
      const better = !cur || scoreFor(it, path, fam) > scoreFor(cur, path, fam) * 1.001;
      const card = h('div', { class: 'card' });
      card.innerHTML = `<div class="ic" style="box-shadow: inset 0 0 0 2px ${r.color}">${slotDef(it.slot).icon}</div><div class="mid"><div class="nm"><span style="color:${r.color}">${it.name}</span>${better ? '<span class="up">▲</span>' : ''}${!this.seenItems.has(it.id) ? '<span class="badge">new</span>' : ''}</div><div class="item-stats">${this.statLines(it)}</div></div>`;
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
    const ahead = REGION_TRAIT_TABLE.map(([r, range, t]) => `${r} (${range}): ${t.split(' / ').map(id => STAGE_TRAITS[id] ? STAGE_TRAITS[id].icon + ' ' + STAGE_TRAITS[id].name : '🔄').join(', ')}`).join('<br>');
    this.dawnAhead = ahead;
    $('dawn-desc').innerHTML = this.game.canDawn()
      ? `Reset stage, gold, hero level, skill tree and Kindred levels to gain <b>${fmt(gain)}</b> Starshards. You keep gear, relics and Starshards. Each Dawn also grants +5% Kindred damage (${st.dawns} so far). Reaching higher stages before a Dawn gives more shards.`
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
    this.confirm('Let the Dawn break?', `You will gain <b>${fmt(gain)} 🌟 Starshards</b>.<br>Your stage, gold, hero level, skill points and Kindred reset. Gear, relics, Starshards and your class advancement are kept, and you may choose a new class.`, () => {
      this.game.dawn();
      this.hooks.save();
      this.update(true);
      this.showClassPicker(true);
    }, 'Dawn');
  }

  // ---------- more tab ----------
  buildMore() {
    const root = $('tab-more');
    root.innerHTML = `
      <div class="row-head"><h3>Stats</h3></div>
      <div class="stat-grid" id="stat-grid"></div>
      <div class="row-head"><h3>Art style</h3><span class="help">Looks only, no gameplay change</span></div>
      <div class="art-styles" id="art-styles"></div>
      <div class="row-head"><h3>Save</h3><span class="help" id="save-note"></span></div>
      <div class="btn-row">
        <button type="button" class="btn small ghost" id="btn-save">💾 Save now</button>
        <button type="button" class="btn small ghost" id="btn-export">📤 Export</button>
        <button type="button" class="btn small ghost" id="btn-import">📥 Import</button>
        <button type="button" class="btn small danger" id="btn-reset">🗑️ Hard reset</button>
      </div>
      <div class="help">
        <h4>How to play</h4>
        <p>Tap the fog creature (or press <b>Space</b>) to attack with your hero, or switch on <b>🤖 Auto</b> (key <b>A</b>) to attack 5 times a second. Spend gold to level your hero (tap damage, and a skill point every 10 levels) and to rescue and level Kindred, who burn enemies every second, even while you're away.</p>
        <p>Clear a stage's foes to move on (usually 10). Every 5th stage is a <b>boss</b> you must beat before the timer runs out. If you fail, you farm the stage before it until you press <b>Fight boss</b>.</p>
        <p>Your class (Swordsman, Mage or Thief) has its own mechanic and skill tree in the <b>Hero</b> tab, and advances at stage ${ADVANCE_STAGE} into one of two advanced classes. Skills (keys <b>1–4</b>) unlock as you go deeper. Gear drops from enemies and shows on your hero; equip the best piece for each slot (▲ means it's an upgrade).</p>
        <p>From stage ${DAWN_UNLOCK_STAGE}, you can let the <b>Dawn</b> break: you restart, but earn Starshards for permanent Relics, and every run goes further. Each Dawn also lets you pick a new class for free.</p>
        <h4>Class rhythms</h4>
        <p>⚔️ <b>Swordsmen</b> swing slowly but hit hard (physical, AD). 🔮 <b>Mages</b> fire bolts from recharging charges (magic, AP). 🗡️ <b>Thieves</b> strike fast and light (physical, AD). Advanced classes specialise further, and skill-tree nodes like Cleave, Split Bolt or Twin Fang change how you attack.</p>
        <h4>Gear stats</h4>
        <p><b>AD</b> boosts physical hits, <b>AP</b> boosts bolts, poison and familiars. <b>Armor Pen</b> and <b>Magic Pen</b> cut through Armored and Warded foes. <b>Attack Speed</b> swings faster (mages recharge faster). <b>Lethality</b> hurts Giants and bosses. <b>Summon Power</b> boosts Kindred and familiars. ★ marks a stat your class loves.</p>
        <h4>Regions &amp; traits</h4>
        <div class="trait-table">${REGION_TRAIT_TABLE.map(([r, st2, t]) => `<div><b>${r}</b> <span class="help">${st2}</span></div><div>${t.split(' / ').map(id => STAGE_TRAITS[id] ? `${STAGE_TRAITS[id].icon} ${STAGE_TRAITS[id].name}` : '🔄 Rotates').join(' · ')}</div>`).join('')}</div>
        <p>Bosses rotate: 👑 Standard, 🔰 Shielded (ward blocks your hits), 😡 Enraged (short timer), 🪞 Mirror (no crit bonus). Every stage ending in 7 is a ✨ Treasure stage with a fleeing Gold Wisp, and ⚠️ Ambush waves can strike any time. Tap the trait badge under the stage name to see which classes do best.</p>
        <h4>While you're away</h4>
        <p>Your Kindred keep pushing into new stages. Any boss their damage can beat in time is defeated automatically. Only a boss that's too strong stops them, and then they keep fighting the stage before it, so you still earn gold and gear based on your damage. Offline runs at ${pct(0.6)} efficiency for up to 12h, and Relics improve both.</p>
      </div>`;
    const artWrap = $('art-styles');
    for (const sty of STYLES) {
      const b = h('button', { type: 'button', class: 'art-btn', 'data-style': sty.id, title: sty.blurb },
        `<b>${sty.id}</b> ${sty.name}${sty.id === 'F' ? ' <span class="chip">default</span>' : ''}`);
      b.addEventListener('click', () => {
        this.game.st.artStyle = sty.id;
        this.hooks.save();
        this.gearDirty = true; this.heroDirty = true;
        this.updateArtButtons();
        this.toast(`🎨 Art style: <b>${sty.name}</b>`);
      });
      artWrap.appendChild(b);
    }
    this.updateArtButtons();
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

  updateArtButtons() {
    document.querySelectorAll('.art-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.style === (this.game.st.artStyle || 'F'))));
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
    this.updateMeter();
    if (this.autoBtn) {
      this.autoBtn.classList.toggle('on', !!st.autoTap);
      this.autoBtn.setAttribute('aria-pressed', String(!!st.autoTap));
      this.autoBtn.querySelector('.nm').textContent = st.autoTap ? 'Auto ON' : 'Auto';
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
    const n = stageCount(st.stage);
    const w = st.combat.wave;
    const extra = isTreasureStage(st.stage) ? ' · ✨ Treasure' : (w && w.stage === st.stage && w.left > 0 && st.clock < w.until) ? ` · ⚠️ Ambush ${Math.ceil(w.until - st.clock)}s` : '';
    $('stage-sub').textContent = (boss ? 'Boss fight!' : st.farming ? `Farming · ${st.enemyIdx} / ${n}` : `Enemy ${st.enemyIdx + 1} / ${n}`) + extra;
    this.updateTraitBadge();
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
    const unseen = st.inventory.filter(i => !this.seenItems.has(i.id)).length;
    $('gear-badge').hidden = unseen === 0;
    $('gear-badge').textContent = unseen;
    $('tap-hint').hidden = st.stats.taps > 15 || st.autoTap || !st.hero.cls;

    const sp = st.hero.cls ? this.game.skillPoints() : 0;
    const heroAlert = sp > 0 || this.game.canAdvance();
    $('hero-badge').hidden = !heroAlert;
    $('hero-badge').textContent = this.game.canAdvance() ? '!' : sp;
    if (this.tab === 'hero') {
      if (this.heroDirty && (!this.pressing || force)) this.renderHero();
      else this.updateHeroButtons();
    }
    if (this.tab === 'upgrades') this.updateUpgrades();
    if (this.tab === 'gear' && this.gearDirty && (!this.pressing || force)) this.renderGear();
    if (this.tab === 'relics') this.updateRelics();
    if (this.tab === 'more') this.updateMore();
  }

  // ---------- hero tab ----------
  paintHero(canvas, scale = 0.9) {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, r.width * dpr); canvas.height = Math.max(1, r.height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!this.game.st.hero.cls) return;
    drawStyledPortrait(ctx, r.width, r.height, dpr, this.game.st.artStyle, c => drawHero(c, r.width / 2, r.height * 0.95, Math.min(r.height * scale, r.width * 1.5), lookFromState(this.game.st), 0, 0));
  }

  buildHero() { /* rendered on demand in renderHero */ }

  renderHero() {
    const root = $('tab-hero');
    const st = this.game.st, hero = st.hero;
    root.innerHTML = '';
    this.heroDirty = false;
    const c = classDef(hero.cls);
    if (!c) {
      const b = h('button', { type: 'button', class: 'btn' }, 'Choose your class');
      b.addEventListener('click', () => this.showClassPicker());
      root.append(h('p', { class: 'help' }, 'You have not chosen a class yet.'), b);
      return;
    }
    const a = advDef(hero.adv);
    const card = h('div', { class: 'hero-card' });
    const cv = h('canvas');
    const info = h('div');
    const chips = [...c.passiveText, ...(a ? a.passiveText : [])].map(t => `<span class="chip">${t}</span>`).join('') + this.strongHtml(hero.adv || hero.cls);
    info.innerHTML = `<h3>${(a || c).icon} ${a ? a.name : c.name}${a ? ` <span class="help">(${c.name})</span>` : ''}</h3>
      <div class="mech">${c.mechanic}</div>${a ? `<div class="mech"><b>${a.name}:</b> ${a.mechanic}</div>` : ''}
      <div class="chips">${chips}</div>`;
    card.append(cv, info);
    root.appendChild(card);
    requestAnimationFrame(() => this.paintHero(cv, 0.85));

    if (!a) {
      const box = h('div', { class: 'adv-box' });
      const ready = this.game.canAdvance();
      box.innerHTML = `<div class="row-head"><h3>⭐ Class advancement</h3><span class="help">${ready ? 'Ready!' : `Reach stage ${ADVANCE_STAGE} (best: ${st.maxStage})`}</span></div>
        <p>Become ${c.advanced.map(id => `<b>${ADVANCED[id].icon} ${ADVANCED[id].name}</b>`).join(' or ')}. Advancing adds a new mechanic, ${3} bonus skill points and a new branch of the tree.</p>`;
      const b = h('button', { type: 'button', class: 'btn' }, 'Choose advancement');
      b.disabled = !ready;
      b.addEventListener('click', () => this.showAdvancePicker());
      box.appendChild(b);
      root.appendChild(box);
    }

    const head = h('div', { class: 'row-head' }, `<h3>Skill tree</h3><span class="help"><b id="sp-left">0</b> points · 1 per 10 hero levels</span>`);
    const resp = h('button', { type: 'button', class: 'btn small ghost' }, 'Reset points');
    resp.addEventListener('click', () => this.confirm('Reset skill points?', 'All points return so you can spend them again. Free.', () => this.game.respec()));
    head.appendChild(resp);
    root.appendChild(head);
    // Diagram: one SVG per tier (base class, then advanced), redrawn only when
    // ranks or points change so taps never land on a replaced element.
    this.treeFigs = [];
    const tiers = [{ id: 'base', label: `${c.icon} ${c.name}` }];
    if (a) tiers.push({ id: 'adv', label: `${a.icon} ${a.name}` });
    for (const t of tiers) {
      root.appendChild(h('div', { class: 'tree-tier' }, t.label));
      const fig = h('div', { class: 'tree-fig', 'data-tier': t.id });
      fig.addEventListener('click', e => {
        const g = e.target.closest && e.target.closest('[data-node]');
        if (g) {
          this.selNode = g.getAttribute('data-node'); this.treeSig = ''; this.updateHeroButtons();
          const r = this.nodeDetail.getBoundingClientRect();
          if (r.bottom > window.innerHeight || r.top < 0) this.nodeDetail.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      });
      fig.addEventListener('keydown', e => {
        const g = e.target.closest && e.target.closest('[data-node]');
        if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); this.selNode = g.getAttribute('data-node'); this.treeSig = ''; this.updateHeroButtons(); }
      });
      root.appendChild(fig);
      this.treeFigs.push({ tier: t.id, fig });
      if (!this.treeRO) this.treeRO = new ResizeObserver(() => { this.treeSig = ''; this.updateHeroButtons(); });
      this.treeRO.observe(fig);
    }
    if (!a) root.appendChild(h('p', { class: 'help' }, `⭐ Advance at stage ${ADVANCE_STAGE} to unlock a second branch of the tree.`));
    this.nodeDetail = h('div', { class: 'node-detail' });
    root.appendChild(this.nodeDetail);
    const nodes = treeNodes(hero);
    if (!this.selNode || !nodes.some(n => n.id === this.selNode)) this.selNode = nodes[0].id;
    this.treeSig = '';
    this.updateHeroButtons();
  }

  nodeState(n) {
    const hero = this.game.st.hero;
    const rank = hero.tree[n.id] || 0;
    if (rank >= n.max) return 'maxed';
    if (rank > 0) return 'ranked';
    return nodeUnlocked(hero, n) ? 'open' : 'locked';
  }

  drawTree(fig, tier) {
    const hero = this.game.st.hero;
    const nodes = treeNodes(hero).filter(n => n.tier === tier);
    const W = Math.max(280, fig.clientWidth);
    const rows = Math.max(...nodes.map(n => n.pos[1])) + 1;
    const tw = Math.min(112, W / 3 - 10), th = 70, gap = 34;
    const H = rows * th + (rows - 1) * gap + 8;
    fig.style.height = H + 'px';
    const cx = col => (W / 6) * (1 + col * 2);
    const cy = row => 4 + row * (th + gap);
    const byId = Object.fromEntries(nodes.map(n => [n.id, n]));
    let edges = '';
    for (const n of nodes) {
      const parents = [...(n.req || []), ...(n.reqAny || [])].filter(id => byId[id]);
      for (const pid of parents) {
        const p = byId[pid];
        const x1 = cx(p.pos[0]), y1 = cy(p.pos[1]) + th, x2 = cx(n.pos[0]), y2 = cy(n.pos[1]);
        const lit = (hero.tree[pid] || 0) > 0;
        const my = (y1 + y2) / 2;
        edges += `<path class="edge${lit ? ' lit' : ''}" d="M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}"/>`;
      }
      if (n.reqAny && !n.reqAny.some(id => byId[id])) {
        // advanced root: hangs off the base tree's third row
        const lit = n.reqAny.some(id => (hero.tree[id] || 0) > 0);
        edges += `<path class="edge${lit ? ' lit' : ''}" d="M${cx(n.pos[0])},0 L${cx(n.pos[0])},${cy(n.pos[1])}"/>`;
      }
    }
    let tiles = '';
    for (const n of nodes) {
      const st = this.nodeState(n), rank = hero.tree[n.id] || 0;
      const x = cx(n.pos[0]) - tw / 2, y = cy(n.pos[1]);
      const sel = n.id === this.selNode ? ' sel' : '';
      // Long names wrap onto two lines at the word nearest the middle.
      let lines = [n.name];
      if (n.name.length > 13 && n.name.includes(' ')) {
        const words = n.name.split(' ');
        let best = 1, diff = 99;
        for (let i = 1; i < words.length; i++) {
          const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
          if (d < diff) { diff = d; best = i; }
        }
        lines = [words.slice(0, best).join(' '), words.slice(best).join(' ')];
      }
      tiles += `<g class="tn ${st}${sel}${n.capstone ? ' cap' : ''}" data-node="${n.id}" role="button" tabindex="0" aria-label="${n.name} ${rank} of ${n.max}">
        <rect x="${x}" y="${y}" width="${tw}" height="${th}" rx="${n.capstone ? 20 : 12}"/>
        <text class="ti" x="${x + tw / 2}" y="${y + (lines.length > 1 ? 20 : 24)}">${st === 'locked' ? '🔒' : n.icon}</text>
        <text class="tl" x="${x + tw / 2}" y="${y + (lines.length > 1 ? 41 : 46)}">${lines.map((l, i) => `<tspan x="${x + tw / 2}" dy="${i ? 12 : 0}">${l}</tspan>`).join('')}</text>
        <rect class="tb" x="${x + 10}" y="${y + th - 13}" width="${tw - 20}" height="5" rx="2.5"/>
        <rect class="tf" x="${x + 10}" y="${y + th - 13}" width="${(tw - 20) * rank / n.max}" height="5" rx="2.5"/>
        <text class="tr" x="${x + tw - 8}" y="${y + 13}">${rank}/${n.max}</text>
      </g>`;
    }
    fig.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-label="Skill tree">${edges}${tiles}</svg>`;
  }

  updateHeroButtons() {
    if (!this.treeFigs || !$('sp-left')) return;
    const hero = this.game.st.hero, sp = this.game.skillPoints();
    $('sp-left').textContent = sp;
    const sig = JSON.stringify(hero.tree) + sp + this.selNode + this.treeFigs.map(f => f.fig.clientWidth).join();
    if (sig === this.treeSig) return;
    this.treeSig = sig;
    for (const f of this.treeFigs) this.drawTree(f.fig, f.tier);
    // detail panel for the selected node
    const n = treeNodes(hero).find(x => x.id === this.selNode);
    if (!n || !this.nodeDetail) return;
    const rank = hero.tree[n.id] || 0;
    const miss = missingReqs(hero, n);
    const st = this.nodeState(n);
    this.nodeDetail.innerHTML = `<div class="nd-head"><span class="nd-ic">${n.icon}</span><div><div class="nd-name">${n.name}${n.capstone ? ' <span class="chip">Capstone</span>' : ''}</div>
      <div class="help">Rank ${rank} / ${n.max}</div></div></div>
      <p class="nd-text">${n.text}${n.max > 1 ? ' per rank' : ''}.</p>
      ${miss.length ? `<p class="nd-lock">🔒 Requires: ${miss.join(', ')}</p>` : ''}
      <div class="btn-row"></div>`;
    const row = this.nodeDetail.querySelector('.btn-row');
    const one = h('button', { type: 'button', class: 'btn small' }, rank >= n.max ? 'Maxed' : 'Learn +1');
    one.disabled = !this.game.canBuyNode(n.id);
    one.addEventListener('click', () => this.game.buyNode(n.id));
    row.appendChild(one);
    if (n.max > 1) {
      const max = h('button', { type: 'button', class: 'btn small ghost' }, 'Max');
      max.disabled = one.disabled;
      max.addEventListener('click', () => { while (this.game.buyNode(n.id)); });
      row.appendChild(max);
    }
    if (st === 'locked' && sp > 0) row.appendChild(h('span', { class: 'help' }, 'Learn a skill above it first.'));
    if (sp <= 0 && rank < n.max) row.appendChild(h('span', { class: 'help' }, 'No points left. Level your hero.'));
  }

  updateMeter() {
    const st = this.game.st, m = this.game.stats.mods, el = $('class-meter');
    if (!st.hero.cls || !m) { el.hidden = true; return; }
    const c = st.combat;
    let html = '', cls = '';
    if (m.charges > 0) {
      const full = Math.floor(c.charges + 1e-6), part = c.charges - full;
      html = `🔮 <span class="pips">${Array.from({ length: m.charges }, (_, i) => `<i class="${i < full ? 'on' : i === full ? 'part' : ''}" style="${i === full ? `--p:${Math.round(part * 100)}%` : ''}"></i>`).join('')}</span> <span class="help">Mana ${Math.floor(c.mana)}</span>`;
      if (m.familiars) html += `<div>🧹 Familiars <b>${c.fams.length}</b>/${m.familiars}</div>`;
    }
    else if (m.comboMax > 0) { html = `⚔️ Combo <b>×${c.combo}</b> <span class="help">+${Math.round(c.combo * m.comboStep * 100)}%</span>`; cls = 'combo'; }
    else if (m.pickpocket > 0) html = `🗡️ Crit <b>${pct(this.game.stats.critChance)}</b> · Pickpocket`;
    if (m.venomMax > 0) { html += `<div>🧪 Venom <b>${c.venom}</b>/${m.venomMax}</div>`; cls = 'venom'; }
    if (m.iaidoEvery > 0) html += `<div>🏯 Iaido in <b>${m.iaidoEvery - (c.hits % m.iaidoEvery)}</b>${m.perfect && st.clock >= c.nextAt ? ' · <b>draw!</b>' : ''}</div>`;
    if (m.holyCharge > 0) html += `<div>✨ Holy <b>${c.holy}</b>/${m.holyCharge}</div>`;
    if (m.backstab > 0) html += `<div>🔪 Backstab in <b>${m.backstab - (c.hits % m.backstab)}</b></div>`;
    if (m.ambush > 0) html += `<div>🥷 Ambush ${st.enemy && !st.enemy.ambushed ? '<b>ready</b>' : 'used'}</div>`;
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
    el.className = 'class-meter ' + cls;
    el.hidden = !html;
  }

  classCard(def, family, adv, onPick) {
    const b = h('button', { type: 'button', class: 'class-card' });
    const cv = h('canvas');
    b.appendChild(cv);
    b.insertAdjacentHTML('beforeend', `<div class="cn">${def.icon} ${def.name}</div><div class="cb">${def.blurb}</div><ul>${def.passiveText.map(t => `<li>${t}</li>`).join('')}</ul><div class="cb">${def.mechanic}</div>${this.strongHtml(adv || def.id)}`);
    b.addEventListener('click', onPick);
    requestAnimationFrame(() => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = r.width * dpr; cv.height = r.height * dpr;
      const ctx = cv.getContext('2d');
      const sid = this.game.st.artStyle;
      drawStyledPortrait(ctx, r.width, r.height, dpr, sid, c => drawHero(c, r.width / 2, r.height * 0.95, r.height * 0.85, { family, adv, prop: sid === 'C' ? { head: 1.6, leg: 0.62, arm: 0.85 } : null, gear: adv ? { weapon: { r: 'rare', c: '#8fb8e8', v: 0 }, helmet: { r: 'rare', c: '#8fb8e8', v: 0 }, armor: { r: 'rare', c: '#8fb8e8', v: 0 }, boots: { r: 'rare', c: '#8fb8e8', v: 0 } } : {} }, 0, 0));
    });
    return b;
  }

  showClassPicker(afterDawn = false) {
    const cur = this.game.st.hero.cls;
    this.modal(`<h2>${afterDawn ? '🌅 A new dawn. Choose your path' : '⚔️ Choose your hero'}</h2>
      <p>${afterDawn ? 'You may keep your class or pick another. Switching class resets your advancement.' : 'Each class fights differently and has its own skill tree. At stage ' + ADVANCE_STAGE + ' you choose an advanced class.'}</p>
      <div class="class-grid" id="class-grid"></div>`, afterDawn && cur ? [{ label: `Keep ${CLASSES[cur].name}`, cls: 'btn ghost', fn: () => { this.game.chooseClass(cur); } }] : []);
    document.querySelector('.modal').classList.add('wide');
    const grid = $('class-grid');
    const fam = { sword: 'sword', mage: 'staff', thief: 'dagger' };
    for (const c of Object.values(CLASSES)) {
      grid.appendChild(this.classCard(c, fam[c.id], null, () => {
        this.game.chooseClass(c.id); this.closeModal(); this.hooks.save();
        this.toast(`${c.icon} You are a <b>${c.name}</b>. Your power: <b>${c.mechanic.split(':')[0]}</b>.`, 3500);
        this.update(true);
      }));
    }
  }

  showAdvancePicker() {
    const c = classDef(this.game.st.hero.cls);
    this.modal(`<h2>⭐ Choose your advancement</h2><p>This choice lasts until you switch class at a Dawn.</p><div class="class-grid" id="class-grid"></div>`, [{ label: 'Not yet', cls: 'btn ghost' }]);
    document.querySelector('.modal').classList.add('wide');
    const grid = $('class-grid');
    for (const id of c.advanced) {
      const a = ADVANCED[id];
      grid.appendChild(this.classCard(a, c.family, id, () => { this.game.advanceClass(id); this.closeModal(); this.hooks.save(); this.update(true); }));
    }
  }

  // ---------- traits & class advice ----------
  strongHtml(path) {
    const list = strongIn(path);
    return list.length ? `<div class="strong"><b>Strong in:</b> ${list.join(' · ')}</div>` : '';
  }

  statLines(it) {
    const path = pathOf(this.game.st);
    return Object.entries(it.stats).map(([k, v]) => `<div class="${isPreferred(k, path) ? 'pref' : ''}">${isPreferred(k, path) ? '★ ' : ''}${formatStat(k, v)}</div>`).join('');
  }

  currentTrait() {
    const st = this.game.st, e = st.enemy;
    if (e && e.boss) return { kind: 'boss', t: bossTrait(st.stage) };
    return { kind: 'stage', t: stageTrait(st.stage) };
  }

  updateTraitBadge() {
    const { kind, t } = this.currentTrait();
    const b = $('trait-badge');
    if (!t || (t.id === 'calm' || t.id === 'standard')) { b.hidden = true; return; }
    const path = this.game.st.hero.adv || this.game.st.hero.cls;
    const mine = t.favors.includes(path) || t.favors.includes(this.game.st.hero.cls);
    const label = `${t.icon} ${t.name}${kind === 'boss' ? ' boss' : ''}${mine ? ' · ✓ you excel' : ''}`;
    if (b.dataset.l !== label) { b.textContent = label; b.dataset.l = label; b.classList.toggle('mine', mine); }
    b.hidden = false;
    if (!b.dataset.bound) { b.dataset.bound = '1'; b.addEventListener('click', () => this.showTraitCard()); }
  }

  showTraitCard() {
    const { kind, t } = this.currentTrait();
    const path = this.game.st.hero.adv || this.game.st.hero.cls;
    const names = t.favors.map(id => { const d = CLASSES[id] || ADVANCED[id]; return d ? `${d.icon} ${d.name}` : id; });
    const mine = t.favors.includes(path) || t.favors.includes(this.game.st.hero.cls);
    this.modal(`<h2>${t.icon} ${t.name}${kind === 'boss' ? ' boss' : ''}</h2>
      <p>${t.blurb}</p>
      ${names.length ? `<p><b>Best:</b> ${names.join(' · ')}</p>` : ''}
      <p>${mine ? '✓ <b>Your class excels here.</b>' : '💡 ' + t.tip}</p>`);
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
    document.querySelector('.modal').classList.remove('wide');
    $('modal-body').innerHTML = html;
    const act = $('modal-actions');
    act.innerHTML = '';
    for (const a of actions) {
      const b = h('button', { type: 'button', class: a.cls || 'btn' }, a.label);
      b.addEventListener('click', () => { const keep = a.fn && a.fn() === false; if (!keep) this.closeModal(); });
      act.appendChild(b);
    }
    act.hidden = actions.length === 0;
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
      <p>🔥 Your Kindred keep <b>pushing</b> into new stages.</p>
      <p>⚔️ <b>Bosses</b> are beaten automatically when their damage can finish the boss in time.</p>
      <p>🧱 Only a boss that's <b>too strong</b> stops them. They then keep fighting the stage before it, so gold and gear still flow, scaled by your damage. Next time you're away they try the boss again.</p>
      <p>Offline progress uses Kindred damage only (no taps or skills), at ${pct(this.game.stats.offlineEff)} efficiency for up to ${this.game.stats.offlineCapH}h. The Night Watch and Long Night relics improve this.</p>`);
  }

  showOfflineSummary(sum) {
    const r = sum.items.map(it => { const rr = rarity(it.rarity); return `<div style="color:${rr.color}">${slotDef(it.slot).icon} ${it.name}</div>`; }).join('');
    const stages = sum.endStage - sum.startStage;
    this.modal(`<h2>🌙 While you were away…</h2>
      <p>${stages > 0 ? `🔥 Your Kindred pushed from stage <b>${sum.startStage}</b> to <b>${sum.endStage}</b>.` : '🔥 Your Kindred held the line and kept fighting.'}</p>
      ${sum.bosses ? `<p>⚔️ They defeated <b>${sum.bosses}</b> boss${sum.bosses > 1 ? 'es' : ''} on their own.</p>` : ''}
      <div class="sum">
        <span>Time away</span><span>${fmtTime(sum.seconds)}${sum.capped ? ' (capped)' : ''}</span>
        <span>Enemies burned</span><span>${fmt(sum.kills)}</span>
        <span>Gold earned</span><span>🪙 ${fmt(sum.gold)}</span>
        <span>Stages gained</span><span>${stages > 0 ? '+' + stages : '0'} (now ${sum.endStage})</span>
      </div>
      ${sum.wall ? `<p>🧱 Held at the boss on stage <b>${sum.wall}</b>. Your Kindred fought stage ${sum.wall - 1} for rewards. Grow stronger and defeat it!</p>` : ''}
      ${sum.items.length ? `<p>Gear found:</p><div class="loot-list">${r}</div>` : ''}`,
    [{ label: 'Welcome back!', cls: 'btn' }]);
  }
}
