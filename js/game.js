// Core game logic for Emberlight. Pure JS, no DOM, so it can run in Node for
// balance simulations and tests. UI layers subscribe to events via `game.on`.

import {
  ENEMIES_PER_STAGE, BOSS_EVERY, BASE_BOSS_TIME, RESPAWN_DELAY, DAWN_UNLOCK_STAGE,
  REGIONS, ENEMY_KINDS, BOSS_NAMES, KINDRED, KINDRED_COST_GROWTH, TAP_COST_BASE,
  TAP_COST_GROWTH, MILESTONES, SKILLS, RELICS, RELIC_COST_GROWTH, SAVE_VERSION,
  BASE_OFFLINE_EFF, BASE_OFFLINE_CAP_H,
} from './data.js';
import { rollDrop, gearTotals, salvageValue, INVENTORY_CAP_REF, makeItem, familyOf } from './loot.js';
import {
  CLASSES, ADVANCED, ADVANCE_STAGE, AUTO_TAP_RATE, classMods, treeNodes, skillPointsTotal, skillPointsSpent, nodeUnlocked,
} from './classes.js';

// ---------- state ----------

export function newState() {
  return {
    v: SAVE_VERSION,
    gold: 0,
    stage: 1,
    maxStage: 1,
    enemyIdx: 0,
    enemy: null,
    farming: false,
    tapLevel: 1,
    kindred: KINDRED.map(() => 0),
    skills: Object.fromEntries(SKILLS.map(s => [s.id, { readyAt: 0, activeUntil: 0 }])),
    inventory: [],
    equipped: { weapon: null, helmet: null, armor: null, boots: null, ring: null },
    hero: { cls: null, adv: null, tree: {}, switchPending: false },
    autoTap: false,
    audio: { music: 0.5, sfx: 0.7, muted: false },
    artStyle: 'F',       // Storybook (chosen in the Art Lab); see ☰ More → Art style
    dev: { spBonus: 0 },  // dev-mode only: bonus skill points for testing
    combat: { combo: 0, lastTapAt: -99, mana: 0, tapCount: 0, venom: 0 },
    nextItemId: 1,
    shards: 0,
    relics: Object.fromEntries(RELICS.map(r => [r.id, 0])),
    dawns: 0,
    clock: 0,
    lastSeen: Date.now(),
    autoTapAcc: 0,
    stats: { taps: 0, kills: 0, bosses: 0, goldEarned: 0, playTime: 0, bestStage: 1, crits: 0 },
  };
}

// ---------- formulas ----------

export const isBossStage = s => s % BOSS_EVERY === 0;

export function regionFor(stage) {
  let r = REGIONS[0];
  for (const reg of REGIONS) if (stage >= reg.from) r = reg;
  return r;
}

export function enemyHp(stage) {
  // Smooth exponential with a gentle late-game kink.
  const s = stage - 1;
  let hp = 12 * Math.pow(1.27, Math.min(s, 120));
  if (s > 120) hp *= Math.pow(1.17, s - 120);
  return Math.ceil(hp);
}
export const bossHp = stage => Math.ceil(enemyHp(stage) * 9);
export const goldFor = (stage, boss) => Math.ceil(enemyHp(stage) * 0.085 * (boss ? 6 : 1));

export function milestoneMult(level) {
  let m = 1;
  for (const [lv, mul] of MILESTONES) if (level >= lv) m *= mul;
  // beyond the table: ×3 every 100 levels
  if (level > 1000) m *= Math.pow(3, Math.floor((level - 1000) / 100));
  return m;
}

export const kindredCost = (i, level) => Math.ceil(KINDRED[i].cost * Math.pow(KINDRED_COST_GROWTH, level));
export const tapCost = level => Math.ceil(TAP_COST_BASE * Math.pow(TAP_COST_GROWTH, level - 1));

// Total cost to buy `n` levels starting at `level` (geometric series).
export function seriesCost(base, growth, level, n) {
  if (n <= 0) return 0;
  return Math.ceil(base * Math.pow(growth, level) * (Math.pow(growth, n) - 1) / (growth - 1));
}
export function maxAffordable(base, growth, level, gold) {
  const first = base * Math.pow(growth, level);
  if (gold < first) return 0;
  return Math.max(1, Math.floor(Math.log(gold * (growth - 1) / first + 1) / Math.log(growth)));
}

export function kindredBaseDps(i, level) {
  if (level <= 0) return 0;
  return KINDRED[i].dps * level * milestoneMult(level);
}

export const tapBaseDmg = level => (1 + level) * milestoneMult(level) * 1.5;

export function relicLevel(st, id) { return st.relics[id] || 0; }
export function relicCost(id, level) {
  const r = RELICS.find(x => x.id === id);
  return Math.ceil(r.cost * Math.pow(RELIC_COST_GROWTH, level));
}

export function skillActive(st, id) { return st.skills[id].activeUntil > st.clock; }

// Aggregate all multipliers. Cheap enough to call every tick.
export function computeStats(st) {
  const g = gearTotals(st);
  const m = classMods(st.hero);
  const R = id => relicLevel(st, id);
  const allDmg = 1 + 0.3 * R('heart');
  const dpsMult = allDmg * (1 + 0.4 * R('bond')) * (1 + g.dps) * (1 + 0.05 * st.dawns) *
    (skillActive(st, 'song') ? 2 : 1) * (1 + m.dpsPct) * m.dpsMult;
  let baseDps = 0;
  for (let i = 0; i < KINDRED.length; i++) baseDps += kindredBaseDps(i, st.kindred[i]);
  const dps = baseDps * dpsMult;

  const tapBase = tapBaseDmg(st.tapLevel);
  const tap = tapBase * allDmg * (1 + g.tap) * (1 + m.tapPct) * m.tapMult + dps * (0.04 + 0.01 * R('echo'));

  const critChance = Math.min(0.75, 0.03 + g.crit + 0.01 * R('eye') + m.crit);
  const critMult = 4 + 0.5 * R('sear') + m.critMult;
  const goldMult = (1 + g.gold) * (1 + 0.3 * R('ash')) * (skillActive(st, 'rain') ? 3 : 1) * (1 + m.goldPct) * m.goldMult;
  const bossTime = BASE_BOSS_TIME + g.boss + 2 * R('steady') + m.bossTime;
  const cdMult = Math.max(0.4, 1 - 0.05 * R('swift') - m.cdPct);
  const dropMult = (1 + 0.25 * R('moth')) * (1 + m.dropPct);
  const bossDmgMult = 1 + m.bossDmgPct;
  const offlineEff = BASE_OFFLINE_EFF + 0.08 * R('watch');
  const offlineCapH = BASE_OFFLINE_CAP_H + 2 * R('long');
  return { dps, tap, critChance, critMult, goldMult, bossTime, cdMult, dropMult, offlineEff, offlineCapH, bossDmgMult, mods: m };
}

export function shardsForDawn(st) {
  if (st.maxStage < DAWN_UNLOCK_STAGE) return 0;
  return Math.floor(Math.pow(st.maxStage / 15, 2.2));
}

// ---------- game controller ----------

export class Game {
  constructor(state = newState(), rng = Math.random) {
    this.st = state;
    this.rng = rng;
    this.listeners = {};
    this.stats = computeStats(this.st);
    if (!this.st.enemy) this.spawn();
  }

  on(evt, fn) { (this.listeners[evt] ||= []).push(fn); }
  emit(evt, data) { for (const fn of this.listeners[evt] || []) fn(data); }
  refresh() { this.stats = computeStats(this.st); }

  spawn(delay = 0) {
    const st = this.st;
    const boss = isBossStage(st.stage);
    const m = this.stats.mods || {};
    // Crusader capstone: bosses arrive already scorched.
    const hp = boss ? Math.ceil(bossHp(st.stage) * (m.judgment ? 0.85 : 1)) : enemyHp(st.stage);
    const maxHp = boss ? bossHp(st.stage) : hp;
    const kindIdx = Math.floor(this.rng() * ENEMY_KINDS.length);
    st.enemy = {
      boss,
      hp, maxHp,
      kind: kindIdx,
      name: boss ? BOSS_NAMES[(st.stage / BOSS_EVERY - 1) % BOSS_NAMES.length] : ENEMY_KINDS[kindIdx].name,
      timer: boss ? this.stats.bossTime : 0,
      maxTimer: boss ? this.stats.bossTime : 0,
      spawnIn: delay,
      seed: this.rng(),
      ambushed: false,
    };
    // Witch capstone: half the venom spreads to the next enemy.
    if (st.combat) st.combat.venom = m.plague ? Math.floor(st.combat.venom / 2) : 0;
    this.emit('spawn', st.enemy);
  }

  // One hero attack. `auto` marks taps from Auto-tap or Kindle.
  tap(x, y, auto = false) {
    const st = this.st, e = st.enemy, c = st.combat, m = this.stats.mods;
    if (!auto) st.stats.taps++;
    if (!e || e.hp <= 0) return 0;
    // Tapping during the brief respawn gap brings the next enemy in at once,
    // so fast tappers never lose taps.
    if (e.spawnIn > 0) e.spawnIn = 0;
    c.tapCount++;

    let mult = 1;
    let crit = this.rng() < this.stats.critChance;
    let special = null;
    // Swordsman: Combo
    if (m.comboMax > 0) {
      c.combo = st.clock - c.lastTapAt <= 1.2 ? Math.min(m.comboMax, c.combo + 1) : 1;
      mult *= 1 + 0.02 * c.combo;
      // Swordsman capstone: every 10th stack spins for 5× tap damage.
      if (m.whirlwind && c.combo > 0 && c.combo % 10 === 0) special = 'whirl';
    }
    c.lastTapAt = st.clock;
    // Samurai: Iaido
    if (m.iaidoEvery > 0 && c.tapCount % m.iaidoEvery === 0) { crit = true; mult *= m.cuts ? 6 : 2; special = 'iaido'; }
    // Assassin: Ambush
    if (m.ambush > 0 && !e.ambushed) { e.ambushed = true; crit = true; mult *= m.ambush; special = 'ambush'; }

    const dmg = this.stats.tap * mult * (crit ? this.stats.critMult : 1);
    if (crit) {
      st.stats.crits++;
      // Thief: Pickpocket
      if (m.pickpocket > 0) {
        const g = Math.ceil(goldFor(st.stage, false) * m.pickpocket * this.stats.goldMult);
        st.gold += g; st.stats.goldEarned += g;
        // Thief capstone: occasionally lift a piece of gear too.
        if (m.purse && this.rng() < 0.01) this.addItem(makeItem(st.stage, this.rng, false, familyOf(st)));
      }
    }
    // Witch: Venom
    if (m.venomMax > 0) c.venom = Math.min(m.venomMax, c.venom + 1);
    this.damage(dmg);
    this.emit('hit', { dmg, crit, x, y, auto, special });
    if (special === 'whirl') {
      const spin = this.stats.tap * 5;
      this.damage(spin);
      this.emit('hit', { dmg: spin, crit: true, x: null, y: null, auto, special: 'whirl' });
    }

    // Mage: Mana -> Arcane Bolt
    if (m.manaGain > 0) {
      c.mana += m.manaGain;
      if (c.mana >= 100) {
        c.mana -= 100;
        const cur = st.enemy;
        if (cur && cur.hp > 0 && cur.spawnIn <= 0) {
          c.bolts = (c.bolts || 0) + 1;
          // Wizard capstone: every 5th bolt is a Meteor.
          const meteor = m.meteor && c.bolts % 5 === 0;
          const casts = 1 + (m.echo && this.rng() < m.echo ? 1 : 0); // Mage capstone: Arcane Echo
          for (let i = 0; i < casts; i++) {
            const bolt = this.stats.tap * m.boltMult * (meteor ? 3 : 1);
            this.damage(bolt);
            this.emit('hit', { dmg: bolt, crit: true, x: null, y: null, auto, special: meteor ? 'meteor' : i ? 'echo' : 'bolt' });
          }
        }
      }
    }
    return dmg;
  }

  damage(dmg) {
    const e = this.st.enemy;
    if (!e || e.hp <= 0) return;
    e.hp -= e.boss ? dmg * this.stats.bossDmgMult : dmg;
    // Assassin capstone: finish off weakened enemies.
    const ex = this.stats.mods && this.stats.mods.execute;
    if (ex && !e.boss && e.hp > 0 && e.hp < e.maxHp * ex) { e.hp = 0; this.emit('execute'); }
    if (e.hp <= 0) this.kill();
  }

  kill() {
    const st = this.st, e = st.enemy;
    e.hp = 0;
    let gold = Math.ceil(goldFor(st.stage, e.boss) * this.stats.goldMult);
    // Trickster capstone
    if (this.stats.mods && this.stats.mods.jackpot && this.rng() < 0.01) { gold *= 25; this.emit('jackpot', gold); }
    st.gold += gold;
    st.stats.goldEarned += gold;
    st.stats.kills++;
    this.emit('kill', { gold, boss: e.boss, name: e.name });

    const item = rollDrop(st, this.stats, e.boss, this.rng);
    if (item) this.addItem(item);

    if (e.boss) {
      st.stats.bosses++;
      this.advance();
    } else {
      st.enemyIdx++;
      if (st.enemyIdx >= ENEMIES_PER_STAGE) {
        st.enemyIdx = 0;
        if (!st.farming) this.advance();
      }
    }
    this.spawn(RESPAWN_DELAY);
  }

  advance() {
    const st = this.st;
    st.stage++;
    st.enemyIdx = 0;
    if (st.stage > st.maxStage) st.maxStage = st.stage;
    if (st.stage > st.stats.bestStage) st.stats.bestStage = st.stage;
    this.emit('stage', st.stage);
  }

  bossFailed() {
    const st = this.st;
    st.stage = Math.max(1, st.stage - 1);
    st.enemyIdx = 0;
    st.farming = true;
    this.emit('bossFail', st.stage);
    this.spawn(RESPAWN_DELAY * 2);
  }

  fightBoss() {
    const st = this.st;
    st.farming = false;
    if (isBossStage(st.stage + 1)) {
      st.stage++;
      st.enemyIdx = 0;
      this.spawn(0.2);
    }
  }

  setFarming(on) {
    if (on) this.st.farming = true;
    else this.fightBoss();
  }

  tick(dt) {
    const st = this.st;
    st.clock += dt;
    st.stats.playTime += dt;
    this.stats = computeStats(st);
    const e = st.enemy;
    if (!e) { this.spawn(); return; }
    if (e.spawnIn > 0) { e.spawnIn -= dt; return; }

    if (this.stats.dps > 0) this.damage(this.stats.dps * dt);
    const c = st.combat;
    if (c.venom > 0 && st.enemy === e && e.hp > 0) this.damage(this.stats.tap * this.stats.mods.venomPct * c.venom * dt);

    const rate = (skillActive(st, 'kindle') ? 10 : 0) + (st.autoTap && st.hero.cls ? AUTO_TAP_RATE : 0);
    if (rate > 0) {
      st.autoTapAcc += dt * rate;
      while (st.autoTapAcc >= 1) {
        st.autoTapAcc -= 1;
        this.tap(null, null, true);
      }
    }
    if (c.combo > 0 && st.clock - c.lastTapAt > 1.2) c.combo = 0;

    const cur = st.enemy;
    if (cur === e && e.boss && e.hp > 0) {
      e.timer -= dt;
      if (e.timer <= 0) this.bossFailed();
    }
  }

  // ----- purchases -----
  buyTap(n = 1) {
    const st = this.st;
    if (n === 'max') n = maxAffordable(TAP_COST_BASE, TAP_COST_GROWTH, st.tapLevel - 1, st.gold);
    const cost = seriesCost(TAP_COST_BASE, TAP_COST_GROWTH, st.tapLevel - 1, n);
    if (n <= 0 || cost > st.gold) return false;
    st.gold -= cost;
    st.tapLevel += n;
    this.refresh();
    this.emit('buy', { what: 'tap' });
    return true;
  }

  buyKindred(i, n = 1) {
    const st = this.st;
    const k = KINDRED[i];
    if (n === 'max') n = maxAffordable(k.cost, KINDRED_COST_GROWTH, st.kindred[i], st.gold);
    const cost = seriesCost(k.cost, KINDRED_COST_GROWTH, st.kindred[i], n);
    if (n <= 0 || cost > st.gold) return false;
    st.gold -= cost;
    st.kindred[i] += n;
    this.refresh();
    this.emit('buy', { what: 'kindred', i });
    return true;
  }

  skillReady(id) {
    const def = SKILLS.find(s => s.id === id);
    return this.st.maxStage >= def.unlock && this.st.clock >= this.st.skills[id].readyAt;
  }

  useSkill(id) {
    if (!this.skillReady(id)) return false;
    const st = this.st, def = SKILLS.find(s => s.id === id);
    const sk = st.skills[id];
    sk.readyAt = st.clock + def.cooldown * this.stats.cdMult;
    sk.activeUntil = st.clock + def.duration;
    if (id === 'burst') {
      const e = st.enemy;
      if (e && e.spawnIn <= 0) {
        const dmg = this.stats.tap * 25 + this.stats.dps * 5;
        this.damage(dmg);
        this.emit('hit', { dmg, crit: true, x: null, y: null, burst: true });
      }
    }
    this.refresh();
    this.emit('skill', id);
    return true;
  }

  // ----- gear -----
  addItem(item) {
    const st = this.st;
    item.id = st.nextItemId++;
    st.inventory.push(item);
    // Overflow: salvage the weakest unequipped item.
    const cap = INVENTORY_CAP_REF;
    while (st.inventory.length > cap) {
      const equippedIds = new Set(Object.values(st.equipped));
      let worst = null;
      for (const it of st.inventory) {
        if (equippedIds.has(it.id)) continue;
        if (!worst || it.score < worst.score) worst = it;
      }
      if (!worst) break;
      this.salvage(worst.id, true);
    }
    this.emit('loot', item);
  }

  equip(itemId) {
    const it = this.st.inventory.find(x => x.id === itemId);
    if (!it) return;
    this.st.equipped[it.slot] = it.id;
    this.refresh();
    this.emit('gear');
  }

  unequip(slot) {
    this.st.equipped[slot] = null;
    this.refresh();
    this.emit('gear');
  }

  salvage(itemId, silent = false) {
    const st = this.st;
    const idx = st.inventory.findIndex(x => x.id === itemId);
    if (idx < 0) return 0;
    const it = st.inventory[idx];
    for (const [slot, id] of Object.entries(st.equipped)) if (id === itemId) st.equipped[slot] = null;
    st.inventory.splice(idx, 1);
    const g = salvageValue(it, goldFor(Math.max(1, it.stage), false));
    st.gold += g;
    this.refresh();
    if (!silent) this.emit('gear');
    else this.emit('autoSalvage', { item: it, gold: g });
    return g;
  }

  salvageAllUnequipped() {
    const equippedIds = new Set(Object.values(this.st.equipped));
    let total = 0;
    for (const it of [...this.st.inventory]) if (!equippedIds.has(it.id)) total += this.salvage(it.id, true);
    this.emit('gear');
    return total;
  }

  // ----- hero class -----
  chooseClass(id) {
    const hero = this.st.hero;
    if (!CLASSES[id]) return false;
    // Switching base class drops the advancement and refunds the tree.
    if (hero.cls !== id) { hero.adv = null; hero.tree = {}; }
    hero.cls = id;
    hero.switchPending = false;
    this.st.combat = { combo: 0, lastTapAt: -99, mana: 0, tapCount: 0, venom: 0 };
    this.refresh();
    this.emit('class', id);
    return true;
  }

  canAdvance() {
    const h = this.st.hero;
    return !!h.cls && !h.adv && this.st.maxStage >= ADVANCE_STAGE;
  }

  advanceClass(advId) {
    const h = this.st.hero, a = ADVANCED[advId];
    if (!this.canAdvance() || !a || a.base !== h.cls) return false;
    h.adv = advId;
    this.refresh();
    this.emit('advance', advId);
    return true;
  }

  skillPoints() { return skillPointsTotal(this.st) - skillPointsSpent(this.st.hero); }

  canBuyNode(id) {
    const h = this.st.hero;
    const node = treeNodes(h).find(n => n.id === id);
    return !!node && this.skillPoints() > 0 && (h.tree[id] || 0) < node.max && nodeUnlocked(h, node);
  }

  buyNode(id) {
    const h = this.st.hero;
    if (!this.canBuyNode(id)) return false;
    h.tree[id] = (h.tree[id] || 0) + 1;
    this.refresh();
    this.emit('tree', id);
    return true;
  }

  respec() { this.st.hero.tree = {}; this.refresh(); this.emit('tree'); }

  // Dev mode: switch straight to any base or advanced class, skipping the
  // stage requirement, with a fresh skill tree.
  devSetClass(cls, adv = null) {
    if (!CLASSES[cls]) return false;
    if (adv && (!ADVANCED[adv] || ADVANCED[adv].base !== cls)) return false;
    this.chooseClass(cls);
    const h = this.st.hero;
    h.adv = adv;
    h.tree = {};
    h.switchPending = false;
    this.refresh();
    this.emit('class', cls);
    this.emit('tree');
    return true;
  }

  setAutoTap(on) { this.st.autoTap = !!on; this.emit('auto', this.st.autoTap); }

  // ----- dawn / relics -----
  canDawn() { return this.st.maxStage >= DAWN_UNLOCK_STAGE; }

  dawn() {
    const st = this.st;
    if (!this.canDawn()) return 0;
    const gained = shardsForDawn(st);
    st.shards += gained;
    st.dawns++;
    st.gold = 0;
    st.stage = 1 + 5 * relicLevel(st, 'stride');
    st.maxStage = st.stage;
    st.enemyIdx = 0;
    st.farming = false;
    st.tapLevel = 1;
    st.kindred = KINDRED.map(() => 0);
    st.hero.tree = {};
    st.hero.switchPending = true;
    st.combat = { combo: 0, lastTapAt: -99, mana: 0, tapCount: 0, venom: 0 };
    for (const s of Object.values(st.skills)) { s.readyAt = 0; s.activeUntil = 0; }
    // A small head start so Dawn Stride stages are beatable.
    if (st.stage > 1) st.gold = goldFor(st.stage, false) * 40;
    this.refresh();
    this.spawn();
    this.emit('dawn', gained);
    return gained;
  }

  buyRelic(id) {
    const st = this.st;
    const def = RELICS.find(r => r.id === id);
    const lvl = relicLevel(st, id);
    if (def.max && lvl >= def.max) return false;
    const cost = relicCost(id, lvl);
    if (st.shards < cost) return false;
    st.shards -= cost;
    st.relics[id] = lvl + 1;
    this.refresh();
    this.emit('relic', id);
    return true;
  }
}
