// Core game logic for Emberlight. Pure JS, no DOM, so it can run in Node for
// balance simulations and tests. UI layers subscribe to events via `game.on`.

import {
  ENEMIES_PER_STAGE, BOSS_EVERY, BASE_BOSS_TIME, RESPAWN_DELAY, DAWN_UNLOCK_STAGE,
  REGIONS, ENEMY_KINDS, BOSS_NAMES, KINDRED, KINDRED_COST_GROWTH, TAP_COST_BASE,
  TAP_COST_GROWTH, MILESTONES, SKILLS, RELICS, RELIC_COST_GROWTH, SAVE_VERSION,
  BASE_OFFLINE_EFF, BASE_OFFLINE_CAP_H,
} from './data.js';
import { rollDrop, gearTotals, salvageValue, INVENTORY_CAP_REF, makeItem, familyOf } from './loot.js';
import { stageTrait, bossTrait, stageCount, isTreasureStage, isAmbushStage } from './traits.js';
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
    combat: freshCombat(),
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

export function freshCombat() {
  return { combo: 0, lastTapAt: -99, lastHitAt: -99, mana: 0, tapCount: 0, hits: 0, venom: 0, nextAt: 0, queued: false,
    charges: 99, bolts: 0, boltCount: 0, holy: 0, carry: 0, burn: null, fams: [], wave: null };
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
// Aggregate all multipliers. Cheap enough to call every tick.
export function computeStats(st) {
  const g = gearTotals(st);
  const m = classMods(st.hero);
  const R = id => relicLevel(st, id);
  const hasClass = !!(st.hero && st.hero.cls);
  const allDmg = 1 + 0.3 * R('heart');
  const summonMult = 1 + g.summon;
  const dpsMult = allDmg * (1 + 0.4 * R('bond')) * summonMult * (1 + 0.05 * st.dawns) *
    (skillActive(st, 'song') ? 2 : 1) * (1 + m.dpsPct) * m.dpsMult;
  let baseDps = 0;
  for (let i = 0; i < KINDRED.length; i++) baseDps += kindredBaseDps(i, st.kindred[i]);
  const dps = baseDps * dpsMult;

  // attack rhythm
  const kindle = skillActive(st, 'kindle') ? 2 : 1;
  const mage = m.charges > 0;
  const rate = (hasClass ? m.atkRate : 5) * (mage ? 1 : 1 + g.aspd) * kindle;
  const recharge = mage ? m.recharge / (1 + g.aspd) / kindle : 0;
  const sustained = mage ? Math.min(1 / recharge, 8) : rate; // hits per second when attacking non-stop

  const typeAmp = 1 + (m.dmgType === 'ap' ? g.ap : g.ad);
  const hitBase = tapBaseDmg(st.tapLevel) * allDmg * typeAmp * (1 + m.tapPct) * m.tapMult * (hasClass ? m.hitMult : 1);
  // a share of Kindred power flows into your own attacks (spread over your rhythm)
  const hit = hitBase + dps * (0.2 + 0.05 * R('echo')) / Math.max(1, sustained);

  const critChance = Math.min(0.75, 0.03 + g.crit + 0.01 * R('eye') + m.crit);
  const critMult = 4 + 0.5 * R('sear') + m.critMult + g.critDmg;
  const goldMult = (1 + g.gold) * (1 + 0.3 * R('ash')) * (skillActive(st, 'rain') ? 3 : 1) * (1 + m.goldPct) * m.goldMult;
  const bossTime = BASE_BOSS_TIME + g.boss + 2 * R('steady') + m.bossTime;
  const cdMult = Math.max(0.4, 1 - 0.05 * R('swift') - m.cdPct);
  const dropMult = (1 + 0.25 * R('moth')) * (1 + m.dropPct);
  const bossDmgMult = 1 + m.bossDmgPct;
  const offlineEff = BASE_OFFLINE_EFF + 0.08 * R('watch');
  const offlineCapH = BASE_OFFLINE_CAP_H + 2 * R('long');
  return {
    dps, tap: hit, hit, rate, recharge, sustained, mage, dmgType: m.dmgType,
    critChance, critMult, goldMult, bossTime, cdMult, dropMult, offlineEff, offlineCapH, bossDmgMult,
    arpen: g.arpen, mpen: g.mpen, lethal: g.lethal, poisonMult: 1 + g.poison, summonMult, mods: m,
  };
}

// Damage multiplier against a resist after penetration (League-style curve).
export const resistMult = (resist, pen) => 100 / (100 + Math.max(0, resist * (1 - Math.min(0.9, pen))));

// Enemy description for a stage/position: HP, gold, resists and trait flags.
export function enemyProfile(stage, idx, judgment = false) {
  const boss = isBossStage(stage);
  const t = stageTrait(stage), tm = t.mods || {};
  if (boss) {
    const b = bossTrait(stage), bm = b.mods || {};
    const max = Math.ceil(bossHp(stage) * (bm.hpMult || 1));
    return { boss: true, trait: b.id, maxHp: max, hp: Math.ceil(max * (judgment ? 0.85 : 1)), goldMult: 1,
      armor: (tm.armor || 0) * 0.5, mr: (tm.mr || 0) * 0.5, regen: 0, timerMult: bm.timerMult || 1,
      noCrit: !!bm.noCrit, wardEvery: bm.wardEvery || 0, wardFor: bm.wardFor || 0 };
  }
  const count = stageCount(stage);
  let hpMult = tm.hpMult || 1, goldMult = tm.goldMult || 1, giant = false, treasure = false;
  if (tm.giantEvery && (idx + 1) % tm.giantEvery === 0) { giant = true; hpMult *= tm.giantHp; goldMult *= tm.giantGold; }
  if (isTreasureStage(stage) && idx === count - 1) { treasure = true; hpMult *= 3; goldMult *= 10; }
  const hp = Math.ceil(enemyHp(stage) * hpMult);
  return { boss: false, trait: t.id, maxHp: hp, hp, goldMult, giant, treasure, armor: tm.armor || 0, mr: tm.mr || 0,
    regen: tm.regen || 0, critPierce: tm.critPierce || 0, timerMult: 1 };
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
    const m = this.stats.mods || {};
    const prof = enemyProfile(st.stage, st.enemyIdx, !!m.judgment);
    const kindIdx = Math.floor(this.rng() * ENEMY_KINDS.length);
    const timer = prof.boss ? this.stats.bossTime * prof.timerMult : 0;
    st.enemy = {
      ...prof,
      kind: kindIdx,
      name: prof.boss ? BOSS_NAMES[(st.stage / BOSS_EVERY - 1) % BOSS_NAMES.length]
        : prof.treasure ? 'Gold Wisp' : prof.giant ? `Giant ${ENEMY_KINDS[kindIdx].name}` : ENEMY_KINDS[kindIdx].name,
      timer, maxTimer: timer,
      flee: prof.treasure ? 6 : 0,
      spawnIn: delay,
      seed: this.rng(),
      ambushed: false,
      born: st.clock,
      stepAdded: 0,
    };
    const c = st.combat;
    // Ambush wave: the first 6 foes of the stage rush in; clear them in 15s for a bonus.
    if (!prof.boss && st.enemyIdx === 0 && isAmbushStage(st.stage)) c.wave = { left: 6, until: st.clock + 15 + delay, stage: st.stage };
    if (c.wave && c.wave.stage === st.stage && c.wave.left > 0 && !prof.boss) { st.enemy.hp = st.enemy.maxHp = Math.ceil(st.enemy.maxHp * 0.5); st.enemy.ambusher = true; }
    // Witch capstone: half the venom spreads to the next enemy.
    c.venom = m.plague ? Math.floor(c.venom / 2) : 0;
    c.burn = null;
    this.emit('spawn', st.enemy);
  }

  // A tap: attack now if your rhythm allows, else buffer one attack.
  tap(x, y, auto = false) {
    const st = this.st, e = st.enemy, c = st.combat;
    if (!auto) st.stats.taps++;
    if (!e || e.hp <= 0) return 0;
    // Tapping during the brief respawn gap brings the next enemy in at once.
    if (e.spawnIn > 0) e.spawnIn = 0;
    if (st.clock + 1e-9 >= c.nextAt) return this.attack(x, y, auto);
    if (!auto) c.queued = true;
    return 0;
  }

  // Perform one attack in the class's own way.
  attack(x = null, y = null, auto = false, buffered = false) {
    const st = this.st, c = st.combat, s = this.stats, m = s.mods;
    // Samurai perfect draw: a manual tap right as the blade is ready.
    const perfect = !auto && !buffered && m.perfect > 0 && c.nextAt > 0 && st.clock - c.nextAt <= m.perfect;
    c.tapCount++;
    if (s.mage) {
      const bolt = c.charges >= 1;
      c.nextAt = st.clock + (bolt ? 0.12 : 1 / s.rate);
      return bolt ? this.castBolt(x, y, auto) : this.strike(x, y, auto, { spark: true });
    }
    c.nextAt = st.clock + 1 / Math.max(0.5, s.rate);
    return this.strike(x, y, auto, { perfect });
  }

  // One physical/magic strike, with all class mechanics.
  strike(x, y, auto, o = {}) {
    const st = this.st, e = st.enemy, c = st.combat, s = this.stats, m = s.mods;
    if (!e || e.hp <= 0) return 0;
    c.hits++;
    let mult = o.spark ? m.sparkMult : 1;
    let crit = this.rng() < s.critChance;
    let special = o.spark ? 'spark' : null;
    // Swordsman: Combo builds per hit
    if (m.comboMax > 0) {
      c.combo = st.clock - c.lastHitAt <= 1.2 ? Math.min(m.comboMax, c.combo + 1) : 1;
      mult *= 1 + m.comboStep * c.combo;
      if (m.whirlwind && c.combo > 0 && c.combo % 10 === 0) special = 'whirl';
    }
    c.lastHitAt = st.clock; c.lastTapAt = st.clock;
    if (m.riposte && c.hits % m.riposte === 0) { mult *= 3; special = 'riposte'; }
    if (m.iaidoEvery > 0 && c.hits % m.iaidoEvery === 0) { crit = true; mult *= m.cuts ? 3 : 1.25; special = 'iaido'; }
    if (m.backstab && c.hits % m.backstab === 0) { crit = true; special = special || 'backstab'; }
    if (m.ambush > 0 && !e.ambushed) { e.ambushed = true; crit = true; mult *= m.ambush; special = 'ambush'; }
    if (o.perfect) { mult *= 2; special = special || 'perfect'; }
    if (e.noCrit && crit) { crit = false; this.emit('mirror'); }
    const per = s.hit * mult * (crit ? s.critMult : 1);
    let total = 0;
    const swings = m.twin && !o.spark ? 2 : 1;
    for (let i = 0; i < swings; i++) {
      const sc = i === 0 ? crit : (!e.noCrit && this.rng() < s.critChance);
      const d = swings === 2 ? s.hit * mult * (sc ? s.critMult : 1) * 0.6 : per;
      total += this.damage(d, { type: o.spark ? 'ap' : s.dmgType, crit: sc, source: 'hit' });
      if (sc) this.onCrit(e);
    }
    this.emit('hit', { dmg: total || per, crit, x, y, auto, special, blocked: total === 0 && per > 0 });
    // after-effects
    if (m.cleave) c.carry += per * m.cleave;
    if (m.consecrate) c.burn = { dps: per * m.consecrate, until: st.clock + 3 };
    if (m.holyCharge) {
      c.holy++;
      if (c.holy >= m.holyCharge) { c.holy = 0; const hd = s.hit * 2.5; this.damage(hd, { type: 'true', source: 'hit', pierce: true }); this.emit('hit', { dmg: hd, crit: true, x: null, y: null, auto, special: 'holy' }); }
    }
    if (m.shieldThrow && c.hits % m.shieldThrow === 0) { const td = s.hit * 2; this.damage(td, { type: 'true', source: 'hit', pierce: true }); this.emit('hit', { dmg: td, crit: false, x: null, y: null, auto, special: 'throw' }); }
    if (special === 'whirl') { const spin = s.hit * 5; this.damage(spin, { type: s.dmgType, crit: true, source: 'hit' }); this.emit('hit', { dmg: spin, crit: true, x: null, y: null, auto, special: 'whirl' }); }
    if (m.lucky && !o.lucky && this.rng() < m.lucky) {
      if (this.rng() < 0.5) this.strike(x, y, auto, { lucky: true });
      else { const g = Math.ceil(goldFor(st.stage, false) * Math.max(0.05, m.pickpocket) * 5 * s.goldMult); st.gold += g; st.stats.goldEarned += g; this.emit('lucky', g); }
    }
    return total;
  }

  onCrit(e) {
    const st = this.st, s = this.stats, m = s.mods;
    st.stats.crits++;
    if (m.pickpocket > 0) {
      const g = Math.ceil(goldFor(st.stage, false) * m.pickpocket * s.goldMult);
      st.gold += g; st.stats.goldEarned += g;
      if (m.purse && this.rng() < 0.01) this.addItem(makeItem(st.stage, this.rng, false, familyOf(st)));
    }
    if (m.shadowstep && e && e.boss && e.stepAdded < 5) { e.timer += 1; e.stepAdded += 1; }
  }

  // Mage family: spend a charge on a bolt.
  castBolt(x, y, auto) {
    const st = this.st, e = st.enemy, c = st.combat, s = this.stats, m = s.mods;
    if (!e || e.hp <= 0) return 0;
    const max = m.charges;
    let spend = 1, mult = 1, special = 'cast';
    if (m.overload && c.charges >= max - 1e-6 && max > 1) { spend = Math.floor(c.charges); mult = 1.6 * spend; special = 'overload'; }
    c.charges -= spend;
    c.hits++;
    let crit = this.rng() < s.critChance;
    if (e.noCrit && crit) { crit = false; this.emit('mirror'); }
    const dmg = s.hit * mult * (crit ? s.critMult : 1);
    const dealt = this.damage(dmg, { type: 'ap', crit, source: 'hit' });
    if (crit) this.onCrit(e);
    this.emit('hit', { dmg: dealt || dmg, crit, x, y, auto, special, blocked: dealt === 0 });
    if (m.split) for (let i = 0; i < m.split; i++) { const f = s.hit * 0.35; this.damage(f, { type: 'ap', source: 'hit' }); this.emit('hit', { dmg: f, crit: false, x: null, y: null, auto: true, special: 'split' }); }
    if (m.chain) { c.carry += dmg * 0.5 * m.chain; this.damage(dmg * 0.2 * m.chain, { type: 'ap', source: 'hit' }); }
    if (m.poisonBolt) c.venom = Math.min(m.venomMax, c.venom + m.poisonBolt);
    if (m.familiarEvery) {
      c.boltCount++;
      if (c.boltCount % m.familiarEvery === 0) {
        c.fams.push({ until: st.clock + 8, born: st.clock });
        while (c.fams.length > m.familiars) c.fams.shift();
        this.emit('familiar', c.fams.length);
      }
    }
    // Mana -> Arcane Bolt
    if (m.manaGain > 0) {
      c.mana += m.manaGain;
      if (c.mana >= 100) {
        c.mana -= 100;
        const cur = st.enemy;
        if (cur && cur.hp > 0 && cur.spawnIn <= 0) {
          c.bolts = (c.bolts || 0) + 1;
          const meteor = m.meteor && c.bolts % 5 === 0;
          const casts = 1 + (m.echo && this.rng() < m.echo ? 1 : 0);
          for (let i = 0; i < casts; i++) {
            const bolt = s.hit / Math.max(1, m.hitMult) * m.boltMult * (meteor ? 3 : 1);
            this.damage(bolt, { type: 'ap', crit: true, source: 'hit' });
            this.emit('hit', { dmg: bolt, crit: true, x: null, y: null, auto, special: meteor ? 'meteor' : i ? 'echo' : 'bolt' });
          }
        }
      }
    }
    return dealt;
  }

  // Apply damage through resistances, wards and bonuses. Returns damage dealt.
  // o: { type: 'ad'|'ap'|'true', crit, source: 'hit'|'dps'|'venom'|'fam'|'burn'|'carry', pierce }
  damage(dmg, o = {}) {
    const e = this.st.enemy;
    if (!e || e.hp <= 0) return 0;
    const s = this.stats;
    if (o.source === 'hit' && e.wardOn && !o.pierce) { this.emit('blocked'); return 0; }
    let d = dmg;
    const type = o.type || 'ap';
    if (type === 'ad') d *= resistMult(e.armor || 0, s.arpen + (o.crit ? e.critPierce || 0 : 0));
    else if (type === 'ap') d *= resistMult(e.mr || 0, s.mpen);
    if (e.boss || e.giant) d *= (e.boss ? s.bossDmgMult : (s.mods.bossDmgPct > 0.3 ? s.bossDmgMult : 1)) * (1 + s.lethal);
    e.hp -= d;
    // Assassin capstone: finish off weakened enemies.
    const ex = s.mods && s.mods.execute;
    if (ex && !e.boss && e.hp > 0 && e.hp < e.maxHp * ex) { e.hp = 0; this.emit('execute'); }
    if (e.hp <= 0) {
      if (s.mods.cleave && o.source === 'hit') this.st.combat.carry += -e.hp;
      this.kill();
    }
    return d;
  }

  kill() {
    const st = this.st, e = st.enemy;
    e.hp = 0;
    let gold = Math.ceil(goldFor(st.stage, e.boss) * this.stats.goldMult * (e.goldMult || 1));
    // Trickster capstone
    if (this.stats.mods && this.stats.mods.jackpot && this.rng() < 0.01) { gold *= 25; this.emit('jackpot', gold); }
    st.gold += gold;
    st.stats.goldEarned += gold;
    st.stats.kills++;
    this.emit('kill', { gold, boss: e.boss, name: e.name });

    const item = e.treasure ? makeItem(st.stage, this.rng, true, familyOf(st)) : rollDrop(st, this.stats, e.boss, this.rng);
    if (item) this.addItem(item);
    if (e.treasure) this.emit('treasure', gold);
    const w = st.combat.wave;
    if (w && e.ambusher && w.left > 0) {
      w.left--;
      if (w.left === 0 && st.clock <= w.until) {
        const bonus = Math.ceil(goldFor(st.stage, false) * 15 * this.stats.goldMult);
        st.gold += bonus; st.stats.goldEarned += bonus;
        this.addItem(makeItem(st.stage, this.rng, false, familyOf(st)));
        this.emit('ambushWon', bonus);
      }
    }

    if (e.boss) {
      st.stats.bosses++;
      this.advance();
    } else {
      st.enemyIdx++;
      if (st.enemyIdx >= stageCount(st.stage)) {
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
    const s = this.stats, m = s.mods, c = st.combat;
    // mage charges recharge
    if (s.mage) c.charges = Math.min(m.charges, (c.charges > m.charges ? m.charges : c.charges) + dt / s.recharge);
    const e = st.enemy;
    if (!e) { this.spawn(); return; }
    if (e.spawnIn > 0) { e.spawnIn -= dt; return; }
    // carried damage (Cleave, Chain Lightning) lands as the next foe arrives
    if (c.carry > 0) { const carry = c.carry; c.carry = 0; this.damage(carry, { type: 'true', source: 'carry' }); if (st.enemy !== e) return; }
    // boss ward phases
    if (e.wardEvery) { const ph = (st.clock - e.born + e.wardEvery - 2) % e.wardEvery; const on = ph < e.wardFor; if (on !== !!e.wardOn) { e.wardOn = on; this.emit('ward', on); } }

    if (s.dps > 0) this.damage(s.dps * dt, { type: 'ap', source: 'dps' });
    if (st.enemy === e && c.venom > 0 && e.hp > 0) this.damage(s.hit * m.venomPct * c.venom * s.poisonMult * dt, { type: 'ap', source: 'venom' });
    if (st.enemy === e && c.burn && c.burn.until > st.clock && e.hp > 0) this.damage(c.burn.dps * dt, { type: 'true', source: 'burn' });
    c.fams = c.fams.filter(f => f.until > st.clock);
    if (st.enemy === e && c.fams.length && e.hp > 0) this.damage(s.hit * 0.45 * (1 + m.famPct) * s.summonMult * c.fams.length * dt, { type: 'ap', source: 'fam' });
    // regeneration (stopped by venom, halved by a big Combo)
    if (st.enemy === e && e.regen > 0 && e.hp > 0 && c.venom <= 0) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * e.regen * dt * (c.combo >= 10 ? 0.5 : 1));

    // buffered taps, Auto and Kindle
    if (c.queued && st.clock >= c.nextAt) { c.queued = false; this.attack(null, null, false, true); }
    if ((st.autoTap || skillActive(st, 'kindle')) && st.hero.cls && st.clock >= c.nextAt) this.attack(null, null, true);
    if (c.combo > 0 && st.clock - c.lastHitAt > 1.2) c.combo = 0;

    const cur = st.enemy;
    if (cur === e && e.treasure && e.hp > 0) {
      e.flee -= dt;
      if (e.flee <= 0) { this.emit('treasureFled'); st.enemyIdx++; if (st.enemyIdx >= stageCount(st.stage)) { st.enemyIdx = 0; if (!st.farming) this.advance(); } this.spawn(RESPAWN_DELAY); return; }
    }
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
        const dmg = this.stats.hit * this.stats.sustained * 5 + this.stats.dps * 5;
        this.damage(dmg, { type: 'true', source: 'hit', pierce: true });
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
    this.st.combat = freshCombat();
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
    st.combat = freshCombat();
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
