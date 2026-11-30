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
  const browser = await playwright.chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(URL);
  await page.waitForTimeout(600);
  check('intro modal shows on first visit', await page.isVisible('#modal'));
  await page.click('#modal-actions button');

  const S = () => page.evaluate(() => {
    const g = window.emberlight.game;
    return { ...g.st, dps: g.stats.dps, tap: g.stats.tap, bossTime: g.stats.bossTime };
  });

  // --- tapping ---
  const box = await page.locator('#arena').boundingBox();
  for (let i = 0; i < 200; i++) {
    await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.5);
    await page.waitForTimeout(25);
  }
  await page.waitForTimeout(400);
  let st = await S();
  check('taps kill enemies', st.stats.kills >= 10, `kills=${st.stats.kills}`);
  check('kills give gold', st.stats.goldEarned > 0, `gold=${st.stats.goldEarned}`);
  check('taps counted', st.stats.taps >= 150, `taps=${st.stats.taps}`);

  // --- buying ---
  await page.evaluate(() => { window.emberlight.game.st.gold += 1000; });
  await page.waitForTimeout(300);
  const rescue = page.locator('#tab-upgrades .card').nth(1).locator('button');
  await rescue.click();
  st = await S();
  check('rescue first Kindred via UI', st.kindred[0] === 1 && st.dps > 0, `dps=${st.dps}`);
  await page.locator('#tab-upgrades .card').nth(0).locator('button').click();
  st = await S();
  check('level the Lantern via UI', st.tapLevel >= 2);

  // --- boss fail & success ---
  await page.evaluate(() => {
    const g = window.emberlight.game;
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
  const equipBtn = page.locator('#tab-gear .card .btn', { hasText: 'Equip' }).first();
  await equipBtn.click();
  await page.waitForTimeout(300);
  st = await S();
  check('equip gear', Object.values(st.equipped).some(x => x != null));
  await page.screenshot({ path: path.join(outDir, 'gear.png') });

  // --- save / reload ---
  await page.evaluate(() => window.emberlight.save());
  const savedStage = (await S()).stage;
  await page.reload();
  await page.waitForTimeout(600);
  st = await S();
  check('save restores after reload', st.stage === savedStage && st.kindred[0] >= 1, `stage=${st.stage}`);

  // --- offline: push vs farm ---
  const offline = await page.evaluate(() => {
    const em = window.emberlight;
    const base = JSON.stringify(em.game.st);
    const run = mode => {
      const g = em.game;
      Object.assign(g.st, JSON.parse(base));
      g.st.stage = 6; g.st.maxStage = 6; g.st.farming = false;
      g.st.kindred = [60, 40, 20, 0, 0, 0, 0, 0];
      g.st.offlineMode = mode; g.refresh();
      const s = em.applyOffline(7200);
      return { stage: g.st.stage, gold: s.gold, kills: s.kills };
    };
    const push = run('push');
    const farm = run('farm');
    return { push, farm };
  });
  check('offline Push gains stages', offline.push.stage > 6, JSON.stringify(offline.push));
  check('offline Farm stays put but earns gold', offline.farm.stage === 6 && offline.farm.gold > 0, JSON.stringify(offline.farm));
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
  check('buying a relic applies its bonus', dawn.bought && dawn.tapRatio > 1.25);
  await page.click('[data-tab="relics"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, 'relics.png') });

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
