# Making maps in Tiled

The game loads Tiled JSON directly. Example: `apps/client/public/maps/test-field.tmj` (open it in Tiled).

## Map settings
- Orientation **Orthogonal**, tile size **16×16**, **Infinite unchecked** (fixed size).
- Tile layer format: **CSV** (Map > Map Properties > Tile Layer Format). Base64/compressed are rejected with an error.
- Save/export as **JSON**: maps as `.tmj`, tilesets as `.tsj` (external tilesets must be JSON too, not `.tsx`). Embedded tilesets also work.
- Put maps in `apps/client/public/maps/`, tilesets in `apps/client/public/maps/tilesets/`. Paths are resolved relative to the file, as Tiled writes them.

## Layers
- **Tile layers** draw in Tiled order, below characters.
- Custom bool property **`above = true`** on a tile layer: drawn over characters (tree canopies, roofs, arch tops).
- Custom bool property **`collision = true`** on a tile layer: every non-empty tile blocks movement, and the layer is **not drawn**. Use it for invisible walls.
- Hidden layers (eye icon off) are not drawn, but still count for collision.
- Group layers are fine (flattened).

## Collision
Two ways, both can be combined:
1. In the tileset, select tiles and add custom bool property **`collides = true`** (walls, rocks, deep water). Any layer using that tile blocks.
2. A `collision = true` layer (above).

Characters collide with a small box at their feet (10×6 px), so they can overlap the top half of walls. That's how the top-down perspective is meant to work. Press **F3** in game to see solid tiles (red) and hitboxes (green).

## Water
Tileset tile property **`water = true`**: the tile renders as animated water (depth tint, shore foam, sparkles, and reflections of whatever stands on the shore *above* it). Water lets light through. Add `collides = true` too if it should block walking (deep water).

## Terrain blending
Tileset tile property **`terrain`** (string) opts a tile into per-pixel edge blending on non-`above` layers. Tiles with the same name are one terrain (e.g. `grass` for grass, grass2, flowers); variants blend into each other as soft blobs, different terrains meet in rounded, organic edges (straight edges stay on the tile seam, corners round off over ~1.5 tiles). Tiles without `terrain` (walls, rocks, props) keep hard edges and don't bleed into neighbors.
- `terrain_rough` (float, default 0.15): edge wobble. ~0.2 for grass/dirt, ~0.05 for smooth shorelines.
- `terrain_edge` (float, default 1): brightness of this terrain's 1px rim where it meets another (e.g. 0.78 darkens a dirt path's border).
- Water tiles should also have `terrain` (e.g. `water`) so shores round off; the water shader follows the blended shape. Collision stays per tile.
- The layer is baked once on map load (≈0.1–0.4 s for big maps).

## Time & weather hooks
- Enemy objects: property **`when`** = `night` / `day` / `storm` limits a spawn to that time (night ones fade at dawn unless fighting).
- Objects of class **`event`**: world event spots. Names: `rift` (Rift Breach opens at the nearest one), `thief` (Gilded Thief appears at the nearest one), `caravan_start` + `caravan_end` (the cart drives straight between them; put them on a road).
- Tile property **`shape`** = `round` on occluding tiles (rocks, stumps): sun shadows are round instead of a full tile.
- NPC opening hours live in `shared/data/npcs.ts` (`hours`), not in the map.

## Gathering & crafting (Phase 11)
- Objects of class **`node`**, name = node type from `shared/data/crafting.ts` `NODES`: `copper_vein`, `iron_vein`, `sunroot`, `moonpetal`, `oak_tree`. Personal per player: each regrows on its own timer after you gather it.
- Objects of class **`station`**: `alchemy` (alchemy table) or `cooking` (campfire). Brunhild handles gems at her forge.
- Fishing needs no objects: any water at least 3 px from the shore, in front of the player.

## Lights
- **On tiles** (torches, braziers, crystals): tileset tile property **`light`** (type *color*) makes every placed copy emit light from the tile center. Optional: `light_radius` (px, default 96), `light_intensity` (default 1), `light_flicker` (bool, default true).
- **Free-placed:** point object of class **`light`** with optional properties `color` (color), `radius`, `intensity`, `flicker`.
- Walls (tiles with `collides`, except water) cast shadows. A light tile placed on a wall with open floor below (wall torch) shines from just in front of the wall.
- Lights fade out in daylight automatically; design night scenes with them.

## Objects (object layer, any name)
| Class (Type) | Name | Meaning |
|---|---|---|
| `spawn` | `player` | Player start. **Required.** Use a point object; it marks the feet position. |
| `spawn` | `from_<region>` | Where you arrive when walking in from that region (e.g. `from_mossvale`); falls back to `player`. |
| `travel` | region id: `mossvale` / `whisperwood` / `saltglass` | Region exit at the map edge: walking within ~16 px of it loads that region (`shared/data/regions.ts`). Leave the tile walkable. |
| `npc` | `elder` / `guard` / `trader` / `smith` / `fisher` / `innkeeper` / `brann` / `lys` / `maera` / `harbormaster` / `mirelle` / `kett` | Town NPC; behavior and dialogue from `shared/data/npcs.ts`. `innkeeper` runs the tavern (mercenaries); `brann`/`lys`/`mirelle`/`kett` are story companions and vanish from the map once recruited. |
| `board` | any | Bounty board (F opens daily bounties). |
| `stash` | any | Stash chest (F opens the stash). |
| `prop` | pxl sprite name (e.g. `anvil`) | Decorative prop drawn from the art sheets. |
| `light` | any | Light source, see above. |
| `dungeon` | biome: `crypt` / `cave` / `temple` | Dungeon entrance (sprite `<name>_entrance`): walking into it starts a new generated run; the biome comes from the region (`regions.ts`), floors are leveled to the region's band. |
| `chest` | `wooden` / `iron` / `gilded` | Chest; bool property `mimic` makes it a mimic. |
| `exit` | `stairs` / `portal` | Used by generated floors (stairs down, portal home after the boss). |
| `enemy` | unit kind: `slime`, `pyromancer`, `boar`, `shade`, `mimic`, `boss`; Whisperwood `wolf`, `pixie`, `bramble`; coast `crab`, `drowned`, `siren`; caves `spider`, `spinner`, `golem`; bosses `weaver`, `tidecaller` | Enemy spawn point (optional props: `level` int, `elite` = `molten`/`swift`/`vampiric`); respawns 25 s after death once the player is away. Unknown kinds fail with an error listing valid ones. |

Custom properties on objects are kept, so later phases can read them (dialogue id, shop id, etc.).

## Regions (Phase 10)
- `test-field.tmj` (Mossvale, 1–10), `whisperwood.tmj` (10–20), `saltglass.tmj` (20–30) are placeholders from `tools/gen-placeholder-map.ts` / `tools/gen-regions.ts`; replace them with Tiled maps keeping the `travel` / `from_*` / `dungeon` objects. Give enemies a `level` property in the region's band.
- New tiles (tileset ids, append-only): `sand`, `moss`, `tree` (collides, round shadow), `mushroom` (purple light), `plank`, cave `vfloor*`/`vwall`/`vtop`, temple `tfloor*`/`twall`/`ttop`, `brazier` (blue light).

## Not supported yet
- Flipped/rotated tiles render unflipped.
- Tiled tile animations (water is animated by the shader instead).
- Image layers, isometric/hex maps.

## Dungeon rooms (coming)
Floors are generated as Tiled JSON with layers `ground`, `walls`, `deco`, `collision` and an `objects` layer, using the same conventions as above. When you make room templates in Tiled, keep to these layer names and object classes and the generator can stamp them into floors.
