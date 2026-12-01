// Hero classes, advanced classes and skill trees. Pure data plus a pure
// function that folds a hero's class, advancement and tree into stat mods.

export const ADVANCE_STAGE = 50;
export const AUTO_TAP_RATE = 5; // taps per second when Auto is on
export const SP_PER_LEVELS = 10; // 1 skill point per this many hero levels
export const ADVANCE_BONUS_SP = 3;

// Every mod key, with its neutral value. Percent keys are additive bonuses.
export const BASE_MODS = {
  tapPct: 0, dpsPct: 0, goldPct: 0, crit: 0, critMult: 0, bossDmgPct: 0, bossTime: 0,
  cdPct: 0, dropPct: 0, tapMult: 1, dpsMult: 1, goldMult: 1,
  comboMax: 0, manaGain: 0, boltMult: 0, pickpocket: 0,
  iaidoEvery: 0, venomPct: 0, venomMax: 0, ambush: 0,
  // capstone flags
  whirlwind: 0, echo: 0, purse: 0, cuts: 0, judgment: 0, meteor: 0, plague: 0, execute: 0, jackpot: 0,
};

// Skill trees are diagrams: each node has a grid position [col, row] on a
// 3-column grid and prerequisites. `req`: every listed node needs 1+ rank.
// `reqAny`: at least one listed node needs 1+ rank.

export const CLASSES = {
  sword: {
    id: 'sword', name: 'Swordsman', icon: '⚔️', family: 'sword',
    blurb: 'A steady blade. Strong taps that grow stronger in a flurry.',
    mechanic: 'Combo: taps less than 1.2s apart build Combo stacks. Each stack adds +2% tap damage, up to 25 stacks.',
    passive: { tapMult: 1.25, comboMax: 25 },
    passiveText: ['+25% tap damage', 'Combo stacks up to 25 (+50%)'],
    tree: [
      { id: 'blade',  icon: '🗡️', name: 'Blade Mastery', max: 10, pos: [1, 0], req: [],                 mod: { tapPct: 0.15 },     text: '+15% tap damage' },
      { id: 'moment', icon: '🌀', name: 'Momentum',      max: 5,  pos: [0, 1], req: ['blade'],          mod: { comboMax: 5 },      text: '+5 max Combo stacks' },
      { id: 'edge',   icon: '✴️', name: 'Keen Edge',     max: 5,  pos: [1, 1], req: ['blade'],          mod: { crit: 0.01 },       text: '+1% crit chance' },
      { id: 'cry',    icon: '📣', name: 'Battle Cry',    max: 10, pos: [2, 1], req: ['blade'],          mod: { dpsPct: 0.10 },     text: '+10% Kindred damage' },
      { id: 'giant',  icon: '🗿', name: 'Giantslayer',   max: 5,  pos: [0, 2], req: ['moment'],         mod: { bossDmgPct: 0.10 }, text: '+10% damage to bosses' },
      { id: 'temper', icon: '🔨', name: 'Tempered Steel', max: 5, pos: [1, 2], req: ['edge'],           mod: { critMult: 0.3 },    text: '+0.3× crit damage' },
      { id: 'wind',   icon: '💨', name: 'Second Wind',   max: 5,  pos: [2, 2], req: ['cry'],            mod: { cdPct: 0.04 },      text: '-4% skill cooldowns' },
      { id: 'whirl',  icon: '🌪️', name: 'Whirlwind',     max: 1,  pos: [1, 3], req: ['giant', 'wind'],  mod: { whirlwind: 1 },     text: 'Every 10th Combo stack unleashes a spin for 5× tap damage', capstone: true },
    ],
    advanced: ['samurai', 'crusader'],
  },
  mage: {
    id: 'mage', name: 'Mage', icon: '🔮', family: 'staff',
    blurb: 'Channels the Kindred. Every tap gathers mana for a devastating bolt.',
    mechanic: 'Mana: each tap gives 10 mana. At 100 mana an Arcane Bolt fires for 8× tap damage.',
    passive: { tapMult: 0.9, dpsMult: 1.3, manaGain: 10, boltMult: 8 },
    passiveText: ['+30% Kindred damage', '-10% tap damage', 'Arcane Bolt every 10 taps'],
    tree: [
      { id: 'focus',  icon: '🔷', name: 'Arcane Focus',  max: 10, pos: [1, 0], req: [],                 mod: { tapPct: 0.12 },  text: '+12% tap damage' },
      { id: 'flow',   icon: '💧', name: 'Mana Flow',     max: 5,  pos: [0, 1], req: ['focus'],          mod: { manaGain: 2 },   text: '+2 mana per tap' },
      { id: 'spirit', icon: '🔥', name: 'Spirit Bond',   max: 10, pos: [1, 1], req: ['focus'],          mod: { dpsPct: 0.15 },  text: '+15% Kindred damage' },
      { id: 'clar',   icon: '🧘', name: 'Clarity',       max: 5,  pos: [2, 1], req: ['focus'],          mod: { cdPct: 0.04 },   text: '-4% skill cooldowns' },
      { id: 'over',   icon: '⚡', name: 'Overcharge',    max: 8,  pos: [0, 2], req: ['flow'],           mod: { boltMult: 2 },   text: '+2× Arcane Bolt damage' },
      { id: 'warp',   icon: '⏳', name: 'Time Warp',     max: 5,  pos: [1, 2], req: ['spirit'],         mod: { bossTime: 1 },   text: '+1s boss timer' },
      { id: 'insight',icon: '👁️', name: 'Insight',       max: 5,  pos: [2, 2], req: ['clar'],           mod: { crit: 0.01 },    text: '+1% crit chance' },
      { id: 'echo',   icon: '🔁', name: 'Arcane Echo',   max: 1,  pos: [1, 3], req: ['over', 'insight'], mod: { echo: 0.3 },   text: 'Arcane Bolts have a 30% chance to fire twice', capstone: true },
    ],
    advanced: ['wizard', 'witch'],
  },
  thief: {
    id: 'thief', name: 'Thief', icon: '🗡️', family: 'dagger',
    blurb: 'Quick hands, sharp eyes. Crits often and pockets extra gold.',
    mechanic: 'Pickpocket: every crit steals extra gold worth 3% of a kill.',
    passive: { crit: 0.08, goldMult: 1.25, pickpocket: 0.03 },
    passiveText: ['+8% crit chance', '+25% gold', 'Crits steal gold'],
    tree: [
      { id: 'knives', icon: '🔪', name: 'Sharp Knives',  max: 10, pos: [1, 0], req: [],                 mod: { tapPct: 0.12 },    text: '+12% tap damage' },
      { id: 'nimble', icon: '🐈', name: 'Nimble',        max: 5,  pos: [0, 1], req: ['knives'],         mod: { crit: 0.015 },     text: '+1.5% crit chance' },
      { id: 'greed',  icon: '💰', name: 'Greed',         max: 10, pos: [1, 1], req: ['knives'],         mod: { goldPct: 0.10 },   text: '+10% gold' },
      { id: 'pocket', icon: '🫳', name: 'Deft Fingers',  max: 5,  pos: [2, 1], req: ['knives'],         mod: { pickpocket: 0.02 }, text: '+2% Pickpocket gold' },
      { id: 'vital',  icon: '🎯', name: 'Vital Strike',  max: 5,  pos: [0, 2], req: ['nimble'],         mod: { critMult: 0.4 },   text: '+0.4× crit damage' },
      { id: 'find',   icon: '🍀', name: 'Lucky Find',    max: 5,  pos: [1, 2], req: ['greed'],          mod: { dropPct: 0.15 },   text: '+15% gear drop chance' },
      { id: 'fleet',  icon: '👟', name: 'Fleet Foot',    max: 5,  pos: [2, 2], req: ['pocket'],         mod: { cdPct: 0.04 },     text: '-4% skill cooldowns' },
      { id: 'purse',  icon: '👝', name: 'Shadow Purse',  max: 1,  pos: [1, 3], req: ['vital', 'fleet'], mod: { purse: 1 },        text: 'Pickpocket crits have a 1% chance to steal a piece of gear', capstone: true },
    ],
    advanced: ['assassin', 'trickster'],
  },
};

export const ADVANCED = {
  samurai: {
    id: 'samurai', name: 'Samurai', icon: '🏯', base: 'sword',
    blurb: 'Patience, then one perfect cut.',
    mechanic: 'Iaido: every 8th tap is a guaranteed crit that deals double crit damage.',
    passive: { critMult: 1, iaidoEvery: 8, tapMult: 1.2 },
    passiveText: ['+1× crit damage', '+20% tap damage', 'Iaido strike every 8 taps'],
    tree: [
      { id: 'bushi', icon: '🎌', name: 'Bushido', max: 5, pos: [1, 0], reqAny: ['giant', 'temper', 'wind'], mod: { tapPct: 0.25 }, text: '+25% tap damage' },
      { id: 'way', icon: '☯️', name: 'Way of the Blade', max: 5, pos: [0, 1], req: ['bushi'], mod: { critMult: 0.5 }, text: '+0.5× crit damage' },
      { id: 'draw', icon: '⚡', name: 'Swift Draw', max: 4, pos: [2, 1], req: ['bushi'], mod: { iaidoEvery: -1 }, text: 'Iaido 1 tap sooner' },
      { id: 'cuts', icon: '🌸', name: 'Thousand Cuts', max: 1, pos: [1, 2], req: ['way', 'draw'], mod: { cuts: 1 }, text: 'Iaido strikes hit three times', capstone: true },
    ],
  },
  crusader: {
    id: 'crusader', name: 'Crusader', icon: '🛡️', base: 'sword',
    blurb: 'A holy shield against the Hush. Bosses fall before you.',
    mechanic: 'Holy Oath: +40% damage to bosses and +8s on every boss timer.',
    passive: { bossDmgPct: 0.4, bossTime: 8, dpsMult: 1.15 },
    passiveText: ['+40% boss damage', '+8s boss timer', '+15% Kindred damage'],
    tree: [
      { id: 'aegis', icon: '🛡️', name: 'Aegis', max: 5, pos: [1, 0], reqAny: ['giant', 'temper', 'wind'], mod: { dpsPct: 0.2 }, text: '+20% Kindred damage' },
      { id: 'might', icon: '✝️', name: 'Holy Might', max: 5, pos: [0, 1], req: ['aegis'], mod: { bossDmgPct: 0.15 }, text: '+15% boss damage' },
      { id: 'bulw', icon: '🏰', name: 'Bulwark', max: 5, pos: [2, 1], req: ['aegis'], mod: { bossTime: 2 }, text: '+2s boss timer' },
      { id: 'judge', icon: '⚖️', name: 'Divine Judgment', max: 1, pos: [1, 2], req: ['might', 'bulw'], mod: { judgment: 1 }, text: 'Bosses arrive with 15% of their HP already burned away', capstone: true },
    ],
  },
  wizard: {
    id: 'wizard', name: 'Wizard', icon: '🧙', base: 'mage',
    blurb: 'Master of the arcane. The Kindred burn brighter at your command.',
    mechanic: 'Archmagic: Kindred damage ×1.28 and Arcane Bolts deal 50% more.',
    passive: { dpsMult: 1.28, boltMult: 4 },
    passiveText: ['Kindred damage ×1.28', 'Stronger Arcane Bolts'],
    tree: [
      { id: 'famil', icon: '🦉', name: 'Familiar', max: 5, pos: [1, 0], reqAny: ['over', 'warp', 'insight'], mod: { dpsPct: 0.25 }, text: '+25% Kindred damage' },
      { id: 'arch', icon: '📜', name: 'Archmage', max: 5, pos: [0, 1], req: ['famil'], mod: { boltMult: 3 }, text: '+3× Arcane Bolt damage' },
      { id: 'ley', icon: '🌌', name: 'Leyline', max: 5, pos: [2, 1], req: ['famil'], mod: { manaGain: 3 }, text: '+3 mana per tap' },
      { id: 'meteor', icon: '☄️', name: 'Meteor', max: 1, pos: [1, 2], req: ['arch', 'ley'], mod: { meteor: 1 }, text: 'Every 5th Arcane Bolt is a Meteor for 3× damage', capstone: true },
    ],
  },
  witch: {
    id: 'witch', name: 'Witch', icon: '🧪', base: 'mage',
    blurb: 'Brews and hexes. Every tap leaves venom that keeps burning.',
    mechanic: 'Venom: each tap adds a stack (max 15). Every stack deals 25% tap damage per second until the enemy falls.',
    passive: { venomPct: 0.25, venomMax: 15, tapMult: 1.1 },
    passiveText: ['Venom stacks (25% tap/s each)', '+10% tap damage'],
    tree: [
      { id: 'hex', icon: '🪄', name: 'Hexweave', max: 5, pos: [1, 0], reqAny: ['over', 'warp', 'insight'], mod: { tapPct: 0.2 }, text: '+20% tap damage' },
      { id: 'brew', icon: '🧪', name: 'Potent Brew', max: 5, pos: [0, 1], req: ['hex'], mod: { venomPct: 0.05 }, text: '+5% venom per stack' },
      { id: 'caul', icon: '🫕', name: 'Cauldron', max: 5, pos: [2, 1], req: ['hex'], mod: { venomMax: 3 }, text: '+3 max venom stacks' },
      { id: 'plague', icon: '☠️', name: 'Plague', max: 1, pos: [1, 2], req: ['brew', 'caul'], mod: { plague: 1 }, text: 'Half your Venom stacks spread to the next enemy', capstone: true },
    ],
  },
  assassin: {
    id: 'assassin', name: 'Assassin', icon: '🥷', base: 'thief',
    blurb: 'Strikes from the shadows. The first blow is the deadliest.',
    mechanic: 'Ambush: the first hit on every enemy is a crit dealing 5× extra damage.',
    passive: { ambush: 5, critMult: 2 },
    passiveText: ['Ambush first hit ×5', '+2× crit damage'],
    tree: [
      { id: 'leth', icon: '🩸', name: 'Lethality', max: 5, pos: [1, 0], reqAny: ['vital', 'find', 'fleet'], mod: { critMult: 0.5 }, text: '+0.5× crit damage' },
      { id: 'mark', icon: '🎯', name: 'Deathmark', max: 5, pos: [0, 1], req: ['leth'], mod: { ambush: 1 }, text: '+1× Ambush damage' },
      { id: 'shad', icon: '🌑', name: 'Shadowstep', max: 5, pos: [2, 1], req: ['leth'], mod: { crit: 0.02 }, text: '+2% crit chance' },
      { id: 'exec', icon: '💀', name: 'Execute', max: 1, pos: [1, 2], req: ['mark', 'shad'], mod: { execute: 0.15 }, text: 'Non-boss enemies below 15% HP die instantly', capstone: true },
    ],
  },
  trickster: {
    id: 'trickster', name: 'Trickster', icon: '🎭', base: 'thief',
    blurb: 'Luck is a skill. Gold and loot follow you everywhere.',
    mechanic: 'Fortune: +50% gold, +50% gear drops and double Pickpocket gold.',
    passive: { goldMult: 1.5, dropPct: 0.5, pickpocket: 0.03 },
    passiveText: ['+50% gold', '+50% gear drops', 'Double Pickpocket'],
    tree: [
      { id: 'misdir', icon: '🃏', name: 'Misdirection', max: 5, pos: [1, 0], reqAny: ['vital', 'find', 'fleet'], mod: { dpsPct: 0.2 }, text: '+20% Kindred damage' },
      { id: 'sleight', icon: '🪙', name: 'Sleight of Hand', max: 5, pos: [0, 1], req: ['misdir'], mod: { goldPct: 0.2 }, text: '+20% gold' },
      { id: 'fortune', icon: '🎲', name: 'Fortune', max: 5, pos: [2, 1], req: ['misdir'], mod: { dropPct: 0.2 }, text: '+20% gear drops' },
      { id: 'jackpot', icon: '🎰', name: 'Jackpot', max: 1, pos: [1, 2], req: ['sleight', 'fortune'], mod: { jackpot: 1 }, text: '1% of kills pay out 25× gold', capstone: true },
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
    if (k === 'tapMult' || k === 'dpsMult' || k === 'goldMult') m[k] *= Math.pow(v, times);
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
  if (m.iaidoEvery) m.iaidoEvery = Math.max(4, m.iaidoEvery);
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
