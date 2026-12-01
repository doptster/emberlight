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
};

export const CLASSES = {
  sword: {
    id: 'sword', name: 'Swordsman', icon: '⚔️', family: 'sword',
    blurb: 'A steady blade. Strong taps that grow stronger in a flurry.',
    mechanic: 'Combo: taps less than 1.2s apart build Combo stacks. Each stack adds +2% tap damage, up to 25 stacks.',
    passive: { tapMult: 1.25, comboMax: 25 },
    passiveText: ['+25% tap damage', 'Combo stacks up to 25 (+50%)'],
    tree: [
      { id: 'blade',  name: 'Blade Mastery', max: 10, mod: { tapPct: 0.15 },     text: '+15% tap damage' },
      { id: 'moment', name: 'Momentum',      max: 5,  mod: { comboMax: 5 },      text: '+5 max Combo stacks' },
      { id: 'cry',    name: 'Battle Cry',    max: 10, mod: { dpsPct: 0.10 },     text: '+10% Kindred damage' },
      { id: 'edge',   name: 'Keen Edge',     max: 5,  mod: { crit: 0.01 },       text: '+1% crit chance' },
      { id: 'giant',  name: 'Giantslayer',   max: 5,  mod: { bossDmgPct: 0.10 }, text: '+10% damage to bosses' },
      { id: 'wind',   name: 'Second Wind',   max: 5,  mod: { cdPct: 0.04 },      text: '-4% skill cooldowns' },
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
      { id: 'focus',  name: 'Arcane Focus',  max: 10, mod: { tapPct: 0.12 },  text: '+12% tap damage' },
      { id: 'flow',   name: 'Mana Flow',     max: 5,  mod: { manaGain: 2 },   text: '+2 mana per tap' },
      { id: 'over',   name: 'Overcharge',    max: 8,  mod: { boltMult: 2 },   text: '+2× Arcane Bolt damage' },
      { id: 'spirit', name: 'Spirit Bond',   max: 10, mod: { dpsPct: 0.15 },  text: '+15% Kindred damage' },
      { id: 'warp',   name: 'Time Warp',     max: 5,  mod: { bossTime: 1 },   text: '+1s boss timer' },
      { id: 'clar',   name: 'Clarity',       max: 5,  mod: { cdPct: 0.04 },   text: '-4% skill cooldowns' },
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
      { id: 'knives', name: 'Sharp Knives',  max: 10, mod: { tapPct: 0.12 },   text: '+12% tap damage' },
      { id: 'greed',  name: 'Greed',         max: 10, mod: { goldPct: 0.10 },  text: '+10% gold' },
      { id: 'pocket', name: 'Deft Fingers',  max: 5,  mod: { pickpocket: 0.02 }, text: '+2% Pickpocket gold' },
      { id: 'vital',  name: 'Vital Strike',  max: 5,  mod: { critMult: 0.4 },  text: '+0.4× crit damage' },
      { id: 'nimble', name: 'Nimble',        max: 5,  mod: { crit: 0.015 },    text: '+1.5% crit chance' },
      { id: 'find',   name: 'Lucky Find',    max: 5,  mod: { dropPct: 0.15 },  text: '+15% gear drop chance' },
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
      { id: 'way',   name: 'Way of the Blade', max: 5, mod: { critMult: 0.5 }, text: '+0.5× crit damage' },
      { id: 'draw',  name: 'Swift Draw',       max: 4, mod: { iaidoEvery: -1 }, text: 'Iaido 1 tap sooner' },
      { id: 'bushi', name: 'Bushido',          max: 5, mod: { tapPct: 0.25 },  text: '+25% tap damage' },
    ],
  },
  crusader: {
    id: 'crusader', name: 'Crusader', icon: '🛡️', base: 'sword',
    blurb: 'A holy shield against the Hush. Bosses fall before you.',
    mechanic: 'Holy Oath: +40% damage to bosses and +8s on every boss timer.',
    passive: { bossDmgPct: 0.4, bossTime: 8, dpsMult: 1.15 },
    passiveText: ['+40% boss damage', '+8s boss timer', '+15% Kindred damage'],
    tree: [
      { id: 'might',  name: 'Holy Might', max: 5, mod: { bossDmgPct: 0.15 }, text: '+15% boss damage' },
      { id: 'bulw',   name: 'Bulwark',    max: 5, mod: { bossTime: 2 },      text: '+2s boss timer' },
      { id: 'aegis',  name: 'Aegis',      max: 5, mod: { dpsPct: 0.2 },      text: '+20% Kindred damage' },
    ],
  },
  wizard: {
    id: 'wizard', name: 'Wizard', icon: '🧙', base: 'mage',
    blurb: 'Master of the arcane. The Kindred burn brighter at your command.',
    mechanic: 'Archmagic: Kindred damage ×1.35 and Arcane Bolts deal 50% more.',
    passive: { dpsMult: 1.35, boltMult: 4 },
    passiveText: ['Kindred damage ×1.35', 'Stronger Arcane Bolts'],
    tree: [
      { id: 'arch',  name: 'Archmage', max: 5, mod: { boltMult: 3 },  text: '+3× Arcane Bolt damage' },
      { id: 'ley',   name: 'Leyline',  max: 5, mod: { manaGain: 3 },  text: '+3 mana per tap' },
      { id: 'famil', name: 'Familiar', max: 5, mod: { dpsPct: 0.25 }, text: '+25% Kindred damage' },
    ],
  },
  witch: {
    id: 'witch', name: 'Witch', icon: '🧪', base: 'mage',
    blurb: 'Brews and hexes. Every tap leaves venom that keeps burning.',
    mechanic: 'Venom: each tap adds a stack (max 15). Every stack deals 25% tap damage per second until the enemy falls.',
    passive: { venomPct: 0.25, venomMax: 15, tapMult: 1.1 },
    passiveText: ['Venom stacks (25% tap/s each)', '+10% tap damage'],
    tree: [
      { id: 'brew',  name: 'Potent Brew', max: 5, mod: { venomPct: 0.05 }, text: '+5% venom per stack' },
      { id: 'caul',  name: 'Cauldron',    max: 5, mod: { venomMax: 3 },    text: '+3 max venom stacks' },
      { id: 'hex',   name: 'Hexweave',    max: 5, mod: { tapPct: 0.2 },    text: '+20% tap damage' },
    ],
  },
  assassin: {
    id: 'assassin', name: 'Assassin', icon: '🥷', base: 'thief',
    blurb: 'Strikes from the shadows. The first blow is the deadliest.',
    mechanic: 'Ambush: the first hit on every enemy is a crit dealing 5× extra damage.',
    passive: { ambush: 5, critMult: 2 },
    passiveText: ['Ambush first hit ×5', '+2× crit damage'],
    tree: [
      { id: 'mark',  name: 'Deathmark',  max: 5, mod: { ambush: 1 },     text: '+1× Ambush damage' },
      { id: 'shad',  name: 'Shadowstep', max: 5, mod: { crit: 0.02 },    text: '+2% crit chance' },
      { id: 'leth',  name: 'Lethality',  max: 5, mod: { critMult: 0.5 }, text: '+0.5× crit damage' },
    ],
  },
  trickster: {
    id: 'trickster', name: 'Trickster', icon: '🎭', base: 'thief',
    blurb: 'Luck is a skill. Gold and loot follow you everywhere.',
    mechanic: 'Fortune: +50% gold, +50% gear drops and double Pickpocket gold.',
    passive: { goldMult: 1.5, dropPct: 0.5, pickpocket: 0.03 },
    passiveText: ['+50% gold', '+50% gear drops', 'Double Pickpocket'],
    tree: [
      { id: 'sleight', name: 'Sleight of Hand', max: 5, mod: { goldPct: 0.2 }, text: '+20% gold' },
      { id: 'fortune', name: 'Fortune',         max: 5, mod: { dropPct: 0.2 }, text: '+20% gear drops' },
      { id: 'misdir',  name: 'Misdirection',    max: 5, mod: { dpsPct: 0.2 },  text: '+20% Kindred damage' },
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
  return Math.floor(st.tapLevel / SP_PER_LEVELS) + (st.hero.adv ? ADVANCE_BONUS_SP : 0);
}
export function skillPointsSpent(hero) {
  return Object.values(hero.tree).reduce((a, b) => a + b, 0);
}
