# Dev Notes (running log)

Append newest entries at the top. Keep entries short: what was done, decisions, gotchas, next step.

---

## 2026-11-30 — Session 2: Phase 0 done
- Monorepo up: client (Vue+Pinia+Pixi 8), server (Express 5 + Mongoose 9), shared (RNG). 6 tests, typecheck, lint, build all green.
- **Ponytail** (github.com/dietrichgebert/ponytail) vendored as project skills in `.claude/skills/` (`ponytail`, `ponytail-review`, MIT license). It is the coding style for this repo: smallest complete change, reuse first, test non-trivial logic, `shortcut:` comments for known limits.
- **Decisions / gotchas:**
  - TypeScript pinned to `~6.0` — TS 7 (native) is outside typescript-eslint's peer range.
  - Shared package is consumed as TS source (`exports: ./src/index.ts`); server runs via `tsx` (dev and start), `build` = typecheck only. Revisit when deploying (Phase 14).
  - Placeholders are drawn at runtime from `manifest.ts` instead of a PNG generator script — less code, same swap path.
  - Pixel-perfect scaling = canvas at 480×270 + CSS integer scale + `image-rendering: pixelated`. Phase 2 post passes render at that res too.
  - `rng.fork(label)` derives from seed+label only, so dungeon floors etc. are reproducible regardless of draw order.
- **Environment:** no Docker daemon and `fastdl.mongodb.org` is blocked here, so a live Mongo connection is untested in this container (server correctly reports `db: down`). Phase 5 DB tests (mongodb-memory-server) will need that host allowed or a Mongo URL.
- **Next:** Phase 1 — loop, ECS, input, tilemap, movement, camera.

## 2026-11-30 — Session 1: Planning
- Wrote `docs/GDD.md`, `docs/TECH_DESIGN.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/ASSETS.md`, `CLAUDE.md`.
- **Decisions:**
  - PixiJS v8 for the world, Vue 3 only for UI overlays. Pinia stores bridge game ↔ UI (game emits events, UI reads snapshots; no reactive proxies on hot game objects).
  - Internal resolution 480×270, 16 px tiles, integer upscale.
  - Shadows via 1D polar shadow maps from an occluder render texture (WebGL2-friendly). Stepped light falloff for pixel look.
  - Shared deterministic logic in `packages/shared`; server is authoritative for loot & progression from the start (MVP), full server sim only in co-op phase.
  - Content = JSON + zod schemas.
- **Open questions for user:**
  - "ponytail plugin" — not found in the plugin catalog; asked user what it refers to.
  - Spritesheet specs (see `docs/ASSETS.md`).
- **Next:** Phase 0 (monorepo foundation).
