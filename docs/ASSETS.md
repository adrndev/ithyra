# Ithyra — Assets

The user owns spritesheets and will provide them later. Until then the game runs on **generated placeholders** with the same frame layout.

## How swapping works
1. Drop the user's sheets into `apps/client/public/assets/<pack>/`.
2. Edit `apps/client/src/game/assets/manifest.ts`: point logical keys at the new sheet, set frame size, grid, and animation ranges.
3. Game code references only logical keys (`player.warden.walk.down`, `tile.crypt.wall`, `fx.hit.spark`), so nothing else changes.

## Confirmed specs (user, 2026-11-30)
- Tiles: **16×16**.
- Characters: **32×32** frames (user "thinks" — verify when sheets arrive), feet anchor at bottom-center.
- Directions: **4** (down/up/left/right).

## Still to check when sheets arrive
- Is left a separate row or mirrored right?
- Animation sets & frame counts: idle, walk, attack, cast, hit, death, roll.
- Tileset format: autotile (47 blob / 16 wang / RPG Maker A2-style)? Animated water tiles?
- Normal maps or emissive masks included? (If not, we auto-generate approximations.)
- License terms (redistribution in a public web build).

## Layered characters (races + visible gear, planned)
- One **base body sheet per race** (same frame size, anchor and animation set for every race).
- **Equipment overlays** per item base (helmet, chest, legs, gloves, boots, main hand, off-hand), drawn on the same frames so they line up with every body; ideally the same overlay fits all races (or per-race variants where bodies differ, e.g. a short dwarf).
- Draw order per direction (weapon/shield behind the body when facing up, hair under helmets); a "no helmet" look shows the race's hair.
- **Drakon is the first real race sheet** (PixelLab): `apps/client/src/game/assets/races/drakon/` — `south|east|north|west.png` 32×32 rotations + `attack_<dir>.png` strips of 40×40 cells (feet aligned to the rotation at load). Any race with a folder there is drawn from it instead of the placeholder. Armor masks are guessed per frame (`raceSprites.ts`); a hand-painted mask sheet can replace that.
- Questions for the user's sheets: are they already split into body + gear layers? Which races? Do overlays share frames across races?

## Asset list needed (logical keys)
- **Characters:** 4 classes × anim set; 6 story companions; 6 mercenary variants (palette swaps OK); NPCs (~15).
- **Monsters:** per family 3–5 types (slimes, beasts, undead, fae, constructs, elementals, voidspawn) + bosses (larger frames, 64×64).
- **Tilesets:** overworld (grass, dirt, sand, snow, ash), water (shallow/deep, animated), cliffs, town buildings, dungeon biomes (crypt, cave, sunken temple, forest ruins, ice, lava, void).
- **Props:** trees, bushes, rocks, torches, lamps, crystals, chests (4 kinds + mimic), pots, crates, shrines, stairs, doors, levers, gathering nodes, fishing spots.
- **Items:** icons for each base type (16×16 or 24×24), gems, materials, fish, potions.
- **FX:** hit sparks, slashes, projectiles, explosions, elemental effects, level-up, loot beams, rain/snow/ash particles, ripples.
- **UI:** 9-slice panels, buttons, slot frames, orbs, bars, cursor, pixel font.

## Placeholders
Generated at runtime: each manifest entry has `{ w, h, color }` and `apps/client/src/game/assets/textures.ts` draws a shaded block for it. When real sheets arrive, entries get a sheet/frame source and `getTexture()` loads that instead; callers don't change.
