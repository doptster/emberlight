// Static game data for Emberlight. Pure constants, no DOM.

export const SAVE_KEY = 'emberlight.save.v1';
export const SAVE_VERSION = 3;

export const ENEMIES_PER_STAGE = 10;
export const BOSS_EVERY = 5;
export const BASE_BOSS_TIME = 30;
export const RESPAWN_DELAY = 0.2; // seconds between enemies
export const DAWN_UNLOCK_STAGE = 60;
export const INVENTORY_CAP = 20;
export const BASE_OFFLINE_EFF = 0.6;
export const BASE_OFFLINE_CAP_H = 12;

export const REGIONS = [
  { name: 'Ashen Meadow',    from: 1,   sky: ['#2a1d2e', '#5a3b3a'], fog: '#b9a7a0', accent: '#ffb35c' },
  { name: 'Drowned Bells',   from: 26,  sky: ['#10222e', '#2d4a57'], fog: '#9fc3c9', accent: '#7fe0ff' },
  { name: 'Glass Forest',    from: 51,  sky: ['#14261c', '#2f5140'], fog: '#b7e3c6', accent: '#a6ff9e' },
  { name: 'Clockless Tower', from: 76,  sky: ['#241a33', '#4a3866'], fog: '#c8b6ef', accent: '#d9a6ff' },
  { name: 'Lightless Sea',   from: 101, sky: ['#070d1f', '#16244a'], fog: '#8496c9', accent: '#6fa8ff' },
  { name: 'The Hush Heart',  from: 151, sky: ['#050307', '#1d0f1c'], fog: '#6d5470', accent: '#ff5c8a' },
];

export const ENEMY_KINDS = [
  { name: 'Wisp', eyes: 2 },
  { name: 'Shade', eyes: 2 },
  { name: 'Lurker', eyes: 3 },
  { name: 'Murmur', eyes: 1 },
  { name: 'Drifter', eyes: 2 },
  { name: 'Hollow', eyes: 4 },
];

export const BOSS_NAMES = [
  'The Grey Shepherd', 'Bellmouth', 'Widow of Ash', 'The Quiet Tide', 'Glassjaw Matron',
  'Old Unlit', 'The Clockeater', 'Moonless Heron', 'Mother Murk', 'The Drowned Choir',
  'Hushwyrm', 'The Last Shadow',
];

// Kindred: fire spirits that deal damage per second.
export const KINDRED = [
  { id: 'moth',   name: 'Moth Scout',    icon: '🦋', cost: 50,     dps: 5 },
  { id: 'candle', name: 'Candle Knight', icon: '🕯️', cost: 700,    dps: 40 },
  { id: 'toad',   name: 'Forge Toad',    icon: '🐸', cost: 1.1e4,  dps: 330 },
  { id: 'owl',    name: 'Comet Owl',     icon: '🦉', cost: 1.9e5,  dps: 3.0e3 },
  { id: 'fox',    name: 'Ember Fox',     icon: '🦊', cost: 3.6e6,  dps: 3.0e4 },
  { id: 'golem',  name: 'Hearth Golem',  icon: '🗿', cost: 7.5e7,  dps: 3.2e5 },
  { id: 'stag',   name: 'Aurora Stag',   icon: '🦌', cost: 1.8e9,  dps: 3.8e6 },
  { id: 'whale',  name: 'Star Whale',    icon: '🐋', cost: 5.0e10, dps: 5.0e7 },
];

export const KINDRED_COST_GROWTH = 1.075;
export const TAP_COST_BASE = 5;
export const TAP_COST_GROWTH = 1.068;

// Level milestones that multiply a Kindred's damage.
export const MILESTONES = [
  [10, 2], [25, 2], [50, 2], [75, 2], [100, 3], [150, 2], [200, 3], [250, 2], [300, 3],
  [400, 3], [500, 4], [600, 3], [700, 3], [800, 3], [900, 3], [1000, 5],
];

export const SKILLS = [
  { id: 'burst',  name: 'Flare Burst', icon: '💥', unlock: 3,  cooldown: 60,  duration: 0,
    desc: 'Instantly deal 25× tap damage + 5s of Kindred damage.' },
  { id: 'rain',   name: 'Ember Rain',  icon: '🪙', unlock: 8,  cooldown: 180, duration: 30,
    desc: 'Gold from kills ×3 for 30s.' },
  { id: 'kindle', name: 'Kindle',      icon: '🔥', unlock: 15, cooldown: 240, duration: 30,
    desc: 'For 30s your hero attacks automatically at double speed (mages recharge twice as fast).' },
  { id: 'song',   name: 'Hearthsong',  icon: '🎶', unlock: 25, cooldown: 300, duration: 30,
    desc: 'Kindred damage ×2 for 30s.' },
];

export const RARITIES = [
  { id: 'common', name: 'Common', color: '#c9c2b8', weight: 70, mult: 1,   stats: 1 },
  { id: 'rare',   name: 'Rare',   color: '#6fb7ff', weight: 22, mult: 1.8, stats: 2 },
  { id: 'epic',   name: 'Epic',   color: '#c58cff', weight: 7,  mult: 3,   stats: 2 },
  { id: 'mythic', name: 'Mythic', color: '#ffb347', weight: 1,  mult: 5,   stats: 3 },
];

// RPG gear. Each slot has a guaranteed primary stat (by weapon family);
// rarer items roll extras, weighted toward stats that suit the family.
export const SLOTS = [
  { id: 'weapon', name: 'Weapon', icon: '🗡️', primary: { sword: 'ad', staff: 'ap', dagger: 'ad' } },
  { id: 'helmet', name: 'Helmet', icon: '⛑️', primary: { sword: 'critDmg', staff: 'mpen', dagger: 'crit' } },
  { id: 'armor',  name: 'Armor',  icon: '🥋', primary: { sword: 'summon', staff: 'summon', dagger: 'summon' } },
  { id: 'boots',  name: 'Boots',  icon: '🥾', primary: { sword: 'aspd', staff: 'aspd', dagger: 'aspd' } },
  { id: 'ring',   name: 'Ring',   icon: '💍', primary: null },
];

// Item nouns by slot and by the hero's weapon family.
export const ITEM_NOUNS = {
  weapon: { sword: ['Longsword', 'Broadsword', 'Saber'], staff: ['Staff', 'Wand', 'Scepter'], dagger: ['Dagger', 'Kris', 'Stiletto'] },
  helmet: { sword: ['Helm', 'Barbute', 'Sallet'], staff: ['Hat', 'Hood', 'Circlet'], dagger: ['Cowl', 'Hood', 'Mask'] },
  armor:  { sword: ['Cuirass', 'Hauberk', 'Plate'], staff: ['Robe', 'Vestment', 'Mantle'], dagger: ['Jerkin', 'Leathers', 'Vest'] },
  boots:  { sword: ['Greaves', 'Sabatons', 'Boots'], staff: ['Slippers', 'Sandals', 'Boots'], dagger: ['Treads', 'Soft Boots', 'Wraps'] },
  ring:   { sword: ['Signet', 'Band', 'Ring'], staff: ['Ring', 'Loop', 'Band'], dagger: ['Ring', 'Band', 'Signet'] },
};

export const ITEM_ADJ = {
  common: ['Iron', 'Leather', 'Worn', 'Plain'],
  rare: ['Steel', 'Silver', 'Hardened', 'Fine'],
  epic: ['Mithril', 'Runed', 'Starlit', 'Gilded'],
  mythic: ['Dawnforged', 'Everlit', 'Sunborn', 'Kingsbane'],
};

// Old v1 gear slots map onto the new ones when a save is migrated.
export const LEGACY_SLOT_MAP = { wick: 'weapon', glass: 'helmet', chain: 'armor', charm: 'ring' };

// Gear stats (League-style). Base value at rarity mult 1, stage 1.
//   ad / ap     attack damage / ability power (physical vs magic hits)
//   arpen/mpen  ignore a share of enemy Armor / Magic Resist
//   aspd        attack speed (blades swing faster, mages recharge faster)
//   lethal      bonus damage vs Giants, elites and bosses
//   summon      Kindred and familiar damage; poison: venom/poison damage
export const GEAR_STATS = [
  { id: 'ad',      name: 'Attack Damage',   short: 'AD',    base: 0.15,  pct: true },
  { id: 'ap',      name: 'Ability Power',   short: 'AP',    base: 0.15,  pct: true },
  { id: 'aspd',    name: 'Attack Speed',    short: 'AS',    base: 0.06,  pct: true, cap: 1.0, flat: true },
  { id: 'crit',    name: 'Crit Chance',     short: 'Crit',  base: 0.012, pct: true, cap: 0.35, flat: true },
  { id: 'critDmg', name: 'Crit Damage',     short: 'CDmg',  base: 0.3,   pct: false, unit: '×' },
  { id: 'arpen',   name: 'Armor Pen',       short: 'ArPen', base: 0.06,  pct: true, cap: 0.6, flat: true },
  { id: 'mpen',    name: 'Magic Pen',       short: 'MPen',  base: 0.06,  pct: true, cap: 0.6, flat: true },
  { id: 'lethal',  name: 'Lethality',       short: 'Leth',  base: 0.10,  pct: true },
  { id: 'summon',  name: 'Summon Power',    short: 'Summ',  base: 0.15,  pct: true },
  { id: 'poison',  name: 'Poison Power',    short: 'Pois',  base: 0.15,  pct: true },
  { id: 'gold',    name: 'Gold Find',       short: 'Gold',  base: 0.12,  pct: true },
  { id: 'boss',    name: 'Boss Time',       short: 'Boss',  base: 0.8,   pct: false, unit: 's', cap: 8, flat: true },
];

// How often each stat rolls as an extra, per weapon family (class affinity).
export const FAMILY_STATS = {
  sword:  { ad: 5, arpen: 3, critDmg: 3, lethal: 2, aspd: 1, crit: 1, summon: 1, gold: 1, boss: 1 },
  staff:  { ap: 5, mpen: 3, aspd: 2, summon: 3, poison: 2, crit: 0.5, gold: 1, boss: 1 },
  dagger: { aspd: 3, crit: 4, lethal: 3, ad: 2, critDmg: 2, arpen: 1, gold: 2, summon: 0.5 },
};

// Each path's favourite stats: marked ★ on items, weighted up when scoring.
export const PREFERRED = {
  sword: ['ad', 'arpen', 'critDmg'], samurai: ['ad', 'critDmg', 'crit'], crusader: ['ad', 'lethal', 'boss'],
  mage: ['ap', 'aspd', 'mpen'], wizard: ['ap', 'mpen', 'aspd'], witch: ['summon', 'poison', 'ap'],
  thief: ['aspd', 'crit', 'gold'], assassin: ['lethal', 'crit', 'aspd'], trickster: ['gold', 'aspd', 'crit'],
};
// Stats that do nothing for a family (scored near zero for it).
export const USELESS = { sword: ['ap', 'mpen', 'poison'], staff: ['ad', 'arpen', 'critDmg'], dagger: ['ap', 'mpen', 'poison'] };

// Relics bought with Starshards after a Dawn.
export const RELICS = [
  { id: 'heart',  name: 'Ember Heart',   icon: '❤️‍🔥', cost: 2, desc: '+30% all damage per level' },
  { id: 'ash',    name: 'Gilded Ash',    icon: '🪙', cost: 2, desc: '+30% gold per level' },
  { id: 'bond',   name: 'Kindred Bond',  icon: '🤝', cost: 2, desc: '+40% Kindred damage per level' },
  { id: 'echo',   name: 'Echo Flare',    icon: '✨', cost: 2, desc: 'Taps also deal +1% of Kindred DPS per level' },
  { id: 'eye',    name: 'Keen Eye',      icon: '👁️', cost: 2, desc: '+1% crit chance per level', max: 20 },
  { id: 'sear',   name: 'Searing Wound', icon: '🗡️', cost: 2, desc: '+50% crit damage per level' },
  { id: 'steady', name: 'Steady Flame',  icon: '⏳', cost: 3, desc: '+2s boss time per level', max: 15 },
  { id: 'swift',  name: 'Swift Spark',   icon: '⚡', cost: 3, desc: '-5% skill cooldowns per level', max: 10 },
  { id: 'moth',   name: 'Lucky Moth',    icon: '🍀', cost: 2, desc: '+25% gear drop chance per level', max: 20 },
  { id: 'watch',  name: 'Night Watch',   icon: '🌙', cost: 4, desc: '+8% offline efficiency per level', max: 5 },
  { id: 'long',   name: 'Long Night',    icon: '🛌', cost: 3, desc: '+2h max offline time per level', max: 6 },
  { id: 'stride', name: 'Dawn Stride',   icon: '🥾', cost: 4, desc: 'Start each Dawn 5 stages further per level', max: 20 },
];
export const RELIC_COST_GROWTH = 1.45;
