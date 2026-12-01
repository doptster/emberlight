# Status: Emberlight v2 (classes update)

_Last updated by Claude while you were away._

## ✅ New in v2 (your feedback)
1. **Classes replace the Lantern.** Pick ⚔️ Swordsman, 🔮 Mage or 🗡️ Thief on a new game, each with its own mechanic and a 6-node skill tree. At **stage 50** you advance:
   - Swordsman → 🏯 Samurai or 🛡️ Crusader
   - Mage → 🧙 Wizard or 🧪 Witch
   - Thief → 🥷 Assassin or 🎭 Trickster

   Advancing adds a mechanic, 3 bonus skill points and 3 more tree nodes.
2. **Equipment shows on your hero.** The helmet replaces the hair, armor colors the body, boots go on the feet, the weapon sits in hand and the ring glints. All of it is tinted by rarity, and epic or mythic gear glows. Each advanced class has its own look: kabuto, great helm and shield, star hat, witch hat, mask, feathered cap.
3. **The hero stands in the middle** of the battlefield with the fog creature above, and the Kindred orbit around the hero. Each class has its own attack effect: slashes, magic bolts or quick cuts.
4. **🤖 Auto button** (or press A): free, attacks 5 times a second, and stacks with your own taps and the Kindle skill.
5. **RPG gear:** Weapon, Helmet, Armor, Boots and Ring, with names like "Mithril Longsword" or "Runed Robe", shown as a paper doll around your character.

Also: a class meter on the battlefield (Combo, Mana, Venom, Iaido countdown, Ambush), a Hero tab with a badge when you have unspent points, and free skill-point resets.

## 🎛️ Decisions I made (tell me if you want any changed)
- **Skill points:** 1 per 10 hero levels, plus 3 for advancing. Resetting your points is free. Each Dawn resets your points and lets you **switch class** for free; switching base class clears the advancement.
- **Old saves migrate automatically:** old gear maps Wick→Weapon, Glass→Helmet, Chain→Armor, Charm→Ring, and you're asked to choose a class.
- **Pacing:** classes and skill trees made the game much stronger, so enemy HP growth went from 1.23 to 1.27 per stage. In the simulation, an active player (about 5 taps/s) reaches stage 50 in about 5 minutes and stage 60 (Dawn) in about 9–13 minutes depending on class. All six advanced classes finish 40 minutes within stages 70–80, so they're roughly balanced.
- **Gear slot stats:** weapon gives tap damage, helmet crit, armor Kindred damage, boots gold, and the ring rolls a random stat.
- **Auto-tap only works while the game is open.** Offline progress still uses Kindred damage alone, as before.

## ⚠️ Needs you
- **GitHub Pages:** if not on yet, go to Settings → Pages → Deploy from a branch → `main` / root. The game will then be at https://doptster.github.io/emberlight/
- The play link also works: https://claude.ai/artifact/Fyg7duvMDE4kikWbeqTznd

## 💡 Ideas for next time
- Class-specific active skills, e.g. Crusader "Shield Wall" or Witch "Cauldron"
- Weapon sets with set bonuses
- Sound effects and haptics
- Achievements and daily quests
- A third class tier
