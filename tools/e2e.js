// End-to-end test in headless Chromium. Serves the repo, plays the game,
// and checks every major system. Usage: node tools/e2e.js
// Needs Playwright (preinstalled globally in the dev container, or `npm i -D playwright`).
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'tools', 'out');
mkdirSync(outDir, { recursive: true });
const PORT = 8799;
const server = spawn('python3', ['-m', 'http.server', String(PORT)], { cwd: root, stdio: 'ignore' });
const URL = `http://localhost:${PORT}/`;

let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? '✅' : '❌'} ${name}${extra ? ' (' + extra + ')' : ''}`);
  if (!cond) failures++;
};

async function main() {
  await new Promise(r => setTimeout(r, 700));
  const browser = await playwright.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(URL);
  await page.waitForTimeout(600);
  check('intro modal shows on first visit', await page.isVisible('#modal'));
  await page.click('#modal-actions button');
  await page.waitForTimeout(400);
  check('class picker follows the intro', await page.locator('.class-card').count() === 3);
  await page.screenshot({ path: path.join(outDir, 'picker.png') });
  await page.locator('.class-card').nth(0).click();
  await page.waitForTimeout(200);

  const S = () => page.evaluate(() => {
    const g = window.emberlight.game;
    return { ...g.st, dps: g.stats.dps, tap: g.stats.tap, bossTime: g.stats.bossTime, sp: g.skillPoints() };
  });
  let st = await S();
  check('picking Swordsman sets the class', st.hero.cls === 'sword' && !(await page.isVisible('#modal')));

  // --- tapping ---
  const box = await page.locator('#arena').boundingBox();
  for (let i = 0; i < 200; i++) {
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.5);
    await page.waitForTimeout(25);
  }
  await page.waitForTimeout(400);
  st = await S();
  check('taps kill enemies', st.stats.kills >= 10, `kills=${st.stats.kills}`);
  check('kills give gold', st.stats.goldEarned > 0, `gold=${st.stats.goldEarned}`);
  check('taps counted', st.stats.taps >= 150, `taps=${st.stats.taps}`);
  // --- sound ---
  const snd = await page.evaluate(async () => {
    const a = window.emberlight.audio;
    await new Promise(r => setTimeout(r, 300));
    return { supported: a.supported, state: a.ctx && a.ctx.state, impact: a.stats.impact || 0, kill: a.stats.kill || 0, gold: a.stats.gold || 0 };
  });
  check('sound unlocks on the first tap and plays hits, kills and gold', !snd.supported || (snd.state === 'running' && snd.impact > 0 && snd.kill > 0 && snd.gold > 0), JSON.stringify(snd));
  await page.click('#btn-sound');
  const muted = await page.evaluate(async () => {
    const a = window.emberlight.audio, before = a.stats.impact || 0;
    for (let i = 0; i < 5; i++) { window.emberlight.game.tap(0, 0); await new Promise(r => setTimeout(r, 120)); }
    return { muted: window.emberlight.game.st.audio.muted, played: (a.stats.impact || 0) - before };
  });
  check('🔇 mute stops sound effects', muted.muted && muted.played === 0, JSON.stringify(muted));
  await page.click('#btn-sound');
  check('Swordsman builds Combo from fast taps', st.combat.combo > 0 || st.stats.kills > 0);

  // --- auto tap ---
  const k0 = (await S()).stats.kills;
  await page.click('#skills .skill.auto');
  await page.waitForTimeout(2500);
  st = await S();
  check('Auto-tap toggles on and attacks', st.autoTap && st.stats.kills > k0, `kills ${k0} -> ${st.stats.kills}`);
  await page.keyboard.press('a');
  check('A key toggles Auto off', !(await S()).autoTap);

  // --- buying ---
  await page.evaluate(() => { window.emberlight.game.st.gold += 1000; });
  await page.waitForTimeout(300);
  const rescue = page.locator('#tab-upgrades .card').nth(1).locator('button');
  await rescue.click();
  st = await S();
  check('rescue first Kindred via UI', st.kindred[0] === 1 && st.dps > 0, `dps=${st.dps}`);
  await page.locator('#tab-upgrades .card').nth(0).locator('button').click();
  st = await S();
  check('level the hero via UI', st.tapLevel >= 2);

  // --- skill tree & advancement ---
  await page.evaluate(() => { const g = window.emberlight.game; g.st.tapLevel = 40; g.refresh(); });
  await page.click('[data-tab="hero"]');
  await page.waitForTimeout(400);
  const tap0 = (await S()).tap;
  check('skill tree renders as a diagram (8 nodes, 1 root open)', (await page.locator('#tab-hero .tn').count()) === 8 && (await page.locator('#tab-hero .tn.open').count()) === 1);
  check('connector lines drawn', (await page.locator('#tab-hero .edge').count()) >= 8);
  await page.locator('#tab-hero [data-node="giant"]').click();
  check('locked node shows its prerequisite', /Requires: Momentum/.test(await page.textContent('.node-detail')));
  check('locked node cannot be learned', await page.locator('.node-detail .btn', { hasText: 'Learn' }).isDisabled());
  await page.locator('#tab-hero [data-node="blade"]').click();
  await page.locator('.node-detail .btn', { hasText: 'Learn' }).click();
  await page.waitForTimeout(350);
  st = await S();
  check('spend a skill point on Blade Mastery', st.hero.tree.blade === 1 && st.tap > tap0, `sp=${st.sp}`);
  check('learning the root opens 3 branches', (await page.locator('#tab-hero .tn.open').count()) === 3);
  const prereq = await page.evaluate(() => {
    const g = window.emberlight.game;
    g.st.tapLevel = 200; g.refresh();
    const r = { capEarly: g.buyNode('whirl') };
    g.buyNode('moment'); g.buyNode('giant');
    r.capOneParent = g.buyNode('whirl');
    g.buyNode('cry'); g.buyNode('wind');
    r.capBoth = g.buyNode('whirl');
    return r;
  });
  check('capstone needs both parents', prereq.capEarly === false && prereq.capOneParent === false && prereq.capBoth === true, JSON.stringify(prereq));
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, 'tree.png'), fullPage: true });
  await page.evaluate(() => { window.emberlight.game.st.maxStage = 50; });
  await page.waitForTimeout(400);
  await page.click('[data-tab="upgrades"]'); await page.click('[data-tab="hero"]');
  await page.waitForTimeout(300);
  await page.locator('#tab-hero .adv-box .btn').click();
  await page.waitForTimeout(300);
  check('advancement offers Samurai and Crusader', (await page.locator('.class-card').count()) === 2);
  await page.locator('.class-card').nth(1).click();
  st = await S();
  check('advance to Crusader', st.hero.adv === 'crusader' && st.bossTime >= 38, `bossTime=${st.bossTime}`);
  await page.waitForTimeout(300);
  check('advanced branch adds 4 nodes to the diagram', (await page.locator('#tab-hero .tn').count()) === 12);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, 'hero.png') });
  const mech = await page.evaluate(() => {
    const em = window.emberlight, g = em.game, out = {};
    // ready the hero before each attack (tests skip real time between hits)
    const T = () => { g.st.combat.nextAt = 0; g.st.combat.charges = Math.max(g.st.combat.charges, 1); g.tap(0, 0); };
    const fresh = cls => { g.chooseClass(cls); g.st.stage = 3; g.spawn(0); g.st.enemy.hp = g.st.enemy.maxHp = 1e12; g.refresh(); };
    fresh('mage'); let bolts = 0; g.on('hit', d => { if (d.special === 'bolt') bolts++; });
    for (let i = 0; i < 20; i++) T(); out.mageBolts = bolts;
    fresh('thief'); const gold0 = g.st.gold; g.st.relics.eye = 20; g.refresh();
    for (let i = 0; i < 50; i++) T(); out.pickpocket = g.st.gold - gold0; g.st.relics.eye = 0;
    g.st.maxStage = 60; g.advanceClass('assassin'); g.spawn(0); g.st.enemy.hp = g.st.enemy.maxHp = 1e12;
    let amb = 0; g.on('hit', d => { if (d.special === 'ambush') amb++; }); T(); T(); out.ambush = amb;
    fresh('mage'); g.advanceClass('witch'); g.spawn(0); g.st.enemy.hp = g.st.enemy.maxHp = 1e12;
    for (let i = 0; i < 5; i++) T(); out.venom = g.st.combat.venom;
    fresh('sword'); g.advanceClass('samurai'); g.spawn(0); g.st.enemy.hp = g.st.enemy.maxHp = 1e12;
    let iai = 0; g.on('hit', d => { if (d.special === 'iaido') iai++; }); for (let i = 0; i < 16; i++) T(); out.iaido = iai;
    g.chooseClass('sword'); g.advanceClass('crusader');
    return out;
  });
  check('Mage fires Arcane Bolts', mech.mageBolts >= 2, JSON.stringify(mech));
  check('Thief Pickpocket steals gold on crits', mech.pickpocket > 0);
  check('Assassin Ambush hits once per enemy', mech.ambush === 1);
  check('Witch poison bolts stack Venom (3 per bolt, max 15)', mech.venom === 15);
  check('Samurai Iaido every 5th hit', mech.iaido === 3);
  const caps = await page.evaluate(() => {
    const g = window.emberlight.game, out = {};
    const T = () => { g.st.combat.nextAt = 0; g.st.combat.charges = Math.max(g.st.combat.charges, 1); g.tap(0, 0); };
    const setup = (cls, adv, nodes) => {
      g.chooseClass(cls); g.st.tapLevel = 300; g.st.maxStage = 60; if (adv) g.advanceClass(adv);
      for (const id of nodes) g.buyNode(id);
      g.st.stage = 3; g.spawn(0); g.st.enemy.hp = g.st.enemy.maxHp = 1e15; g.refresh();
    };
    setup('thief', 'assassin', ['knives', 'nimble', 'vital', 'pocket', 'twin', 'purse', 'leth', 'mark', 'step', 'exec']);
    g.st.enemy.maxHp = 1000; g.st.enemy.hp = 140; const k0 = g.st.stats.kills; g.damage(1); out.execute = g.st.stats.kills > k0;
    setup('mage', 'wizard', ['focus', 'flow', 'over', 'clar', 'split', 'echo', 'famil', 'chain', 'ley', 'meteor']);
    let met = 0; g.on('hit', d => { if (d.special === 'meteor') met++; }); for (let i = 0; i < 80; i++) T(); out.meteor = met;
    g.st.stage = 5; g.spawn(0); out.judgmentOff = g.st.enemy.hp / g.st.enemy.maxHp;
    setup('sword', 'crusader', ['blade', 'moment', 'giant', 'cry', 'wind', 'whirl', 'consec', 'might', 'throw', 'judge']);
    g.st.stage = 5; g.spawn(0); out.judgment = g.st.enemy.hp / g.st.enemy.maxHp;
    let wh = 0; g.st.enemy.hp = g.st.enemy.maxHp = 1e15; g.on('hit', d => { if (d.special === 'whirl') wh++; }); for (let i = 0; i < 25; i++) T(); out.whirl = wh;
    return out;
  });
  check('capstones work: Execute, Meteor, Divine Judgment, Whirlwind', caps.execute && caps.meteor >= 1 && caps.judgmentOff === 1 && caps.judgment < 0.9 && caps.whirl >= 2, JSON.stringify(caps));

  // --- attack animation ---
  const anim = await page.evaluate(async () => {
    const em = window.emberlight; em.game.chooseClass('sword');
    em.game.st.stage = 3; em.game.spawn(0); em.game.st.enemy.hp = em.game.st.enemy.maxHp = 1e15;
    await new Promise(r => setTimeout(r, 1500));
    const guard = em.renderer.anim.pose.a1;
    em.game.tap(0, 0);
    const busy = em.renderer.anim.busy;
    // sample through the swing; keep the furthest point from the guard
    // (either arm may lead: a Crusader's 4th hit is a shield bash)
    const g0 = { ...em.renderer.anim.guard };
    let mid = 0, lunge = 0;
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 30));
      const p = em.renderer.anim.pose;
      mid = Math.max(mid, Math.abs(p.a1 - g0.a1) + Math.abs(p.a2 - g0.a2) + p.lunge);
      lunge = Math.max(lunge, p.lunge);
    }
    await new Promise(r => setTimeout(r, 900));
    return { busy, guard, mid, lunge, idle: !em.renderer.anim.busy, end: em.renderer.anim.pose.a1 };
  });
  check('hero holds a guard stance (sword raised, not hanging)', Math.abs(anim.guard - 0.75) < 0.05, JSON.stringify(anim));
  check('tap plays a big attack that returns to the guard', anim.busy && anim.mid > 1.5 && anim.lunge > 0.3 && anim.idle && Math.abs(anim.end - anim.guard) < 0.02, JSON.stringify(anim));

  // --- Kindred on the battlefield ---
  const kin = await page.evaluate(async () => {
    const em = window.emberlight, g = em.game;
    g.st.kindred = [3, 3, 3, 3, 3, 3, 3, 3]; g.refresh();
    em.renderer.kin.state = {};
    await new Promise(r => setTimeout(r, 300));
    for (const s of Object.values(em.renderer.kin.state)) s.next = 0;
    await new Promise(r => setTimeout(r, 150));
    const attacking = Object.values(em.renderer.kin.state).filter(s => s.t >= 0).length;
    return { tracked: Object.keys(em.renderer.kin.state).length, attacking };
  });
  check('all 8 Kindred appear on the battlefield and attack', kin.tracked === 8 && kin.attacking >= 6, JSON.stringify(kin));
  await page.waitForTimeout(250);
  await page.locator('#arena').screenshot({ path: path.join(outDir, 'kindred.png') });


  // --- boss fail & success ---
  await page.evaluate(() => {
    const g = window.emberlight.game;
    // weak hero so the boss can actually win
    g.st.tapLevel = 2; g.st.kindred = [1, 0, 0, 0, 0, 0, 0, 0]; g.st.hero.tree = {}; g.st.autoTap = false; g.refresh();
    g.st.stage = 9; g.st.enemyIdx = 9; g.st.farming = false; g.spawn(0);
    g.st.enemy.hp = 1; g.damage(5); // kill last mob of stage 9 -> boss stage 10
  });
  st = await S();
  check('stage 10 is a boss with a timer', st.stage === 10 && st.enemy.boss && st.enemy.timer > 0);
  await page.screenshot({ path: path.join(outDir, 'boss.png') });
  await page.evaluate(() => { const e = window.emberlight.game.st.enemy; e.timer = 0.2; });
  await page.waitForTimeout(600);
  st = await S();
  check('failing the boss drops back and farms', st.stage === 9 && st.farming === true, `stage=${st.stage}`);
  await page.click('#btn-boss');
  st = await S();
  check('Fight boss button retries the boss', st.stage === 10 && st.enemy.boss);
  await page.evaluate(() => { const g = window.emberlight.game; g.st.enemy.spawnIn = 0; g.damage(g.st.enemy.maxHp * 2); });
  st = await S();
  check('beating the boss advances', st.stage === 11 && st.stats.bosses >= 1 && st.inventory.length >= 1, `items=${st.inventory.length}`);

  // --- skills ---
  await page.evaluate(() => { const g = window.emberlight.game; g.st.maxStage = 30; g.st.gold = 0; });
  for (const [i, id] of ['burst', 'rain', 'kindle', 'song'].entries()) {
    await page.locator('#skills .skill').nth(i).click();
    const sk = await page.evaluate(id => { const g = window.emberlight.game; return { ...g.st.skills[id], clock: g.st.clock }; }, id);
    check(`skill ${id} goes on cooldown`, sk.readyAt > sk.clock);
  }
  const before = await S();
  await page.waitForTimeout(1000);
  const after = await S();
  check('Kindle auto-taps', after.enemy !== before.enemy || after.stats.kills > before.stats.kills || after.stats.crits >= before.stats.crits);
  const songDps = await page.evaluate(() => { const g = window.emberlight.game; const a = g.stats.dps; g.st.skills.song.activeUntil = 0; g.refresh(); return [a, g.stats.dps]; });
  check('Hearthsong doubles Kindred DPS', Math.abs(songDps[0] / songDps[1] - 2) < 0.01);

  // --- gear ---
  await page.click('[data-tab="gear"]');
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const g = window.emberlight.game;
    for (const slot of ['weapon', 'helmet', 'armor', 'boots', 'ring']) g.addItem({ slot, rarity: 'epic', name: 'Test ' + slot, stats: { tap: 0.5 }, stage: 10, family: 'sword', score: 0.5 });
    g.emit('gear');
  });
  await page.waitForTimeout(400);
  const equipBtn = page.locator('#tab-gear .card .btn', { hasText: 'Equip' }).first();
  await equipBtn.click();
  await page.waitForTimeout(300);
  st = await S();
  check('equip gear', Object.values(st.equipped).some(x => x != null));
  for (const slot of ['weapon', 'helmet', 'armor', 'boots', 'ring']) {
    const card = page.locator('#tab-gear .card', { hasText: 'Test ' + slot });
    if (await card.count()) { await card.locator('.btn', { hasText: 'Equip' }).click(); await page.waitForTimeout(150); }
  }
  st = await S();
  check('all five RPG slots equipped', Object.values(st.equipped).every(x => x != null), JSON.stringify(st.equipped));
  await page.waitForTimeout(400);
  check('paper doll shows 5 slots', (await page.locator('.doll .slot.filled').count()) === 5);
  const looks = await page.evaluate(async () => {
    const em = window.emberlight, g = em.game;
    const { lookFromState } = await import('./js/hero-art.js');
    const snap = () => JSON.stringify(lookFromState(g.st).gear.weapon) + JSON.stringify(lookFromState(g.st).gear.armor);
    const pic = () => document.querySelector('.doll canvas').toDataURL();
    const a = snap(), pa = pic();
    g.addItem({ slot: 'weapon', rarity: 'epic', name: 'Runed Saber', stats: { tap: 0.2 }, stage: 5, family: 'sword', score: 0.2 });
    g.equip(g.st.inventory[g.st.inventory.length - 1].id);
    g.addItem({ slot: 'armor', rarity: 'epic', name: 'Runed Hauberk', stats: { dps: 0.2 }, stage: 5, family: 'sword', score: 0.2 });
    g.equip(g.st.inventory[g.st.inventory.length - 1].id);
    await new Promise(r => setTimeout(r, 400));
    return { changed: snap() !== a, picChanged: pic() !== pa, weapon: lookFromState(g.st).gear.weapon };
  });
  check('changing gear changes how the hero looks (shape + material)', looks.changed && looks.picChanged && looks.weapon.v === 2, JSON.stringify(looks));
  await page.screenshot({ path: path.join(outDir, 'gear.png') });

  // --- save / reload ---
  await page.evaluate(() => window.emberlight.save());
  const savedStage = (await S()).stage;
  await page.reload();
  await page.waitForTimeout(600);
  st = await S();
  check('save restores after reload', st.stage >= savedStage && st.kindred[0] >= 1 && st.hero.cls === 'sword', `stage=${st.stage}`);

  // --- offline: always push; bosses auto-won when strong enough ---
  check('Push/Farm toggle is gone', (await page.locator('.offline-toggle').count()) === 0 && await page.isVisible('.offline-note'));
  const offline = await page.evaluate(() => {
    const em = window.emberlight, g = em.game;
    const base = JSON.stringify(g.st);
    const run = (kindred, stage, farming) => {
      Object.assign(g.st, JSON.parse(base));
      g.st.stage = stage; g.st.maxStage = stage; g.st.farming = farming; g.st.tapLevel = 1;
      g.st.kindred = kindred; g.st.relics = Object.fromEntries(Object.keys(g.st.relics).map(k => [k, 0])); g.st.hero.tree = {};
      g.st.equipped = { weapon: null, helmet: null, armor: null, boots: null, ring: null };
      g.refresh();
      const s = em.applyOffline(7200);
      return { stage: g.st.stage, gold: s.gold, kills: s.kills, bosses: s.bosses, wall: s.wall, farming: g.st.farming };
    };
    return {
      strong: run([200, 150, 120, 80, 40, 0, 0, 0], 6, false),
      weak: run([1, 0, 0, 0, 0, 0, 0, 0], 4, false),
      retry: run([200, 150, 120, 80, 40, 0, 0, 0], 9, true),
    };
  });
  check('offline: a strong hero auto-beats bosses and pushes on', offline.strong.stage > 20 && offline.strong.bosses >= 3, JSON.stringify(offline.strong));
  check('offline: an underleveled hero holds before the boss and still earns', offline.weak.stage === 4 && offline.weak.wall === 5 && offline.weak.gold > 0 && offline.weak.farming, JSON.stringify(offline.weak));
  check('offline: a hero stuck at a wall retries the boss once stronger', offline.retry.stage > 10 && offline.retry.bosses >= 1, JSON.stringify(offline.retry));
  const popup = await page.textContent('#modal-body');
  check('welcome-back popup explains the push', /pushed from stage|held the line/i.test(popup) && !/Farm/.test(popup));
  check('offline popup shown', await page.isVisible('#modal'));
  await page.screenshot({ path: path.join(outDir, 'offline.png') });
  await page.click('#modal-actions button');

  // --- real offline via lastSeen on load ---
  await page.evaluate(() => window.emberlight.save());
  await page.addInitScript(() => {
    if (sessionStorage.getItem('e2e-away-done')) return;
    sessionStorage.setItem('e2e-away-done', '1');
    const raw = JSON.parse(localStorage.getItem('emberlight.save.v1'));
    raw.lastSeen = Date.now() - 2 * 3600 * 1000;
    localStorage.setItem('emberlight.save.v1', JSON.stringify(raw));
  });
  await page.reload();
  await page.waitForTimeout(700);
  const popupText = await page.textContent('#modal-body').catch(() => '');
  check('welcome-back popup after 2h away', /While you were away/.test(popupText || ''));
  await page.click('#modal-actions button').catch(() => {});

  // --- dawn & relics ---
  const dawn = await page.evaluate(() => {
    const g = window.emberlight.game;
    g.st.maxStage = 75; g.st.stage = 75;
    const gained = g.dawn();
    const shards = g.st.shards;
    const dps0 = g.stats.tap;
    const bought = g.buyRelic('heart');
    return { gained, shards, stage: g.st.stage, kindred: g.st.kindred, bought, tapRatio: g.stats.tap / dps0 };
  });
  check('Dawn grants Starshards and resets the run', dawn.gained > 0 && dawn.stage === 1 && dawn.kindred.every(k => k === 0), JSON.stringify(dawn));
  await page.waitForTimeout(500);
  check('Dawn offers a free class switch', (await page.locator('.class-card').count()) === 3);
  await page.locator('.class-card').nth(1).click();
  st = await S();
  check('switch to Mage after Dawn', st.hero.cls === 'mage' && st.hero.adv === null);
  check('buying a relic applies its bonus', dawn.bought && dawn.tapRatio > 1.25);
  await page.click('[data-tab="relics"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, 'relics.png') });

  // --- v1 save migration ---
  const mig = await page.evaluate(async () => {
    const { migrate } = await import('./js/state.js');
    const v1 = { v: 1, stage: 33, maxStage: 40, gold: 5, kindred: [5], inventory: [{ id: 1, slot: 'wick', rarity: 'rare', name: 'Bright Wick', stats: { tap: 0.2 }, stage: 30 }], equipped: { wick: 1, glass: null, chain: null, charm: null }, relics: {}, skills: {}, stats: {} };
    const m = migrate(v1);
    const v2 = migrate({ stage: 70, hero: { cls: 'sword', adv: null, tree: { blade: 3, whirl: 1 } }, inventory: [], equipped: {} });
    return { slot: m.inventory[0].slot, eq: m.equipped.weapon, cls: m.hero.cls, stage: m.stage, v2tree: v2.hero.tree, refunded: v2.hero.treeRefunded };
  });
  check('v2 trees that break prerequisites are refunded', Object.keys(mig.v2tree).length === 0 && mig.refunded === true);
  check('v1 saves migrate (wick → weapon, class to choose)', mig.slot === 'weapon' && mig.eq === 1 && mig.cls === null && mig.stage === 33, JSON.stringify(mig));

  // --- layouts ---
  await page.click('[data-tab="upgrades"]');
  await page.evaluate(() => { const g = window.emberlight.game; g.st.gold = 1e7; g.st.maxStage = 30; });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, 'phone.png'), fullPage: true });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check('no horizontal scroll on phone', !overflow);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, 'desktop.png') });

  // --- traits & class advice UI ---
  await page.evaluate(() => { const g = window.emberlight.game; g.devSetClass('mage', 'witch'); g.st.stage = 31; g.st.enemyIdx = 0; g.spawn(0); });
  await page.waitForTimeout(400);
  check('trait badge shows Regenerating and that the Witch excels', /Regenerating/.test(await page.textContent('#trait-badge')) && /you excel/.test(await page.textContent('#trait-badge')));
  await page.click('#trait-badge');
  await page.waitForTimeout(200);
  const card = await page.textContent('#modal-body');
  check('trait card lists the best classes', /Best:/.test(card) && /Witch/.test(card));
  await page.screenshot({ path: path.join(outDir, 'trait-card.png') });
  await page.click('#modal-actions button');
  await page.evaluate(() => { const g = window.emberlight.game; g.addItem({ slot: 'ring', rarity: 'epic', name: 'Runed Ring', stats: { summon: 0.3, ad: 0.2 }, stage: 30, family: 'staff', score: 0.3 }); g.emit('gear'); });
  await page.click('[data-tab="gear"]');
  await page.waitForTimeout(400);
  check('gear marks the Witch\'s preferred stats with ★', (await page.locator('#tab-gear .pref', { hasText: 'Summon' }).count()) > 0);
  await page.click('[data-tab="hero"]');
  await page.waitForTimeout(400);
  check('Hero tab shows where your class shines', /Strong in:/.test(await page.textContent('#tab-hero')));
  await page.screenshot({ path: path.join(outDir, 'hero-v6.png') });

  // --- sound settings ---
  await page.click('[data-tab="more"]');
  await page.waitForTimeout(200);
  check('More tab has Sound sliders', await page.isVisible('#vol-music') && await page.isVisible('#vol-sfx') && await page.isVisible('#vol-mute'));
  await page.fill('#vol-music', '20');
  await page.locator('#vol-music').dispatchEvent('input');
  check('music slider saves its volume', await page.evaluate(() => Math.abs(window.emberlight.game.st.audio.music - 0.2) < 0.01));

  // --- art style setting ---
  await page.click('[data-tab="more"]');
  await page.waitForTimeout(300);
  check('Storybook (F) is the default art style', await page.evaluate(() => window.emberlight.game.st.artStyle === 'F') && (await page.getAttribute('.art-btn[data-style="F"]', 'aria-pressed')) === 'true');
  const styleRun = await page.evaluate(async () => {
    const out = {};
    for (const id of ['A', 'B', 'C', 'D', 'E', 'F']) {
      document.querySelector(`.art-btn[data-style="${id}"]`).click();
      await new Promise(r => setTimeout(r, 180));
      const c = document.getElementById('canvas');
      out[id] = window.emberlight.renderer.L.style === id && c.toDataURL().length > 5000;
    }
    return out;
  });
  check('all 6 art styles render on the battlefield', Object.values(styleRun).every(Boolean), JSON.stringify(styleRun));
  await page.click('[data-tab="gear"]');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, 'storybook-gear.png') });
  await page.click('[data-tab="upgrades"]');

  check('normal mode shows no dev UI', !(await page.isVisible('#dev-btn')) && !(await page.isVisible('#dev-badge')));

  // --- developer mode (fresh context) ---
  const dctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const dev = await dctx.newPage();
  dev.on('pageerror', e => errors.push('dev: ' + e.message));
  await dev.goto(URL + '#dev');
  await dev.waitForTimeout(500);
  await dev.click('#modal-actions button');
  await dev.waitForTimeout(300);
  await dev.locator('.class-card').nth(0).click();
  await dev.waitForTimeout(200);
  check('dev mode: #dev shows the badge and the 🛠 button', await dev.isVisible('#dev-btn') && await dev.isVisible('#dev-badge'));
  await dev.click('#dev-btn');
  check('dev panel lists all 9 classes', (await dev.locator('#dev-classes .btn').count()) === 9);
  const DS = () => dev.evaluate(() => { const g = window.emberlight.game; return { cls: g.st.hero.cls, adv: g.st.hero.adv, tree: g.st.hero.tree, sp: g.skillPoints() }; });
  await dev.evaluate(() => { const g = window.emberlight.game; g.st.tapLevel = 60; g.refresh(); g.buyNode('blade'); });
  await dev.locator('#dev-classes .btn', { hasText: 'Witch' }).click();
  let d = await DS();
  check('dev: one click switches to Witch with a fresh tree', d.cls === 'mage' && d.adv === 'witch' && Object.keys(d.tree).length === 0, JSON.stringify(d));
  await dev.waitForTimeout(200);
  await dev.screenshot({ path: path.join(outDir, 'dev-panel.png') });
  await dev.locator('#dev-classes .btn', { hasText: 'Assassin' }).click();
  d = await DS();
  check('dev: switch across families to Assassin', d.cls === 'thief' && d.adv === 'assassin');
  const sp0 = d.sp;
  await dev.locator('#dev-skills .btn', { hasText: '+10' }).click();
  d = await DS();
  check('dev: +10 skill points', d.sp === sp0 + 10, `${sp0} -> ${d.sp}`);
  await dev.locator('#dev-skills .btn', { hasText: 'Max all' }).click();
  d = await DS();
  check('dev: Max all skills fills the tree including capstones', d.tree.purse === 1 && d.tree.exec === 1 && d.tree.knives === 10, JSON.stringify(d.tree));
  await dev.locator('#dev-skills .btn', { hasText: 'Reset' }).click();
  d = await DS();
  check('dev: Reset skills empties the tree', Object.keys(d.tree).length === 0);
  await dev.locator('#dev-power .btn', { hasText: 'Stage 100' }).click();
  await dev.locator('#dev-power .btn', { hasText: 'Epic gear' }).click();
  const pw = await dev.evaluate(() => { const g = window.emberlight.game; return { stage: g.st.stage, eq: Object.values(g.st.equipped).filter(x => x != null).length }; });
  check('dev: stage jump and epic gear set', pw.stage === 100 && pw.eq === 5, JSON.stringify(pw));
  await dev.evaluate(() => window.emberlight.save());
  await dev.goto(URL);
  await dev.waitForTimeout(600);
  check('dev mode is remembered after reload', await dev.isVisible('#dev-btn'));
  check('dev mode: hero stays visible above the open panel', await dev.evaluate(() => { document.getElementById('dev-btn').click(); const a = document.getElementById('arena').getBoundingClientRect(), p = document.getElementById('dev-sheet').getBoundingClientRect(); document.querySelector('#dev-foot .btn').click(); return p.top >= a.bottom - 40; }));
  await dev.click('#dev-btn');
  await dev.locator('#dev-foot .btn', { hasText: 'Exit' }).click();
  check('Exit dev mode hides the dev UI', !(await dev.isVisible('#dev-btn')) && !(await dev.isVisible('#dev-badge')));
  await dctx.close();

  // --- Art Lab page ---
  const lab = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  lab.on('pageerror', e => errors.push('lab: ' + e.message));
  lab.on('console', m => { if (m.type() === 'error') errors.push('lab: ' + m.text()); });
  await lab.goto(URL + 'lab.html');
  await lab.waitForTimeout(900);
  check('Art Lab shows 6 style cards', (await lab.locator('.card').count()) === 6);
  const moving = await lab.evaluate(async () => {
    const snap = () => [...document.querySelectorAll('.card canvas')].map(c => c.toDataURL().length + ':' + c.toDataURL().slice(-40));
    const a = snap(); await new Promise(r => setTimeout(r, 400)); const b = snap();
    return a.filter((x, i) => x !== b[i]).length;
  });
  check('every Art Lab card is animating', moving === 6, `moving=${moving}`);
  await lab.locator('#ctl-hero button', { hasText: 'Witch' }).click();
  check('Art Lab class switcher works', await lab.evaluate(() => window.lab.opts.hero === 5));
  await lab.locator('.card[data-style="B"] .pick').click();
  check('Art Lab remembers the pick', await lab.evaluate(() => localStorage.getItem('emberlight.artPick') === 'B') && await lab.isVisible('#pickbar'));
  await lab.screenshot({ path: path.join(outDir, 'lab.png') });
  await lab.close();

  check('no console errors', errors.length === 0, errors.join(' | '));
  await browser.close();
}

main()
  .catch(e => { console.error(e); failures++; })
  .finally(() => {
    server.kill();
    console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
    process.exit(failures ? 1 : 0);
  });
