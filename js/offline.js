// Offline progress: simulate time away using Kindred DPS only, in coarse
// chunks (per stage), never tick-by-tick. Always pushes forward:
//   - clears new stages; a boss is auto-won when DPS beats it in time,
//   - only an underleveled boss (or a stage the Kindred can't out-damage,
//     e.g. regenerating foes) stops the push (a "wall"),
//   - leftover time fights the highest cleared stage again, so rewards scale
//     with DPS whether stuck at a wall or far overleveled.
// Stage traits apply: Kindred deal magic damage (Magic Resist matters),
// swarms/giants change counts and HP, regeneration fights back, Treasure
// stages pay out, Enraged bosses run a shorter timer.
import { RESPAWN_DELAY } from './data.js';
import { goldFor, isBossStage, computeStats, enemyProfile, resistMult } from './game.js';
import { stageCount, isTreasureStage } from './traits.js';
import { makeItem, familyOf } from './loot.js';

const MAX_LOOT = 6;
const KILLS_PER_LOOT_ROLL = 60;

// Seconds for Kindred alone to clear one full stage, and its gold. Infinity = can't.
function stageRun(stage, dps, stats) {
  let time = 0, gold = 0, kills = 0;
  const n = stageCount(stage);
  for (let i = 0; i < n; i++) {
    const p = enemyProfile(stage, i);
    let eff = dps * resistMult(p.mr, stats.mpen);
    if (p.giant) eff *= 1 + stats.lethal;
    eff -= p.regen * p.maxHp; // healing fights back
    if (eff <= 0) return { time: Infinity, gold: 0, kills: 0 };
    time += p.maxHp / eff + RESPAWN_DELAY;
    gold += goldFor(stage, false) * p.goldMult;
    kills++;
  }
  return { time, gold, kills };
}

// Mutates the game's state; returns a summary for the "welcome back" popup.
export function applyOffline(game, seconds) {
  const st = game.st;
  for (const s of Object.values(st.skills)) s.activeUntil = Math.min(s.activeUntil, st.clock);
  const stats = computeStats(st);
  const capSec = stats.offlineCapH * 3600;
  const t = Math.min(seconds, capSec);
  st.clock += seconds; // cooldowns progress with real time
  const summary = {
    seconds, simulated: t, capped: seconds > capSec, bosses: 0,
    startStage: st.stage, endStage: st.stage, gold: 0, kills: 0, items: [], wall: null,
  };
  const dps = stats.dps * stats.offlineEff;
  if (dps <= 0 || t < 5) { finish(game, summary); return summary; }
  const goldMult = stats.goldMult;

  let remaining = t;
  let stage = st.stage;
  if (isBossStage(stage)) stage = Math.max(1, stage - 1);
  // if even the current stage can't be cleared, step back (skipping bosses) until one can
  if (!isFinite(stageRun(stage, dps, stats).time)) {
    summary.wall = stage;
    while (stage > 1 && (isBossStage(stage) || !isFinite(stageRun(stage, dps, stats).time))) stage--;
  }

  let guard = 0;
  while (!summary.wall && remaining > 0 && guard++ < 20000) {
    const run = stageRun(stage, dps, stats);
    if (run.time > remaining) break;
    const next = stage + 1;
    if (!isBossStage(next) && !isFinite(stageRun(next, dps, stats).time)) { summary.wall = next; break; }
    remaining -= run.time;
    summary.kills += run.kills;
    summary.gold += run.gold * goldMult;
    if (isTreasureStage(stage)) summary.items.push(makeItem(stage, game.rng, true, familyOf(st)));
    if (isBossStage(next)) {
      const p = enemyProfile(next, 0, !!stats.mods.judgment);
      const tKill = p.hp / (dps * resistMult(p.mr, stats.mpen) * stats.bossDmgMult * (1 + stats.lethal));
      if (tKill > stats.bossTime * p.timerMult) { summary.wall = next; break; }
      if (tKill + RESPAWN_DELAY > remaining) break;
      remaining -= tKill + RESPAWN_DELAY;
      summary.kills += 1;
      summary.bosses += 1;
      summary.gold += goldFor(next, true) * goldMult;
      summary.items.push(makeItem(next, game.rng, true, familyOf(st)));
      stage = next + 1;
    } else {
      stage = next;
    }
  }

  // Fight the same enemies on the highest cleared stage with the time left.
  if (remaining > 0) {
    const run = stageRun(stage, dps, stats);
    if (isFinite(run.time) && run.time > 0) {
      const laps = remaining / run.time;
      summary.kills += Math.floor(laps * run.kills);
      summary.gold += laps * run.gold * goldMult;
    }
  }

  const rolls = Math.floor(summary.kills / KILLS_PER_LOOT_ROLL);
  for (let i = 0; i < rolls && summary.items.length < MAX_LOOT; i++) {
    if (game.rng() < 0.5 * stats.dropMult) summary.items.push(makeItem(stage, game.rng, false, familyOf(st)));
  }
  summary.items = summary.items.slice(0, MAX_LOOT);

  summary.gold = Math.floor(summary.gold);
  st.gold += summary.gold;
  st.stats.goldEarned += summary.gold;
  st.stats.kills += summary.kills;
  if (summary.wall && stage < st.stage) { st.stage = stage; st.enemyIdx = 0; }
  else if (stage > st.stage) {
    st.stage = stage;
    st.enemyIdx = 0;
    if (stage > st.maxStage) st.maxStage = stage;
    if (stage > st.stats.bestStage) st.stats.bestStage = stage;
  }
  st.farming = !!summary.wall;
  summary.endStage = st.stage;
  for (const it of summary.items) game.addItem(it);
  finish(game, summary);
  return summary;
}

function finish(game, summary) {
  game.refresh();
  game.spawn(0.3);
  game.emit('offline', summary);
}
