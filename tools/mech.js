// Mechanics tests for class rhythms, damage types, gear and traits (pure Node).
// Usage: node tools/mech.js
import { Game, newState, enemyProfile, resistMult } from '../js/game.js';
import { makeItem, scoreFor, isPreferred, migrateItemStats } from '../js/loot.js';
import { stageTrait, bossTrait, stageCount, isTreasureStage, strongIn } from '../js/traits.js';
import { applyOffline } from '../js/offline.js';
import { migrate } from '../js/state.js';

let fails = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ' (' + extra + ')' : ''}`); if (!ok) fails++; };
let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function hero(cls, adv = null, stage = 3) {
  const st = newState(); st.tapLevel = 100; st.maxStage = 60; st.stage = stage;
  const g = new Game(st, rng); g.devSetClass(cls, adv);
  g.st.stage = stage; g.spawn(0); g.st.enemy.hp = g.st.enemy.maxHp = 1e18; g.refresh();
  return g;
}
function run(g, secs, opts = {}) {
  const dt = 0.02; let acc = 0;
  for (let t = 0; t < secs; t += dt) {
    if (opts.tps) { acc += opts.tps * dt; while (acc >= 1) { acc--; g.tap(0, 0); } }
    g.tick(dt);
    if (g.st.enemy && g.st.enemy.hp < 1e17 && opts.keep) { g.st.enemy.hp = g.st.enemy.maxHp = 1e18; }
  }
}

// --- rhythm ---
{
  const sw = hero('sword'); sw.st.autoTap = true; run(sw, 10, { keep: true });
  const th = hero('thief'); th.st.autoTap = true; run(th, 10, { keep: true });
  const sa = hero('sword', 'samurai'); sa.st.autoTap = true; run(sa, 10, { keep: true });
  check('Swordsman attacks about 3 times a second', sw.st.combat.hits >= 25 && sw.st.combat.hits <= 31, `${sw.st.combat.hits}/10s`);
  check('Thief attacks about 7 times a second', th.st.combat.hits >= 60 && th.st.combat.hits <= 71, `${th.st.combat.hits}/10s`);
  check('Samurai attacks about 2 times a second', sa.st.combat.hits >= 17 && sa.st.combat.hits <= 21, `${sa.st.combat.hits}/10s`);
  check('Swordsman hits harder per attack than Thief', sw.stats.hit > th.stats.hit * 1.8, `${sw.stats.hit.toFixed(0)} vs ${th.stats.hit.toFixed(0)}`);
  const spam = hero('sword'); run(spam, 2, { tps: 20, keep: true });
  check('tapping faster than the rhythm is capped (no spam advantage)', spam.st.combat.hits <= 7, `${spam.st.combat.hits} hits from 40 taps`);
}
{
  const mg = hero('mage'); mg.st.combat.charges = 3;
  for (let i = 0; i < 3; i++) { mg.st.combat.nextAt = 0; mg.tap(0, 0); }
  const c0 = mg.st.combat.charges;
  run(mg, 0.75, { keep: true });
  check('Mage charges deplete and recharge', c0 < 0.01 && mg.st.combat.charges >= 0.95, `after 3 bolts ${c0.toFixed(2)}, +0.75s → ${mg.st.combat.charges.toFixed(2)}`);
  let spark = 0; mg.on('hit', d => { if (d.special === 'spark') spark++; });
  mg.st.combat.charges = 0; mg.st.combat.nextAt = 0; mg.tap(0, 0);
  check('out of charges, the Mage casts a weak spark', spark === 1);
  const wz = hero('mage', 'wizard');
  check('Wizard has 4 charges and recharges faster', wz.stats.mods.charges === 4 && wz.stats.recharge < mg.stats.recharge);
}

// --- damage types and resistances ---
{
  check('resist curve: 100 armor halves damage', Math.abs(resistMult(100, 0) - 0.5) < 1e-9);
  check('penetration ignores resist', Math.abs(resistMult(100, 0.5) - 100 / 150) < 1e-9);
  const sw = hero('sword', null, 51); // Glass Forest, armored (odd stage)
  const mg = hero('mage', null, 51);
  check('stage 51 is Armored, 52 is Warded', stageTrait(51).id === 'armored' && stageTrait(52).id === 'warded');
  const e = sw.st.enemy; e.hp = e.maxHp = 1e18;
  const before = e.hp; sw.damage(1000, { type: 'ad', crit: false, source: 'hit' }); const ad = before - e.hp;
  const b2 = e.hp; sw.damage(1000, { type: 'ad', crit: true, source: 'hit' }); const adCrit = b2 - e.hp;
  const b3 = e.hp; sw.damage(1000, { type: 'ap', source: 'hit' }); const ap = b3 - e.hp;
  check('Armored: physical hits are reduced, crits pierce, magic passes', ad < 600 && adCrit > ad && ap > ad, `${ad.toFixed(0)} / crit ${adCrit.toFixed(0)} / ap ${ap.toFixed(0)}`);
  void mg;
}

// --- gear ---
{
  let swordAd = 0, staffAp = 0, n = 300;
  for (let i = 0; i < n; i++) {
    const a = makeItem(40, rng, false, 'sword'), b = makeItem(40, rng, false, 'staff');
    if ('ad' in a.stats || 'arpen' in a.stats || 'critDmg' in a.stats) swordAd++;
    if ('ap' in b.stats || 'mpen' in b.stats || 'summon' in b.stats) staffAp++;
  }
  check('gear rolls lean toward the class family', swordAd / n > 0.5 && staffAp / n > 0.5, `sword AD-ish ${Math.round(swordAd / n * 100)}%, staff AP-ish ${Math.round(staffAp / n * 100)}%`);
  const adItem = { stats: { ad: 0.5 } }, apItem = { stats: { ap: 0.5 } };
  check('items are scored for your class (AP is worth little to a Samurai)', scoreFor(adItem, 'samurai', 'sword') > scoreFor(apItem, 'samurai', 'sword') * 5);
  check('★ preferred stats: Witch loves Summon and Poison', isPreferred('summon', 'witch') && isPreferred('poison', 'witch') && !isPreferred('ad', 'witch'));
  const conv = migrateItemStats({ family: 'staff', stats: { tap: 0.2, dps: 0.3, gold: 0.1 } });
  check('old items convert (tap→AP for staves, dps→Summon)', conv.ap === 0.2 && conv.summon === 0.3 && conv.gold === 0.1, JSON.stringify(conv));
  const old = migrate({ stage: 5, hero: { cls: 'mage', adv: null, tree: {} }, inventory: [{ id: 1, slot: 'weapon', rarity: 'rare', name: 'Silver Staff', stats: { tap: 0.2 }, family: 'staff' }], equipped: { weapon: 1 } });
  check('saves migrate old gear stats', old.inventory[0].stats.ap === 0.2 && old.equipped.weapon === 1);
}

// --- skills that reshape attacks ---
{
  const sw = hero('sword'); sw.st.dev.spBonus = 50; sw.refresh();
  for (const id of ['blade', 'cleave']) sw.buyNode(id);
  sw.st.combat.nextAt = 0; sw.tap(0, 0);
  check('Cleave stores damage to carry into the next foe', sw.st.combat.carry > 0);
  const th = hero('thief'); th.st.dev.spBonus = 50; th.refresh();
  for (const id of ['knives', 'pocket', 'twin']) th.buyNode(id);
  let swings = 0; const h0 = th.st.enemy.hp; th.st.combat.nextAt = 0; th.tap(0, 0);
  check('Twin Fang: one attack strikes twice', h0 - th.st.enemy.hp > 0 && th.stats.mods.twin === 1);
  void swings;
  const mg = hero('mage'); mg.st.dev.spBonus = 50; mg.refresh();
  for (const id of ['focus', 'clar', 'split']) mg.buyNode(id);
  let splits = 0; mg.on('hit', d => { if (d.special === 'split') splits++; });
  mg.st.combat.charges = 3; mg.st.combat.nextAt = 0; mg.tap(0, 0);
  check('Split Bolt forks each bolt into 2 more', splits === 2, `${splits}`);
  const wz = hero('mage', 'wizard'); wz.st.dev.spBonus = 60; wz.refresh();
  for (const id of ['focus', 'flow', 'over', 'famil', 'chain']) wz.buyNode(id);
  wz.st.combat.charges = 4; wz.st.combat.nextAt = 0; wz.tap(0, 0);
  check('Chain Lightning carries a bounce to the next foe', wz.st.combat.carry > 0);
  const wi = hero('mage', 'witch');
  for (let i = 0; i < 3; i++) { wi.st.combat.charges = 3; wi.st.combat.nextAt = 0; wi.tap(0, 0); }
  check('Witch summons a familiar every 3 bolts', wi.st.combat.fams.length === 1);
}

// --- traits ---
{
  check('regions have themes', stageTrait(10).id === 'calm' && stageTrait(30).id === 'regen' && stageTrait(80).id === 'swarm' && stageTrait(120).id === 'giants');
  check('Swarm stages have 20 foes', stageCount(80) === 20 && stageCount(30) === 10);
  const gi = [0, 1, 2].map(i => enemyProfile(121, i).giant);
  check('every 3rd foe in the Lightless Sea is a Giant', gi[0] === false && gi[2] === true && enemyProfile(121, 2).maxHp > enemyProfile(121, 0).maxHp * 4);
  check('stages ending in 7 are Treasure stages', isTreasureStage(17) && isTreasureStage(57) && !isTreasureStage(16));
  check('bosses rotate mechanics', ['shielded', 'enraged', 'mirror', 'standard'].every(id => [10, 15, 20, 25, 30, 35, 40].some(s => bossTrait(s).id === id)));

  const rg = hero('sword', null, 31); const e = rg.st.enemy; e.maxHp = 1000; e.hp = 500;
  rg.tick(1);
  const healed = e.hp;
  const wi = hero('mage', 'witch', 31); const e2 = wi.st.enemy; e2.maxHp = 1e9; e2.hp = 5e8; wi.st.combat.venom = 3; wi.stats.dps = 0;
  const before = e2.hp; wi.tick(0.5);
  check('Regenerating foes heal; venom stops it', healed > 500 && e2.hp <= before, `heal→${healed.toFixed(0)}`);

  const sh = hero('sword', null, 15); // stage 15 boss: shielded? find a shielded boss stage
  let s0 = 10; while (bossTrait(s0).id !== 'shielded') s0 += 5;
  sh.st.stage = s0; sh.spawn(0); const b = sh.st.enemy; b.hp = b.maxHp = 1e15; b.wardOn = true;
  const hb = b.hp; sh.damage(1000, { type: 'ad', source: 'hit' }); const blocked = hb - b.hp;
  sh.damage(1000, { type: 'ap', source: 'dps' }); const passed = hb - b.hp;
  check('Shielded boss: the ward blocks hits but not Kindred', blocked === 0 && passed > 0);
  let s1 = 10; while (bossTrait(s1).id !== 'enraged') s1 += 5;
  sh.st.stage = s1; sh.spawn(0);
  check('Enraged boss has a shorter timer', sh.st.enemy.maxTimer < sh.stats.bossTime * 0.7);
  let s2 = 10; while (bossTrait(s2).id !== 'mirror') s2 += 5;
  sh.st.stage = s2; sh.spawn(0); sh.st.enemy.hp = sh.st.enemy.maxHp = 1e15;
  let mirrored = 0; sh.on('mirror', () => mirrored++);
  for (let i = 0; i < 40; i++) { sh.st.combat.nextAt = 0; sh.tap(0, 0); }
  check('Mirror boss reflects crits', mirrored > 0 && sh.st.stats.crits === 0);

  const tr = hero('thief', 'trickster', 17); tr.st.enemyIdx = stageCount(17) - 1; tr.spawn(0);
  check('the Treasure stage ends with a Gold Wisp that flees', tr.st.enemy.treasure && tr.st.enemy.flee === 6);
  check('class advice: Assassin is strong in Swarm', strongIn('assassin').some(x => x.includes('Swarm')));

  // offline respects traits: weak Kindred stall at regenerating foes
  const off = hero('sword', null, 26); off.st.kindred = [3, 0, 0, 0, 0, 0, 0, 0]; off.st.stage = 26; off.refresh();
  const sum = applyOffline(off, 3600);
  check('offline: weak Kindred cannot out-damage regeneration', sum.endStage <= 26 && sum.wall === 26, JSON.stringify({ end: sum.endStage, wall: sum.wall }));
}

console.log(fails ? `\n${fails} check(s) failed` : '\nAll mechanics checks passed');
process.exit(fails ? 1 : 0);
