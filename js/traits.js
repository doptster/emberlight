// Stage and boss traits: each region has a theme that favours some classes,
// special stages appear now and then, and bosses rotate through mechanics.
// Pure data + helpers, shared by the game, the offline sim and the UI.

export const STAGE_TRAITS = {
  calm: {
    id: 'calm', name: 'Calm', icon: '🌾', blurb: 'No special rules. A good place to learn your class.',
    favors: [], tip: '',
  },
  regen: {
    id: 'regen', name: 'Regenerating', icon: '💧', blurb: 'Enemies heal 3.5% of their max HP every second.',
    favors: ['witch', 'sword', 'wizard'],
    tip: "Poison and venom stop the healing completely. A Swordsman's Combo at 10+ halves it.",
    mods: { regen: 0.035 },
  },
  armored: {
    id: 'armored', name: 'Armored', icon: '🛡️', blurb: 'Plated foes: high Armor against physical (AD) hits, crits pierce it.',
    favors: ['thief', 'samurai', 'assassin'],
    tip: 'Build Armor Penetration and crit chance. Magic (AP) hits pass straight through the plates.',
    mods: { armor: 90, mr: 15, critPierce: 0.6 },
  },
  warded: {
    id: 'warded', name: 'Warded', icon: '🔮', blurb: 'Glass spirits: high Magic Resist against magic (AP) hits.',
    favors: ['sword', 'crusader', 'thief'],
    tip: 'Magic Penetration helps mages. Physical (AD) blades cut right through.',
    mods: { armor: 15, mr: 90 },
  },
  swarm: {
    id: 'swarm', name: 'Swarm', icon: '🐜', blurb: '20 small foes per stage, each weak and quick to fall.',
    favors: ['assassin', 'sword', 'wizard'],
    tip: 'Cleave, Chain Lightning and Ambush shine: every new foe is a fresh target.',
    mods: { count: 20, hpMult: 0.35, goldMult: 0.6 },
  },
  giants: {
    id: 'giants', name: 'Giants', icon: '🐋', blurb: 'Every 3rd foe is a Giant: 5× HP, 3× gold.',
    favors: ['witch', 'crusader', 'wizard'],
    tip: 'Lethality, poison and summons tear through big health bars.',
    mods: { giantEvery: 3, giantHp: 5, giantGold: 3 },
  },
};

export const BOSS_TRAITS = {
  standard: { id: 'standard', name: 'Standard', icon: '👑', blurb: 'A test of raw strength.', favors: [], tip: '' },
  shielded: {
    id: 'shielded', name: 'Shielded', icon: '🔰', blurb: 'From 2s in, every 8s a ward blocks your attacks for 3s. Kindred, poison and summons still hurt.',
    favors: ['mage', 'wizard', 'witch', 'crusader'],
    tip: "Summons, poison and the Crusader's Shield Throw get through the ward.",
    mods: { wardEvery: 8, wardFor: 3 },
  },
  enraged: {
    id: 'enraged', name: 'Enraged', icon: '😡', blurb: 'Furious: only 60% of the usual time, but 25% less HP.',
    favors: ['samurai', 'crusader', 'assassin'],
    tip: 'Burst damage and extra boss time win the race.',
    mods: { timerMult: 0.6, hpMult: 0.75 },
  },
  mirror: {
    id: 'mirror', name: 'Mirror', icon: '🪞', blurb: 'Reflects crits: critical hits deal no bonus damage.',
    favors: ['crusader', 'wizard', 'witch'],
    tip: 'Steady damage wins: boss damage, magic, poison and summons.',
    mods: { noCrit: true },
  },
};

const ROTATE = ['regen', 'armored', 'swarm', 'giants', 'warded'];
const BOSS_ROTATE = ['standard', 'shielded', 'enraged', 'mirror'];

// The region theme for a stage.
export function stageTrait(stage) {
  if (stage <= 25) return STAGE_TRAITS.calm;
  if (stage <= 50) return STAGE_TRAITS.regen;
  if (stage <= 75) return stage % 2 ? STAGE_TRAITS.armored : STAGE_TRAITS.warded; // Glass Forest: plate and glass
  if (stage <= 100) return STAGE_TRAITS.swarm;
  if (stage <= 150) return STAGE_TRAITS.giants;
  return STAGE_TRAITS[ROTATE[stage % ROTATE.length]];
}

export function bossTrait(stage) {
  const n = Math.floor(stage / 5);
  if (stage < 10) return BOSS_TRAITS.standard; // first boss is always standard
  return BOSS_TRAITS[BOSS_ROTATE[n % BOSS_ROTATE.length]];
}

// Special stages. Treasure: every stage ending in 7 (from 7). Ambush: a
// deterministic ~8% of other non-boss stages, so offline and UI agree.
export const isTreasureStage = stage => stage >= 7 && stage % 10 === 7;
export function isAmbushStage(stage) {
  if (stage < 12 || stage % 5 === 0 || isTreasureStage(stage)) return false;
  const h = Math.sin(stage * 12.9898) * 43758.5453;
  return h - Math.floor(h) < 0.08;
}

export function stageCount(stage) {
  const t = stageTrait(stage);
  return (t.mods && t.mods.count) || 10;
}

// Which traits a class/advanced path is strong in (for the UI).
export function strongIn(pathId) {
  const out = [];
  for (const t of Object.values(STAGE_TRAITS)) if (t.favors.includes(pathId)) out.push(`${t.icon} ${t.name}`);
  for (const t of Object.values(BOSS_TRAITS)) if (t.favors.includes(pathId)) out.push(`${t.icon} ${t.name} bosses`);
  return out;
}

export const REGION_TRAIT_TABLE = [
  ['Ashen Meadow', '1–25', 'calm'],
  ['Drowned Bells', '26–50', 'regen'],
  ['Glass Forest', '51–75', 'armored / warded'],
  ['Clockless Tower', '76–100', 'swarm'],
  ['Lightless Sea', '101–150', 'giants'],
  ['The Hush Heart', '151+', 'rotates'],
];
