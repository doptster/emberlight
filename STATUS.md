# Status: Emberlight v4 (living Kindred, gear looks, fighting stance)

_Last updated by Claude while you were away._

## ✅ New: Storybook menus, always-Push offline, sound
- **Menus restyled as a storybook:**
  - cream parchment pages with a subtle paper grain;
  - ink-brown text and rules, sepia buttons with ink outlines, Fraunces serif titles;
  - the battlefield framed like a book illustration;
  - item rarity colors darkened so they read on paper.
- **While you're away it always pushes.** The 🔥 Push / 🌾 Farm choice is gone.
  - Your Kindred clear new stages and **automatically beat any boss their damage can finish in time**.
  - Only an **underleveled** boss stops them. They then keep fighting the stage before it, so you still earn gold and gear scaled by your damage. Next time you're away they try the boss again.
  - The welcome-back popup says how far they pushed, how many bosses they beat, or where they were held.
- **Sound** (all synthesized in the browser; no audio files):
  - **Attacks:** sword whoosh and ping, staff shimmer and bell, dagger whisk, shield clang, iaido ring.
  - **Hits and rewards:** hit thump, crit chime, enemy "poof", coin tinkle, loot sparkle that rises with rarity.
  - **Bosses:** boss drum, plus victory and defeat jingles.
  - **Skills, level-ups and milestones:** sounds for skills, level-ups, skill points, advancement and Dawn.
  - **Kindred:** each has its own quiet sound (toad *thwip*, owl swoop, golem rumble, stag chime, whale hum...).
  - **Music:** a gentle generative music-box soundtrack over a soft pad and wind. It changes key and tone per region and adds a drum pulse during boss fights.
  - **Controls:** 🔊 in the header mutes everything; ☰ More → Sound has Music and Effects sliders.
  - Fast auto-attacks are rate-limited and quieter so the sound stays pleasant.

## ✅ Storybook art style (your pick from the Art Lab)
- The game now uses **F · Storybook** by default: warm paper grain, soft brown ink outlines and watercolor tones on the battlefield (hero, Kindred, enemies and effects) and on every portrait (Hero tab, gear doll, class picker).
- **☰ More → Art style** switches between all six Lab styles at any time (Flat Ember, Bold Cartoon, Chibi, Pixel 16-bit, Shadow & Ember, Storybook). It changes looks only, never gameplay, and it's saved with your game.
- Art Lab: https://claude.ai/artifact/BMYo2Ftqf4AbdggZJMZ66H

## ✅ Developer mode
- **Turn on:** add `#dev` to the URL, or tap the 🏮 Emberlight title 5 times.
- **What you get:** a 🛠 button opens a panel with one-click switching between all 9 classes (base and advanced, no stage requirement, fresh skill tree), Reset skills, +10 skill points, Max all skills, + Gold, jump to stage 50 or 100, Kindred Lv 50, and an Epic gear set.
- **Turn off:** Exit dev mode, or `#nodev`.
- **Your save:** the setting is remembered in your browser and normal players never see it. It changes your real save, so use Export first if you want to keep a run.

## ✅ v4 (your feedback)
1. **Changing gear changes how you look.** Every item now shows its own shape and material, not just its rarity color.
   - **Shape comes from the item's name:**
     - Longsword, Broadsword (wide) or Saber (curved, knuckle guard)
     - Staff (orb), Wand (star) or Scepter (crystal)
     - Dagger, Kris (wavy) or Stiletto (needle-thin)
     - Helm, Barbute (T-slit) or Sallet (swept tail)
     - Hat, Hood or Circlet
     - Cowl, Hood with scarf, or Mask
     - Cuirass, Hauberk (chainmail) or Plate (big pauldrons)
     - Robe, Vestment (sash) or Mantle
     - Jerkin, Leathers (X straps) or Vest
     - Boots, tall Greaves or low shoes
   - **Material comes from the adjective:**
     - Leather is brown, Iron is grey, Silver is pale, Hardened is deep blue.
     - Runed is violet, Gilded is lilac-gold, Dawnforged is orange and Everlit is gold.

   This shows on the battlefield and in the gear paper doll.
2. **The Kindred are alive.** The emoji are replaced by drawn creatures, each with a home on the battlefield, idle behavior and its own attack:
   - 🐸 **Forge Toad** sits on the ground, breathes and blinks, puffs its throat and **lashes out with its tongue**.
   - 🕯️ **Candle Knight** stands guard with a toothpick sword; its flame flares and lobs a fireball.
   - 🦋 **Moth Scout** flutters near you and darts in to dust the enemy.
   - 🦉 **Comet Owl** hovers on beating wings and dives with a comet tail.
   - 🦊 **Ember Fox** sits with a flicking flame-tipped tail and leaps through the enemy.
   - 🗿 **Hearth Golem** raises its fist, slams the ground (shockwave, small shake) and hurls a molten boulder.
   - 🦌 **Aurora Stag** grazes, then sends a ribbon of aurora light from its glowing antlers.
   - 🐋 **Star Whale** swims slowly through the sky and spouts stars that rain on the enemy.

   Their attacks are visual only: their damage is still the steady Kindred damage per second.
3. **The hero has a real fighting stance and bigger attacks.** The hero is now a jointed figure (hips, knees, elbows, a twisting torso). Each class holds a guard between attacks:
   - Swordsman: sword up and forward
   - Mage: staff planted, off hand glowing
   - Thief: low crouch with reverse-grip daggers

   Attacks are longer and more dramatic:
   - full-body slashes with a lunge
   - an overhead chop with a jump
   - an iaido draw
   - a shield bash
   - staff casts
   - dash-stabs with afterimages
   - the Assassin's vanish-and-leap

   After every swing the hero returns to the guard. Front portraits use the same figure, so they match the battlefield.

## ✅ From v3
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
