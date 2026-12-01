# Status: Emberlight v3 (animation + skill tree diagram)

_Last updated by Claude while you were away._

## ✅ New in v3 (your feedback)
1. **The hero faces the enemy:** on the battlefield you now see them from behind, with a flowing cape, the back of their helmet or hat, and a lantern on the belt. Portraits (Hero tab, gear screen, class picker) still show the front.
2. **Smooth attack animations.** Every attack has a wind-up, strike, follow-through and recover, blended with easing so fast taps and Auto chain into each other instead of snapping back.
   - Swordsman: alternating diagonal slashes with a glowing blade trail (colored by weapon rarity), and every 3rd hit is an overhead chop. Samurai iaido is a crouched draw and a lunging cut with afterimages; Crusader adds a shield bash every 4th hit.
   - Mage: raises the staff and charges a glow, then a curving orb with a sparkle tail. Arcane Bolts are a two-handed cast with a rune circle on the ground and a beam. Witch orbs drip venom.
   - Thief: dashes forward with afterimages and alternates twin-dagger stabs. Assassin Ambush vanishes, then strikes with a red X. Trickster crits spray gold.
   - Enemies wobble on impact, and the hit numbers appear on the impact frame. Motion is reduced if your device asks for less motion.
3. **The skill tree is a diagram with prerequisites.** Each class has 8 skills:
   - one root skill
   - three branches below it
   - a deeper skill in each branch
   - a **capstone** that needs two branches

   Advancing adds a 4-skill branch with its own capstone. Lines light up as you learn skills. Locked skills show a padlock, and tapping one tells you what it requires.
   - New capstones: Whirlwind (Swordsman), Arcane Echo (Mage), Shadow Purse (Thief), Thousand Cuts (Samurai), Divine Judgment (Crusader), Meteor (Wizard), Plague (Witch), Execute (Assassin) and Jackpot (Trickster).
   - **Your old skill points were refunded**, because the old trees don't fit the new rules. A message tells you, and you can spend them again in the Hero tab.

## ✅ From v2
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
- **Pacing (v3):** in the simulation an active player reaches Dawn (stage 60) in about 8–12.5 minutes depending on class. After 40 minutes the six advanced classes reach stages 71–85, so they're roughly balanced; the Wizard is a little ahead because the base Mage is strong early. I trimmed the Wizard's Kindred bonus to ×1.28 and Meteor to 3×.
- **Prerequisite rule:** a skill unlocks once each skill above it has at least 1 rank. The advanced branch unlocks once any skill in the base tree's third row has a rank.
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
