# CLAUDE.md — Ithyra

2D top-down pixel-art action **MMO**RPG for the browser. Grindy loot + leveling + companions + procedural dungeons, with eye-catching lighting, 2D shadows, reflective water, weather, day/night and post-processing.

## Read first

- `docs/GDD.md` — game design (what we build)
- `docs/TECH_DESIGN.md` — architecture & rendering pipeline (how)
- `docs/IMPLEMENTATION_PLAN.md` — phased checklist (what's next) ← **source of truth for progress**
- `docs/DEV_NOTES.md` — running log of decisions & gotchas (append at the top each session)
- `docs/MAPS.md` — Tiled authoring conventions (user makes maps & dungeon rooms in Tiled, JSON export)
- `docs/ASSETS.md` — sprite/placeholder strategy and open questions about the user's spritesheets

## Stack

TypeScript (strict) · pnpm workspaces · Vue 3 + Pinia + Vite (UI overlays) · PixiJS v8 + custom GLSL (game rendering) · Node.js + Express (REST) · ws (realtime, later) · MongoDB + Mongoose · zod · Vitest · Playwright.

## Layout

`apps/client` (Vue + Pixi), `apps/server` (Express + Mongo), `packages/shared` (deterministic game logic, data, schemas), `tools/` (later: content validator).

## Conventions

- **Coding style = Ponytail** (`.claude/skills/ponytail/SKILL.md`, always on): smallest complete change, reuse before writing, no speculative abstractions, one small test for non-trivial logic, `shortcut: <limit>, <when to upgrade>` comments. Use `/ponytail-review` before committing bigger changes.
- **Shared logic is pure:** no DOM/Pixi/Node APIs in `packages/shared`. No `Math.random()` there — use `shared/rng` seeded streams.
- **Content is data:** skills, units (and later items, affixes, loot tables, quests, dialogue, biomes) live in typed modules under `packages/shared/src/data` (JSON + zod only where non-code authoring is needed). No balance numbers hardcoded in systems; formulas live in `shared/balance`.
- **Server is authoritative** for loot, gold, XP and anything economic. Client only requests; never trust client-sent items/stats.
- **All UI chrome comes from the pixel UI kit** (`art/hud.px.js` → classes in `apps/client/src/ui/kit.css`). New UI must use kit classes (`px-panel`, `px-slot`, `px-bar`, `px-banner`, ...) and the pixel fonts; add new pieces to the art file rather than CSS borders/gradients. User wants detailed, cohesive UI.
- **UI pixel art = pxl skill** (`.claude/skills/pxl-pixel-art`, user requirement): sources in `art/*.px.js` (entry `art/all.px.js`), `pnpm art` builds sheets into `apps/client/public/assets/ui/`; loaded by `apps/client/src/ui/icons.ts`. Always look at the pxl previews before using new art.
- **Assets via logical keys** in `apps/client/src/game/assets/manifest.ts`. Placeholders now; user's spritesheets later.
- **Shaders:** GLSL in `apps/client/src/game/render/*.frag`, start with `precision highp float;`, imported with `?raw`.
- **Pixel-perfect:** render the world at 480×270 into render textures, nearest-neighbor integer upscale. Snap sprite positions to whole pixels at render time.
- Vue must not deep-reactive-wrap game objects (use `markRaw`/`shallowRef`, push snapshots to Pinia).
- Tests for every shared-logic module (Vitest). Run `pnpm test` and `pnpm lint` before committing.
- Small, focused commits per checklist group.

## Workflow for each session

1. Read `IMPLEMENTATION_PLAN.md` and the top of `DEV_NOTES.md`.
2. Pick the next unchecked items of the current phase.
3. Implement + test. **Always verify visually**: run `pnpm dev`, take screenshots (`tools/visual/*.cjs`, or a custom Playwright script with the SwiftShader args; use the dev hook `window.__game` to teleport/freeze for deterministic frames — see DEV_NOTES Session 6), and analyze them critically (what's wrong, not just that it renders). User requirement.
4. Tick boxes in the plan, add a DEV_NOTES entry, update **Current status** below, commit & push.

## Commands

- `pnpm install` · `pnpm dev` (client :5173 + server :3000) · `pnpm test` · `pnpm lint` · `pnpm build`
- `docker compose up -d mongo` for the database.

## Current status

- **Ithyra is an MMO** (zone channels, party instances, server-authoritative sim, personal loot, PvE first; see GDD §11 and TECH_DESIGN "MMO architecture"). Design every feature for many players sharing a world: no client pause, shared time/weather/events, server-validated economy. Companions are a non-combat **collection** (quests, drops, taming, shops in gold/scrap/Rift Shards); up to 2 follow (walkers A*, fliers) and boost the player.
- **Drakon race = default**, the first real sprite (PixelLab, `assets/races/drakon/`, armor via per-frame masks that keep the tail bare; `assets/raceSprites.ts`). PixelLab MCP is connected; its download hosts are blocked here, so pixels come back via `pixelart_workbench` results (see DEV_NOTES Session 24).
- **Races & visible gear done** (Human/Elf/Dwarf/Orc at creation, race-based paper-doll player sprite with every worn item drawn, helmet toggle; placeholder art in `assets/paperdoll.ts` until the user's sheets).
- **Phase 10 done**: 4 classes (Warden, Ranger, Arcanist, Shade) with talent trees + runes and a class picker; regions Mossvale (1–10) → Whisperwood (10–20) → Saltglass Coast (20–30) with map-edge travel; dungeon biomes crypt / Hollowroot Caves / Sunken Temple; 3 new monster families + 2 bosses; Act 2 quests; companions Mirelle & Kett; tier 2–3 items, 16 more legendaries, 2 sets.
- **Phase 11 done** (gathering nodes + tools, fishing minigame, alchemy/cooking/gem cutting, sockets/gems/reforge, buffs, bestiary, codex, achievements/titles; O codex). **Phone support** (touch controls, landscape + portrait views, dungeon autoplay, device-pixel scaling; dev build published as a private claude.ai artifact for the user's phone — republish after changes).
- **Phase 12 mostly done** (endgame: Paragon past 60, Normal→Torment XVI picked at dungeon gates, Rift Sigils, Endless Rift *The Undercroft* with guardians/Rift Caches/leaderboard, mythic items, weekly contracts, `pnpm balance`). Open: regions 4–6 + remaining companions.
- **Phase 9 done** (shared world clock, weather state machine + visuals, sun/cloud shadows, fog, puddles, lightning, night spawns, elemental weather mods, world events rift/thief/caravan, procedural ambience; M mute). Phases 6–8 and terrain blending done. **Next: Phase 5 — MMO foundation** when the user is back on a PC (zone server + netcode first; persistence behind a `Store` interface, Mongo once reachable). Until then: work that doesn't need it.
- Mongo is not reachable in the cloud container (no Docker daemon, mongodb downloads blocked); server runs with `db: down`.
- Sprite specs: 16×16 tiles, 32×32 characters, 4 directions (details still open in `docs/ASSETS.md`).
