// Headless balance simulation: a "reasonable player" taps ~5/s, uses skills
// on cooldown, and greedily buys the best damage-per-gold upgrade.
// Usage: node tools/balance-sim.js [minutes=90] [tapsPerSec=5] [dawns=0]
import { Game, newState, kindredCost, tapCost, kindredBaseDps, tapBaseDmg, computeStats, shardsForDawn } from '../js/game.js';
import { KINDRED, SKILLS } from '../js/data.js';
import { CLASSES, treeNodes } from '../js/classes.js';

const minutes = Number(process.argv[2] || 90);
const tps = Number(process.argv[3] || 5);
const dawnRuns = Number(process.argv[4] || 0);
const CLS = process.argv[5] || 'sword';
const ADV = process.argv[6] || null;

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function bestBuy(game) {
  const st = game.st;
  const s = game.stats;
  let best = null;
  const dpsMult = s.dps / Math.max(1e-9, KINDRED.reduce((a, _, i) => a + kindredBaseDps(i, st.kindred[i]), 0)) || 1;
  for (let i = 0; i < KINDRED.length; i++) {
    const lv = st.kindred[i];
    const gain = (kindredBaseDps(i, lv + 1) - kindredBaseDps(i, lv)) * (isFinite(dpsMult) ? dpsMult : 1);
    const cost = kindredCost(i, lv);
    const v = gain / cost;
    if (!best || v > best.v) best = { v, cost, buy: () => game.buyKindred(i, 1) };
  }
  const tl = st.tapLevel;
  const tapGain = (tapBaseDmg(tl + 1) - tapBaseDmg(tl)) * tps;
  const tc = tapCost(tl);
  if (tapGain / tc > best.v) best = { v: tapGain / tc, cost: tc, buy: () => game.buyTap(1) };
  return best;
}

function spendPoints(game) {
  // Round-robin over the tree so every node gets ranks, like a casual player.
  let guard = 0;
  while (game.skillPoints() > 0 && guard++ < 200) {
    // Only nodes whose prerequisites are met; lowest rank first (breadth-first).
    const nodes = treeNodes(game.st.hero).filter(n => game.canBuyNode(n.id));
    if (!nodes.length) break;
    nodes.sort((a, b) => (game.st.hero.tree[a.id] || 0) - (game.st.hero.tree[b.id] || 0));
    game.buyNode(nodes[0].id);
  }
}

export function runSim({ minutes, tps, seed = 1, state = newState(), log = true, cls = CLS, adv = ADV }) {
  const game = new Game(state, mulberry32(seed));
  if (!game.st.hero.cls || game.st.hero.switchPending) game.chooseClass(cls);
  game.st.autoTap = true; // most players run Auto and tap on top
  const dt = 0.1;
  const marks = {};
  const marks2 = {};
  let failTime = -1;
  let fails = 0;
  game.on('bossFail', () => { failTime = game.st.clock; fails++; });
  const total = minutes * 60;
  let tapAcc = 0;
  const startClock = game.st.clock;
  while (game.st.clock - startClock < total) {
    tapAcc += tps * dt;
    while (tapAcc >= 1) { tapAcc--; game.tap(0, 0); }
    game.tick(dt);
    for (const sk of SKILLS) if (game.skillReady(sk.id)) game.useSkill(sk.id);
    // shop every second
    if (Math.floor(game.st.clock * 10) % 10 === 0) {
      for (let k = 0; k < 200; k++) {
        const b = bestBuy(game);
        if (!b || b.cost > game.st.gold) break;
        b.buy();
      }
    }
    if (game.st.farming && game.st.clock - failTime > 45) game.fightBoss();
    if (Math.floor(game.st.clock * 10) % 50 === 0) {
      if (adv !== 'none' && game.canAdvance()) game.advanceClass(adv || CLASSES[game.st.hero.cls].advanced[0]);
      spendPoints(game);
    }
    if (!marks2[game.st.maxStage]) marks2[game.st.maxStage] = (game.st.clock - startClock) / 60;
    for (const m of [10, 20, 30, 40, 50, 60, 70, 80, 100, 120, 150]) {
      if (!marks[m] && game.st.maxStage >= m) marks[m] = ((game.st.clock - startClock) / 60).toFixed(1);
    }
  }
  const s = computeStats(game.st);
  // minutes spent crossing each themed region
  const reg = [['regen', 26, 50], ['glass', 51, 75], ['swarm', 76, 100], ['giants', 101, 150]];
  game.regionMinutes = Object.fromEntries(reg.map(([n, a, b]) => [n, marks2[a] != null && marks2[b] != null ? +(marks2[b] - marks2[a]).toFixed(1) : null]));
  if (log) {
    console.log(`${game.st.hero.cls}/${game.st.hero.adv} minutes=${minutes} tps=${tps} maxStage=${game.st.maxStage} bossFails=${fails}`);
    console.log('stage reached at minute:', JSON.stringify(marks));
    console.log(`dps=${s.dps.toExponential(2)} tap=${s.tap.toExponential(2)} gold=${game.st.gold.toExponential(2)} kindred=${game.st.kindred.join(',')} tapLv=${game.st.tapLevel} items=${game.st.inventory.length} shards@dawn=${shardsForDawn(game.st)}`);
  }
  return game;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let game = runSim({ minutes, tps });
  for (let d = 0; d < dawnRuns; d++) {
    game.dawn();
    // spend shards round-robin on core relics
    const order = ['heart', 'bond', 'ash', 'echo', 'eye', 'sear', 'steady'];
    let progress = true;
    while (progress) { progress = false; for (const id of order) if (game.buyRelic(id)) progress = true; }
    console.log(`--- Dawn ${d + 1}: shards spent, relics=${JSON.stringify(game.st.relics)}`);
    game = runSim({ minutes, tps, seed: d + 2, state: game.st });
  }
}
