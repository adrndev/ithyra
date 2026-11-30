# Ithyra — Technical Design

## 1. Stack

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** everywhere (strict) | Shared game logic between client & server |
| Monorepo | **pnpm workspaces** | `apps/client`, `apps/server`, `packages/shared` |
| Client UI | **Vue 3** (Composition API) + **Pinia** + **Vite** | Requested; UI overlays only, not the game world |
| Rendering | **PixiJS v8** (WebGL2, WebGPU optional) + custom GLSL filters/shaders | Fast batched sprites, render textures, custom shaders for light/shadow/water |
| Game sim | Custom lightweight **ECS** (typed component stores) in `shared` | Deterministic fixed-step sim, runnable on server for co-op later |
| Physics/collision | Custom: tile collision + spatial hash for entities | Simple, deterministic, fast |
| Server | **Node.js 22 + Express** (REST) + **ws** (WebSocket, later phases) | Requested |
| DB | **MongoDB** via **Mongoose** | Requested; document model fits characters/items |
| Validation | **zod** schemas in `shared` | Same validation on client & server |
| Auth | JWT access (15 min) + httpOnly refresh cookie, bcrypt/argon2 passwords | |
| Maps | **Tiled** (JSON export) for overworld & dungeon room templates | Industry standard, free |
| Audio | Howler.js | |
| Tests | Vitest (unit, shared logic heavy), Playwright (smoke e2e) | |
| Lint/format | ESLint + Prettier | |
| Dev infra | docker-compose for MongoDB | |

## 2. Repository layout

```
ithyra/
  CLAUDE.md                  # instructions + status for Claude
  docs/                      # GDD, tech design, plan, dev notes, assets
  apps/
    client/
      src/
        main.ts              # Vue bootstrap
        ui/                  # Vue components (HUD, panels), pixel UI kit
        stores/              # Pinia stores (bridge to game state)
        game/
          Game.ts            # owns loop, scenes, systems
          loop/              # fixed-step loop, interpolation
          scenes/            # Boot, Title, Town, Overworld, Dungeon
          render/
            Renderer.ts      # pipeline orchestration
            lighting/        # light map, shadow casting, normal maps
            water/           # reflection + distortion
            post/            # bloom, LUT grading, vignette, CRT-lite, pixelate
            weather/         # particle layers, fog
            tilemap/         # chunked tilemap renderer, autotiling
          input/             # keyboard/mouse/gamepad, rebinding
          audio/
          assets/            # manifest + loader + placeholder generator
          net/               # REST api client, ws client
      public/assets/         # spritesheets (placeholders → user's)
    server/
      src/
        index.ts             # express app
        routes/              # auth, characters, inventory, loot, quests, dungeons, leaderboard
        models/              # mongoose schemas
        services/            # loot service, run validation, economy
        ws/                  # realtime (later)
  packages/
    shared/
      src/
        ecs/                 # world, components, queries
        rng/                 # seeded RNG
        balance/             # formulas, XP curve, constants
        data/                # JSON content: items, affixes, monsters, quests, loot tables, biomes
        items/               # item generation, affix rolling
        loot/                # loot table resolution
        dungeon/             # procedural generator
        combat/              # damage, status effects
        quests/              # quest state machine
        companions/          # AI behaviors, tactics
        world/               # time of day, weather state machine
        schemas/             # zod schemas & DTO types
  tools/
    content-validate/        # validate JSON data against schemas (later)
```

## 3. Game loop

- **Fixed timestep 60 Hz** simulation (`accumulator` pattern), rendering at display rate with interpolation of positions.
- Systems order: Input → AI (enemies, companions) → Movement → Collision → Combat → Status effects → Loot/Pickup → Quest triggers → World (time/weather) → Animation → Camera → Render.
- Simulation code lives in `packages/shared` and must not touch DOM/Pixi. Client-only systems (render, audio, particles) live in the client.

## 4. Rendering pipeline (the eye-candy)

**Internal resolution:** 480×270 (16:9), 16×16 tiles → 30×17 tiles visible. Everything rendered into low-res render textures, then integer-upscaled (nearest) to the canvas. Sub-pixel camera smoothing via "render 1 extra tile border + shift the upscaled quad by fractional offset" to avoid jitter while staying pixel-perfect.

As built (Phase 2), one filter chain on the world container (`apps/client/src/game/render/`):

1. **World** (tiles in cached chunks + y-sorted sprites) renders unlit into the filter input: this is the albedo.
2. **Lighting filter** (`lighting.frag`), per low-res pixel:
   - ambient from the time-of-day curve + up to 32 point lights (uniform array), stepped falloff;
   - **shadows**: grid walk (Amanatides–Woo DDA) from the light's tile to the pixel's tile through a per-tile data texture (R = occluder, G = water). Exact, crisp tile shadows; no extra render passes;
   - **water**: for water tiles, scan the tile mask for shore distance → depth tint + foam; mirror the albedo about the north shoreline with pixel-snapped noise wobble; sparkles scaled by local light.
3. **Bloom** (pixi-filters AdvancedBloom) on bright pixels.
4. **Grade** (`grade.frag`): time-of-day saturation + vignette.
5. Sub-pixel camera offset via CSS translate; Vue UI on top. Debug overlay is outside the filter chain (unlit).

Possible later upgrades if needed: per-pixel occluders for props/entities (occluder render texture), emissive layer, LUT grading, normal maps.

**Quality presets:** Low (no shadows, no reflections, no bloom), Medium (shadows for 8 lights, reflections), High (all, 32 lights, normal maps), Ultra (more particles, higher-res light RT ×2).

**Performance budget:** 60 FPS on integrated GPU at Medium. Tilemap rendered in cached chunks (16×16 tiles) → render textures, re-rendered only when dirty.

## 5. Assets & placeholder strategy

- **Asset manifest** (`client/src/game/assets/manifest.ts`): logical keys → `{ sheet, frame grid, animations }`. Game code only references logical keys (e.g. `player.warden.walk.down`). Swapping in the user's spritesheets = editing the manifest + dropping files.
- **Placeholders** are drawn at runtime from manifest entries (`{ w, h, color }`), so everything works before real art.
- Confirmed: 16×16 tiles, 32×32 character frames, 4 directions. Remaining questions in `docs/ASSETS.md`.

## 6. Content as data

All content is JSON in `packages/shared/src/data`, validated by zod at build (`tools/content-validate`) and at server boot:
`items/bases.json`, `items/affixes.json`, `items/legendaries.json`, `items/sets.json`, `monsters/*.json`, `loot-tables/*.json`, `biomes/*.json`, `quests/*.json`, `dialogue/*.json`, `companions/*.json`, `skills/<class>.json`, `recipes.json`, `fish.json`, `weather.json`.

## 7. Server & persistence

### Mongo collections
- `users` — email, passwordHash, createdAt, settings, accountLevel, sharedStash ref.
- `characters` — userId, name, class, level, xp, paragon, attributes, skillAllocations, equipment (embedded item docs), inventory, gold, position (map, x, y), questState, flags, companions (embedded), bestiary, stats, hardcore, season.
- `items` — only for shared stash/market items (character items embedded for fast load).
- `dungeonRuns` — runId, characterId, seed, biome, difficulty, modifiers, startedAt, floorReached, kills summary, status, lootIssued[].
- `leaderboards` — season, category, characterId, value, time.
- `market` (later), `chat` (later).

### MMO architecture (decided 2026-11-30)
- **Zone servers:** a Node process hosts zone instances (overworld channels, dungeon instances). Each runs the shared sim (`packages/shared/sim`) at 60 Hz, headless, with all players in it as `team: 'player'` units.
- **Protocol (ws, zod-validated):** client → `input {seq, move, aim, skill, dodge, interact}` at 60 Hz (batched); server → `snapshot {tick, ackSeq, entities[], events[]}` at 20 Hz, plus reliable messages (chat, inventory results, party). Only entities near the player are sent (area of interest; whole zone at first).
- **Client:** predicts its own movement with the same `stepMover` and reconciles to the server position on each snapshot (replaying unacked inputs); other entities interpolate ~100 ms behind. Hits, damage, loot and XP come only from the server.
- **Instances:** entering a dungeon creates (or joins the party's) instance with the run seed; the instance closes when empty.
- **Persistence:** a `Store` interface (characters, accounts) with an in-memory/file implementation for development and Mongo when available; characters save on change (debounced) and on logout.
- **Authority:** every economic action (loot pickup, buy/sell, salvage, upgrade, equip, quest turn-in) is a server message validated against server state; the client never sends items or stats.

### API sketch
```
POST /api/auth/register | /login | /refresh | /logout
GET  /api/characters            POST /api/characters        DELETE /api/characters/:id
GET  /api/characters/:id        PATCH /api/characters/:id   (safe fields)
POST /api/characters/:id/equip | /unequip | /salvage | /sell | /buy
POST /api/characters/:id/craft  /reforge /upgrade /socket
POST /api/runs                  POST /api/runs/:id/loot     POST /api/runs/:id/complete
POST /api/quests/:id/accept | /complete
GET  /api/leaderboards/:category
```

## 8. Determinism rules
- All gameplay randomness through `shared/rng` seeded streams (`run.seed` → sub-streams per floor/purpose). Never `Math.random()` in shared code (lint rule).
- Floating point is fine for single-player; for co-op, server is the authority so determinism across machines isn't required beyond dungeon layout (integer-based generator).

## 9. Testing strategy
- Shared logic: heavy Vitest coverage (RNG, loot tables, affix rolls, dungeon generation validity over 1000 seeds, damage formulas, quest state machine, XP curve).
- Server: supertest + mongodb-memory-server.
- Client: smoke Playwright test (boots, enters town, moves, opens inventory), plus screenshot of rendering for visual checks.
