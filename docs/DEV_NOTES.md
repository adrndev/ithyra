# Dev Notes (running log)

Append newest entries at the top. Keep entries short: what was done, decisions, gotchas, next step.

---

## 2026-12-04 — Session 26: Dripstone Grotto (procedural caves, user request)
- **Biome `grotto`** (`layout: 'cavern'`, `wet: 0.7`): entrance object `dungeon`/`grotto` in Mossvale (tile 44,36). The dungeon `LevelId` now carries `biome` from the entrance name (`biomeOf(id)`, falls back to the region's), so a region can have several dungeons.
- **`shared/dungeon/cavern.ts`:** whole-floor cellular automata (fill 0.40–0.62 biased by coarse value noise, 5× 4-5 rule incl. self, 2 widening passes), pockets ≥ 40 cells joined by a biased 3-wide random walk, crumbs filled; lakes from a second noise kept only if the cave stays one piece; lone stalagmites (all 8 neighbours open, so they never block); "rooms" = farthest-point samples with 2-tile clearance (population/start/exit/chests reuse the room code). Boss floors force a 30×20 ellipse arena. Test: 40 seeds, single connected cave, every object reachable.
- **Organic walls:** in cavern floors the rock tile (`gtop`, terrain `rock`) goes in the *ground* layer, so the terrain bake rounds cave edges; faces stay tiles with a ragged transparent top (a jagged per-tile lip read as a picket fence → smooth wave).
- **Stalactites:** an `above` layer `ceiling` with 2 stalactite tiles under 40% of faces; each emits a `drip` object at the main tip (`STALACTITE_TIPS`). `WeatherFx.setDrips`: drops swell at the tip, fall, splash (2 droplets) or ring the water (`ripples`); cavern floors also drip from the unseen roof over open floor. `Ambience.drip` plinks by distance.
- New tiles appended to the placeholder tileset (gids 29–36: floors, face, rock, crystal light, stalagmite, 2 stalactites); the generator still reproduces the old tiles exactly. Boss **the Stalagmaw** (placeholder, kit `cave_in` stun slam + `dripstone_fan`, golem adds); enemies reuse slime/crab/golem/spider.
- Known: wall tiles next to a light are lit as whole squares (existing per-tile wall lighting, more visible on blended rock).

## 2026-12-04 — Session 25: sunken water (user report: "looks shallow, same level as ground")
- **lighting.frag:** the surface now sits `BANK` = 5 px below the ground. On the north shore (`up` < BANK, the water field's run to the north shore) the shader paints the bank's earth face: the ground color just above, pulled to wet brown, with strata rows, darker toward the waterline and a 1 px ground-overhang row on top. Land pixels right above water get a 1 px light lip.
- Everything else measures from the waterline (`min(shore, up - BANK)`): depth bands, the stepped shadow the bank throws on the water (was a light turquoise rim + bright foam, the main "raised/shallow" cue), a thin broken lap line, and reflections mirrored about the bank top. Deep colors darker, depth ramp 2.5 tiles.
- `tools/visual/terrain.cjs` was stale (LevelId needs `region`) and now forces clear weather.

## 2026-12-03 — Session 24: Drakon race (first real sprite, PixelLab)
- Drakon (dragon-kin) generated with the PixelLab MCP: 32×32 v3 character (8 rotations) + a 6-frame v3 "attack" for south/east/north (40×40 cells). West ran out of credits → `raceSprites.ts` mirrors the east strip when `attack_west.png` is missing. Walk = rotation with a 1px bob until a walk anim exists.
- Gotcha: the cloud container can't reach backblaze/api.pixellab.ai (proxy 403). Pixels came back through `pixelart_workbench join … --as rows`, whose inline result is saved under tool-results: a 18px label band on top + flat `#1f252c` background (strip both). Exact enough to use, but re-download originals on a PC.
- `DEFAULT_RACE = 'drakon'` (shared/data/races.ts): new characters, the picker and `newCharacter` default to it. A browser that already saved `ithyra.race` keeps its race.
- Sprite races: files in `apps/client/src/game/assets/races/<race>/` (`south|east|north|west.png`, `attack_<dir>.png`), found by `import.meta.glob`, loaded in `Game.init` (`loadRaceSprites`, memoized). `paperdoll.drawSprite` paints worn armor over masked body pixels with the material ramp keyed on luminance (outline + green eyes kept, trim rows on belt/boot/helm edges); weapon/shield stay procedural at hand points, each outlined on its own layer (the sheet already has an outline).
- Armor mask = heuristic per frame: hip line from the loincloth color (lower body only — the face has the same color), bands head/chest/legs/boots, a half-width per band around the loincloth center so the tail stays bare, forearms beside the legs = gloves, hands = farthest solid pixel per side. shortcut: replace with hand-painted mask sheets when exact masks matter.
- Weapons are stowed: the main-hand weapon is drawn only on attack frames (all races), raised back on the windup half, then sweeping 120° across the facing on the strike half (`swingAngle`, direction from the weapon hand's side) under the existing slash arc fx. Shields stay visible.
- Attack frames now follow swing progress (first half of the frames = windup, second = strike) for any frame count; placeholder races still show 2 frames.

## 2026-12-03 — Session 23: races, visible gear, helmet toggle
- `RACES` (human/elf/dwarf/orc) give small stat mods; `Character.race` + `hideHelmet`; `appearance(c)` = `{ race, gear: slot → base }` (helmet dropped when hidden), the future network look.
- `apps/client/src/game/assets/paperdoll.ts` composites race body + gear layers into one canvas per (look, state, dir, frame), cached by a look key; only the player view has `look` (others keep `char` placeholders). Order per facing: weapon behind the body facing up/right (right hand is the far side), shield behind facing left. Placeholder art is procedural on purpose (character frames, not UI): material colors from the base id, weapons by `BASES[].weapon`. When sheets arrive, swap the draw functions for drawImage from body/overlay frames.
- Picker = race row (live sprites) + turnaround + class cards; remembered race/class in localStorage. Character sheet title is "<Race> <Class>" and has the helmet toggle.

## 2026-12-03 — Session 22: Phase 10 (classes, regions, Act 2, items)
- **Classes** are data (`data/classes.ts`): unit, primary attribute (+1% damage/pt), 4 skills in hotbar order, weapons, passive. Input actions are now slots `s0..s3` (LMB/RMB/Q/E) mapped to the class's skills; autoplay casts them E→LMB. Old per-skill ranks are gone: skill points go into talents. A rune is `{ skill, patch: Partial<SkillDef> }` merged at cast time in `tryCast` (`stats.skill[id].patch`), so trees can change counts/ranges/statuses without new code.
- Player unit for the Shade is `assassin` (`shade` is the night monster). Companion `rankTalent` already existed → class ones are `learnTalent` / `canLearnTalent`, type `ClassTalentDef`.
- Class picker shows on first visit (`classSelect: 'first'`, no close button) and the class is remembered in localStorage; Playwright (`navigator.webdriver`) skips it unless `?pick`.
- **Regions**: `LevelId` carries `region` (dungeons too, which sets the biome). Travel = `travel` objects at map edges + `from_<region>` spawns; quests get `visit`, biome-scoped `depth` (default crypt) and named `boss` (default Bone Warden). World-event rift waves use the region's biome enemies. Bounties follow the level band.
- **Bosses**: `ai.kit = { slam, fan, charge, adds }`; the Bone Warden keeps the default kit.
- **Tileset** gained 14 tiles appended at the end (gids stable; Mossvale unchanged). `gen-regions.ts` also opens Mossvale's east wall and adds its `travel`/`from_whisperwood` objects.
- Gotchas: a fresh pxl sheet must be added to `icons.ts` SHEETS (prettier splits that array; edit it by line); `Object.entries` over a union of set piece maps widens to `any` (cast); a committed test failed once because I chained `;` instead of `&&` before `git commit` — always gate the commit on the test result.

## 2026-12-02 — Session 21: lantern in walls, round rock shadows, autoplay threats (user reports)
- **Lantern stuck in walls:** carried lights sit 8–10 px above the feet; standing just below a wall that point is inside the wall tile, and every ray along the wall row was blocked (a thin cone). `Game.lightY` drops such lights onto the feet's tile (lantern, glow and elite lights).
- **Rocks cast square shadows from lights:** only sun shadows knew about `shape: round`. Now `blocks()` tests the ray segment against the rock's disc (centre (0.5, 0.6) of the tile, r 6) in `reaches()`, including the pixel's own tile, and grass in a rock tile outside the disc counts as ground (no more lit square around rocks).
- **Autoplay ignored enemies:** a foe given up after 8 s without progress stayed skipped even when it stood next to the player. Threats (< 70 px, or aggro'd within 160 px) are always fought unless they're unreachable (`blocked`, set when A* finds no path; cleared on sweeps). Test added.

## 2026-12-02 — Session 20: water look, fish ripples, fireflies over water (user request)
- **Water (lighting.frag):** 4 depth bands (shallow turquoise → deep blue) with a narrow ordered-dither seam (`bayer4`), drifting wave dashes on 2 px rows (light crests / darker troughs), lighter shallows, a second foam line that breathes; sun glints only on crests (the old sparkle field read as static).
- **Gotcha:** Pixi compiles our filter as **GLSL ES 1.00** (its compat header `#define in varying`…), so no array constructors / non-constant indexing of const arrays — the first Bayer version blacked out the screen. Arithmetic Bayer instead. Check the browser console for shader errors when the frame goes black.
- **Fish:** `WeatherFx` spawns a ring every 0.6–2.2 s at a random deep water pixel in view (≥ 10 px from shore), 30% with jump droplets; up to 8 rings go to `uRipples` (`Lighting.setRipples`), drawn as squashed 1 px ellipses (plus an inner ring) that fade over 1.6 s.
- **Night:** up to 18 extra fireflies spawn over water and are tethered to their spot, hovering low; their light pools on the surface via the water glint.

## 2026-12-02 — Session 19: portrait phones, dungeon autoplay, more flicker work (user requests)
- **Portrait:** `VIEW` (constants.ts) is mutable; `Game.fit` picks 480×270 landscape or 270×(300–480) portrait — 270 wide at a whole device-pixel scale, as tall as leaves ~270 CSS px of thumb room — and `setView` resizes renderer, entity mask, filter area (`uMaskSize` follows `VIEW` each frame). View top-aligned; `--view-h` places the touch menu row right under it (`body.portrait .touch .menu` in App.vue — `:global(x) .y` in scoped CSS compiles to just `x`!). Panels: portrait zoom = w/560, `max-width: var(--vw)`. Rotate prompt removed.
- **Autoplay** (`shared/sim/autoplay.ts`, Z / touch button, dungeons only): nearest foe (best ready skill in reach, dodge-roll at kiting casters) → nearby loot first → chests → stairs / boss portal; A* paths re-planned on goal tile change or when wedged. Gives up a goal after 4 s (8 s fights) *without progress* (route getting shorter or the foe losing HP), and sweeps skipped goals twice before leaving. Manual input overrides it for that step; potions at 35% HP; turns off back in town. Test: clears three generated floors headless.
- **Flicker (now also on phone):** still not reproducible here. Added `precision highp sampler2D` (Pixi defaults undeclared samplers to lowp) and a touch graphics-quality button (gear; toasts high/medium/low) so the user can narrow it down — ask what flickers and whether "low" stops it.

## 2026-12-02 — Session 18: tablet flicker + roomier dungeons (user reports)
- **Flicker (tablet, not storms):** couldn't reproduce on SwiftShader (frame-diff probe: only intended motion). Two likely mobile-GPU causes fixed: (1) `hash()` was `fract(sin(dot)*43758)`; mobile GPUs evaluate `sin` of large arguments coarsely, and the sparkle/foam/wave/puddle inputs grow with `uTime`, so whole blocks could blink → Hoskins hash12 (no sin), and `uTime` wraps at 1200 s. (2) Fractional scaling (Session 17) makes world pixels alternate 4/5 device px while the camera scrolls → shimmer; now only frames with fit < 3× scale fractionally, everything else is whole device pixels. If the user still sees flicker, ask what it looks like (whole screen vs. spots, moving vs. standing).
- **Dungeons:** corridors 3 wide (30%: 4) instead of 1–2 — the 3/4 wall face eats a row and two followers walk along; rooms 15–24 × 12–17 on 128×96, boss arena 30×20, cross arms wider, pillars every 5×4, caves less closed (64% floor seed), packs 4–7.

## 2026-12-01 — Session 17: phone-frame layout + water draw order (user reports)
- **Phone in claude.ai's artifact viewer** is a ~686×286 CSS px frame: controls now scale with the space (`--tc` in TouchControls), context buttons sit beside the pad, the action bar/minimap move top-left on touch, the quest tracker hides under 520 px tall, and at DPR ≥ 2 the world scales fractionally to fill the frame (integer device-pixel steps wasted a fifth of it). Test: 686×286 @3.5 touch viewport.
- **Water over sprites:** the lighting pass tinted every pixel on a water tile, so a player on the south shore had their head "under water". `Game.renderMask` renders only the entity layer into a canvas-sized RenderTexture each frame; lighting.frag skips water/foam/puddles where `uMask` alpha > 0.5. Reflections still sample the full image (players reflect).

## 2026-12-01 — Session 16: phone support + Phase 11 (gathering, fishing, crafting, codex)
- **Phone:** `ui/TouchControls.vue` (floating joystick on the left 45%, attack + 3 skills + dodge, interact/potion/tame, menu row). `Input.touchButton/stick` feed the same actions; touch auto-aims (`Game.autoAim`, nearest enemy ahead). `Game.fit` scales by whole *device* pixels (`scale` is CSS px per world px, fractional with DPR) → big crisp view on phones. `.ui` CSS zoom for small screens with `--vh` (zoom shrinks `100vh`). Controls hide while panels are open and release held buttons (a button removed mid-press never gets pointerup). Rotate prompt in portrait. Vite `base: './'` + `BASE_URL` map paths so the build runs from a sub-path.
- **Gotcha:** an HTML comment between `v-if` siblings in App's root fragment mounted GameCanvas twice (two Game instances) after a state change. Single root element + `v-show` fixed it.
- **Phone preview:** the dist build is published as a private claude.ai artifact (page = title + app root + built script/css; all dist files as artifact files; `.tmj/.tsj` need `contentType: application/json`).
- **Phase 11 shared:** `data/crafting.ts` (materials, professions, tools, nodes, fish, gems ×3 cuts, buffs, recipes, bestiary tiers + lore, achievements) and `crafting/crafting.ts` (gather, rollFish/biteDelay, reel minigame `createReel/stepReel`, recordCatch, craft/applyBuff/pruneBuffs, upgradeTool, sockets/gems/reforge, recordKill/bestiaryBonus, noteItem, checkAchievements/setTitle). Character extends `CraftingState`. Gems are item mods (`itemMods`); buffs + bestiary feed `computeStats` (`CombatStats.vs` → damage multiplier per unit kind).
- **Phase 11 client:** nodes/stations as props (depleted sprite while regrowing, personal timers), F routing: node → gather channel (moving cancels), station → craft panel, nothing → cast if water ahead; bite window → F hooks; reel holds F (touch: hand button). HUD: activity banners + reel bar, buff icons. CraftPanel (stations), forge additions (sockets, gems, reforge, tools), materials pouch in the bag, CodexPanel (O / touch menu). Art: `art/crafting.px.js`.
- **Screenshot fixes:** reel label wrapped over the bar; test needed an in-page angler (10 fps round-trips lose fish); F while waiting now reels in.

## 2026-11-30 — Session 15: companion collection, A* walkers, fliers (user request)
- User: Phase 5 waits (no PC access). Companions become a **collection** obtainable from quests, dungeons and shops for various currencies; they follow the player, some fly, some walk, walkers path with A*.
- `data/companions.ts`: `COMPANIONS` catalog (12, stable ids = save keys) with role (talent tree), move walk/fly, sprite/scale, portrait, per-level aura, fixed traits, source (quest / shop npc+currency+price / drop / tame), `pickup`, `light`. Random mercenaries, tactics and the separate pet slot are gone (taming unlocks a companion). `PARTY_SIZE` 2.
- `companions/companions.ts`: `unlockCompanion` (duplicate → +15 Rift Shards), `buyCompanion` (gold/scrap/shards), `shopCompanions(npc)`, `tameable(kind)`. New currency `Character.shards`; `LootDef.companion`/`shards` + `LootDrop` kinds `companion`/`shards` (boss → Boneling 30%, iron/gilded chests → Crypt Bat 4/8%, elites 1–3 shards, every won world event 5–10 shards, sealed rift → Ember Sprite 15%).
- Gotcha: a type cycle UNITS → loot companion id → COMPANIONS → tame `UnitKind` → UNITS; tame source `unit` is a plain string now.
- `world/astar.ts`: 8-dir A* with no corner cutting, octile heuristic, binary heap, node cap. Client walkers: mover + `moveBox` collision, re-plan when the goal tile changes (throttled 0.25 s) or when stuck 0.4 s, speed 70–170 by distance, teleport > 320 px. Fliers: lerp, 12 px hover + bob, ground shadow ellipse, optional glow light.
- UI: Company sheet left side is the collection grid (locked = grey, "how to get", "would give you"); NPCs selling companions get "Companions for sale" (`screen: 'companions'`, `store.vendor`); purse/HUD show Rift Shards; companion drops have a teal beam + "★ Name" label. Pixel art: 7 creature portraits + shard icon.
- Visual test: `tools/visual/companions.cjs` (shop, A* around the ruin wall and the lake, drop pickup, collection).

## 2026-11-30 — Session 14: MMO direction + followers rework (user decision)
- **Ithyra is an MMO.** User decisions: keep action combat; PvE first (opt-in PvP later); zone channels (~50–100 players) + private dungeon instances per party; companions become **followers** that only follow and boost the player. GDD §5/§11, TECH_DESIGN "MMO architecture", and the plan (Phase 5 → "MMO foundation", Phase 13 → MMO social & economy) updated.
- Followers: `followerMods(c)` = class aura × level + 50% of follower gear + talents + traits + bond perks, all applied to the player via `partyMods` → `computeStats`. Talents/traits/bond rebalanced to player-sized numbers. 1 active follower (`PARTY_SIZE`) + pet; toggling another follower replaces the current one.
- Removed from the sim: companion AI/tactics, downed/revive, heal skill kind, taunt, companion skills (cleave/taunt/arrow/volley/smite/heal) and companion unit stats. Kept: multi-target enemy targeting (needed for multiple players), escort.
- Client: followers + pet are view-only (`followers[]`, `renderFollowers`), trailing at different distances so the pet isn't hidden. HUD shows a follower frame (portrait, level, bond) instead of health frames; Company sheet shows "Gives you" bonuses.
- Next: Phase 5 MMO foundation (doesn't need Mongo to start: in-memory/file `Store`).

## 2026-11-30 — Session 13: Phase 9 done (day/night, weather, world events, ambience)
- Shared: `world/time.ts` (`dayPhase`, `worldClock(epoch)` → same time for everyone, `sunAt`), `data/weather.ts` + `world/weather.ts` (`weatherAt(region, seconds)`: Markov chain per 150 s segment, replayed from a 12-segment lookback so it's stateless/deterministic; params blend over the first 20%), `elementMods` (rain: fire ×0.8, lightning ×1.2; night: shadow ×1.15, holy ×0.9) → `w.elementMult` used in `damage()` and burn power.
- Sim: spawns with `when` (night/day/storm) via `w.conditions` (client sets each frame); night units fade (`vanish` event) at dawn and reset so they return right at nightfall. New units shade (night, glows), thief (`ai.type: 'flee'`, `goldOnHit`), cart (`escort` route; rolls through its own side in `separate`). `events/worldEvents.ts` runs rift (3 waves → gilded chest), thief (30 s), caravan (ambush every 16 s → iron chest); leaving >520 px for 10 s fails.
- Render: lighting.frag got sun shadows (walk ≤2 px steps toward the sun so edges are straight; tile B channel = round occluder → disc shadow for rocks), drifting cloud shadows, fog banks (fbm, violet in Veil Storms), wet ground + puddles + rain ripples. grade.frag: per-phase tint + lightning wash. `render/Weather.ts`: rain/snow/ash/veil particles in world space (lit), splashes/ripples, night fireflies with tiny lights. Unit sun shadows: tapered blobs in a Graphics under the entity layer.
- **Screenshot fixes:** puddles first covered ~40% of the ground as black blobs (threshold 0.6 → 0.78, lighter sky-mirror look); ray-march steps of ~5 px made staircase shadows; rocks threw square shadows (`shape: round`); the caravan cart was stuck behind the player (player is never pushed); event tracker overlapped the top-left hint.
- Audio: `game/audio/Ambience.ts` synthesizes rain/wind/thunder/birds/crickets/dungeon drone with Web Audio and crossfades by state; starts on the first key/click; M mutes. Howler + music wait for real audio files.
- Dev hooks: `G.forceWeather = 'storm'`, `G.startEvent('rift'|'thief'|'caravan')`, `G.cancelEvent()`. Visual test `tools/visual/world.cjs`; day contact sheet `docs/screenshots/phase9-day-cycle.png`.

## 2026-11-30 — Session 12: Phase 8 done (companions, tavern, pets)
- Data: `shared/data/companions.ts` (classes brann/lys/fighter/archer/cleric, roles tank/fighter/archer/healer, 2×3 talents per role, traits incl. party-wide ones, bond perks, pets). Logic: `shared/companions/companions.ts` (stats, xp capped at player level, bond, gifts, gear slots weapon/armor/2 trinkets, talents with tier gates, daily tavern, hire/dismiss/party, story recruit). `partyMods()` feeds party traits + pet into the player's `computeStats` (MF/GF).
- Sim: companions are `team: 'player'` units with a `brain`; `companionIntent` = heal (healer) → target by tactic (aggressive/defensive/support/follow, focus elites) → role fighting (tank taunts, fighter whirlwinds, archer volleys, ranged keep a band) → formation behind the player; teleport when >420 px away. Enemies now pick a target (`enemyTarget`): sticky, nearest visible party member; taunt skills (`taunt: true`) steal it. New skill kind `heal`.
- Downed instead of dead: `downed` units are skipped by targeting/projectiles/separation; auto-revive at 30% after 6 s with no hunting enemy nearby, or the player holds F next to them for 1.5 s (50%). Events: heal, downed, revive.
- Gotcha (again): setting hp to exactly 0 in tests doesn't down/kill — regen ticks first. Use a negative value.
- Gotcha: Pixelify Sans' "fi" ligature looks like "A" ("Aghter"). `font-feature-settings: 'liga' 0` on body (the `font` shorthand resets `font-variant-ligatures`, not feature settings).
- Gotcha: the UI snapshot must be re-emitted after `refreshDaily()` (tavern list was empty in the UI).
- Kit: new `px-button` (9-slice art, `.on` state) and `fill_bond`/`fill_ally` bar fills. Portraits for Brann, Lys, Mags the innkeeper and three merc classes; icons bond_heart, charm, paw.
- Keys: U company sheet, G tame. Visual test: `tools/visual/party.cjs`.

## 2026-11-30 — Session 11: terrain blending + rounded water (user request)
- `apps/client/src/game/map/terrain.ts`: ground layers with `terrain` tiles are baked per pixel at load. Per pixel: cubic B-spline (5×5 tiles) weight per neighbor gid → pick terrain (value-noise wobble scaled by `terrain_rough`, skipped when one side clearly wins) → pick variant within it (noise + own-tile bonus `OWN` so lone flower tiles survive). Kernel is separable per gid (`rows`) for speed; 1px rim pass for `terrain_edge`.
- Water: the shader no longer scans tiles. loadMap builds a per-pixel water mask (blended result) → `waterField` (exact EDT, Felzenszwalb) → texture `uWater`: R = px to shore, G = px run to north shore (reflection mirror line). Depth, foam and reflections now follow the rounded shoreline.
- Perf: ~300 ms for a 100×76 dungeon in node, overworld ~100 ms. `shortcut:` runs on the main thread at load; move to a worker if maps grow.
- Gotcha: collision is still per tile, so rounded water corners leave a few walk-blocked grass pixels (and vice versa). Fine at this scale.

## 2026-11-30 — Session 10: Phase 7 done (town, quests, dialogue, vendors)
- Quest state lives in `Character.quests`; defs = `QUESTS` + today's `char.bounties.list` (`Game.questDefs`). Game feeds events: kill (with elite), chest (not mimic), depth on entering a floor, boss, talk (dialogue open).
- Dialogue is data + quest state (no branching graph yet). NPC ids = map object names.
- **Bugs found via screenshots:** typewriter used setInterval → crawled at low FPS (now elapsed-time based); tooltips clipped inside transformed/scrolling panels (now `<Teleport to="body">`); quest text showed npc ids ("Return to elder") → `npcName()`.
- `art/town.px.js`: portraits share a `bust()` op list + per-NPC hair/headwear; added skin keys c/C/t to the palette.

## 2026-11-30 — Session 9: pixel UI kit (user: "focus on UI, detailed, all from claude-pxl") + bigger rooms
- **All HUD/UI chrome is pxl art** (`art/hud.px.js`): panel (ornate brass corners + rivets), title plaque, slots (plain/equip), bar frame + tiled fills (hp/xp/boss), keycap, +/close buttons, tooltip glass, ribbon banners (reward red / info plum), divider + gem, level badge, boss skull, empty-slot ghost silhouettes (item icons recolored). Art entry: `art/all.px.js` (includes `palette.px.js`, `ui.px.js`, `hud.px.js`).
- `ui/kit.css` maps each piece to a class (`px-panel`, `px-title`, `px-slot[.equip]`, `px-bar.{hp,xp,boss}`, `px-key`, `px-btn.{plus,close}`, `px-tooltip`, `px-banner[.info]`, `px-divider`, `px-badge`); art is exposed as CSS vars `--px-<name>` by `ui/icons.ts`. Border widths = 2 × slice sizes (noted in the art file).
- Fonts: Pixelify Sans (body) + Silkscreen (titles) via @fontsource (OFL).
- HUD moved to `ui/GameHud.vue` (action bar, boss bar, banners); panels rebuilt; toasts have kinds (`reward` red ribbon, `info` plum).
- Rooms 11–20 × 9–15 tiles on a 100×76 floor, boss arena 26×18, packs 3–6. (Session 18: 15–24 × 12–17 on 128×96, arena 30×20, packs 4–7.)
- Screenshot findings fixed: panel dither band (filler noise), boss plaque hidden under the bar, character sheet cut off at 720p, keycaps/badge/potion count too small, minimap colors.
- Known: a wall-face pixel right next to a wall torch can still blow out to white.

## 2026-11-30 — Session 8: Phase 6 done (dungeons); Phase 5 blocked
- Phase 5 needs MongoDB; container has no Docker daemon and `fastdl.mongodb.org` is blocked. Proposed an `ithyra` environment allowing it → **user declined**; user chose to do Phase 6 first. Don't re-propose; Phase 5 needs a DB the user provides (local docker or Atlas) or a later decision.
- Generator emits Tiled JSON → zero new rendering code for dungeons. `loadMap(url, raw?)` takes an in-memory map; `url` anchors tileset paths.
- `Game.enterLevel()` tears down/rebuilds level state (views, drops, fx via `Fx.clear()`, lighting keeps quality).
- **Bugs caught:** multi-item loot edit silently didn't apply (Prettier re-wrapped the target line) → test caught it; dungeon too dark (night ambient × dark tiles) → fixed ambient; wall torches lit from inside the wall → light moved in front; torch/portal overexposure; chest loot picked up before it could be seen → 0.7 s pickup delay + wider scatter; boss test placed player in a pillar (test bug).
- **Gotcha:** my Python edit scripts assert on exact text; Prettier reformats `.ts/.vue/.cjs` (not `art/`) after every `pnpm format` — re-read before editing, or use regex.
- **Next:** Phase 7 (town, NPCs, quests, dialogue) unless the DB question is settled for Phase 5.

## 2026-11-30 — Pixel UI art with pxl (user request)
- User asked to use **github.com/crsolver/claude-pxl** for UI pixel graphics (item/skill icons etc.). Vendored as project skill `.claude/skills/pxl-pixel-art` (MIT). It's a pixel-art-as-code DSL → PNG sheets + TexturePacker JSON.
- Source: `art/ui.px.js` (21 item icons via `icon()` helper that centers outlined art in 16×16, recolor `variant()`s, 4 skill tiles 20×20, potion, gold, 9-slice `panel`/`slot` frames). Build: `pnpm art` → `apps/client/public/assets/ui/{items,skills,frames}.{png,json}`.
- Client: `ui/icons.ts` loads sheets before the game starts, cuts per-icon canvases/data URLs, sets CSS vars `--frame-panel`/`--frame-slot` for `border-image` (scale 2: slice 8 → 16px, slice 4 → 8px).
- Iterated by reading pxl previews: axe looked like a flag/spoon, caps like headphones, vest like a cat face, slash icon like a moon → redrawn. In-game: border-image fill hides inset box-shadow → rarity uses `outline`; slot borders shrank icons → 48px cells for exact 2× icons.
- New art workflow: edit `art/*.px.js` → `node .claude/skills/pxl-pixel-art/bin/pxl.js build art/ui.px.js --out <scratch> --only a,b` → read `_preview/*.png` → `pnpm art`.

## 2026-11-30 — Session 7: Phase 4 done (items & progression) + light falloff
- Character state lives in `Game.char` (shared `Character`), cloned into Pinia (`stores/game.ts`) on change; UI calls `gameApi()` methods. Sim player gets `computeStats(char)` via `setPlayerStats`.
- `Unit.stats: CombatStats` replaced `def.stats` everywhere (enemies scale by spawn `level`).
- **Found via tests:** Stormbreaker could drop below its base's item level (data bug).
- **Found via screenshots:** loot labels merged into one line → stacking pass; HUD skill name truncated.
- Dev hook now also exposes `window.__shared` (spawn showcase items in tests). `tools/visual/loot.cjs` covers the whole loop.
- Gotcha: `Game.stats` and the sim player's `stats` are the same object; mutate via `applyStats()` only.
- **Next:** Phase 5 — backend (accounts, persistence, server-side loot). Needs MongoDB reachable (see Session 2 note).

## 2026-11-30 — Light falloff softened (user feedback)
- User: light rings still too sharp. Falloff now 8 bands mixed 75% toward smooth (was 5 bands, 30%). Prefer smooth light gradients; pixel texture comes from the low resolution, not visible bands.

## 2026-11-30 — Rings toned down (user feedback)
- User: rings too visible. Now single 1px line, alpha k²·0.45, shorter (0.22/0.3 s), muted colors. Rings only hint the area; sparks, flashes and numbers carry impact. Keep area indicators subtle going forward.

## 2026-11-30 — Session 6: Phase 3 done (combat)
- Sim is fully in `shared` (server-ready): `createWorld/stepWorld/respawnPlayer`, data in `shared/data/{skills,units}.ts` (typed TS modules; move to JSON+zod only if non-dev authoring is needed).
- Client: `Game.ts` maps sim units → views (body + additive flash sprite), consumes `sim.events` for feedback; `render/Fx.ts` owns all juice.
- **Bugs found via screenshot analysis (not by tests):**
  - Rings/swooshes "missing" → they existed but were 1px and 2–3 frames long at low FPS. Now 2px, longer, ease-out. Verified with freeze-frames.
  - A skill tapped during another skill's recovery was silently dropped → 0.3 s input buffer.
  - Simultaneous damage numbers merged into "1117" → box-based stacking.
  - Slam flash blew out the player → softer, warmer, half haze.
  - Night too dark to see enemies outside light → night ambient raised to (0.13, 0.15, 0.3).
- **Testing technique:** headless SwiftShader runs at ~10–15 FPS, so time-based screenshots miss short effects. Use `window.__game` (dev only): teleport (`sim.player.m.x/y`), wait on a sim condition with rAF, then set `paused = true` and screenshot. Scripts in `tools/visual/`. Hide overlays with an injected style. Build contact sheets with `montage`.
- **Next:** Phase 4 — items, loot, inventory, leveling.

## 2026-11-30 — Session 5: lighting polish (user feedback)
- User asked for **"glowy"** lights and reported **walls shadowing other walls**. User also asked: *always test with screenshots and analyze them deeply* → `tools/visual-check.cjs`.
- Fixes, each verified on screenshots:
  - Wall pixels are lit if the open neighbor tile on the light's side (x, y or diagonal) is reachable → even wall rows, lit corner pillars.
  - Night desaturation moved into the lighting shader and applied to the ambient part only → lights keep full color at night.
  - Glow: hot whitish core → saturated edge color (c²), rings softened 30% toward smooth, additive in-air haze (per light, `haze` in light vec4 .a; lantern has 0 so it doesn't fog the player), water reflects light (light² glint).
  - Bloom strength scales with darkness (`0.2 + 1.2·dim`), threshold 0.72 — at 0.6 sunlit sprites glowed neon at noon.
- Gotcha: the placeholder NPC "elder" is tan; don't mistake it for a lighting tint on the player.

## 2026-11-30 — Session 4: Phase 2 done
- Lighting/shadows/water/bloom/grade working; quality presets on F4; time fast-forward on T.
- **Decisions / gotchas:**
  - Shadows via DDA grid walk in the lighting shader instead of polar shadow maps: tiles are the occluders, so it's exact, simple, single pass.
  - Fragment shaders must declare `precision highp float;` — Pixi's default vertex uses highp and the program fails to link otherwise (and world coords need highp).
  - App forces `preference: 'webgl'` (shaders are GLSL only; no WGSL versions).
  - Point-light intensity × (1 − 0.8·ambient luminance), or daytime characters blow out under bloom.
  - Lights from collision-only/hidden layers are ignored (parser).
  - Added dependency: `pixi-filters` (bloom). Headless check needs chromium args `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.
  - Perf unknown on real GPUs (container is CPU-only).
- **Next:** Phase 3 — combat & enemies.

## 2026-11-30 — Session 3: Phase 1 done
- User: maps and dungeon rooms will be made in **Tiled, exported JSON**. Conventions written to `docs/MAPS.md` (keep it in sync when adding map features).
- Shared: `world/tiled.ts` (parser, validates + gives actionable errors), `world/collision.ts` (feet-box vs tile grid), `sim/player.ts` + `sim/balance.ts`. 12 tests.
- Client: `Game.ts` (loop/camera/actors/debug), `input.ts`, `map/loadMap.ts`, placeholder character frames in `assets/textures.ts`.
- **Decisions / gotchas:**
  - Positions are feet (bottom-center); y-sort key = feet y; collision box is 10×6 at the feet (top-down overlap with walls is intended).
  - Sub-pixel camera: canvas is (480+2)×(270+2), world drawn at floor(cam), CSS translate by the fraction × scale inside an overflow-hidden viewport. Entity positions are rounded → up to 1 px player jitter while the camera is catching up; acceptable.
  - Skipped an ECS on purpose (Ponytail): `Actor[]` + shared `Mover`. Revisit in Phase 3.
  - Tile flip flags stripped (shortcut comment in tiled.ts).
  - `gen:placeholder-map` overwrites test-field.tmj; use `--tileset-only` once the map is hand-edited.
- **Next:** Phase 2 — lighting, shadows, water, post-processing.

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
