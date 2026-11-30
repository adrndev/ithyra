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

## Lights
- **On tiles** (torches, braziers, crystals): tileset tile property **`light`** (type *color*) makes every placed copy emit light from the tile center. Optional: `light_radius` (px, default 96), `light_intensity` (default 1), `light_flicker` (bool, default true).
- **Free-placed:** point object of class **`light`** with optional properties `color` (color), `radius`, `intensity`, `flicker`.
- Walls (tiles with `collides`, except water) cast shadows. Lights on a wall tile still shine out.
- Lights fade out in daylight automatically; design night scenes with them.

## Objects (object layer, any name)
| Class (Type) | Name | Meaning |
|---|---|---|
| `spawn` | `player` | Player start. **Required.** Use a point object; it marks the feet position. |
| `npc` | any | Placeholder NPC (real NPC data in Phase 7). |
| `light` | any | Light source, see above. |
| `enemy` | unit kind: `slime`, `pyromancer`, `boar` | Enemy spawn point; respawns 25 s after death once the player is away. Unknown kinds fail with an error listing valid ones. |

Custom properties on objects are kept, so later phases can read them (dialogue id, shop id, etc.).

## Not supported yet
- Flipped/rotated tiles render unflipped.
- Tiled tile animations (water is animated by the shader instead).
- Image layers, isometric/hex maps.
