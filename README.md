# 🏮 Emberlight

An original tap-to-attack idle RPG that runs in the browser.

The world has gone quiet under the **Hush**, a living fog that swallows every light. You are one of the last **Lightbearers**: a Swordsman, Mage or Thief carrying a lantern ember into the dark. Strike down the fog creatures, rescue the **Kindred** fire spirits, and keep the night at bay, even while you sleep.

**▶ Play:** https://doptster.github.io/emberlight/

## Features
- **Tap combat:** tap or click the enemy (or press Space) to attack, with crits, floating numbers and particles. **🤖 Auto** (key A) attacks 5 times a second for you.
- **Classes:** pick a class, each with its own mechanic and skill tree:

  | Class | Mechanic | Advances at stage 50 to |
  |---|---|---|
  | ⚔️ Swordsman | Combo: fast taps stack up to +50% damage | 🏯 Samurai (Iaido: every 8th tap is a double crit) or 🛡️ Crusader (+40% boss damage, longer boss timer) |
  | 🔮 Mage | Mana: every 10 taps fire an Arcane Bolt; stronger Kindred | 🧙 Wizard (Kindred ×1.35, bigger bolts) or 🧪 Witch (stacking Venom damage over time) |
  | 🗡️ Thief | High crit; crits pickpocket gold | 🥷 Assassin (Ambush: first hit on each enemy ×5) or 🎭 Trickster (+50% gold and gear drops) |

  The skill tree is a diagram: skills unlock when the skills above them are learned, and each tree ends in a capstone (Whirlwind, Arcane Echo, Shadow Purse, and more for advanced classes). You earn one skill point per 10 hero levels, and each Dawn lets you switch class for free.
- **Animated hero:** a jointed figure seen from behind as they face the Hush. Each class holds a fighting stance and attacks with keyframed slashes, casts and dashes, plus blade trails, afterimages and impact effects.
- **Living Kindred:** each spirit is a drawn creature with its own spot and attack: the Forge Toad's tongue, the Comet Owl's dive, the Hearth Golem's boulder, the Star Whale's star rain, and more.
- **Visible gear:** Weapon, Helmet, Armor, Boots and Ring. Everything you equip is drawn on your hero: the item's name sets its shape (Saber, Broadsword, Kris, Barbute, Hauberk...) and its material sets its color.
- **Kindred:** 8 fire spirits (Moth Scout → Star Whale) that deal damage every second. Milestone levels multiply their damage.
- **Stages and regions:** 10 enemies per stage, across six regions that shift color from Ashen Meadow to The Hush Heart.
- **Boss timer:** every 5th stage is a named Hush boss to beat within 30s. If you fail, you farm the stage before it until you're ready.
- **Active skills (keys 1–4):** Flare Burst, Ember Rain (gold ×3), Kindle (auto-tap) and Hearthsong (Kindred damage ×2).
- **Gear:** four rarities. Each slot has a main stat (weapon: tap damage, helmet: crit, armor: Kindred damage, boots: gold) plus random extras. Salvage what you don't need.
- **Dawn (prestige):** from stage 60 you can reset for Starshards, which buy 12 permanent **Relics**.
- **Offline progress:** while you're away your Kindred always push forward. They beat any boss their damage can finish in time. Only a boss that's too strong stops them, and then they keep fighting the stage before it, so gold and gear scale with your damage.
- **Sound:** synthesized live in the browser (no audio files):
  - attack, hit, crit, kill, gold, loot, boss, skill and level-up effects;
  - a signature sound for each Kindred;
  - a gentle generative music-box soundtrack that changes with each region.

  Use 🔊 in the header, or ☰ More → Sound for volumes.
- **Class identity:** each class has its own attack rhythm (slow heavy blades, magic bolt charges, fast daggers), League-style gear (AD/AP, penetration, attack speed, lethality, summon/poison) with ★ preferred stats, skills that reshape attacks, and region/boss traits that favour different classes.
- **Dark storybook menus** to match the Storybook art style.
- Autosave, plus export/import of your save code. Works on phone and desktop.

## Art Lab
The game uses **F · Storybook** by default (picked in the Art Lab). You can switch to any of the six styles under ☰ More → Art style.

`lab.html` is a side-by-side review of six art styles for the hero and Kindred: Flat Ember (current), Bold Cartoon, Chibi, Pixel 16-bit, Shadow & Ember and Storybook. They all play the same attack animations. Switch class, gear and Kindred; tap a card to watch it large; then pick a favorite. On GitHub Pages it lives at `/emberlight/lab.html`.

## Developer mode (for testing)
Add `#dev` to the end of the game's URL, or tap the **🏮 Emberlight** title 5 times quickly. A **DEV** badge and a 🛠 button appear. The panel offers:
- **One-click class switch:** any of the 9 base and advanced classes, with a fresh skill tree and no stage requirement.
- **Skills:** Reset skills, +10 skill points, Max all skills.
- **Power:** + Gold, Stage 50 or 100, Kindred Lv 50, Epic gear set.

Turn it off with **Exit dev mode** (or `#nodev`). It's remembered per browser, and it changes your real save, so export your save first if you care about it.

## Run locally
There's no build step. ES modules need a local server, so run:

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Dev tools
- `node tools/balance-sim.js [minutes] [tapsPerSec] [dawns]`: a headless pacing simulation of a "reasonable player".
- `node tools/mech.js`: fast mechanics checks (rhythms, damage types, gear, skills, traits).
- `node tools/e2e.js`: end-to-end checks in headless Chromium (needs Playwright). Screenshots go to `tools/out/`.

## Code map
| File | What it does |
|---|---|
| `js/data.js` | All tunable constants: Kindred, skills, relics, gear, regions |
| `js/game.js` | Core rules and formulas (no DOM) |
| `js/classes.js` | Classes, advanced classes and skill trees |
| `js/hero-art.js` | Hero sprite drawn in code (front and back), with equipped gear |
| `js/anim.js` | Attack animations: keyframed poses and easing |
| `js/kindred-art.js` | The Kindred creatures, their idle life and attacks |
| `js/traits.js` | Region traits, special stages and boss mechanics |
| `lab.html`, `js/lab.js`, `js/art-styles.js` | Art Lab: compare art styles side by side |
| `js/offline.js` | Offline Push/Farm simulation |
| `js/loot.js` | Gear drops and stats |
| `js/state.js` | Save, load and migrations |
| `js/render.js` | Canvas battlefield |
| `js/ui.js` | Panels, tabs, toasts and modals |
| `js/main.js` | Boot, game loop, input |
