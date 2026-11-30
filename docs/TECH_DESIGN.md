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
    placeholder-gen/         # script to create placeholder spritesheets
    content-validate/        # validate JSON data against schemas
```

## 3. Game loop

- **Fixed timestep 60 Hz** simulation (`accumulator` pattern), rendering at display rate with interpolation of positions.
- Systems order: Input → AI (enemies, companions) → Movement → Collision → Combat → Status effects → Loot/Pickup → Quest triggers → World (time/weather) → Animation → Camera → Render.
- Simulation code lives in `packages/shared` and must not touch DOM/Pixi. Client-only systems (render, audio, particles) live in the client.

## 4. Rendering pipeline (the eye-candy)

**Internal resolution:** 480×270 (16:9), 16×16 tiles → 30×17 tiles visible. Everything rendered into low-res render textures, then integer-upscaled (nearest) to the canvas. Sub-pixel camera smoothing via "render 1 extra tile border + shift the upscaled quad by fractional offset" to avoid jitter while staying pixel-perfect.

Pass order per frame:

1. **Albedo pass** → `albedoRT` (480×270): tilemap layers (ground, water-bed, walls, decorations), entities y-sorted, foreground.
2. **Normal pass (optional, quality ≥ High)** → `normalRT`: same sprites with normal-map textures (generated from sprites with a tool, e.g. Laigter, or auto-derived height from luminance). Fallback: flat normals.
3. **Occluder pass** → `occluderRT`: walls/tall objects drawn as solid mask (from tile metadata `castsShadow`).
4. **Shadow casting:** for each visible light (cap ~32, sorted by importance):
   - 1D polar shadow map technique: sample `occluderRT` along rays in a light-local square → 1D distance texture (Nx1) → render light quad testing distance. Cheap, works on WebGL2, crisp pixel shadows.
   - Lights batched into an atlas of shadow maps (one row per light).
5. **Light accumulation** → `lightRT`: ambient (time-of-day/weather/biome color) + additive light sprites (radial falloff, color, flicker, optional cookie texture) with shadows; normal-mapped diffuse when available. Quantize light falloff into ~6 bands for pixel-art look ("stepped" lighting à la Core Keeper).
6. **Water pass:** water tiles marked in a `waterMaskRT`. Reflection = re-render entities/props above water flipped vertically around their base line into `reflectionRT`; water shader samples it with noise-based distortion (scrolling 2 noise textures), adds depth tint, edge foam (from mask distance), caustics, specular sparkle from lights, rain ripple rings during rain. Pixel-snapped UVs to keep it pixel-art.
7. **Composite:** `albedo * light` + emissive (glowing items, eyes, lava from `emissiveRT`).
8. **Weather/atmosphere:** fog (noise, height-less), cloud shadows (scrolling noise multiplied into ambient), rain/snow particles (rendered at low-res, some with light interaction), lightning flash.
9. **Post-processing:** bloom (threshold on emissive+bright, downsample chain, low-res), color grading via 3D LUT (blend between day/dusk/night/dungeon LUTs), vignette, subtle chromatic aberration on hit, screen shake offset, optional film grain / CRT-lite.
10. **Upscale** to screen + **Vue UI** (DOM) above the canvas. Damage numbers & world-space labels rendered in Pixi at low res for consistency.

**Quality presets:** Low (no shadows, no reflections, no bloom), Medium (shadows for 8 lights, reflections), High (all, 32 lights, normal maps), Ultra (more particles, higher-res light RT ×2).

**Performance budget:** 60 FPS on integrated GPU at Medium. Tilemap rendered in cached chunks (16×16 tiles) → render textures, re-rendered only when dirty.

## 5. Assets & placeholder strategy

- **Asset manifest** (`client/src/game/assets/manifest.ts`): logical keys → `{ sheet, frame grid, animations }`. Game code only references logical keys (e.g. `player.warden.walk.down`). Swapping in the user's spritesheets = editing the manifest + dropping files.
- **Placeholder generator** (`tools/placeholder-gen`) produces colored-shape spritesheets with the same frame layout, so everything works before real art.
- Assumptions to confirm with user: tile size 16×16, character frames 16×24 or 32×32, 4- or 8-direction, animation frame counts. See `docs/ASSETS.md`.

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

### Trust model (phased)
- **MVP (single-player online):** client simulates; server is authoritative for **progression & loot**:
  - `POST /runs` → server creates seed + runId.
  - Loot: `POST /runs/:id/loot` with `{ sourceId (chest/monster seeded id), floor }` → server checks source exists in seeded layout, not already claimed, plausible timing → rolls loot with server RNG → returns items.
  - XP/kills reported in batches with sanity limits (max XP/min by level).
  - Saves: periodic `PATCH /characters/:id` (debounced) of non-economy state (position, flags), economy changes only via dedicated endpoints.
- **Co-op phase:** move dungeon simulation to server (shared ECS runs headless in Node), clients send inputs, server broadcasts snapshots at 20 Hz, client-side prediction for the local player.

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
