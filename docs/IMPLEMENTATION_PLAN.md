# Ithyra — Implementation Plan

Each phase ends with a **playable, committed build** and a "Definition of Done" (DoD).
Work top to bottom. Tick boxes as you go and log decisions in `docs/DEV_NOTES.md`.
Phases are sized to be done one per session (or a few sessions for big ones).

Legend: `[ ]` todo · `[~]` in progress · `[x]` done

---

## Phase 0 — Project foundation ✅
- [x] pnpm monorepo: `apps/client`, `apps/server`, `packages/shared`; shared strict `tsconfig.base.json`, ESLint (flat), Prettier, Vitest
- [x] Vite + Vue 3 + Pinia client; PixiJS v8 mounted in `<GameCanvas>`; Vue HUD overlay; 480×270 world with CSS integer upscale
- [x] Express 5 skeleton (`/api/health` with db status, JSON 404, safe error handler), env via `--env-file`
- [x] docker-compose with MongoDB; Mongoose connect (server keeps running if db is down)
- [x] `shared`: seeded RNG (sfc32 + cyrb128, order-independent `fork()`), ESLint rule banning `Math.random` in shared
- [x] Placeholders: generated at runtime from `manifest.ts` (no PNG generator needed)
- [x] Root scripts: `pnpm dev`, `pnpm test`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm format`
- Deferred (not needed yet): vec2/rect utils → Phase 1; zod request validation → Phase 5 (first real input); TS project refs.
- **DoD:** met — see `docs/screenshots/phase0.png`.

## Phase 1 — Core engine: loop, tilemap, movement, camera
- [ ] Fixed-step loop with interpolation; pause; debug overlay (FPS, entity count, toggles)
- [ ] Minimal ECS (entities, component stores, queries, system scheduler)
- [ ] Input manager (keyboard + mouse, action mapping, rebinding-ready)
- [ ] Low-res render target 480×270 + integer upscaling + sub-pixel smooth camera (follow, deadzone, bounds, shake)
- [ ] Tiled JSON loader; chunked tilemap renderer; layers (ground, water, walls, deco, foreground); y-sorted entity layer
- [ ] Tile collision + entity spatial hash; player 8-dir movement + dodge roll
- [ ] Sprite animation system (state machine: idle/walk/attack/hit/death × directions)
- [ ] Test map "Mossvale test field" made in Tiled with placeholder tiles
- **DoD:** walk a player around a tile map with collisions, smooth pixel-perfect camera, 60 FPS.

## Phase 2 — Lighting, shadows, water, post-processing (the look)
- [ ] Render pipeline refactor into passes (albedo, emissive, occluder, light, composite, post)
- [ ] Point lights (color, radius, intensity, flicker, stepped falloff), light components on entities
- [ ] 2D shadow casting (1D polar shadow maps from occluder RT)
- [ ] Ambient light + day/night ambient curve hookup (temporary clock)
- [ ] Water shader: mask, flipped reflection RT, noise distortion, depth tint, edge foam, light sparkles
- [ ] Post: bloom (low-res chain), 3D LUT color grading with blending, vignette, hit chromatic aberration
- [ ] Normal-map support (optional path) + flat fallback
- [ ] Graphics quality presets + settings store
- **DoD:** night scene with torches casting shadows across walls, player walks past a lake with live reflections, bloom on emissives, presets switch at runtime. Screenshot saved to `docs/screenshots/`.

## Phase 3 — Combat & enemies
- [ ] Stats component, damage formula & mitigation in `shared/combat` (+ unit tests)
- [ ] Hitboxes/hurtboxes, melee arcs, projectiles, AoE
- [ ] Status effects framework (burn, chill/freeze, shock, poison, bleed, stun, slow, blind)
- [ ] Enemy AI: state machine archetypes (chaser, ranged kiter, charger, summoner, exploder); aggro, leash, simple pathfinding (A* on tile grid, flowfield for crowds)
- [ ] Feedback: hit-stop, knockback, flash, damage numbers, particles, light flash, screen shake
- [ ] Player death/respawn; enemy death → XP placeholder
- [ ] 1 class playable (Warden) with basic attack + 3 skills
- **DoD:** fight packs of 3 enemy types in the test map; it feels punchy.

## Phase 4 — Character progression, items & inventory
- [ ] Data schemas (zod) + JSON: item bases, affixes (tiers), rarities, legendaries (5 to start), sets (1)
- [ ] Item generator (ilvl, rarity w/ MF, affixes, sockets, names) in shared + tests (distribution sanity over 100k rolls)
- [ ] Loot tables (nested, weighted, conditional) + bad luck protection
- [ ] Ground loot with rarity light beams + pickup + loot labels + loot filter setting
- [ ] Inventory grid UI (Vue): drag & drop, equip, tooltips with compare, rarity colors
- [ ] Equipment → stat aggregation; character sheet UI
- [ ] Leveling: XP curve, level-up FX, attribute points; skill tree data + UI (Warden tree)
- [ ] Consumables: health/resource potions, hotbar
- **DoD:** kill monsters → random items drop → equip → stats change visibly → level up and spend points.

## Phase 5 — Backend: accounts, characters, persistence, server loot
- [ ] Mongoose models: User, Character, DungeonRun
- [ ] Auth (register/login/refresh/logout), password hashing, rate limiting, helmet, CORS
- [ ] Character CRUD, class selection screen (Vue), character select
- [ ] Save/load: debounced safe-field saves; economy endpoints (equip, sell, salvage, buy)
- [ ] Server-side loot rolling with run seeds; client loot requests
- [ ] Server tests (supertest + mongodb-memory-server)
- **DoD:** create account → create character → play → refresh browser → everything restored; loot comes from server.

## Phase 6 — Procedural dungeons
- [ ] Room template format (Tiled, tagged) + 25 placeholder templates (crypt biome)
- [ ] Generator: layout graph → template placement → corridors → caves (CA) → autotile → decoration → lights → water → population → validation
- [ ] Generator tests: 1000 seeds valid & reachable; perf < 50 ms/floor
- [ ] Dungeon scene: floors, stairs, minimap with fog of war, boss arena
- [ ] Chests (wooden/iron/gilded/mimic), destructibles, traps, shrines
- [ ] Difficulty tiers + monster scaling + elite affixes (Molten, Frozen, Vampiric, Shielded, Teleporter)
- [ ] 1st boss with scripted pattern
- [ ] Dungeon run flow with server (`/runs`, loot claims, completion rewards)
- **DoD:** enter a dungeon from the test map, clear 3 random floors + boss, chest loot from server; reseeding gives new layouts.

## Phase 7 — Town hub, NPCs, quests, dialogue
- [ ] Emberhold town map (placeholder), NPC entities with schedules
- [ ] Dialogue system (branching graph JSON, conditions, Vue dialogue box with portrait & typewriter)
- [ ] Quest engine (steps/objectives/conditions/rewards/hooks) + journal + tracker + map markers
- [ ] Vendors (buy/sell/buyback), Blacksmith (salvage, upgrade), stash
- [ ] Main story Act 1 (5 quests) + 5 side quests + bounty board (daily bounties generator)
- [ ] Fast travel (waypoints)
- **DoD:** start in town, accept quests, do them in overworld & dungeon, turn in, get rewards; dailies regenerate.

## Phase 8 — Companions
- [ ] Companion entity + AI (follow, combat roles, tactics presets + rules)
- [ ] Companion equipment, leveling, skill tree (small), downed/revive
- [ ] Bond system + gifts + bond passives
- [ ] Tavern: mercenary hiring (random traits/stats), dismiss, roster at camp
- [ ] 2 story companions with recruitment quests (Brann, Lys)
- [ ] Pets: taming item, pickup radius, MF bonus
- [ ] Companion panel UI; party HUD frames
- **DoD:** adventure with 2 companions who fight sensibly, level up, wear gear, and gain bond.

## Phase 9 — World systems: day/night, weather, events
- [ ] World clock (shared), day phases, LUT blend, sun-direction shadows, NPC schedule hookup
- [ ] Weather state machine per region; particle layers (rain, snow, ash), splashes, puddles, fog shader, lightning, wind sway, cloud shadows
- [ ] Gameplay hooks: elemental weather modifiers, night spawns, MF bonuses
- [ ] Overworld world events: Rift Breach, Gilded Thief, Caravan escort
- [ ] Ambient audio layers (Howler) + music crossfades
- **DoD:** watch a full day cycle with a thunderstorm at dusk — the showcase moment.

## Phase 10 — Content expansion I (regions 2–3, classes)
- [ ] Remaining classes: Ranger, Arcanist, Shade (skills + trees)
- [ ] Whisperwood + Saltglass Coast overworlds, 2 new dungeon biomes (sunken temple, cave)
- [ ] Monster families ×3, 2 bosses, Act 2 story, companions Mirelle & Kett
- [ ] Item bases for tiers 2–3, +15 legendaries, +2 sets
- **DoD:** level 1→30 playable path with all 4 classes.

## Phase 11 — Crafting, gathering, fishing, collections
- [ ] Gathering nodes + tools; materials
- [ ] Fishing minigame (water tiles, fish table by region/weather/time)
- [ ] Crafting stations: blacksmith reforge/reroll/socket, jeweler gems, alchemist potions/elixirs, cook food buffs
- [ ] Bestiary (kill bonuses), codex, achievements & titles
- **DoD:** a session can be spent purely fishing/crafting and still progresses the character.

## Phase 12 — Endgame & grind
- [ ] Level cap 60, Paragon levels + board
- [ ] Torment difficulties, Rift Keys/Sigils with modifiers
- [ ] Endless Rift (The Undercroft) with floor scaling + server leaderboard
- [ ] Mythic items, weekly contracts, Rift Caches
- [ ] Regions 4–6 content (Frostmere, Ashen Wastes, Undercroft), remaining companions
- [ ] Balance pass with a simulator script (time-to-level, drop rates, gold flow)
- **DoD:** a level-60 character has clear, infinite goals.

## Phase 13 — Online social
- [ ] WebSocket server; shared town presence (see other players)
- [ ] Chat (global/town, rate-limited, basic filtering)
- [ ] Co-op dungeons: headless shared sim on server, input → snapshot, client prediction
- [ ] Marketplace for materials/gems
- **DoD:** two browsers clear a dungeon together.

## Phase 14 — Polish & release
- [ ] Settings (keybinds, audio, graphics, accessibility: colorblind rarity markers, screen shake toggle)
- [ ] Gamepad support
- [ ] Onboarding/tutorial, tooltips everywhere
- [ ] Performance profiling, asset atlasing, compression
- [ ] Production build, Dockerfile, deployment guide, backups
- [ ] Seasons framework
- **DoD:** deployable v1.0.

---

## Cross-cutting rules (every phase)
- Content in JSON + zod schemas; never hardcode balance numbers in systems.
- Tests for every shared-logic module.
- Update `CLAUDE.md` "Current status" and append to `docs/DEV_NOTES.md` at the end of each session.
- Commit per completed checklist group with clear messages.
