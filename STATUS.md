# Status: Emberlight v1

_Last updated by Claude while you were away._

## ✅ Done
- The full v1 game: tap combat, 8 Kindred, stages and regions, a boss every 5 stages with a 30s timer, 4 active skills, gear with 4 rarities, Dawn prestige, 12 relics, offline Push/Farm, autosave, export/import, and a phone and desktop layout.
- `tools/e2e.js` runs 26 browser checks (tapping, buying, boss fail and retry, skills, gear, save/reload, offline Push vs Farm, the welcome-back popup, Dawn and relics, no horizontal scroll, no console errors). **All pass.**
- `tools/balance-sim.js` covers pacing; the numbers are below.

## 🎛️ Decisions I made (tell me if you want any changed)
1. **Theme:** "Emberlight". You're a lantern fighting a living fog called the Hush. The theme, names and art are all original; the only thing it shares with Tap Titans is the genre loop.
2. **Boss every 5th stage**, not every 10th, for more frequent tension. It's a single number in `js/data.js` (`BOSS_EVERY`).
3. **Pacing:** in the simulation, an active player (about 5 taps/s) reaches stage 60, where Dawn unlocks, in about 17 minutes, and a lighter player in about 23. Each Dawn goes further: stage 88, then 114, then 130 in 40-minute runs. If the first Dawn should take longer, raise the `1.23` in `enemyHp()` in `js/game.js` slightly.
4. **Offline:** 60% efficiency, capped at 12h. It uses Kindred damage only, with no taps or skills. Relics can raise both.
5. **Push mode stops at a wall:** if Kindred damage alone can't beat a boss in time, the game switches to farming the stage before it and tells you in the welcome-back popup.
6. **Tapping during the short gap between enemies** brings the next enemy in immediately, so fast taps are never wasted.
7. **Full bag** (20 items): the weakest unequipped item is salvaged into gold automatically.
8. **Look:** a dark night theme only, with no light mode, because it suits the setting.

## ⚠️ Needs you
- **Turn on GitHub Pages** if you haven't yet: Settings → Pages → Deploy from a branch → `main` / root. I can't change that setting from here. The game will then be at https://doptster.github.io/emberlight/

## 💡 Ideas for v2
- Sound effects and haptics on phones
- Achievements
- More Kindred tiers past the Star Whale
- Daily quests
- A "next goal" hint
- A Kindred ability tree
- Region-specific enemy art
- A PWA install for phones, with an offline cache
