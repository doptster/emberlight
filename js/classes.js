// Hero classes, advanced classes and skill trees. Pure data plus a pure
// function that folds a hero's class, advancement and tree into stat mods.
//
// Every path has its own attack rhythm:
//   Swordsman: slow, heavy physical (AD) blows; Mage: magic (AP) bolts from
//   recharging charges; Thief: fast, light physical strikes. Advanced paths
//   specialise further, and skill-tree nodes reshape how attacks behave.

export const ADVANCE_STAGE = 50;
export const AUTO_TAP_RATE = 5; // legacy: Auto now uses each class's own attack rate
export const SP_PER_LEVELS = 10; // 1 skill point per this many hero levels
export const ADVANCE_BONUS_SP = 3;

// Every mod key, with its neutral value. Percent keys are additive bonuses;
// *Mult keys multiply; dmgType is replaced.
export const BASE_MODS = {
  tapPct: 0, dpsPct: 0, goldPct: 0, crit: 0, critMult: 0, bossDmgPct: 0, bossTime: 0,
  cdPct: 0, dropPct: 0, tapMult: 1, dpsMult: 1, goldMult: 1,
  // attack rhythm
  atkRate: 0, hitMult: 1, charges: 0, recharge: 0, sparkMult: 0.3, dmgType: 'ad',
  // class mechanics
  comboMax: 0, comboStep: 0, manaGain: 0, boltMult: 0, pickpocket: 0,
  iaidoEvery: 0, perfect: 0, venomPct: 0, venomMax: 0, poisonBolt: 0, ambush: 0, backstab: 0, lucky: 0,
  holyCharge: 0, familiars: 0, familiarEvery: 0, famPct: 0,
  // attack-reshaping skills
  cleave: 0, riposte: 0, consecrate: 0, shieldThrow: 0, overload: 0, split: 0, chain: 0, twin: 0, shadowstep: 0,
  // capstone flags
  whirlwind: 0, echo: 0, purse: 0, cuts: 0, judgment: 0, meteor: 0, plague: 0, execute: 0, jackpot: 0,
};

// Skill trees are diagrams: each node has a grid position [col, row] on a
// 3-column grid and prerequisites. `req`: every listed node needs 1+ rank.
// `reqAny`: at least one listed node needs 1+ rank.

export const CLASSES = {
  sword: {
    id: 'sword', name: 'Swordsman', icon: '⚔️', family: 'sword',
    blurb: 'Slow, heavy blows that build into a flurry.',
    mechanic: 'Heavy blade: 3 attacks a second at ×1.8 damage (physical). Combo: each hit within 1.2s of the last adds +4%, up to 25 stacks.',
    passive: { atkRate: 3, hitMult: 1.8, comboMax: 25, comboStep: 0.04, dmgType: 'ad' },
    passiveText: ['3 attacks/s · ×1.8 damage', 'Combo up to +100%', 'Physical (AD)'],
    tree: [
      { id: 'blade',  icon: '🗡️', name: 'Blade Mastery', max: 10, pos: [1, 0], req: [],                 mod: { tapPct: 0.15 },     text: '+15% attack damage' },
      { id: 'moment', icon: '🌀', name: 'Momentum',      max: 5,  pos: [0, 1], req: ['blade'],          mod: { comboMax: 5 },      text: '+5 max Combo stacks' },
      { id: 'cleave', icon: '🪓', name: 'Cleave',        max: 4,  pos: [1, 1], req: ['blade'],          mod: { cleave: 0.15 },     text: '15% of each hit (and all overkill) carries into the next foe. Superb in Swarms' },
      { id: 'cry',    icon: '📣', name: 'Battle Cry',    max: 10, pos: [2, 1], req: ['blade'],          mod: { dpsPct: 0.10 },     text: '+10% Kindred damage' },
      { id: 'giant',  icon: '🗿', name: 'Giantslayer',   max: 5,  pos: [0, 2], req: ['moment'],         mod: { bossDmgPct: 0.10 }, text: '+10% damage to bosses' },
      { id: 'riposte',icon: '⚔️', name: 'Riposte',       max: 1,  pos: [1, 2], req: ['cleave'],         mod: { riposte: 6 },       text: 'Every 6th hit is a Riposte for ×3 damage' },
      { id: 'wind',   icon: '💨', name: 'Second Wind',   max: 5,  pos: [2, 2], req: ['cry'],            mod: { cdPct: 0.04 },      text: '-4% skill cooldowns' },
      { id: 'whirl',  icon: '🌪️', name: 'Whirlwind',     max: 1,  pos: [1, 3], req: ['giant', 'wind'],  mod: { whirlwind: 1 },     text: 'Every 10th Combo stack unleashes a spin for 5× damage', capstone: true },
    ],
    advanced: ['samurai', 'crusader'],
  },
  mage: {
    id: 'mage', name: 'Mage', icon: '🔮', family: 'staff',
    blurb: 'Hurls magic bolts from recharging charges, backed by strong Kindred.',
    mechanic: 'Bolts: 3 charges, one recharges every 0.7s. A bolt deals ×3.2 magic damage; with no charge left you cast a weak spark (×0.3). Every 4 bolts fills Mana for an Arcane Bolt (×8).',
    passive: { atkRate: 4, charges: 3, recharge: 0.7, hitMult: 3.2, dmgType: 'ap', manaGain: 25, boltMult: 8, dpsMult: 1.3 },
    passiveText: ['3 bolt charges · ×3.2', 'Arcane Bolt every 4 bolts', 'Magic (AP) · +30% Kindred'],
    tree: [
      { id: 'focus',  icon: '🔷', name: 'Arcane Focus',  max: 10, pos: [1, 0], req: [],                 mod: { tapPct: 0.12 },  text: '+12% bolt damage' },
      { id: 'flow',   icon: '💧', name: 'Mana Flow',     max: 5,  pos: [0, 1], req: ['focus'],          mod: { manaGain: 5 },   text: '+5 mana per bolt' },
      { id: 'spirit', icon: '🔥', name: 'Spirit Bond',   max: 10, pos: [1, 1], req: ['focus'],          mod: { dpsPct: 0.15 },  text: '+15% Kindred damage' },
      { id: 'clar',   icon: '🧘', name: 'Clarity',       max: 5,  pos: [2, 1], req: ['focus'],          mod: { cdPct: 0.04 },   text: '-4% skill cooldowns' },
      { id: 'over',   icon: '⚡', name: 'Overcharge',    max: 8,  pos: [0, 2], req: ['flow'],           mod: { boltMult: 2 },   text: '+2× Arcane Bolt damage' },
      { id: 'overload',icon: '💥', name: 'Overload',     max: 1,  pos: [1, 2], req: ['spirit'],         mod: { overload: 1 },   text: 'When all charges are full, your next bolt spends them all in one huge blast (×1.6 per charge)' },
      { id: 'split',  icon: '🔱', name: 'Split Bolt',    max: 1,  pos: [2, 2], req: ['clar'],           mod: { split: 2 },      text: 'Each bolt forks into 2 extra bolts at 35% damage' },
      { id: 'echo',   icon: '🔁', name: 'Arcane Echo',   max: 1,  pos: [1, 3], req: ['over', 'split'],  mod: { echo: 0.3 },     text: 'Arcane Bolts have a 30% chance to fire twice', capstone: true },
    ],
    advanced: ['wizard', 'witch'],
  },
  thief: {
    id: 'thief', name: 'Thief', icon: '🗡️', family: 'dagger',
    blurb: 'Lightning-fast light strikes, frequent crits, extra gold.',
    mechanic: 'Quick hands: 7 attacks a second at ×0.95 damage (physical), +12% crit. Pickpocket: every crit steals extra gold.',
    passive: { atkRate: 7, hitMult: 0.95, crit: 0.12, goldMult: 1.25, pickpocket: 0.02, dmgType: 'ad' },
    passiveText: ['7 attacks/s · ×0.95 damage', '+12% crit · crits steal gold', 'Physical (AD) · +25% gold'],
    tree: [
      { id: 'knives', icon: '🔪', name: 'Sharp Knives',  max: 10, pos: [1, 0], req: [],                 mod: { tapPct: 0.12 },    text: '+12% attack damage' },
      { id: 'nimble', icon: '🐈', name: 'Nimble',        max: 5,  pos: [0, 1], req: ['knives'],         mod: { crit: 0.015 },     text: '+1.5% crit chance' },
      { id: 'greed',  icon: '💰', name: 'Greed',         max: 10, pos: [1, 1], req: ['knives'],         mod: { goldPct: 0.10 },   text: '+10% gold' },
      { id: 'pocket', icon: '🫳', name: 'Deft Fingers',  max: 5,  pos: [2, 1], req: ['knives'],         mod: { pickpocket: 0.01 }, text: '+1% Pickpocket gold' },
      { id: 'vital',  icon: '🎯', name: 'Vital Strike',  max: 5,  pos: [0, 2], req: ['nimble'],         mod: { critMult: 0.4 },   text: '+0.4× crit damage' },
      { id: 'find',   icon: '🍀', name: 'Lucky Find',    max: 5,  pos: [1, 2], req: ['greed'],          mod: { dropPct: 0.15 },   text: '+15% gear drop chance' },
      { id: 'twin',   icon: '🐍', name: 'Twin Fang',     max: 1,  pos: [2, 2], req: ['pocket'],         mod: { twin: 1 },         text: 'Every attack strikes twice at 60% (two chances to crit)' },
      { id: 'purse',  icon: '👝', name: 'Shadow Purse',  max: 1,  pos: [1, 3], req: ['vital', 'twin'],  mod: { purse: 1 },        text: 'Pickpocket crits have a 1% chance to steal a piece of gear', capstone: true },
    ],
    advanced: ['assassin', 'trickster'],
  },
};

export const ADVANCED = {
  samurai: {
    id: 'samurai', name: 'Samurai', icon: '🏯', base: 'sword',
    blurb: 'Patience, then one perfect cut.',
    mechanic: 'Slow draws: 2 attacks a second at ×2.3 damage. Iaido: every 5th hit is a guaranteed crit (×1.25). Perfect draw: tap right as your blade is ready for ×2.',
    passive: { atkRate: -1, hitMult: 1.3, iaidoEvery: 5, critMult: 1, perfect: 0.15 },
    passiveText: ['2 attacks/s · ×2.3 damage', 'Iaido every 5th hit', 'Perfect-draw taps ×2'],
    tree: [
      { id: 'bushi', icon: '🎌', name: 'Bushido',       max: 5, reqAny: ['giant', 'riposte', 'wind'], pos: [1, 0], mod: { tapPct: 0.25 },   text: '+25% attack damage' },
      { id: 'way',   icon: '☯️', name: 'Way of the Blade', max: 5, req: ['bushi'], pos: [0, 1], mod: { critMult: 0.5 },  text: '+0.5× crit damage' },
      { id: 'flow',  icon: '🍃', name: 'Flowing Step',  max: 4, req: ['bushi'], pos: [2, 1], mod: { perfect: 0.05 },   text: 'Perfect-draw window +0.05s' },
      { id: 'cuts',  icon: '🌸', name: 'Thousand Cuts', max: 1, req: ['way', 'flow'], pos: [1, 2], mod: { cuts: 1 }, text: 'Iaido strikes hit three times', capstone: true },
    ],
  },
  crusader: {
    id: 'crusader', name: 'Crusader', icon: '🛡️', base: 'sword',
    blurb: 'A holy shield against the Hush. Bosses fall before you.',
    mechanic: 'Steady swings: 2.5 attacks a second at ×2.2. Holy charge: every 6th hit cleaves for ×2.5 true damage. +40% boss damage and +8s on every boss timer.',
    passive: { atkRate: -0.5, hitMult: 1.4, holyCharge: 5, bossDmgPct: 0.4, bossTime: 8, dpsMult: 1.15 },
    passiveText: ['2.5 attacks/s · ×2.2', 'Holy cleave every 6th hit', '+40% boss dmg · +8s timer'],
    tree: [
      { id: 'consec', icon: '🔥', name: 'Consecrate',  max: 5, reqAny: ['giant', 'riposte', 'wind'], pos: [1, 0], mod: { consecrate: 0.08 }, text: 'Hits leave holy fire: 8% of the hit per second as true damage' },
      { id: 'might',  icon: '✝️', name: 'Holy Might',  max: 5, req: ['consec'], pos: [0, 1], mod: { bossDmgPct: 0.15 }, text: '+15% boss damage' },
      { id: 'throw',  icon: '🛡️', name: 'Shield Throw', max: 1, req: ['consec'], pos: [2, 1], mod: { shieldThrow: 5 }, text: 'Every 5th hit throws your shield: ×2 true damage that pierces boss wards' },
      { id: 'judge',  icon: '⚖️', name: 'Divine Judgment', max: 1, req: ['might', 'throw'], pos: [1, 2], mod: { judgment: 1 }, text: 'Bosses arrive with 15% of their HP already burned away', capstone: true },
    ],
  },
  wizard: {
    id: 'wizard', name: 'Wizard', icon: '🧙', base: 'mage',
    blurb: 'Master of the arcane. The Kindred burn brighter at your command.',
    mechanic: 'Archmagic: 4 charges recharging every 0.55s, bolts ×2.9. Stronger Arcane Bolts.',
    passive: { charges: 1, recharge: -0.15, hitMult: 0.92, dpsMult: 1.05, boltMult: 4 },
    passiveText: ['4 charges · 0.55s recharge', 'Bolts ×2.9', 'Big Arcane Bolts'],
    tree: [
      { id: 'famil',  icon: '🦉', name: 'Familiar',  max: 5, reqAny: ['over', 'overload', 'split'], pos: [1, 0], mod: { dpsPct: 0.25 }, text: '+25% Kindred damage' },
      { id: 'chain',  icon: '⛓️', name: 'Chain Lightning', max: 2, req: ['famil'], pos: [0, 1], mod: { chain: 1 }, text: 'Bolts bounce to one more foe (50%). In Swarms that hits the next foe' },
      { id: 'ley',    icon: '🌌', name: 'Leyline',   max: 5, req: ['famil'], pos: [2, 1], mod: { manaGain: 5 }, text: '+5 mana per bolt' },
      { id: 'meteor', icon: '☄️', name: 'Meteor',    max: 1, req: ['chain', 'ley'], pos: [1, 2], mod: { meteor: 1 }, text: 'Every 5th Arcane Bolt is a Meteor for 3× damage', capstone: true },
    ],
  },
  witch: {
    id: 'witch', name: 'Witch', icon: '🧪', base: 'mage',
    blurb: 'Poison and familiars. Big health bars melt slowly but surely.',
    mechanic: 'Poison bolts (×2.2) add 3 venom stacks (25% bolt damage per stack per second; max 15). Every 3 bolts summons a familiar that attacks for 8s (max 2). Venom stops regeneration.',
    passive: { recharge: 0.1, hitMult: 0.68, poisonBolt: 3, venomPct: 0.35, venomMax: 15, familiars: 2, familiarEvery: 3 },
    passiveText: ['Poison bolts (+3 venom)', 'Summons familiars', 'Venom stops healing'],
    tree: [
      { id: 'brew',   icon: '🧪', name: 'Potent Brew', max: 5, reqAny: ['over', 'overload', 'split'], pos: [1, 0], mod: { venomPct: 0.05 }, text: '+5% venom damage per stack' },
      { id: 'coven',  icon: '🧹', name: 'Coven',       max: 2, req: ['brew'], pos: [0, 1], mod: { familiars: 1 }, text: '+1 familiar at a time' },
      { id: 'hex',    icon: '🪄', name: 'Hex',         max: 4, req: ['brew'], pos: [2, 1], mod: { famPct: 0.25 }, text: 'Familiars deal +25% damage' },
      { id: 'plague', icon: '☠️', name: 'Plague',      max: 1, req: ['coven', 'hex'], pos: [1, 2], mod: { plague: 1 }, text: 'Half your venom stacks spread to the next foe', capstone: true },
    ],
  },
  assassin: {
    id: 'assassin', name: 'Assassin', icon: '🥷', base: 'thief',
    blurb: 'Strikes from the shadows. The first blow is the deadliest.',
    mechanic: '8 attacks a second. Backstab: every 4th hit is a guaranteed crit. Ambush: the first hit on every foe deals ×4.',
    passive: { atkRate: 1, hitMult: 1.0, ambush: 4, critMult: 2, backstab: 4 },
    passiveText: ['8 attacks/s', 'Backstab every 4th hit', 'Ambush first hit ×4'],
    tree: [
      { id: 'leth',  icon: '🩸', name: 'Lethality',  max: 5, reqAny: ['vital', 'find', 'twin'], pos: [1, 0], mod: { critMult: 0.5 }, text: '+0.5× crit damage' },
      { id: 'mark',  icon: '🎯', name: 'Deathmark',  max: 5, req: ['leth'], pos: [0, 1], mod: { ambush: 1 }, text: '+1× Ambush damage' },
      { id: 'step',  icon: '🌑', name: 'Shadowstep', max: 1, req: ['leth'], pos: [2, 1], mod: { shadowstep: 1 }, text: 'Crits on a boss add +1s to its timer (up to +5s)' },
      { id: 'exec',  icon: '💀', name: 'Execute',    max: 1, req: ['mark', 'step'], pos: [1, 2], mod: { execute: 0.15 }, text: 'Non-boss foes below 15% HP die instantly', capstone: true },
    ],
  },
  trickster: {
    id: 'trickster', name: 'Trickster', icon: '🎭', base: 'thief',
    blurb: 'Luck is a skill. Gold and loot follow you everywhere.',
    mechanic: 'Lucky coin: 15% of hits flip a coin, striking again or paying out gold. +50% gold and gear drops.',
    passive: { goldMult: 1.5, dropPct: 0.5, pickpocket: 0.02, lucky: 0.15 },
    passiveText: ['Lucky coin 15%', '+50% gold', '+50% gear drops'],
    tree: [
      { id: 'misdir',  icon: '🃏', name: 'Misdirection', max: 5, reqAny: ['vital', 'find', 'twin'], pos: [1, 0], mod: { dpsPct: 0.2 }, text: '+20% Kindred damage' },
      { id: 'sleight', icon: '🪙', name: 'Sleight of Hand', max: 5, req: ['misdir'], pos: [0, 1], mod: { lucky: 0.03 }, text: '+3% lucky-coin chance' },
      { id: 'fortune', icon: '🎲', name: 'Fortune',      max: 5, req: ['misdir'], pos: [2, 1], mod: { dropPct: 0.2 }, text: '+20% gear drops' },
      { id: 'jackpot', icon: '🎰', name: 'Jackpot',      max: 1, req: ['sleight', 'fortune'], pos: [1, 2], mod: { jackpot: 1 }, text: '1% of kills pay out 25× gold', capstone: true },
    ],
  },
};

export const classDef = id => CLASSES[id] || null;
export const advDef = id => ADVANCED[id] || null;

// All tree nodes available to a hero, base first, then advanced.
export function treeNodes(hero) {
  const c = classDef(hero.cls);
  if (!c) return [];
  const a = advDef(hero.adv);
  return [...c.tree.map(n => ({ ...n, tier: 'base' })), ...(a ? a.tree.map(n => ({ ...n, tier: 'adv' })) : [])];
}

function addMods(m, mod, times = 1) {
  for (const [k, v] of Object.entries(mod)) {
    if (typeof v === 'string') m[k] = v;
    else if (k === 'tapMult' || k === 'dpsMult' || k === 'goldMult' || k === 'hitMult') m[k] *= Math.pow(v, times);
    else m[k] += v * times;
  }
}

export function classMods(hero) {
  const m = { ...BASE_MODS };
  const c = classDef(hero && hero.cls);
  if (!c) return m;
  addMods(m, c.passive);
  const a = advDef(hero.adv);
  if (a) addMods(m, a.passive);
  for (const n of treeNodes(hero)) {
    const r = Math.min(n.max, hero.tree[n.id] || 0);
    if (r) addMods(m, n.mod, r);
  }
  if (m.iaidoEvery) m.iaidoEvery = Math.max(3, m.iaidoEvery);
  m.recharge = Math.max(0.2, m.recharge);
  return m;
}

export function skillPointsTotal(st) {
  return Math.floor(st.tapLevel / SP_PER_LEVELS) + (st.hero.adv ? ADVANCE_BONUS_SP : 0) + ((st.dev && st.dev.spBonus) || 0);
}
export function skillPointsSpent(hero) {
  return treeNodes(hero).reduce((a, n) => a + Math.min(n.max, hero.tree[n.id] || 0), 0);
}

// Prerequisites a node still needs (names), given the hero's current ranks.
export function missingReqs(hero, node) {
  const has = id => (hero.tree[id] || 0) > 0;
  const all = treeNodes(hero);
  const name = id => (all.find(n => n.id === id) || { name: id }).name;
  const miss = (node.req || []).filter(id => !has(id)).map(name);
  if (node.reqAny && node.reqAny.length && !node.reqAny.some(has)) miss.push(node.reqAny.map(name).join(' or '));
  return miss;
}

export const nodeUnlocked = (hero, node) => missingReqs(hero, node).length === 0;

// True when every ranked node has its prerequisites (old saves may not).
export function treeValid(hero) {
  const nodes = treeNodes(hero);
  const known = new Set(nodes.map(n => n.id));
  for (const [id, r] of Object.entries(hero.tree)) {
    if (!r) continue;
    if (!known.has(id)) return false;
    if (!nodeUnlocked(hero, nodes.find(n => n.id === id))) return false;
  }
  return true;
}
