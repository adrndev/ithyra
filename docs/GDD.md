# Ithyra — Game Design Document

> Working title: **Ithyra**. 2D top-down pixel-art action RPG, played in the browser, online (accounts, cloud saves, shared economy, later co-op).
> Core loop: **Town → Quest/Dungeon → Fight & Loot → Upgrade (gear, levels, companions) → Deeper Dungeon → repeat.**

---

## 1. Vision & Pillars

| Pillar | What it means in practice |
|---|---|
| **Eye-catching pixel art** | Low-res pixel-perfect world (480×270 internal) with modern lighting: dynamic point lights, 2D shadow casting, animated reflective water, bloom, color grading, weather particles. Think "Core Keeper meets Diablo". |
| **Satisfying grind** | Every run drops something. Randomized affixes, rarity tiers, sets, uniques. Visible numbers going up. Short sessions (10–15 min dungeon run) that chain into long ones. |
| **A shared world (MMO)** | Persistent online world: zones with channels, parties of players, private dungeon instances, shared events, personal loot. You play *with* people. |
| **Companion collection** | Collect unique companions from quests, dungeons, taming and shops; two follow you (walking or flying) and turn their level, gear, talents and bond into bonuses for you. |
| **Infinite but authored-feeling dungeons** | Procedural layouts built from hand-designed room templates + biome rules + modifiers, so every run is new but readable. |
| **Living world** | Day/night cycle and weather that change visuals *and* gameplay (spawns, fishing, damage types, NPC schedules). |

**Target session lengths:** 5 min (daily bounty), 15 min (dungeon run), 60+ min (rift chains / farming), hundreds of hours (paragon, collections, seasonal ladders).

---

## 2. Setting

Ithyra is a shattered island-continent. A century ago the **Veil** — a magical membrane separating the world from the **Undercroft** — cracked. Now **Rifts** open beneath old ruins, spilling monsters and treasure. The player is a **Wayfarer**, a licensed delver based in the frontier town of **Emberhold**, the last lit hearth before the wilds.

Light is thematically central: monsters fear light, darkness is dangerous, and the Veil's cracks glow. This justifies the heavy lighting tech (torches as gameplay tools, night is harder, deep dungeon floors are darker).

### Regions (overworld zones, unlocked in order)
1. **Emberhold & Mossvale** (lvl 1–10) — town hub, meadows, lakes, first ruins.
2. **Whisperwood** (10–20) — dense forest, fog, fae creatures, rivers.
3. **Saltglass Coast** (20–30) — beaches, shipwrecks, tidal caves, lots of water.
4. **Frostmere Highlands** (30–40) — snow, frozen lakes (ice reflections), yeti/undead.
5. **Ashen Wastes** (40–50) — volcanic, lava light sources, fire elementals.
6. **The Undercroft** (50+ / endgame) — the world beneath the Veil; endless Rifts.

Each region has: 1 overworld map (hand-made, tile editor), 2–4 dungeon entrances (procedural), 1 region boss, 1 hidden area, local NPCs/quests, gathering nodes, fishing spots.

---

## 3. Player Character

### 3.1 Classes (choose at creation; can unlock a second "subclass" at lvl 30)
| Class | Role | Resource | Fantasy |
|---|---|---|---|
| **Warden** | Melee tank/bruiser | Rage (builds on hit) | Shield, sword, taunts |
| **Ranger** | Ranged physical | Focus (regen) | Bows, traps, pets synergy |
| **Arcanist** | Ranged magic | Mana | Elemental spells, AoE |
| **Shade** | Melee assassin | Energy + combo points | Stealth (darkness bonus!), crits |

Light/dark mechanic: Shade gets bonuses in darkness, Arcanist's spells emit light, Warden can carry a lantern shield, Ranger has flares.

### 3.1b Races & appearance (planned)
- At creation the player picks a **race** as well as a class (any combination). The race sets the base body sprite (and later a small cosmetic/stat flavor).
- Worn **armor, helmet, boots, gloves and weapons are visible** on the character (paper-doll layers); the **helmet can be hidden** without losing its stats.

### 3.2 Attributes
- **Primary:** Strength, Dexterity, Intelligence, Vitality, Spirit.
- **Derived:** HP, Resource max/regen, Armor, Evasion, Crit chance/damage, Attack speed, Cast speed, Move speed, Elemental resistances (Fire/Frost/Lightning/Poison/Shadow/Holy), Life steal, Cooldown reduction, Magic find (MF), Gold find (GF), Light radius.
- On level-up: +5 attribute points (manual) + automatic class growth.

### 3.3 Leveling
- **Level cap 60** (raised in later content). XP curve: `xp(n) = floor(100 * n^1.8 + 50 * n)` (tunable in `shared/balance`).
- XP sources: kills (scaled by level diff, capped ±10 lvls), quests, dungeon completion, discovery, crafting/gathering (small), first-time bestiary kills.
- **Skill points:** 1 per level + bonus from quests. Skill tree per class: 3 branches × ~12 nodes, active skills + passives + modifiers ("runes") that change a skill (e.g. Fireball → splits into 3).
- **Paragon (post-cap):** XP keeps flowing into Paragon levels (uncapped). Each gives 1 Paragon point for a shared board of small stat nodes. This is the infinite grind axis.
- **Hotbar:** 6 skill slots + 2 consumable slots.

### 3.4 Death
- Lose 10% of current-level XP progress (never delevel), drop to town, equipment durability −10%.
- In **Hardcore** characters (optional, separate ladder): permanent death.

---

## 4. Combat

- Real-time action, top-down, 8-directional movement (sprites face 4 directions), mouse aim (keyboard/gamepad later).
- Hitboxes are AABBs/circles on a fixed 60 Hz simulation.
- **Damage formula** (in shared code so server can validate):
  `dmg = (weaponBase + flat) * (1 + %inc) * skillCoef * critMult * (1 - mitigation) * elementalMod`
  `mitigation = armor / (armor + 50 * attackerLevel)`
- Status effects: Burn, Chill→Freeze, Shock, Poison, Bleed, Stun, Slow, Blind (reduces light radius!), Fear.
- **Elemental + weather interaction:** Rain: fire −20%, lightning +20%, wet status. Snow: frost +15%. Fog: ranged accuracy down. Night: shadow +15%, holy −10%.
- Dodge roll with i-frames (stamina-lite cooldown).
- Hit feedback: hit-stop (2–4 frames), screen shake, damage numbers, white flash, knockback, particles, light flash.
- Enemies: archetypes (melee chaser, ranged kiter, charger, summoner, exploder, tank, healer) × families (slimes, beasts, undead, fae, constructs, elementals, voidspawn). Elite packs with **affixes** (Molten, Frozen, Vampiric, Teleporter, Shielded, Arcane-enchanted, Waller, Horde). Champions = 1–3 affixes, Unique bosses = scripted patterns.

---

## 5. Companions (collection of followers)

Ithyra is an MMO: **other players are your party**. Companions are a **collection**: they follow you, never fight, can't be hit, and make *you* stronger. A second progression axis (decided 2026-11-30).

### 5.1 Getting companions
Each companion is unique (fixed name, look, traits, aura) and comes from one source:
- **Quests** — Brann (Shield and Stone), Lys (A Ranger's Errand).
- **Shops, various currencies** — Mags: Edda, Corwin (gold), Jory, Lantern Wisp (Rift Shards); Brunhild: Clockwork Owl (scrap).
- **Drops** — Crypt Bat (rare in iron/gilded chests), Boneling (Bone Warden), Ember Sprite (sealed Rift Breaches).
- **Taming** — weaken a slime/boar and use a Taming Charm (G): Slimeling, Piglet.
- Duplicates turn into **Rift Shards** (also from world events and elites).

### 5.2 Following
- Up to **2 companions** follow at once.
- **Walkers** path around walls and water with A* on the tile grid (re-planned as you move, faster when behind, teleport if lost). **Fliers** glide straight over everything, hovering with a ground shadow; some glow.
- Companions level from your kills (capped at your level); resting ones get 50% "camp XP".

### 5.3 What a companion gives you
- **Aura** growing with its level (each companion has its own: armor, damage, crit, regen, magic/gold find, light, life steal...).
- **Gear** (weapon, armor, 2 trinkets): half of each item's stats pass to you.
- **Talents** (role tree, 2 branches × 3), **traits** and **bond perks** (bond 1–10 from kills and gifts).
- Later: bond-10 combo, personal quests, cosmetic skins, more companions per region.

---

## 6. Questing

| Quest type | Source | Repeatable | Purpose |
|---|---|---|---|
| **Main story** | Story NPCs | No | Unlock regions, explain the world |
| **Side quests** | Region NPCs | No | Lore, unique rewards, companion recruitment |
| **Companion quests** | Companions at bond thresholds | No | Bond, unique companion gear |
| **Bounties (daily)** | Bounty board | Daily (3/day) | Kill X, collect Y, clear dungeon with modifier Z |
| **Contracts (weekly)** | Guild master | Weekly | Bigger multi-step goals, guaranteed legendary cache |
| **Procedural errands** | Random villagers | Infinite | Fetch/escort/defend, small rewards, filler |
| **Hidden quests** | Triggered by exploration/items | No | Secrets, cosmetics, titles |

- **Quest engine:** data-driven JSON definitions: `steps[]` each with `objective` (kill/collect/talk/reach/escort/interact/clear_dungeon/craft/fish), `conditions`, `rewards`, `dialogue` refs, `onStart/onComplete` script hooks (small whitelisted action set: give item, spawn NPC, set flag, unlock region).
- **Dialogue:** branching node graph (JSON), conditions on flags/level/bond/time of day.
- **Quest tracker** HUD, map markers, journal UI.

---

## 7. Procedural Dungeons

### 7.1 Structure
- A **dungeon** = sequence of **floors** (3–5 for normal dungeons; endless for Rifts). Last floor = boss arena.
- Each dungeon has a **biome** (crypt, cave, sunken temple (lots of water!), forest ruins, ice cavern, lava forge, void) that sets tileset, enemy pool, light palette, ambient particles, music.

### 7.2 Generation algorithm (hybrid)
1. **Seeded RNG** (`mulberry32`/`sfc32`) — same seed → same dungeon (server stores seed; enables shared runs, validation, leaderboards).
2. **Layout graph:** generate a room graph (start → main path → boss) with branches (treasure, secret, challenge, shrine). Guarantees: critical path length, 1 key-lock pair per floor (optional), loops for flow.
3. **Room placement:** place hand-authored **room templates** (Tiled JSON, tagged by biome/size/type/exits) using constrained placement on a grid; fall back to BSP-carved rooms when no template fits.
4. **Corridors:** A* on coarse grid between doors; widen randomly; some corridors flooded with water.
5. **Cave biomes:** cellular automata (4-5 rule) blended with room templates.
6. **Decoration pass:** autotiling (47-tile blob or wang), props by density maps, light sources (torches, crystals, lava), water bodies, destructibles (pots, crates → loot).
7. **Population pass:** enemy packs scaled by floor depth and difficulty, elite chance, chests (rarity weighted), traps, shrines, NPC events (trapped merchant, wounded adventurer = mercenary recruit).
8. **Validation:** flood fill reachability; reject & reseed if invalid.

### 7.3 Dungeon modifiers & difficulty
- **Difficulty tiers:** Normal → Veteran → Elite → Torment I–XVI. Higher = more HP/dmg, better MF & item level.
- **Rift Keys / Sigils** (dropped loot) add 1–3 modifiers: "Darkness" (light radius −50%, +30% MF), "Flooded", "Elites everywhere", "Monsters explode", "No regen", "Time limit". Pay-to-difficulty trade-offs.
- **Endless Rift (The Undercroft):** infinite floors, scaling per floor, leaderboard by deepest floor & time. Seasonal reset.

### 7.4 Special rooms
Treasure vault (puzzle/lever), shrine (temporary buff: Fortune, Fury, Swiftness), challenge room (waves, rewards), wandering merchant, gambling altar, secret room (bombable wall), fishing pool (rare fish), cursed chest (fight wave to open).

---

## 8. Items & Loot

### 8.1 Slots
Head, Chest, Gloves, Legs, Boots, Main hand, Off hand, Amulet, 2× Ring, Belt, Lantern (light radius + light color + small stats — ties into lighting!).

### 8.2 Rarity
| Rarity | Color | Affixes | Notes |
|---|---|---|---|
| Common | grey | 0 | vendor/salvage |
| Uncommon | green | 1–2 | |
| Rare | blue | 3–4 | |
| Epic | purple | 4–5 | +1 socket chance |
| Legendary | orange | 4 + 1 legendary power | build-defining effects |
| Set | green-gold | 3–4 + set bonuses (2/4/6 pieces) | |
| Mythic | red, glowing | Legendary with max rolls + extra affix | ~0.1% of legendary drops, endgame chase |

Items emit a **colored light beam** on the ground by rarity (lighting system showpiece).

### 8.3 Random stats
- **Item level (ilvl)** = monster level ± small variance → determines affix tiers & value ranges.
- **Affix pools** per slot: prefixes (offensive) and suffixes (defensive/utility). Each affix has tiers (T1–T8) gated by ilvl, weighted rarity. Values rolled uniformly in tier range → "perfect roll" chase.
- **Implicit stat** by base type (e.g. Dagger: +crit). Base types upgrade by region (Rusty Sword → Steel Sword → Runic Sword...).
- **Sockets** (0–3) for gems (Ruby=Str/fire, Sapphire=Int/frost, etc.), gem tiers combinable 3→1.
- **Quality/upgrade level** (+0 to +15), upgrading with materials; failure chance above +10 (doesn't destroy, just consumes mats).

### 8.4 Loot generation
- Loot tables: weighted, nested (`table → [entries | subtables]`), with conditions (biome, difficulty, class-smart weighting 60%).
- Drop pipeline: `roll count → roll rarity (with MF) → pick base (ilvl) → roll affixes → roll sockets → name generation`.
- **Bad luck protection:** hidden pity counter for legendary drops.
- **Server-authoritative:** all loot rolled on the server (shared code), client only displays.

### 8.5 Chests
| Chest | Where | Contents |
|---|---|---|
| Wooden | common in dungeons | 1–2 items, gold, consumables |
| Iron | treasure rooms | 2–3 items, rare+ guaranteed |
| Gilded | boss/vault | 3–5 items, epic+ guaranteed, chance legendary |
| Cursed | special room | survive a wave → very high loot |
| Mimic | 3% of chests | it's a monster; drops big |
| Rift Cache | end of rift / weekly contract | tokens, legendary guaranteed |
Chest opening has an animated reveal (glow color hints at best item inside).

### 8.6 Crafting & economy sinks
- **Salvage** items → materials (by rarity).
- **Blacksmith:** craft bases, upgrade (+N), **reforge** one affix (cost scales per reroll on same item), add socket.
- **Enchanter:** reroll a single affix value range (not the affix).
- **Jeweler:** combine gems, unsocket.
- **Alchemist:** potions, elixirs (1h buffs), from gathered herbs/fish.
- **Cook:** food buffs from fishing and hunting.
- **Gold sinks:** repairs, rerolls, fast travel, stash tabs, cosmetic dyes, housing.
- **Trading (later phase):** player marketplace (auction house) for materials/gems; account-bound legendaries optional to keep economy sane.

---

## 9. World Systems

### 9.1 Day/Night cycle
- 1 in-game day = 24 real minutes (configurable). Phases: Dawn, Day, Dusk, Night.
- Visual: ambient light color/intensity curve (LUT blending), long shadows at dawn/dusk (shadow direction follows a "sun" vector), stars & fireflies at night, lights auto-turn on (lamps, windows).
- Gameplay: night spawns (undead, wraiths), +MF at night in overworld, NPC schedules (shops close, tavern busier), some quests/fish only at night, Shade class bonus.
- Dungeons have no day/night (own ambient), except surface ruins.

### 9.2 Weather
- Per-region weather state machine with weighted transitions: Clear, Cloudy, Rain, Thunderstorm, Fog, Snow, Blizzard, Ashfall (Wastes), Veil Storm (rare, magical — spawns rift events, +loot).
- Visual: particle layers (rain streaks, splashes on water, snowflakes, ash), puddles appear (reflective), fog shader (scrolling noise), lightning flashes (global light pulse + shadow flash), wind sway on grass/trees, cloud shadows scrolling.
- Audio: ambience layers crossfade.
- Gameplay: elemental modifiers (see Combat), fishing bonuses, some monsters only in storms, Veil Storm world event.

### 9.3 World events
- Every ~20 min a random overworld event: **Rift Breach** (defend point), **Treasure Goblin** analog ("Gilded Thief" runs away dropping gold), **Caravan escort**, **World Boss** (scheduled, online-shared later).

---

## 10. Side Activities (long-term hooks)

- **Fishing:** timing minigame at water tiles; fish vary by region/weather/time; legendary fish; showcase for the water shader. Fish → cooking/alchemy/collections.
- **Gathering:** herbs, ore, wood nodes; respawn timers; tools upgrade.
- **Bestiary:** kill counts per monster unlock lore + permanent small damage bonus vs. that family.
- **Collections / Codex:** items found, fish, legendaries (log of every legendary ever found → "transmog" unlock).
- **Achievements & Titles:** with stat-less cosmetic rewards and some account-wide perks.
- **Player home (later phase):** a plot in Emberhold — trophy room, stash, crafting stations, companion barracks, decorations.
- **Transmog/dyes:** appearance customization (big long-term motivator).
- **Account-wide progression:** shared stash, account level, unlocked companions shared across characters.
- **Seasons (live ops):** fresh-start ladder characters every ~3 months with a seasonal mechanic + rewards, then merge to eternal.

---

## 11. MMO Structure

Ithyra is a browser **MMO** (decided 2026-11-30): everything is designed for many players sharing a persistent world.

- **Zones & channels:** each region is a zone run by the server; a zone has channels of ~50–100 players (auto-assigned, switchable). Dungeons and rifts are **private instances** per party.
- **Server-authoritative:** the server simulates the world (the shared, deterministic sim in `packages/shared`); clients send inputs and render snapshots. No client pause; time, weather and world events are shared by everyone in a zone.
- **Combat:** action combat (WASD + aim, dodge roll, skillshots) stays; hits are resolved on the server; the client predicts its own movement.
- **Parties:** up to 4 players; shared XP in range, party frames, instance entry together. Bosses and events scale with party size.
- **Loot:** **personal loot** — every player rolls and sees their own drops (no loot stealing); gold split per player.
- **Death:** release to the zone's shrine (overworld) or the instance entrance; small durability/XP-free penalty (no gear loss in PvE).
- **Social:** chat (zone / party / whisper / trade), friends, later guilds; trading window between players; marketplace (Phase 13).
- **World events** (rift, thief, caravan, world boss) are shared: everyone nearby contributes and each participant gets their own reward.
- **PvP:** none at launch; opt-in duels and arenas later.
- **Persistence:** accounts and characters on the server; progress saved continuously.

---

## 12. UI / UX

- Vue overlays on top of the canvas: HUD (HP/resource orbs, XP bar, hotbar, buffs, minimap, quest tracker), Inventory (grid with drag-drop, comparison tooltips), Character sheet, Skill tree (pan/zoom), Companion panel, Quest journal, Map, Crafting stations, Vendors, Stash, Settings (graphics quality presets: Low disables shadows/reflections/bloom), Keybinds.
- Pixel UI: 9-slice panels, pixel font (e.g. "m5x7"/"Pixel Operator" — license check), integer UI scale.
- Tooltips: colored by rarity, affix tier hint on Shift, compare with equipped.
- Loot filter (show only rare+ labels) for heavy grinders.

---

## 13. Audio (placeholder plan)
- Howler.js. Music per region/biome with day/night variants, layered combat intensity. SFX pooling, positional panning by screen x.
- User will provide or we source CC0 assets later.

---

## 14. Monetization
None planned. (If ever: cosmetic only.)
