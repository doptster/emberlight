# 🏮 Emberlight

An original tap-to-attack idle RPG that runs in the browser.

The world has gone quiet under the **Hush**, a living fog that swallows every light. You are the last **Lantern**. Tap the fog creatures to flare them away, rescue the **Kindred** fire spirits, and keep the night at bay, even while you sleep.

**▶ Play:** https://doptster.github.io/emberlight/

## Features
- **Tap combat:** tap or click the enemy (or press Space) to attack, with crits, floating numbers and particles.
- **Kindred:** 8 fire spirits (Moth Scout → Star Whale) that deal damage every second. Milestone levels multiply their damage.
- **Stages and regions:** 10 enemies per stage, across six regions that shift color from Ashen Meadow to The Hush Heart.
- **Boss timer:** every 5th stage is a named Hush boss to beat within 30s. If you fail, you farm the stage before it until you're ready.
- **Active skills (keys 1–4):** Flare Burst, Ember Rain (gold ×3), Kindle (auto-tap) and Hearthsong (Kindred damage ×2).
- **Gear:** four slots (Wick, Glass, Chain, Charm) and four rarities, with random stats. Salvage what you don't need.
- **Dawn (prestige):** from stage 60 you can reset for Starshards, which buy 12 permanent **Relics**.
- **Offline progress:** choose what happens while you're away:
  - 🔥 **Push:** your Kindred clear new stages and bosses as far as their damage allows, then farm at the wall.
  - 🌾 **Farm:** your Kindred loop your current stage for steady gold.
- Autosave, plus export/import of your save code. Works on phone and desktop.

## Run locally
There's no build step. ES modules need a local server, so run:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Dev tools
- `node tools/balance-sim.js [minutes] [tapsPerSec] [dawns]`: a headless pacing simulation of a "reasonable player".
- `node tools/e2e.js`: end-to-end checks in headless Chromium (needs Playwright). Screenshots go to `tools/out/`.

## Code map
| File | What it does |
|---|---|
| `js/data.js` | All tunable constants: Kindred, skills, relics, gear, regions |
| `js/game.js` | Core rules and formulas (no DOM) |
| `js/offline.js` | Offline Push/Farm simulation |
| `js/loot.js` | Gear drops and stats |
| `js/state.js` | Save, load and migrations |
| `js/render.js` | Canvas battlefield |
| `js/ui.js` | Panels, tabs, toasts and modals |
| `js/main.js` | Boot, game loop, input |
