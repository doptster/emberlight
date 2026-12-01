// Offline progress: simulate time away using Kindred DPS only, in coarse
// chunks (per stage), never tick-by-tick. Two modes chosen by the player:
//   push: clear new stages while DPS alone can; at the first wall, farm.
//   farm: loop the current (last cleared) stage for steady gold.
import { ENEMIES_PER_STAGE, RESPAWN_DELAY } from './data.js';
import { enemyHp, bossHp, goldFor, isBossStage, computeStats } from './game.js';
import { makeItem, familyOf } from './loot.js';

const MAX_LOOT = 6;
const KILLS_PER_LOOT_ROLL = 60;

// Mutates the game's state; returns a summary for the "welcome back" popup.
export function applyOffline(game, seconds) {
  const st = game.st;
  // Skills are not active while away, but their cooldowns keep ticking.
  for (const s of Object.values(st.skills)) s.activeUntil = Math.min(s.activeUntil, st.clock);
  const stats = computeStats(st);
  const capSec = stats.offlineCapH * 3600;
  const t = Math.min(seconds, capSec);
  st.clock += seconds; // cooldowns progress with real time
  const summary = {
    seconds, simulated: t, capped: seconds > capSec, mode: st.offlineMode,
    startStage: st.stage, endStage: st.stage, gold: 0, kills: 0, items: [], wall: null,
  };
  const dps = stats.dps * stats.offlineEff;
  if (dps <= 0 || t < 5) { finish(game, summary); return summary; }
  const goldMult = stats.goldMult; // no Ember Rain offline (cleared above)

  let remaining = t;
  let stage = st.stage;
  // If parked on a boss stage, drop back to the farmable stage before it.
  if (isBossStage(stage)) stage = Math.max(1, stage - 1);

  if (st.offlineMode === 'push' && !st.farming) {
    let guard = 0;
    while (remaining > 0 && guard++ < 20000) {
      const next = stage + 1;
      // Clear the rest of the current stage's mobs to get to the next one.
      const perKill = enemyHp(stage) / dps + RESPAWN_DELAY;
      const stageTime = perKill * ENEMIES_PER_STAGE;
      if (stageTime > remaining) break;
      remaining -= stageTime;
      summary.kills += ENEMIES_PER_STAGE;
      summary.gold += goldFor(stage, false) * ENEMIES_PER_STAGE * goldMult;
      if (isBossStage(next)) {
        const tKill = bossHp(next) / (dps * stats.bossDmgMult);
        if (tKill > stats.bossTime) { summary.wall = next; break; }
        if (tKill + RESPAWN_DELAY > remaining) break;
        remaining -= tKill + RESPAWN_DELAY;
        summary.kills += 1;
        summary.gold += goldFor(next, true) * goldMult;
        summary.items.push(makeItem(next, game.rng, true, familyOf(st)));
        stage = next + 1;
      } else {
        stage = next;
      }
      // Stop pushing when a stage takes far too long; farming is better.
      if (perKill > 30) break;
    }
  }

  // Farm whatever time is left on the current stage.
  if (remaining > 0) {
    const perKill = enemyHp(stage) / dps + RESPAWN_DELAY;
    const kills = Math.floor(remaining / perKill);
    summary.kills += kills;
    summary.gold += kills * goldFor(stage, false) * goldMult;
  }

  // Loot rolls for regular kills (bosses already added theirs).
  const rolls = Math.floor(summary.kills / KILLS_PER_LOOT_ROLL);
  for (let i = 0; i < rolls && summary.items.length < MAX_LOOT; i++) {
    if (game.rng() < 0.5 * stats.dropMult) summary.items.push(makeItem(stage, game.rng, false, familyOf(st)));
  }
  summary.items = summary.items.slice(0, MAX_LOOT);

  summary.gold = Math.floor(summary.gold);
  st.gold += summary.gold;
  st.stats.goldEarned += summary.gold;
  st.stats.kills += summary.kills;
  if (stage > st.stage) {
    st.stage = stage;
    st.enemyIdx = 0;
    if (stage > st.maxStage) st.maxStage = stage;
    if (stage > st.stats.bestStage) st.stats.bestStage = stage;
  }
  if (summary.wall) st.farming = true;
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
