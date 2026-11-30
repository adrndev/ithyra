# Dev Notes (running log)

Append newest entries at the top. Keep entries short: what was done, decisions, gotchas, next step.

---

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
