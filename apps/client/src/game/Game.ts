import {
  Application,
  Container,
  Graphics,
  Rectangle,
  RenderTexture,
  Sprite,
  Texture,
  TextureSource,
} from 'pixi.js'
import {
  addSocket,
  biteDelay,
  checkAchievements,
  craft,
  createReel,
  createRng,
  FISH,
  gather,
  GATHER_TIME,
  insertGem,
  MATERIALS,
  NODES,
  noteItem,
  pruneBuffs,
  recordCatch,
  recordKill,
  reforge,
  removeGem,
  rollFish,
  setTitle,
  stepReel,
  TOOLS,
  upgradeTool,
  ACHIEVEMENTS,
  BUFFS,
  type Reel,
  type Station,
  type Tool,
  ambientAt,
  dayPhase,
  elementMods,
  EVENT_INTERVAL,
  isNight,
  NPCS,
  startWorldEvent,
  stepWorldEvent,
  sunAt,
  weatherAt,
  worldClock,
  WEATHER,
  WORLD_EVENTS,
  type WeatherKind,
  type WeatherParams,
  type WorldEvent,
  type WorldEventKind,
  type SpawnWhen,
  activeParty,
  buyCompanion,
  companionDef,
  COMPANION_PICKUP,
  createMover,
  findPath,
  autoplay,
  autoMoved,
  createAutoState,
  moveBox,
  tameable,
  unlockCompanion,
  type CompanionId,
  type Mover,
  vanish,
  BOND_PER_KILL,
  CHARM_PRICE,
  equipCompanion,
  gainBond,
  gainCompanionXp,
  giveGift,
  rankTalent as rankCompanionTalent,
  TAME_HP,
  toggleParty,
  unequipCompanion,
  type CompSlot,
  addToBag,
  buyBack,
  buyItem,
  buyPotion,
  dailyBounties,
  moveStash,
  questEvent,
  QUESTS,
  salvageItem,
  sellItem,
  takeQuest,
  turnInQuest,
  upgradeItem,
  vendorStock,
  BODY,
  clockLabel,
  computeStats,
  createCharacter,
  createWorld,
  generateFloor,
  openChest,
  DROP_TTL,
  equipFromBag,
  gainXp,
  moveItem,
  pickUpDrops,
  learnTalent,
  appearance,
  type Appearance,
  type RaceId,
  DEFAULT_RACE,
  BIOMES,
  REGIONS,
  unitName,
  type BiomeId,
  type UnitDef,
  type RegionId,
  cantEquip,
  resetTalents,
  CLASSES,
  type ClassId,
  RARITIES,
  RARITY,
  setPlayerStats,
  DIR_VEC,
  spendAttr,
  unequip,
  xpBar,
  MAX_LEVEL,
  runMods,
  NORMAL_MODS,
  riftBiome,
  riftLevel,
  isGuardianFloor,
  betterRun,
  addSigil,
  takeSigil,
  sigilName,
  maxDifficulty,
  difficulty,
  RIFT,
  spendParagon,
  resetParagon,
  isoWeek,
  weeklyContracts,
  spawnChest,
  type RunMods,
  type RiftResult,
  type SigilModId,
  DAY_SECONDS,
  isSolid,
  respawnPlayer,
  SIM_DT,
  SKILLS,
  stepWorld,
  UNITS,
  type Attr,
  type Character,
  type CombatStats,
  type Drop,
  type Item,
  type QuestDef,
  type QuestEvent,
  type EliteAffix,
  type TiledMap,
  type EquipSlot,
  type ItemLoc,
  type MapLight,
  type Rarity,
  type SimEvent,
  type SimWorld,
  type SkillId,
  type Unit,
  type UnitKind,
} from '@ithyra/shared'
import { anims, characters, type AnimState, type CharKey } from './assets/manifest'
import { getFrames } from './assets/textures'
import { getPlayerFrames } from './assets/paperdoll'
import { loadRaceSprites } from './assets/raceSprites'
import { BORDER, VIEW } from './constants'
import { Input } from './input'
import { loadMap, type LoadedMap } from './map/loadMap'
import { Fx } from './render/Fx'
import { Lighting, type WorldLook } from './render/Lighting'
import { WeatherFx } from './render/Weather'
import { Ambience } from './audio/Ambience'
import { QUALITY, type Quality } from './render/quality'
import { iconCanvas } from '../ui/icons'

TextureSource.defaultOptions.scaleMode = 'nearest'

/** Player skills in priority order when several keys are held. */
/** Skill slot actions, highest priority first when several are held (E, Q, RMB, LMB). */
const SLOTS = ['s3', 's2', 's1', 's0'] as const
const RESPAWN_DELAY = 3
/** A skill tapped while busy (e.g. during another attack's recovery) is retried for this long. */
const INPUT_BUFFER = 0.3
const PICKUP_RADIUS = 12
const PICKUP_DELAY = 0.7
const INTERACT_RADIUS = 14
const OVERWORLD_URL = `${import.meta.env.BASE_URL}maps/test-field.tmj`
const BOSS_DEPTH = 3
/** Dungeons have no sky: a fixed dim, cool ambient so rooms stay readable beyond torchlight. */
/** Dungeon tiles per biome (gids in tilesets/placeholder.tsj). */
const BIOME_TILES: Record<BiomeId, Parameters<typeof generateFloor>[0]['tiles']> = {
  crypt: { floor: [10, 11], wallFace: 12, wallTop: 13, water: 6, torch: 9, stairs: 14 },
  cave: { floor: [20, 21], wallFace: 22, wallTop: 23, water: 6, torch: 18, stairs: 14 },
  temple: { floor: [24, 25], wallFace: 26, wallTop: 27, water: 6, torch: 28, stairs: 14 },
}
const ELITE_COLOR: Record<EliteAffix, [number, number, number]> = {
  molten: [1, 0.45, 0.15],
  swift: [0.3, 0.9, 1],
  vampiric: [0.9, 0.15, 0.3],
}
/** Grade tint per day phase (multiplied over the final image). */
const PHASE_TINT: Record<string, [number, number, number]> = {
  dawn: [1.04, 0.96, 1.0],
  day: [1, 1, 1],
  dusk: [1.08, 0.95, 0.86],
  night: [0.9, 0.96, 1.1],
}
/** Extra magic find at night in the overworld (GDD 9.1). */
const NIGHT_MF = 10

/** Something the player can talk to or use with F. */
export type Interactable =
  | { kind: 'npc'; id: string }
  | { kind: 'board' }
  | { kind: 'stash' }
  | { kind: 'station'; id: Station }
  | { kind: 'node'; key: string }
const INTERACT_TALK = 22

/** `from`: the region we walked in from (picks the arrival spawn). */
type LevelId =
  | { kind: 'overworld'; region: RegionId; from?: RegionId }
  | {
      kind: 'dungeon'
      seed: string
      depth: number
      region: RegionId
      /** data/endgame difficulty index. */
      difficulty: number
      sigil?: SigilModId[]
      /** Endless Rift run (depth = rift floor). */
      rift?: boolean
    }
type DungeonId = Extract<LevelId, { kind: 'dungeon' }>
/** A dungeon entrance the player stands at (opens the gate panel). */
export interface Gate {
  kind: 'dungeon' | 'rift'
  region: RegionId
}
const SIGIL_COLOR: [number, number, number] = [0.8, 0.5, 1]
interface Prop {
  kind:
    'entrance' | 'portal' | 'chest' | 'opened' | 'board' | 'stash' | 'decor' | 'node' | 'station'
  sprite: Sprite
  x: number
  y: number
  chestId?: number
  /** Gathering node type (data/crafting NODES) or station id. */
  name?: string
}
/** Depleted look per profession while a node regrows. */
const DEPLETED: Record<string, string> = {
  mining: 'rock_depleted',
  herbalism: 'plant_depleted',
  woodcutting: 'stump',
}
const STATION_SPRITE: Record<string, string> = { alchemy: 'alchemy_table', cooking: 'campfire' }
/** Fishing: cast reach in front of the player, bite window. */
const CAST_MIN = 14
const CAST_MAX = 44
const BITE_WINDOW = 0.9
const POTION_COOLDOWN = 3
const POTION_HEAL = 0.5
/** Rarities that get a light beam + ground light. */
const BEAM_RARITIES: Rarity[] = ['rare', 'epic', 'legendary', 'set', 'mythic']

interface DropView {
  sprite: Sprite
  beam: Sprite | null
  label: HTMLDivElement | null
  /** Label width in screen px (measured once). */
  labelW: number
  light: (MapLight & { haze: number }) | null
  born: number
}

/** Companion drops and Rift Shards: teal sparkle. */
const COMPANION_COLOR: [number, number, number] = [0.37, 0.94, 0.82]

/** Linear-ish RGB 0..1 → 0xRRGGBB (sprite tints). */
const rgbHex = ([r, g, b]: readonly number[]) =>
  (Math.round(r! * 255) << 16) | (Math.round(g! * 255) << 8) | Math.round(b! * 255)
const hexRgb = (hex: string) =>
  [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255) as [number, number, number]

/** Vertical additive glow column for loot beams (white; tinted per rarity). */
function beamTexture(): Texture {
  const c = document.createElement('canvas')
  c.width = 3
  c.height = 48
  const g = c.getContext('2d')!
  for (let y = 0; y < 48; y++) {
    const a = (y / 47) ** 1.6
    g.fillStyle = `rgba(255,255,255,${a * 0.35})`
    g.fillRect(0, y, 3, 1)
    g.fillStyle = `rgba(255,255,255,${a * 0.8})`
    g.fillRect(1, y, 1, 1)
  }
  return Texture.from(c)
}

/** A companion trailing the player (visual only). Walkers path with A*; fliers glide and bob. */
interface Follower {
  id: CompanionId
  view: View
  x: number
  y: number
  fly: boolean
  /** Formation: which side of the player, how far behind. */
  side: number
  back: number
  /** Walkers: collision mover and the current A* path (tile coords). */
  m: Mover | null
  path: [number, number][]
  goal: number
  repath: number
  stuck: number
}
/** Followers this far away (px) jump to the player instead of walking. */
const FOLLOW_TELEPORT = 320

interface View {
  root: Container
  body: Sprite
  /** Additive copy of the body for the white hit flash. */
  flash: Sprite
  char: CharKey
  /** Players: race body + visible gear (assets/paperdoll); others use `char` placeholders. */
  look?: Appearance
  prevX: number
  prevY: number
  anim: string
  animTime: number
  flashT: number
}

export interface HudSnapshot {
  fps: number
  paused: boolean
  debug: boolean
  entities: number
  chunks: string
  lights: number
  clock: string
  quality: Quality
  /** Autoplay's current task, or null when off. */
  auto: string | null
  hp: number
  maxHp: number
  level: number
  xpFrac: number
  /** Paragon level (0 below the cap). */
  paragon: number
  gold: number
  potions: number
  potionCd: number
  dead: boolean
  /** Location label: 'Mossvale' or 'Crypt · Floor 2'. */
  place: string
  boss: { name: string; hp: number; maxHp: number } | null
  /** Companions following (bonuses only, no health). */
  followers: { name: string; portrait: string; level: number; bond: number }[]
  shards: number
  weather: string
  /** Gathering channel / fishing state for the HUD (reel bar). */
  activity:
    | null
    | { kind: 'gather'; label: string; frac: number }
    | {
        kind: 'fish'
        phase: string
        fish?: number
        zone?: number
        size?: number
        progress?: number
      }
  /** Active buffs: icon, name, seconds left. */
  buffs: { icon: string; name: string; left: number }[]
  title: string | null
  /** Something to talk to / use with F is in reach (touch shows its button lit). */
  canInteract: boolean
  /** Active world event for the tracker (dir = screen angle toward it, null when on screen). */
  event: { name: string; goal: string; left: number; wave: number; dir: number | null } | null
  /** Remaining cooldown fraction per player skill, 0 = ready. */
  cooldowns: Record<string, number>
  player: { x: number; y: number; tx: number; ty: number; state: string; facing: string }
}

export class Game {
  readonly app = new Application()
  private readonly viewport = document.createElement('div')
  private input!: Input
  private world = new Container({ sortableChildren: true })
  private entityLayer = new Container({ sortableChildren: true })
  private scene = new Container()
  private overlay = new Container() // unlit: fx, hp bars, debug
  private hpBars = new Graphics()
  private debugGfx = new Graphics()
  private fx = new Fx()
  private lighting!: Lighting
  private lanternLight: MapLight & { haze: number } = {
    haze: 0,
    x: 0,
    y: 0,
    radius: 80,
    color: [1, 0.88, 0.7],
    intensity: 0.5,
    flicker: true,
  }
  private time = 0
  /** 0..1, 0 = midnight, from the shared world clock (T fast-forwards locally). */
  private timeOfDay = worldClock(Date.now() / 1000).time
  private worldDay = worldClock(Date.now() / 1000).day
  /** Dev/tests: pin the weather. */
  forceWeather: WeatherKind | null = null
  private weather: { kind: WeatherKind; params: WeatherParams } = {
    kind: 'clear',
    params: { ...WEATHER.clear },
  }
  private weatherFx = new WeatherFx()
  readonly audio = new Ambience()
  private flash = 0
  private flashAgain = 0
  private windOff = 0
  private sunShadows = new Graphics()
  /** Entities only, rendered each frame so the lighting pass knows what stands over water. */
  private mask = RenderTexture.create({
    width: VIEW.w + BORDER * 2,
    height: VIEW.h + BORDER * 2,
    scaleMode: 'nearest',
  })
  private lootKey = ''
  /** Active overworld world event and the time until the next one. */
  event: WorldEvent | null = null
  private eventTimer = EVENT_INTERVAL * 0.4
  private eventProp: Prop | null = null
  private level!: LoadedMap
  private sim!: SimWorld
  private spawn = { x: 0, y: 0 }
  private overworldUrl = OVERWORLD_URL
  private views = new Map<number, View>()
  private projectiles = new Map<number, Sprite>()
  private npcs: View[] = []
  /** Gathering channel or fishing in progress (holds the player still). */
  activity:
    | null
    | { kind: 'gather'; t: number; total: number; key: string; node: string }
    | {
        kind: 'fish'
        phase: 'wait' | 'bite' | 'reel'
        t: number
        x: number
        y: number
        fish?: { id: string; size: number }
        reel?: Reel
      } = null
  /** Node key (x,y) → game time it regrows. Personal per player, like most MMOs. */
  private nodeReadyAt = new Map<string, number>()
  private bobber: Sprite | null = null
  // shortcut: client-side rolls until Phase 5 moves gathering/fishing/crafting to the server.
  private rng = createRng(Date.now())
  /** Following companions: visual only, trailing the player (they never fight). */
  private followers: Follower[] = []
  char: Character = createCharacter()
  stats: CombatStats = computeStats(this.char)
  /** Called whenever the character sheet changes (inventory, level, points). */
  onCharacter: (c: Character, s: CombatStats) => void = () => {}
  /** Called on level-up with the new level. */
  onLevelUp: (level: number) => void = () => {}
  /** Labels hidden below this rarity. */
  lootFilter: Rarity = 'common'
  private dropViews = new Map<number, DropView>()
  /** Generic toast (bag full, floor names, boss events). */
  onToast: (text: string, kind?: 'info' | 'reward') => void = () => {}
  /** Player pressed F next to an NPC, the bounty board or the stash. */
  onInteract: (t: Interactable) => void = () => {}
  /** Player walked into a dungeon entrance (null: walked away). */
  onGate: (g: Gate | null) => void = () => {}
  /** Difficulty / sigil / rift floor of the current level. */
  private mods: RunMods = NORMAL_MODS
  private riftStart = 0
  private gateAt: Prop | null = null
  /** Today's vendor stock (regenerated daily). */
  stock: Item[] = []
  private stockDay = ''
  private npcViews = new Map<string, View>()
  private markers = new Map<string, Sprite>()
  private prompt!: Sprite
  private near: Interactable | null = null
  private levelId: LevelId = { kind: 'overworld', region: 'mossvale' }
  private loading = false
  private props: Prop[] = []
  private explored = new Uint8Array(0)
  private minimap = document.createElement('canvas')
  private minimapTimer = 0
  private labelLayer = document.createElement('div')
  private beamTex!: Texture
  private potionCd = 0
  private fullMsgCd = 0
  private buffered: { skill: SkillId; t: number } | null = null
  private deathTimer = 0
  private camX = NaN
  private camY = NaN
  private scale = 1
  private acc = 0
  private paused = false
  private debug = false
  /** Dungeon autoplay (Z / touch button): shared/sim/autoplay drives the player until the floor is done. */
  private auto = false
  private autoState = createAutoState()
  private autoDoing = ''

  async init(host: HTMLElement, mapUrl: string, onHud: (s: HudSnapshot) => void) {
    const W = VIEW.w + BORDER * 2
    const H = VIEW.h + BORDER * 2
    // Custom shaders are GLSL only, so force WebGL even where WebGPU exists.
    await this.app.init({
      width: W,
      height: H,
      background: '#0b0b12',
      antialias: false,
      preference: 'webgl',
    })
    await loadRaceSprites()
    Object.assign(this.viewport.style, {
      position: 'relative',
      overflow: 'hidden',
      cursor: 'crosshair',
    })
    Object.assign(this.app.canvas.style, { position: 'absolute', imageRendering: 'pixelated' })
    this.viewport.appendChild(this.app.canvas)
    Object.assign(this.labelLayer.style, {
      position: 'absolute',
      inset: '0',
      pointerEvents: 'none',
      overflow: 'hidden',
    })
    this.viewport.appendChild(this.labelLayer)
    host.appendChild(this.viewport)
    this.beamTex = beamTexture()
    this.input = new Input(this.viewport)
    // Browsers only start audio after a user gesture.
    const wake = () => this.audio.start()
    window.addEventListener('keydown', wake, { once: true })
    window.addEventListener('pointerdown', wake, { once: true })

    this.entityLayer.zIndex = 1
    this.scene.addChild(this.world)
    this.scene.filterArea = new Rectangle(0, 0, W, H)
    this.overlay.addChild(this.hpBars, this.fx.layer, this.debugGfx)
    this.app.stage.addChild(this.scene, this.overlay)
    this.minimap.className = 'px-minimap'
    Object.assign(this.minimap.style, {
      position: 'absolute',
      right: '8px',
      top: '8px',
      imageRendering: 'pixelated',
      width: 'min(200px, 20%)', // small views (phones, embedded previews) keep most of the world
      background: '#120c18',
      pointerEvents: 'none',
    })
    this.viewport.appendChild(this.minimap)
    this.overworldUrl = mapUrl
    this.prompt = new Sprite(Texture.from(iconCanvas('prompt_f')))
    this.prompt.anchor.set(0.5, 1)
    this.overlay.addChild(this.prompt)
    await this.enterLevel({ kind: 'overworld', region: 'mossvale' })

    let hudTimer = 0
    this.app.ticker.add((t) => {
      const dt = Math.min(t.deltaMS / 1000, 0.25) // avoid a catch-up spiral after tab switches
      this.frame(dt)
      if ((hudTimer += dt) >= 0.1) {
        hudTimer = 0
        onHud(this.snapshot(Math.round(t.FPS)))
      }
    })
  }

  /** Tears down the current level and builds the overworld or a generated dungeon floor. */
  private async enterLevel(id: LevelId) {
    this.loading = true
    this.autoState = createAutoState()
    if (this.auto && id.kind === 'overworld') {
      this.auto = false
      this.onToast('Autoplay off · back in town')
    }
    const prevHp = this.sim ? this.sim.player.hp : Infinity
    // --- teardown ---
    for (const v of this.dropViews.values()) {
      v.label?.remove()
      v.beam?.destroy()
    }
    for (const sp of this.projectiles.values()) sp.destroy()
    this.fx.clear()
    this.dropViews.clear()
    this.views.clear()
    this.projectiles.clear()
    this.npcs = []
    this.props = []
    this.npcViews.clear()
    this.followers = []
    for (const m of this.markers.values()) m.destroy()
    this.markers.clear()
    this.entityLayer.removeChildren().forEach((c) => c.destroy({ children: true }))
    if (this.level)
      this.world.removeChild(
        this.level.below,
        this.sunShadows,
        this.entityLayer,
        this.level.above,
        this.weatherFx.layer,
      )
    this.weatherFx.clear()
    this.event = null
    this.eventProp = null
    this.level?.below.destroy({ children: true })
    this.level?.above.destroy({ children: true })

    // --- build ---
    const mods = (this.mods =
      id.kind === 'dungeon'
        ? runMods({
            difficulty: id.difficulty,
            sigil: id.sigil,
            riftFloor: id.rift ? id.depth : 0,
          })
        : NORMAL_MODS)
    const floor =
      id.kind === 'dungeon'
        ? generateFloor({
            seed: `${id.seed}:${id.depth}`,
            depth: id.rift ? Math.min(id.depth, 5) : id.depth,
            // Monsters match you, but never drop below the region's band.
            level: id.rift
              ? riftLevel(this.char.level, id.depth)
              : Math.max(REGIONS[id.region].levels[0], this.char.level) + id.depth - 1,
            boss: this.bossFloor(id),
            biome: this.biomeOf(id),
            elite: mods.elite,
            tileset: { firstgid: 1, source: 'tilesets/placeholder.tsj' },
            tiles: BIOME_TILES[this.biomeOf(id)],
          })
        : null
    this.level = await loadMap(
      id.kind === 'dungeon'
        ? `${import.meta.env.BASE_URL}maps/dungeon.tmj`
        : (this.overworldUrl = `${import.meta.env.BASE_URL}maps/${REGIONS[id.region].map}`),
      floor?.map as TiledMap,
    )
    const { map } = this.level
    this.level.above.zIndex = 2
    this.world.addChild(
      this.level.below,
      this.sunShadows,
      this.entityLayer,
      this.level.above,
      this.weatherFx.layer,
    )
    const quality = this.lighting?.quality
    this.lighting = new Lighting(map, this.level.water, this.mask)
    if (quality) this.lighting.quality = quality
    this.scene.filters = this.lighting.filters

    const named = (n: string) => map.objects.find((o) => o.type === 'spawn' && o.name === n)
    const spawn =
      (id.kind === 'overworld' && id.from && named(`from_${id.from}`)) || named('player')
    if (!spawn) throw new Error('map is missing point object type "spawn" named "player"')
    if (id.kind === 'overworld') this.spawn = { x: spawn.x, y: spawn.y }
    const num = (v: unknown, d: number) => (typeof v === 'number' ? v : d)
    const enemies = map.objects
      .filter((o) => o.type === 'enemy')
      .map((o) => {
        if (!(o.name in UNITS))
          throw new Error(`enemy "${o.name}" unknown; use one of ${Object.keys(UNITS)}`)
        return {
          kind: o.name as UnitKind,
          x: o.x,
          y: o.y,
          level: num(o.props.level, 1),
          elite: o.props.elite as EliteAffix | undefined,
          when: o.props.when as SpawnWhen | undefined,
        }
      })
    const chests = map.objects
      .filter((o) => o.type === 'chest')
      .map((o) => ({
        x: o.x,
        y: o.y,
        tier: o.name as 'wooden' | 'iron' | 'gilded',
        mimic: o.props.mimic === true,
      }))
    const seed = id.kind === 'dungeon' ? `${id.seed}:${id.depth}` : this.overworldUrl
    this.sim = createWorld(
      map,
      seed,
      { kind: CLASSES[this.char.cls].unit, x: spawn.x, y: spawn.y },
      enemies,
      this.char.luck,
      {
        respawn: id.kind === 'overworld',
        chests,
        conditions: {
          night: id.kind === 'overworld' && isNight(this.timeOfDay),
          storm: false,
        },
        mods,
      },
    )
    this.applyStats()
    this.sim.player.hp = Math.min(this.sim.player.stats.maxHp, prevHp) // health carries between floors
    for (const o of map.objects) {
      if (o.type === 'npc' && !this.char.companions.some((c) => c.id === o.name)) {
        const v = this.makeView('npc', o.x, o.y)
        this.npcs.push(v)
        this.npcViews.set(o.name, v)
      }
      if (o.type === 'board') this.addProp('board', 'bounty_board', o.x, o.y)
      if (o.type === 'node' && NODES[o.name]) this.addProp('node', o.name, o.x, o.y).name = o.name
      if (o.type === 'station' && STATION_SPRITE[o.name])
        this.addProp('station', STATION_SPRITE[o.name]!, o.x, o.y).name = o.name
      if (o.type === 'stash') this.addProp('stash', 'stash', o.x, o.y)
      if (o.type === 'prop') this.addProp('decor', o.name, o.x, o.y)
      if (o.type === 'dungeon')
        this.addProp('entrance', `${o.name}_entrance`, o.x, o.y).name = o.name // crypt/cave/temple/rift
      if (o.type === 'exit' && o.name === 'portal') this.addProp('portal', 'portal', o.x, o.y)
    }
    for (const c of this.sim.chests)
      this.addProp('chest', `chest_${c.tier}`, c.x, c.y).chestId = c.id
    this.spawnFollowers()
    this.explored = new Uint8Array(map.width * map.height)
    this.minimap.width = map.width * 2
    this.minimap.height = map.height * 2
    this.minimap.style.display = id.kind === 'dungeon' ? '' : 'none'
    this.camX = this.camY = NaN
    this.levelId = id
    if (id.kind === 'dungeon' && id.rift) this.quest({ type: 'rift', floor: id.depth })
    else if (id.kind === 'dungeon')
      this.quest({ type: 'depth', depth: id.depth, biome: this.biomeOf(id) })
    else {
      this.quest({ type: 'visit', region: id.region })
      this.refreshDaily()
    }
    this.emitCharacter() // the UI snapshot must include today's bounties, stock and tavern
    this.loading = false
    this.onToast(this.place)
  }

  /** 'Whisperwood', 'Hollowroot Caves · Floor 2 · Veteran' or 'The Undercroft · Floor 5 · Guardian'. */
  get place() {
    const id = this.levelId
    if (id.kind === 'overworld') return REGIONS[id.region].name
    const biome = BIOMES[this.biomeOf(id)]
    const tier = id.difficulty ? ` · ${difficulty(id.difficulty).name}` : ''
    if (id.rift)
      return `${RIFT.name} · Floor ${id.depth}${this.bossFloor(id) ? ' · Guardian' : ''}${tier}`
    return `${biome.name} · ${this.bossFloor(id) ? unitName(biome.boss) : `Floor ${id.depth}`}${tier}`
  }

  /** Rift floors rotate biomes; normal dungeons use their region's. */
  private biomeOf(id: DungeonId): BiomeId {
    return id.rift ? riftBiome(id.depth) : REGIONS[id.region].biome
  }
  private bossFloor(id: DungeonId) {
    return id.rift ? isGuardianFloor(id.depth) : id.depth === BOSS_DEPTH
  }

  /** From the gate panel: start a run at a difficulty, optionally burning a sigil. */
  enterDungeon(tier: number, sigilId: string | null, rift: boolean) {
    const id = this.levelId
    if (id.kind !== 'overworld' || this.loading) return
    if (rift && this.char.level < RIFT.minLevel)
      return this.onToast(`${RIFT.name} opens at level ${RIFT.minLevel}`)
    const t = Math.max(0, Math.min(tier, maxDifficulty(this.char.level)))
    const sigil = sigilId ? takeSigil(this.char, sigilId) : null
    this.char.difficulty = t
    this.onGate(null)
    this.riftStart = this.time
    void this.enterLevel({
      kind: 'dungeon',
      seed: Math.random().toString(36).slice(2, 8),
      depth: 1,
      region: id.region,
      difficulty: t,
      sigil: sigil?.mods,
      rift,
    })
  }

  /** Records a finished rift run (death ends it): personal best + leaderboard; returns the summary. */
  private endRift(id: DungeonId): string {
    const run: RiftResult = { floor: id.depth, time: Math.round(this.time - this.riftStart) }
    const best = betterRun(run, this.char.riftBest)
    if (best) this.char.riftBest = run
    const t = `${Math.floor(run.time / 60)}:${String(run.time % 60).padStart(2, '0')}`
    if (best) this.onRiftRun(run)
    return `${RIFT.name}: floor ${run.floor} in ${t}${best ? ' · new best!' : ''}`
  }
  /** A new personal best (the UI posts it to the leaderboard). */
  onRiftRun: (r: RiftResult) => void = () => {}

  private addProp(kind: Prop['kind'], icon: string, x: number, y: number): Prop {
    const sprite = new Sprite(Texture.from(iconCanvas(icon)))
    sprite.anchor.set(0.5, 1)
    sprite.position.set(Math.round(x), Math.round(y))
    sprite.zIndex = y
    this.entityLayer.addChild(sprite)
    const prop: Prop = { kind, sprite, x, y }
    this.props.push(prop)
    return prop
  }

  /** Doors, stairs, portals and chests the player walks into. */
  private interact() {
    const p = this.sim.player
    if (p.dead || this.loading) return
    const near = (x: number, y: number, r = INTERACT_RADIUS) => Math.hypot(p.m.x - x, p.m.y - y) < r
    const id = this.levelId
    for (const prop of this.props) {
      if (prop.kind === 'chest' && near(prop.x, prop.y)) {
        openChest(this.sim, prop.chestId!)
        prop.kind = 'opened'
        prop.sprite.texture = Texture.from(iconCanvas('chest_open'))
      }
      // Walking into an entrance opens the gate panel once; walking away closes it.
      if (prop.kind === 'entrance' && id.kind === 'overworld') {
        const inside = near(prop.x, prop.y - 4, 12)
        if (inside && this.gateAt !== prop) {
          this.gateAt = prop
          this.onGate({ kind: prop.name === 'rift' ? 'rift' : 'dungeon', region: id.region })
        } else if (!inside && this.gateAt === prop) {
          this.gateAt = null
          this.onGate(null)
        }
      }
      if (
        prop.kind === 'portal' &&
        id.kind === 'dungeon' &&
        prop.sprite.visible &&
        near(prop.x, prop.y)
      ) {
        // Rift guardian portals lead deeper; dungeon portals lead home.
        void this.enterLevel(
          id.rift ? { ...id, depth: id.depth + 1 } : { kind: 'overworld', region: id.region },
        )
        return
      }
    }
    if (id.kind === 'dungeon' && !this.bossFloor(id)) {
      const exit = this.level.map.objects.find((o) => o.type === 'exit')!
      if (near(exit.x, exit.y - 8)) void this.enterLevel({ ...id, depth: id.depth + 1 })
    }
    // Region exits at the map edges (object type `travel`, name = destination region).
    if (id.kind === 'overworld')
      for (const o of this.level.map.objects)
        if (o.type === 'travel' && o.name in REGIONS && near(o.x, o.y - 8, 16)) {
          void this.enterLevel({ kind: 'overworld', region: o.name as RegionId, from: id.region })
          return
        }
  }

  // --- town & quests ---
  /** All quests the log can hold: the campaign plus today's bounties. */
  get questDefs(): QuestDef[] {
    return [...QUESTS, ...this.char.bounties.list, ...this.char.contracts.list]
  }

  private quest(e: QuestEvent) {
    const before = new Set(
      Object.entries(this.char.quests)
        .filter(([, q]) => q.status === 'complete')
        .map(([id]) => id),
    )
    if (!questEvent(this.char, this.questDefs, e).length) return
    for (const q of this.questDefs)
      if (this.char.quests[q.id]?.status === 'complete' && !before.has(q.id))
        this.onToast(`Quest complete: ${q.name}`, 'reward')
    this.emitCharacter()
  }

  /** New day → new bounties and vendor stock. Old unfinished bounties expire. */
  private refreshDaily() {
    const day = new Date().toISOString().slice(0, 10)
    if (this.char.bounties.day !== day) {
      for (const b of this.char.bounties.list) delete this.char.quests[b.id]
      this.char.bounties = { day, list: dailyBounties(day, this.char.level) }
    }
    const week = isoWeek(new Date())
    if (this.char.contracts.week !== week) {
      for (const q of this.char.contracts.list) delete this.char.quests[q.id]
      this.char.contracts = { week, list: weeklyContracts(week, this.char.level) }
    }
    if (this.stockDay !== day)
      [this.stock, this.stockDay] = [
        vendorStock(day, this.char.level, CLASSES[this.char.cls].weapons),
        day,
      ]
  }

  private updateNear() {
    const p = this.sim.player.m
    let best: Interactable | null = null
    let bestD = INTERACT_TALK
    for (const [id, v] of this.npcViews) {
      if (!v.root.visible) continue
      const d = Math.hypot(v.root.x - p.x, v.root.y - p.y)
      if (d < bestD) [best, bestD] = [{ kind: 'npc', id }, d]
    }
    for (const pr of this.props) {
      if (!['board', 'stash', 'node', 'station'].includes(pr.kind)) continue
      if (pr.kind === 'node' && !this.nodeReady(pr)) continue
      const d = Math.hypot(pr.x - p.x, pr.y - p.y)
      if (d >= bestD) continue
      bestD = d
      best =
        pr.kind === 'node'
          ? { kind: 'node', key: `${pr.x},${pr.y}` }
          : pr.kind === 'station'
            ? { kind: 'station', id: pr.name as Station }
            : { kind: pr.kind as 'board' | 'stash' }
    }
    this.near = best
  }

  /** "!" over quest givers with something new, "?" when a quest is ready to hand in. */
  private renderMarkers() {
    const giverState = (giver: string) => {
      const mine = this.questDefs.filter((q) => q.giver === giver)
      if (mine.some((q) => this.char.quests[q.id]?.status === 'complete')) return 'marker_turnin'
      if (
        mine.some(
          (q) =>
            !this.char.quests[q.id] &&
            this.char.level >= (q.minLevel ?? 1) &&
            (q.requires ?? []).every((r) => this.char.quests[r]?.status === 'done'),
        )
      )
        return giver === 'board' ? 'marker_bounty' : 'marker_quest'
      return null
    }
    const place = (key: string, icon: string | null, x: number, y: number) => {
      let m = this.markers.get(key)
      if (!icon) {
        if (m) m.visible = false
        return
      }
      if (!m) {
        m = new Sprite()
        m.anchor.set(0.5, 1)
        this.overlay.addChild(m)
        this.markers.set(key, m)
      }
      m.texture = Texture.from(iconCanvas(icon))
      m.visible = true
      m.position.set(Math.round(x), Math.round(y + Math.sin(this.time * 3) * 1.5)) // gentle bob
    }
    for (const [id, v] of this.npcViews)
      place(id, v.root.visible ? giverState(id) : null, v.root.x, v.root.y - 26)
    for (const pr of this.props)
      if (pr.kind === 'board') place('board', giverState('board'), pr.x, pr.y - 28)
    const near = this.near
    const at =
      near?.kind === 'npc'
        ? this.npcViews.get(near.id)!.root.position
        : near?.kind === 'node'
          ? this.props.find((pr) => `${pr.x},${pr.y}` === near.key)!.sprite.position
          : near?.kind === 'station'
            ? this.props.find((pr) => pr.name === near.id)!.sprite.position
            : near
              ? this.props.find((pr) => pr.kind === near.kind)!.sprite.position
              : null
    this.prompt.visible = !!at && !this.sim.player.dead
    if (at) this.prompt.position.set(Math.round(at.x + 12), Math.round(at.y - 18))
  }

  // --- API for town panels ---
  acceptQuest(id: string) {
    const q = this.questDefs.find((x) => x.id === id)
    if (q && takeQuest(this.char, q)) this.emitCharacter()
  }
  turnIn(id: string) {
    const q = this.questDefs.find((x) => x.id === id)
    if (!q) return
    const res = turnInQuest(this.char, q, this.overworldUrl)
    if (!res) return
    if (res.companion) {
      // The story companion leaves their spot in town and joins the party.
      const v = this.npcViews.get(res.companion.id)
      if (v) {
        this.npcs = this.npcs.filter((x) => x !== v)
        v.root.destroy({ children: true })
        this.npcViews.delete(res.companion.id)
      }
      this.spawnFollowers()
      this.onToast(`${companionDef(res.companion.id).name} joins your company!`, 'reward')
    }
    if (res.levels) {
      this.applyStats()
      this.sim.player.hp = this.sim.player.stats.maxHp
      this.onLevelUp(this.char.level)
    } else
      this.onToast(
        `${q.name}: +${q.rewards.gold} gold${res.item ? `, ${res.item.name}` : ''}${res.cache ? `, Rift Cache (${res.cache.length} items)` : ''}`,
        'reward',
      )
    this.emitCharacter()
  }
  spendParagon(id: string) {
    if (spendParagon(this.char.paragon, id)) this.applyStats()
  }
  resetParagon() {
    resetParagon(this.char.paragon)
    this.applyStats()
  }
  talk(npc: string) {
    this.quest({ type: 'talk', npc })
  }
  buy(i: number) {
    if (buyItem(this.char, this.stock, i)) this.emitCharacter()
  }
  buyPotion() {
    if (buyPotion(this.char)) this.emitCharacter()
  }
  sell(i: number) {
    if (sellItem(this.char, i)) this.emitCharacter()
  }
  buyBack(i: number) {
    if (buyBack(this.char, i)) this.emitCharacter()
  }
  salvage(i: number) {
    if (salvageItem(this.char, i)) this.emitCharacter()
  }
  upgrade(loc: ItemLoc) {
    const it = 'bag' in loc ? this.char.bag[loc.bag] : this.char.equipment[loc.equip]
    if (it && upgradeItem(this.char, it)) this.applyStats()
  }
  stashMove(from: { bag: number } | { stash: number }, to: { bag: number } | { stash: number }) {
    if (moveStash(this.char, from, to)) this.emitCharacter()
  }

  private makeView(char: CharKey, x: number, y: number): View {
    const root = new Container()
    const body = new Sprite()
    const flash = new Sprite()
    body.anchor.set(0.5, 1)
    flash.anchor.set(0.5, 1)
    flash.blendMode = 'add'
    flash.alpha = 0
    root.addChild(body, flash)
    root.position.set(x, y)
    this.entityLayer.addChild(root)
    return { root, body, flash, char, prevX: x, prevY: y, anim: '', animTime: 0, flashT: 0 }
  }

  private viewOf(u: Unit): View {
    let v = this.views.get(u.id)
    if (!v) {
      this.views.set(u.id, (v = this.makeView(u.kind as CharKey, u.m.x, u.m.y)))
      if (u === this.sim.player) v.look = appearance(this.char)
    }
    return v
  }

  private frame(dt: number) {
    const i = this.input
    if (this.loading) return
    if (i.consume('debug')) this.debug = !this.debug
    if (i.consume('mute')) this.audio.toggleMute()
    if (i.consume('pause')) this.paused = !this.paused
    if (i.consume('quality')) {
      const names = Object.keys(QUALITY) as Quality[]
      this.lighting.quality = names[(names.indexOf(this.lighting.quality) + 1) % names.length]!
      this.scene.filters = this.lighting.filters
      this.onToast(`Graphics: ${this.lighting.quality}`)
    }
    if (this.paused) i.clearPressed()
    else {
      this.time += dt
      this.timeOfDay += (dt * (i.isDown('timeFast') ? 120 : 1)) / DAY_SECONDS
      if (this.timeOfDay >= 1)
        [this.timeOfDay, this.worldDay] = [this.timeOfDay - 1, this.worldDay + 1]
      this.updateWorld(dt)
      // Hit-stop freezes the simulation for a few frames; rendering and fx keep going.
      if (this.fx.hitstop > 0) this.acc = 0
      else this.acc += dt
      while (this.acc >= SIM_DT) {
        this.step()
        this.acc -= SIM_DT
      }
      this.fx.update(dt)
      this.potionCd = Math.max(0, this.potionCd - dt)
      this.fullMsgCd = Math.max(0, this.fullMsgCd - dt)
      if (i.consume('potion')) this.drinkPotion()
      if (i.consume('tame')) this.tame()
      if (i.consume('auto')) this.toggleAuto()
      if (this.sim.player.dead && (this.deathTimer -= dt) <= 0) {
        if (this.levelId.kind === 'dungeon') {
          // Dying in a dungeon ends the run: back to town at full health.
          const summary = this.levelId.rift ? this.endRift(this.levelId) : ''
          this.sim.player.hp = this.sim.player.stats.maxHp
          void this.enterLevel({ kind: 'overworld', region: this.levelId.region }).then(
            () => summary && this.onToast(summary, 'reward'), // after the arrival toast
          )
          return
        }
        respawnPlayer(this.sim, this.spawn.x, this.spawn.y)
      }
    }
    this.render(this.paused || this.fx.hitstop > 0 ? 1 : this.acc / SIM_DT, this.paused ? 0 : dt)
  }

  /**
   * Touch aim: the nearest enemy in reach (those ahead count as closer), else straight ahead.
   * shortcut: no manual aim on touch; add a second (aim) stick if skillshots need it.
   */
  private autoAim(): [number, number] {
    const p = this.sim.player
    const [fx, fy] = DIR_VEC[p.m.facing]
    let best: Unit | null = null
    let bestD = 150
    for (const u of this.sim.units) {
      if (u.team !== 'enemy' || u.dead) continue
      const dx = u.m.x - p.m.x
      const dy = u.m.y - p.m.y
      const d = Math.hypot(dx, dy)
      const score = d * ((dx * fx + dy * fy) / (d || 1) > 0.3 ? 0.6 : 1)
      if (score < bestD) [best, bestD] = [u, score]
    }
    return best ? [best.m.x, best.m.y - BODY] : [p.m.x + fx * 30, p.m.y - BODY + fy * 30]
  }

  // --- touch controls (ui/TouchControls.vue) ---
  touchButton(a: Parameters<Input['touchButton']>[0], down: boolean) {
    this.input?.touchButton(a, down)
  }
  setStick(x: number, y: number) {
    if (!this.input) return
    this.input.touch = true
    this.input.stick = { x, y }
  }

  /** Mouse position in world pixels. */
  private mouseWorld(): [number, number] {
    const r = this.viewport.getBoundingClientRect()
    return [
      (this.input.mouseX - r.left) / this.scale + this.camX,
      (this.input.mouseY - r.top) / this.scale + this.camY,
    ]
  }

  /** Fixed 60 Hz simulation step. */
  private step() {
    for (const u of this.sim.units) {
      const v = this.viewOf(u)
      v.prevX = u.m.x
      v.prevY = u.m.y
    }
    const i = this.input
    const slotSkill = (a: (typeof SLOTS)[number]) => this.skills[Number(a[1])]!
    for (const a of SLOTS)
      if (i.consume(a)) this.buffered = { skill: slotSkill(a), t: INPUT_BUFFER }
    if (this.buffered && (this.buffered.t -= SIM_DT) <= 0) this.buffered = null
    const heldSlot = SLOTS.find((a) => i.isDown(a))
    const held = heldSlot ? slotSkill(heldSlot) : null
    const skill = this.buffered?.skill ?? held ?? null
    const [aimX, aimY] = this.input.touch ? this.autoAim() : this.mouseWorld()
    let input = {
      // Gathering and fishing hold the player still (moving cancels them in stepActivity).
      x: this.activity ? 0 : i.axis('left', 'right'),
      y: this.activity ? 0 : i.axis('up', 'down'),
      dodge: i.consume('dodge'),
      aimX,
      aimY,
      skill: skill as SkillId | null,
    }
    // Autoplay steers unless the player does something themselves this step.
    const manual = input.x || input.y || input.dodge || skill
    const auto = this.auto && !manual && this.levelId.kind === 'dungeon'
    if (auto) {
      const r = autoplay(
        this.sim,
        this.autoState,
        this.autoExit(),
        [...this.skills].reverse(),
        SIM_DT,
      )
      input = r.input
      this.autoDoing = r.doing
      if (r.potion) this.drinkPotion()
    }
    const [x0, y0] = [this.sim.player.m.x, this.sim.player.m.y]
    this.sim.events.length = 0
    stepWorld(this.sim, input, SIM_DT)
    if (auto) {
      const p = this.sim.player.m
      autoMoved(this.autoState, Math.hypot(p.x - x0, p.y - y0), !!(input.x || input.y), SIM_DT)
    }
    if (this.event && stepWorldEvent(this.sim, this.event, SIM_DT)) this.eventEnded(this.event)
    for (const e of this.sim.events) {
      if (e.type === 'windup' && e.unit === this.sim.player.id && e.skill === this.buffered?.skill)
        this.buffered = null
      this.onEvent(e)
    }
    this.pickUp()
    this.interact()
    this.updateNear()
    this.stepActivity(SIM_DT)
    if (this.input.consume('interact')) {
      const n = this.near
      if (this.activity) {
        // F during a bite hooks the fish; while waiting it reels the line back in.
        if (this.activity.kind === 'fish' && this.activity.phase === 'bite') this.hookFish()
        else if (this.activity.kind === 'fish' && this.activity.phase === 'wait') this.endActivity()
      } else if (n?.kind === 'node') this.startGather(n.key)
      else if (n) this.onInteract(n)
      else this.startFishing()
    }
  }

  /** Walk-over pickup; items only while the bag has room. */
  private pickUp() {
    const p = this.sim.player
    if (p.dead) return
    let changed = false
    let full = false
    const radius =
      PICKUP_RADIUS +
      (activeParty(this.char).some((c) => companionDef(c.id).pickup) ? COMPANION_PICKUP : 0)
    const taken = pickUpDrops(this.sim, p.m.x, p.m.y, radius, (d) => {
      if (DROP_TTL - d.ttl < PICKUP_DELAY) return false // let fresh loot be seen before it's grabbed
      if (d.loot.kind !== 'item') return true
      if (addToBag(this.char, d.loot.item)) {
        noteItem(this.char, d.loot.item)
        return true
      }
      full = true
      return false
    })
    for (const d of taken) {
      if (d.loot.kind === 'gold') this.char.gold += d.loot.amount
      if (d.loot.kind === 'potion') this.char.potions++
      if (d.loot.kind === 'shards') this.char.shards += d.loot.amount
      if (d.loot.kind === 'sigil') {
        addSigil(this.char, d.loot.sigil)
        this.onToast(`${sigilName(d.loot.sigil)} · use it at a dungeon gate`, 'reward')
      }
      if (d.loot.kind === 'companion') {
        const name = companionDef(d.loot.id).name
        if (unlockCompanion(this.char, d.loot.id)) {
          this.onToast(`New companion: ${name}!`, 'reward')
          this.spawnFollowers()
          this.applyStats()
        } else this.onToast(`${name} again: +15 Rift Shards`, 'reward')
      }
      const color =
        d.loot.kind === 'item'
          ? hexRgb(RARITY[d.loot.item.rarity].color)
          : d.loot.kind === 'sigil'
            ? SIGIL_COLOR
            : d.loot.kind === 'companion' || d.loot.kind === 'shards'
              ? COMPANION_COLOR
              : d.loot.kind === 'gold'
                ? ([1, 0.85, 0.3] as [number, number, number])
                : ([1, 0.4, 0.4] as [number, number, number])
      this.fx.sparks(d.x, d.y - 3, color, 6, 40, -40, 0.4)
      changed = true
    }
    if (full && this.fullMsgCd === 0) {
      this.fullMsgCd = 3
      this.onToast('Your bag is full')
    }
    if (changed) this.emitCharacter()
  }

  toggleAuto() {
    if (!this.auto && this.levelId.kind !== 'dungeon') {
      this.onToast('Autoplay works in dungeons')
      return
    }
    this.auto = !this.auto
    this.autoState = createAutoState()
    this.onToast(this.auto ? 'Autoplay on' : 'Autoplay off')
  }

  /** Where autoplay heads once the floor is clear: the stairs, or the portal after the boss. */
  private autoExit(): { x: number; y: number } | null {
    if (this.levelId.kind !== 'dungeon') return null
    if (!this.bossFloor(this.levelId))
      return this.level.map.objects.find((o) => o.type === 'exit') ?? null
    const portal = this.props.find((pr) => pr.kind === 'portal' && pr.sprite.visible)
    return portal ? { x: portal.x, y: portal.y + 8 } : null
  }

  private drinkPotion() {
    const p = this.sim.player
    if (p.dead || this.char.potions <= 0 || this.potionCd > 0 || p.hp >= p.stats.maxHp) return
    this.char.potions--
    this.potionCd = POTION_COOLDOWN
    p.hp = Math.min(p.stats.maxHp, p.hp + p.stats.maxHp * POTION_HEAL)
    this.fx.sparks(p.m.x, p.m.y - 10, [1, 0.35, 0.4], 14, 30, -60, 0.6)
    this.fx.flash(p.m.x, p.m.y - 8, [1, 0.4, 0.4], 50, 0.6, 0.3)
    this.emitCharacter()
  }

  /** The class's four skills in hotbar order (LMB, RMB, Q, E). */
  get skills(): readonly SkillId[] {
    return CLASSES[this.char.cls].skills
  }
  /** Shade passive: night outdoors, or underground. */
  private get dark() {
    return !this.outdoors || isNight(this.timeOfDay)
  }

  private applyStats() {
    this.stats = computeStats(this.char, { dark: this.dark })
    const pv = this.views.get(this.sim.player.id)
    if (pv) pv.look = appearance(this.char) // gear shows on the sprite
    this.sim.weapons = CLASSES[this.char.cls].weapons
    if (this.levelId.kind === 'overworld') {
      this.stats.magicFind += this.weather.params.mf + (isNight(this.timeOfDay) ? NIGHT_MF : 0)
      this.stats.goldFind += this.weather.params.gf
    }
    if (this.mods.noRegen) {
      this.stats.hpRegen = 0
      this.stats.lifeSteal /= 2
    }
    setPlayerStats(this.sim, this.stats)
    this.emitCharacter()
  }

  // --- world: clock, weather, events ---
  private get outdoors() {
    return this.levelId.kind === 'overworld'
  }

  /** Clock-driven state: weather, sim conditions, loot bonuses, lightning, NPC hours, events. */
  private updateWorld(dt: number) {
    if (pruneBuffs(this.char, Date.now() / 1000)) {
      this.applyStats()
      this.onToast('A buff wore off')
    }
    const night = isNight(this.timeOfDay)
    const seconds = (this.worldDay + this.timeOfDay) * DAY_SECONDS
    const wx = this.outdoors
      ? weatherAt(this.levelId.region, seconds, this.forceWeather ?? undefined)
      : { kind: 'clear' as const, params: { ...WEATHER.clear, clouds: 0 } }
    const key = `${wx.kind}:${night}:${this.levelId.kind}`
    const prevKind = this.weather.kind
    this.weather = { kind: wx.kind, params: wx.params }
    if (key !== this.lootKey) {
      this.lootKey = key
      this.applyStats() // weather and night change magic/gold find
      if (this.outdoors && wx.kind !== prevKind && wx.kind !== 'clear')
        this.onToast(WEATHER[wx.kind].name)
    }
    const c = this.sim.conditions
    c.night = this.outdoors && night
    c.storm = this.outdoors && wx.params.lightning > 0.05
    this.sim.elementMult = this.outdoors ? elementMods(wx.params, night) : {}

    // Lightning: a bright double flash; thunder follows (audio).
    if (Math.random() < wx.params.lightning * dt) {
      this.flash = 1
      this.flashAgain = 0.12 + Math.random() * 0.1
      this.audio.thunder(0.4 + Math.random() * 1.6)
    }
    if (this.flashAgain > 0 && (this.flashAgain -= dt) <= 0) this.flash = 0.8
    this.flash = Math.max(0, this.flash - dt * 6)
    this.windOff +=
      dt * (12 + 50 * wx.params.rain + 20 * wx.params.clouds + 40 * wx.params.lightning)

    // NPC hours: shops close at night, the fisherman only fishes at dusk and dawn.
    for (const [id, v] of this.npcViews) v.root.visible = this.npcOpen(id)

    // Events: on a timer, or a Veil Storm tears a rift open.
    if (!this.outdoors || this.event?.status === 'active') return
    this.eventTimer -= dt
    if (this.eventTimer <= 0 || (wx.kind === 'veil' && prevKind !== 'veil')) {
      const kinds: WorldEventKind[] = ['rift', 'thief', 'caravan']
      this.startEvent(
        wx.kind === 'veil' ? 'rift' : kinds[Math.floor(Math.random() * kinds.length)]!,
      )
    }
  }

  private npcOpen(id: string): boolean {
    const h = (NPCS[id as keyof typeof NPCS] as { hours?: readonly [number, number] }).hours
    if (!h) return true
    const t = this.timeOfDay
    return h[0] < h[1] ? t >= h[0] && t < h[1] : t >= h[0] || t < h[1]
  }

  /** Grade, sun, clouds, fog and wetness for the lighting pass. */
  private worldLook(): WorldLook {
    const w = this.weather.params
    if (!this.outdoors)
      return {
        sun: { dx: 0, dy: 1, length: 0, strength: 0 },
        clouds: 0,
        wind: [0, 0],
        fog: 0,
        fogColor: [0.75, 0.78, 0.85],
        wet: 0,
        rain: 0,
        tint: [1, 1, 1],
        flash: 0,
      }
    const sun = sunAt(this.timeOfDay)
    const phase = PHASE_TINT[dayPhase(this.timeOfDay)]!
    const veil = w.veil
    return {
      sun: { ...sun, strength: sun.strength * (1 - 0.85 * w.clouds) },
      clouds: w.clouds,
      wind: [this.windOff, this.windOff * 0.35],
      fog: w.fog,
      fogColor: veil > 0.1 ? [0.75, 0.55, 1] : [0.75, 0.78, 0.85],
      wet: w.wet,
      rain: w.rain,
      tint: phase.map((v, i) => v * (1 + veil * [0.02, -0.12, 0.14][i]!)) as [
        number,
        number,
        number,
      ],
      flash: this.flash,
    }
  }

  /** Ambient light for the lighting pass: time-of-day curve × weather dimming, lightning on top. */
  private worldAmbient() {
    const a = ambientAt(this.timeOfDay)
    const dim = this.weather.params.dim
    return {
      color: a.color.map((v) => v * dim + this.flash * 0.9) as [number, number, number],
      saturation: a.saturation * (1 - 0.3 * (1 - dim)),
    }
  }

  /** Directional sun shadows under units and NPCs: long at dawn and dusk, gone at night. */
  private drawSunShadows() {
    const g = this.sunShadows.clear()
    // Fliers always drop a soft round shadow on the ground under them.
    for (const f of this.followers)
      if (f.fly)
        g.ellipse(Math.round(f.x), Math.round(f.y), 4, 2).fill({ color: 0x0a0814, alpha: 0.3 })
    const look = this.worldLook()
    const { dx, dy, length, strength } = look.sun
    if (strength < 0.05 || !QUALITY[this.lighting.quality].shadows) return
    const views = [
      ...this.sim.units.filter((u) => !u.dead).map((u) => this.views.get(u.id)),
      ...this.npcs.filter((v) => v.root.visible),
      ...this.followers.filter((f) => !f.fly).map((f) => f.view),
    ]
    for (const v of views) {
      if (!v) continue
      const [bw, bh] = characters[v.char].body
      const len = (length * bh) / 20
      // A tapering blob along the shadow direction: a few overlapping ellipses.
      for (let k = 0; k <= 3; k++) {
        const f = k / 3
        const r = (bw / 2) * (1 - 0.45 * f) * v.root.scale.x
        g.ellipse(v.root.x + dx * len * f, v.root.y - 1 + dy * len * f, r, r * 0.55)
      }
    }
    g.fill({ color: 0x0a0814, alpha: 0.22 * strength })
  }

  /** Starts an overworld event at a map spot (`event` objects named rift / thief / caravan_*). */
  startEvent(kind: WorldEventKind) {
    if (!this.outdoors || this.event?.status === 'active') return
    const spots = this.level.map.objects.filter((o) => o.type === 'event')
    const p = this.sim.player.m
    const region = REGIONS[this.levelId.region]
    const level = Math.max(region.levels[0], this.char.level)
    const mix = [...BIOMES[region.biome].enemies, 'shade' as const] // the region's monsters + shades
    this.eventTimer = EVENT_INTERVAL
    let ev: WorldEvent | null = null
    if (kind === 'caravan') {
      const a = spots.find((o) => o.name === 'caravan_start')
      const b = spots.find((o) => o.name === 'caravan_end')
      if (a && b)
        ev = startWorldEvent(
          this.sim,
          kind,
          a.x,
          a.y,
          level,
          [
            [a.x, a.y],
            [b.x, b.y],
          ],
          mix,
        )
    } else {
      // Rifts open at the nearest spot; the thief shows up at the nearest one (it runs anyway).
      const near = spots
        .filter((o) => o.name === kind)
        .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]
      if (near) ev = startWorldEvent(this.sim, kind, near.x, near.y, level, undefined, mix)
    }
    if (!ev) return
    this.event = ev
    if (kind === 'rift') this.eventProp = this.addProp('decor', 'portal', ev.x, ev.y)
    this.fx.flash(ev.x, ev.y - 10, [0.8, 0.4, 1], 120, 1.2, 0.8)
    this.onToast(`${WORLD_EVENTS[kind].name}!`)
  }

  /** Ends the active event as failed (dev/tests, leaving for a dungeon). */
  cancelEvent() {
    const ev = this.event
    if (!ev || ev.status !== 'active') return
    ev.status = 'failed'
    for (const u of [...ev.units, ...(ev.main ? [ev.main] : [])]) if (!u.dead) vanish(this.sim, u)
    this.eventEnded(ev)
  }

  private eventEnded(ev: WorldEvent) {
    if (this.eventProp) {
      this.eventProp.sprite.destroy()
      this.props = this.props.filter((x) => x !== this.eventProp)
      this.eventProp = null
    }
    const name = WORLD_EVENTS[ev.kind].name
    if (ev.status === 'won') {
      this.char.counters.events++
      const xp = 80 * ev.level
      this.grantXp(xp)
      this.partyKill(xp)
      this.onToast(`${name} complete! +${xp} xp`, 'reward')
    } else this.onToast(`${name} failed`)
  }

  // --- gathering, fishing, crafting (Phase 11) ---
  private nodeReady(pr: Prop) {
    return (this.nodeReadyAt.get(`${pr.x},${pr.y}`) ?? 0) <= this.time
  }

  private startGather(key: string) {
    const pr = this.props.find((x) => `${x.x},${x.y}` === key)
    const def = pr?.name ? NODES[pr.name] : undefined
    if (!pr || !def) return
    if (this.char.professions[def.prof].level < def.level)
      return this.onToast(`${def.name} needs ${def.prof} level ${def.level}`)
    const tool = (Object.keys(TOOLS) as Tool[]).find((t) => TOOLS[t] === def.prof)!
    const total = GATHER_TIME / (1 + 0.15 * (this.char.tools[tool] - 1))
    this.activity = { kind: 'gather', t: 0, total, key, node: pr.name! }
  }

  /** F with nothing else in reach: cast if there's water in front of you. */
  private startFishing() {
    const p = this.sim.player.m
    const [fx, fy] = DIR_VEC[p.facing]
    const T = this.level.map.tileSize
    const W = this.level.map.width * T
    for (let d = CAST_MIN; d <= CAST_MAX; d += 3) {
      const x = Math.round(p.x + fx * d)
      const y = Math.round(p.y - 4 + fy * d)
      if (x < 0 || y < 0 || x >= W || y >= this.level.map.height * T) break
      // Water at least 3 px from the shore, so the bobber sits on open water.
      if ((this.level.water[(y * W + x) * 4] ?? 0) < 3) continue
      this.activity = {
        kind: 'fish',
        phase: 'wait',
        t: biteDelay(this.rng, this.char.tools.rod),
        x,
        y,
      }
      this.bobber ??= this.makeBobber()
      this.bobber.visible = true
      this.fx.sparks(x, y, [0.8, 0.9, 1], 6, 30, -20, 0.3)
      return
    }
  }

  private makeBobber() {
    const s = new Sprite(Texture.from(iconCanvas('bobber')))
    s.anchor.set(0.5, 1)
    this.entityLayer.addChild(s)
    return s
  }

  private hookFish() {
    const a = this.activity
    if (a?.kind !== 'fish' || a.phase !== 'bite') return
    const cond = {
      night: isNight(this.timeOfDay),
      rain: this.weather.params.rain > 0.3,
      storm: this.weather.params.lightning > 0.05,
    }
    a.fish = rollFish(this.rng, cond, this.char.professions.fishing.level, this.char.tools.rod)
    a.reel = createReel(a.fish.id, this.char.tools.rod, this.rng)
    a.phase = 'reel'
  }

  private endActivity(msg?: string) {
    this.activity = null
    if (this.bobber) this.bobber.visible = false
    if (msg) this.onToast(msg)
  }

  /** Channels and fishing phases; moving (or dodging) cancels anything but reeling. */
  private stepActivity(dt: number) {
    const a = this.activity
    if (!a) return
    const i = this.input
    const moving = i.axis('left', 'right') !== 0 || i.axis('up', 'down') !== 0
    if (this.sim.player.dead || (moving && !(a.kind === 'fish' && a.phase === 'reel')))
      return this.endActivity()
    if (a.kind === 'gather') {
      if ((a.t += dt) < a.total) return
      const res = gather(this.char, a.node, this.rng, isNight(this.timeOfDay))
      this.endActivity()
      if (!res.ok) return this.onToast(res.reason)
      const def = NODES[a.node]!
      this.nodeReadyAt.set(a.key, this.time + def.respawn)
      const [x, y] = a.key.split(',').map(Number) as [number, number]
      this.fx.sparks(x, y - 6, [0.9, 0.85, 0.6], 12, 40, -40, 0.5)
      this.onToast(res.drops.map(([id, n]) => `+${n} ${MATERIALS[id]!.name}`).join(' · '), 'reward')
      if (res.profLevels)
        this.onToast(`${def.prof} level ${this.char.professions[def.prof].level}!`, 'reward')
      this.grantXp(res.xp)
      this.achievements()
      return
    }
    if (a.phase === 'wait' && (a.t -= dt) <= 0) {
      a.phase = 'bite'
      a.t = BITE_WINDOW
      this.fx.sparks(a.x, a.y, [0.8, 0.9, 1], 10, 40, -30, 0.4)
    } else if (a.phase === 'bite' && (a.t -= dt) <= 0) this.endActivity('It got away…')
    else if (a.phase === 'reel') {
      const out = stepReel(a.reel!, i.isDown('interact'), dt)
      if (out === 'lost') this.endActivity('The fish slipped the hook')
      if (out !== 'won') return
      const { id, size } = a.fish!
      const levels = recordCatch(this.char, id, size)
      this.endActivity()
      this.fx.sparks(a.x, a.y, [0.6, 0.85, 1], 24, 60, -60, 0.7)
      this.onToast(`Caught ${MATERIALS[id]!.name} · ${size} kg!`, 'reward')
      if (levels) this.onToast(`fishing level ${this.char.professions.fishing.level}!`, 'reward')
      this.grantXp(FISH[id]!.xp)
      this.achievements()
    }
  }

  /** Announces newly earned achievements. */
  private achievements() {
    for (const id of checkAchievements(this.char)) {
      const a = ACHIEVEMENTS[id]!
      this.onToast(`Achievement: ${a.name}${a.title ? ` · title "${a.title}"` : ''}`, 'reward')
    }
    this.emitCharacter()
  }

  // API for crafting / smith panels
  craft(id: string) {
    if (!craft(this.char, id, Date.now() / 1000)) return
    this.applyStats()
    this.achievements()
  }
  private itemAt(loc: ItemLoc) {
    return 'bag' in loc ? this.char.bag[loc.bag] : this.char.equipment[loc.equip]
  }
  addSocket(loc: ItemLoc) {
    const it = this.itemAt(loc)
    if (it && addSocket(this.char, it)) this.applyStats()
  }
  insertGem(loc: ItemLoc, i: number, gem: string) {
    const it = this.itemAt(loc)
    if (it && insertGem(this.char, it, i, gem)) this.applyStats()
  }
  removeGem(loc: ItemLoc, i: number) {
    const it = this.itemAt(loc)
    if (it && removeGem(this.char, it, i)) this.applyStats()
  }
  reforge(loc: ItemLoc, affix: number) {
    const it = this.itemAt(loc)
    if (it && reforge(this.char, it, affix, this.rng)) this.applyStats()
  }
  upgradeTool(t: Tool) {
    if (upgradeTool(this.char, t)) this.emitCharacter()
  }
  setTitle(achievement: string | null) {
    if (setTitle(this.char, achievement)) this.emitCharacter()
  }

  // --- followers ---
  /** Recreates the following companions next to the player. */
  private spawnFollowers() {
    for (const f of this.followers) f.view.root.destroy({ children: true })
    this.followers = []
    const p = this.sim.player.m
    activeParty(this.char).forEach((c, i) => {
      const def = companionDef(c.id)
      const fly = def.move === 'fly'
      const view = this.makeView(def.sprite as CharKey, p.x, p.y)
      view.root.scale.set(def.scale ?? 1)
      this.followers.push({
        id: c.id,
        view,
        x: p.x,
        y: p.y,
        fly,
        side: i === 0 ? 1 : -1,
        back: fly ? 14 : def.scale ? 10 : 20,
        m: fly ? null : createMover(p.x, p.y, 100, { w: 6, h: 4 }),
        path: [],
        goal: -1,
        repath: 0,
        stuck: 0,
      })
    })
  }

  /**
   * Followers trail behind the player, one on each side. Fliers glide straight to their spot over
   * walls and water; walkers follow an A* path on the tile grid (re-planned when the spot moves to
   * another tile) with real collision, speeding up when they fall behind.
   */
  private renderFollowers(dt: number) {
    if (dt <= 0) return
    const map = this.level.map
    const T = map.tileSize
    const p = this.views.get(this.sim.player.id)!.root.position
    const [fx, fy] = DIR_VEC[this.sim.player.m.facing]
    this.followers.forEach((f, i) => {
      let gx = p.x - fx * f.back - fy * 13 * f.side
      let gy = p.y - fy * f.back * 0.7 + fx * 10 * f.side + 2
      if (!f.fly && isSolid(map, Math.floor(gx / T), Math.floor(gy / T))) [gx, gy] = [p.x, p.y]
      const d = Math.hypot(gx - f.x, gy - f.y)
      let vx = 0
      let vy = 0
      if (d > FOLLOW_TELEPORT) {
        // Lost (long jump, door, respawn): reappear beside the player.
        ;[f.x, f.y, f.path] = [p.x, p.y, []]
        if (f.m) Object.assign(f.m, { x: p.x, y: p.y })
      } else if (f.fly) {
        const k = Math.min(1, dt * 3.5)
        vx = (gx - f.x) * k
        vy = (gy - f.y) * k
        f.x += vx
        f.y += vy
      } else if (d > 5) {
        const m = f.m!
        const ft = [Math.floor(m.x / T), Math.floor(m.y / T)] as const
        const gt = [Math.floor(gx / T), Math.floor(gy / T)] as const
        const goalKey = gt[1] * map.width + gt[0]
        f.repath -= dt
        if (goalKey !== f.goal && f.repath <= 0) {
          f.goal = goalKey
          f.repath = 0.25
          f.path = findPath(map, ft[0], ft[1], gt[0], gt[1]) ?? []
        }
        // Next waypoint: the next path tile's center, or the exact spot once on its tile.
        while (f.path.length && f.path[0]![0] === ft[0] && f.path[0]![1] === ft[1]) f.path.shift()
        const [wx, wy] = f.path.length
          ? [(f.path[0]![0] + 0.5) * T, (f.path[0]![1] + 0.5) * T]
          : [gx, gy]
        const wd = Math.hypot(wx - m.x, wy - m.y) || 1
        const speed = Math.min(170, 70 + d * 0.9)
        const step = Math.min(wd, speed * dt)
        const [ox, oy] = [m.x, m.y]
        moveBox(map, m, ((wx - m.x) / wd) * step, ((wy - m.y) / wd) * step)
        vx = m.x - ox
        vy = m.y - oy
        // Wedged on a corner: plan again from where we are.
        f.stuck = Math.hypot(vx, vy) < 0.05 ? f.stuck + dt : 0
        if (f.stuck > 0.4) [f.goal, f.repath, f.stuck] = [-1, 0, 0]
        f.x = m.x
        f.y = m.y
      }
      const moving = Math.hypot(vx, vy) > 0.15 * dt * 60
      const facing =
        Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up'
      // Fliers hover above their ground spot with a gentle bob.
      const alt = f.fly ? 12 + Math.sin(this.time * 3 + i * 2) * 2 : 0
      f.view.body.y = f.view.flash.y = -alt
      f.view.root.position.set(Math.round(f.x), Math.round(f.y))
      f.view.root.zIndex = f.y
      this.animate(
        f.view,
        moving ? 'walk' : 'idle',
        moving ? facing : this.sim.player.m.facing,
        -1,
        dt,
      )
    })
  }

  /** Glowing fliers (wisp, ember sprite) light their surroundings. */
  private followerLights(): (MapLight & { haze: number })[] {
    return this.followers.flatMap((f) => {
      const l = companionDef(f.id).light
      return l
        ? [
            {
              x: f.x,
              y: f.y - 14,
              radius: 46,
              color: [...l] as [number, number, number],
              intensity: 0.8,
              flicker: true,
              haze: 0.8,
            },
          ]
        : []
    })
  }

  /** G: tame the nearest weakened slime or boar into a companion, using a Taming Charm. */
  private tame() {
    const p = this.sim.player
    if (p.dead) return
    const u = this.sim.units.find(
      (x) =>
        x.team === 'enemy' &&
        !x.dead &&
        !x.elite &&
        tameable(x.kind) &&
        x.hp / x.stats.maxHp < TAME_HP &&
        Math.hypot(x.m.x - p.m.x, x.m.y - p.m.y) < 40,
    )
    if (!u) return this.onToast('Weaken a slime or boar below a third of its health, then tame it.')
    const id = tameable(u.kind)!
    const name = companionDef(id).name
    if (this.char.companions.some((c) => c.id === id))
      return this.onToast(`You already have a ${name}`)
    if (this.char.charms <= 0) return this.onToast('You need a Taming Charm. Tobin sells them.')
    this.char.charms--
    unlockCompanion(this.char, id)
    u.dead = true // leaves quietly: no death event, no loot
    this.views.get(u.id)?.root.destroy({ children: true })
    this.views.delete(u.id)
    this.fx.sparks(u.m.x, u.m.y - 6, [0.6, 1, 0.7], 30, 60, -40, 0.8)
    this.fx.ring(u.m.x, u.m.y - 4, 4, 24, [0.6, 1, 0.7], 0.5)
    this.spawnFollowers()
    this.onToast(`Tamed a ${name}!`, 'reward')
    this.applyStats()
  }

  /** Kill xp and bond for the active follower (resting ones get camp xp). */
  private partyKill(xp: number) {
    let changed = false
    for (const [i, c] of activeParty(this.char).entries()) {
      if (gainCompanionXp(c, xp, this.char.level)) {
        changed = true
        const f = this.followers[i]
        if (f) this.fx.sparks(f.x, f.y - 10, [1, 0.85, 0.4], 24, 60, -40, 0.8)
        this.onToast(`${companionDef(c.id).name} reached level ${c.level}`, 'reward')
      }
      if (gainBond(c, BOND_PER_KILL)) {
        changed = true
        this.onToast(`Bond with ${companionDef(c.id).name}: ${c.bond}`, 'reward')
      }
    }
    // Companions resting at the tavern still earn half ("camp xp", GDD 5.2).
    for (const c of this.char.companions)
      if (!this.char.party.includes(c.id)) gainCompanionXp(c, xp * 0.5, this.char.level)
    if (changed) this.applyStats()
  }

  // --- API for the party & tavern panels ---
  private partyChanged(respawn = false) {
    if (respawn) this.spawnFollowers()
    this.applyStats()
  }
  buyCompanion(id: CompanionId) {
    if (!buyCompanion(this.char, id)) return
    this.onToast(`${companionDef(id).name} joins your collection!`, 'reward')
    this.partyChanged(true)
  }
  toggleParty(id: string) {
    if (toggleParty(this.char, id)) this.partyChanged(true)
  }
  equipCompanion(id: string, bag: number) {
    if (equipCompanion(this.char, id, bag)) this.partyChanged()
  }
  unequipCompanion(id: string, slot: CompSlot) {
    if (unequipCompanion(this.char, id, slot)) this.partyChanged()
  }
  gift(id: string, bag: number) {
    const c = this.char.companions.find((x) => x.id === id)
    const levels = giveGift(this.char, id, bag)
    if (levels === null || !c) return
    this.onToast(
      levels
        ? `Bond with ${companionDef(c.id).name}: ${c.bond}`
        : `${companionDef(c.id).name} appreciates the gift`,
      'reward',
    )
    this.partyChanged()
  }
  rankTalent(id: string, talent: string) {
    const c = this.char.companions.find((x) => x.id === id)
    if (c && rankCompanionTalent(c, talent)) this.partyChanged()
  }
  buyCharm() {
    if (this.char.gold < CHARM_PRICE) return
    this.char.gold -= CHARM_PRICE
    this.char.charms++
    this.emitCharacter()
  }
  private emitCharacter() {
    this.onCharacter(this.char, this.stats)
  }

  // --- API for the UI (inventory / character panels) ---
  moveItem(from: ItemLoc, to: ItemLoc) {
    if (moveItem(this.char, from, to)) this.applyStats()
    else this.whyNotEquip('bag' in from ? (this.char.bag[from.bag] ?? null) : null)
  }
  equipFromBag(i: number) {
    if (equipFromBag(this.char, i)) this.applyStats()
    else this.whyNotEquip(this.char.bag[i] ?? null)
  }
  private whyNotEquip(item: Item | null) {
    const why = item && cantEquip(this.char, item)
    if (why) this.onToast(why)
  }
  unequip(slot: EquipSlot) {
    if (unequip(this.char, slot)) this.applyStats()
  }
  discard(loc: ItemLoc) {
    if ('bag' in loc) this.char.bag[loc.bag] = null
    else delete this.char.equipment[loc.equip]
    this.applyStats()
  }
  spendAttr(a: Attr) {
    if (spendAttr(this.char, a)) this.applyStats()
  }
  learnTalent(id: string) {
    if (learnTalent(this.char, id)) this.applyStats()
  }
  /** Hides or shows the helmet on the sprite (its stats stay). */
  toggleHelmet() {
    this.char.hideHelmet = !this.char.hideHelmet
    this.applyStats()
    this.emitCharacter()
  }
  resetTalents() {
    resetTalents(this.char)
    this.applyStats()
  }
  /**
   * Starts over as another class (character creation). shortcut: replaces the one local
   * character; real character slots come with accounts (Phase 5).
   */
  async newCharacter(cls: ClassId, race: RaceId = DEFAULT_RACE) {
    this.char = createCharacter(Math.random().toString(36).slice(2), cls, race)
    await this.enterLevel({ kind: 'overworld', region: 'mossvale' })
    this.emitCharacter()
  }
  /** Stats as they would be with bag item `i` equipped (for tooltip comparison). */
  previewEquip(i: number): CombatStats {
    const copy = structuredClone(this.char)
    equipFromBag(copy, i)
    return computeStats(copy, { dark: this.dark })
  }
  setLootFilter(r: Rarity) {
    this.lootFilter = r
  }

  private onEvent(e: SimEvent) {
    const fx = this.fx
    const p = this.sim.player
    switch (e.type) {
      case 'hit': {
        const toPlayer = e.target === p.id
        fx.number(
          e.x,
          e.y,
          e.amount,
          toPlayer ? 'player' : e.dot ? 'dot' : e.crit ? 'crit' : 'enemy',
        )
        const v = this.views.get(e.target)
        if (v) v.flashT = 0.12
        if (e.dot) break
        fx.sparks(e.x, e.y, toPlayer ? [1, 0.3, 0.25] : [1, 0.85, 0.55], e.crit ? 14 : 8, 70)
        fx.flash(e.x, e.y, [1, 0.7, 0.4], 40, 0.9, 0.12)
        if (toPlayer) {
          fx.shake(0.45)
          fx.aberration = 2
          fx.hitstop = 0.07
        } else {
          fx.shake(e.crit ? 0.3 : 0.15)
          fx.hitstop = Math.max(fx.hitstop, e.crit ? 0.06 : 0.035)
        }
        break
      }
      case 'death': {
        const color = characters[e.kind as CharKey]?.color ?? '#ffffff'
        const rgb = [1, 3, 5].map((k) => parseInt(color.slice(k, k + 2), 16) / 255) as [
          number,
          number,
          number,
        ]
        fx.sparks(e.x, e.y - BODY, rgb, 24, 90, 120, 0.6)
        fx.flash(e.x, e.y - BODY, [1, 0.8, 0.6], 60, 1.2, 0.25)
        if (e.unit === p.id) {
          this.deathTimer = RESPAWN_DELAY
          fx.shake(0.8)
        } else if (e.team === 'player') {
          // The caravan cart (companions go down instead of dying).
          this.views.get(e.unit)?.root.destroy({ children: true })
          this.views.delete(e.unit)
        } else {
          this.grantXp(e.xp)
          this.partyKill(e.xp)
          const isBoss = (UNITS[e.kind] as UnitDef | undefined)?.ai?.type === 'boss'
          recordKill(this.char, e.kind, isBoss)
          this.achievements()
          this.quest({ type: 'kill', kind: e.kind, elite: e.elite })
          if (isBoss) this.quest({ type: 'boss', unit: e.kind })
          const lv = this.levelId
          if (isBoss && lv.kind === 'dungeon') {
            this.quest({ type: 'clear', difficulty: lv.difficulty })
            if (lv.rift) spawnChest(this.sim, e.x, e.y + 12, 'cache') // guardian → Rift Cache
          }
          this.views.get(e.unit)?.root.destroy({ children: true })
          this.views.delete(e.unit)
        }
        break
      }
      case 'fire': {
        const s = SKILLS[e.skill]
        if (s.kind === 'melee' && e.unit === p.id)
          fx.arc(e.x, e.y, e.dx, e.dy, s.range, s.arc ?? 90, [1, 1, 0.9])
        if (s.kind === 'spin') {
          fx.ring(e.x, e.y, 6, s.range, [0.9, 0.85, 0.7], 0.22)
          fx.sparks(e.x, e.y, [1, 0.95, 0.8], 16, 120)
        }
        if (s.kind === 'slam') {
          const tint = s.light ?? [0.9, 0.65, 0.35] // Frost Nova rings icy, slams earthy
          fx.ring(e.x, e.y + BODY, 8, s.range, tint, 0.3)
          fx.sparks(e.x, e.y + BODY, s.light ?? [0.75, 0.6, 0.45], 30, 110, 160, 0.5)
          fx.flash(e.x, e.y + BODY, tint, 90, 0.9, 0.3)
          fx.shake(0.7)
        }
        if (s.kind === 'dash') fx.sparks(e.x, e.y + BODY, [0.7, 0.6, 0.5], 10, 50, 80)
        if (s.kind === 'projectile' && s.light) fx.flash(e.x, e.y, s.light, 30, 0.8, 0.15)
        break
      }
      case 'drop': {
        const loot = e.drop.loot
        const color =
          loot.kind === 'item'
            ? hexRgb(RARITY[loot.item.rarity].color)
            : ([1, 0.85, 0.4] as [number, number, number])
        fx.sparks(
          e.drop.x,
          e.drop.y - 4,
          color,
          loot.kind === 'item' && BEAM_RARITIES.includes(loot.item.rarity) ? 18 : 5,
          50,
          60,
          0.5,
        )
        break
      }
      case 'vanish': {
        fx.sparks(e.x, e.y - 8, [0.7, 0.6, 1], 16, 40, -50, 0.6)
        this.views.get(e.unit)?.root.destroy({ children: true })
        this.views.delete(e.unit)
        break
      }
      case 'chest_spawn': {
        const c = e.chest
        this.addProp('chest', `chest_${c.tier}`, c.x, c.y).chestId = c.id
        fx.sparks(c.x, c.y - 6, [1, 0.85, 0.4], 30, 60, -40, 0.8)
        fx.flash(c.x, c.y - 6, [1, 0.85, 0.5], 70, 1, 0.5)
        break
      }
      case 'chest': {
        if (!e.chest.mimic) this.quest({ type: 'chest' })
        break
      }
      case 'impact': {
        const s = SKILLS[e.skill]
        fx.sparks(e.x, e.y, s.light ?? [1, 1, 1], 10, 60, 40)
        fx.flash(e.x, e.y, s.light ?? [1, 1, 1], 45, 1, 0.2)
        break
      }
    }
  }

  private render(alpha: number, dt: number) {
    for (const u of this.sim.units) this.renderUnit(u, this.viewOf(u), alpha, dt)
    for (const v of this.npcs) this.animate(v, 'idle', 'down', -1, dt)
    this.renderFollowers(dt)
    this.drawSunShadows()
    this.renderProjectiles(dt)
    this.renderDrops()
    this.updateCamera(dt)
    const T = this.level.map.tileSize
    const W = this.level.map.width * T
    const waterAt = (x: number, y: number) =>
      x >= 0 &&
      y >= 0 &&
      x < W &&
      y < this.level.map.height * T &&
      this.level.water[(Math.floor(y) * W + Math.floor(x)) * 4]! > 0
    const w = this.weather.params
    const night = this.outdoors
      ? Math.max(0, Math.min(1, (0.5 - ambientAt(this.timeOfDay).color[0]) * 3))
      : 0
    this.audio.update({
      rain: w.rain,
      wind: Math.min(1, w.clouds * 0.3 + w.rain * 0.4 + w.lightning * 3),
      night,
      birds: this.outdoors ? (1 - night) * (1 - w.rain) * (1 - w.fog) : 0,
      indoors: !this.outdoors,
    })
    this.weatherFx.update(
      dt,
      this.camX,
      this.camY,
      this.weather.params,
      18 + 60 * this.weather.params.rain,
      night,
      waterAt,
      (x, y) => !waterAt(x, y) && !isSolid(this.level.map, Math.floor(x / T), Math.floor(y / T)),
      (x, y) => waterAt(x, y) && this.level.water[(Math.floor(y) * W + Math.floor(x)) * 4]! > 10,
    )
    this.lighting.setRipples(this.weatherFx.ripples)
    this.renderProps()
    this.renderMarkers()
    if ((this.minimapTimer -= dt) <= 0) {
      this.minimapTimer = 0.2
      this.drawMinimap()
    }
    this.drawHpBars()

    const p = this.views.get(this.sim.player.id)!.root.position
    Object.assign(this.lanternLight, {
      x: p.x,
      y: this.lightY(p.x, p.y, 10),
      intensity: this.sim.player.dead ? 0 : 0.5,
      radius: (70 + this.stats.lightRadius) * this.mods.light, // Darkness sigils halve it
    })
    // Spells and flares light the way; arrows and knives don't.
    const projLights = this.sim.projectiles
      .filter((pr) => pr.skill.light)
      .map((pr) => ({
        x: pr.x,
        y: pr.y,
        radius: 48,
        color: pr.skill.light!,
        intensity: 1 / Math.sqrt(pr.skill.count ?? 1), // volleys would stack into a white-out
        flicker: true,
        haze: 1,
      }))
    const ix = Math.floor(this.camX)
    const iy = Math.floor(this.camY)
    this.renderMask()
    this.lighting.aberration = this.fx.aberration
    this.lighting.setWorld(this.worldLook())
    this.lighting.update(
      ix - BORDER,
      iy - BORDER,
      this.time,
      this.timeOfDay,
      [
        ...this.level.map.lights,
        ...this.propLights(),
        ...this.eliteLights(),
        ...this.glowLights(),
        ...this.weatherFx.lights,
        ...this.followerLights(),
        ...this.eventLights(),
        this.lanternLight,
        ...this.fx.lights,
        ...[...this.dropViews.values()].flatMap((v) => (v.light ? [v.light] : [])),
        ...projLights,
      ],
      this.levelId.kind === 'dungeon'
        ? BIOMES[this.biomeOf(this.levelId)].ambient
        : this.worldAmbient(),
    )
    this.debugGfx.visible = this.debug
    if (this.debug) this.drawDebug()
  }

  private renderUnit(u: Unit, v: View, alpha: number, dt: number) {
    const { m } = u
    const x = v.prevX + (m.x - v.prevX) * alpha
    const y = v.prevY + (m.y - v.prevY) * alpha
    v.root.position.set(Math.round(x), Math.round(y))
    v.root.zIndex = y
    v.root.visible = !u.dead
    v.root.scale.set(u.elite ? 1.2 : 1)
    const a = u.action
    // Attack frames follow the skill's phase (windup → strike) instead of a clock; dashes look like rolls.
    const state: AnimState = a && a.skill.kind !== 'dash' ? 'attack' : a?.fired ? 'roll' : m.state
    // 0..1 through the swing: the first half of the frames is the windup, the second the strike
    const phase =
      a && a.skill.kind !== 'dash'
        ? a.fired
          ? 0.5 + 0.5 * Math.min(0.99, (a.t - a.skill.windup) / Math.max(0.01, a.skill.recovery))
          : (0.5 * a.t) / Math.max(0.01, a.skill.windup)
        : -1
    this.animate(v, state, m.facing, phase, dt)
    // Enemy telegraph: pulse red during windup so attacks can be read and dodged.
    const telegraph = u.team === 'enemy' && a && !a.fired
    const has = (k: string) => u.statuses.some((s) => s.kind === k)
    v.body.tint =
      telegraph && Math.sin(this.time * 40) > 0
        ? 0xff5050
        : has('stun')
          ? 0x9090ff
          : has('slow')
            ? 0xa0c0e0
            : 0xffffff
    if (has('burn') && dt > 0 && Math.random() < dt * 25)
      this.fx.mote(
        x + (Math.random() - 0.5) * 8,
        y - Math.random() * 14,
        [1, 0.5, 0.15],
        0,
        -18,
        0.5,
      )
    v.flashT = Math.max(0, v.flashT - dt)
    v.flash.alpha = v.flashT > 0 ? 1 : 0
  }

  /** phase 0..1 picks the frame by progress (attacks); -1 = time-based animation. */
  private animate(
    v: View,
    state: AnimState,
    facing: Unit['m']['facing'],
    phase: number,
    dt: number,
  ) {
    const key = `${state}.${facing}`
    if (key !== v.anim) [v.anim, v.animTime] = [key, 0]
    v.animTime += dt
    const frames = v.look
      ? getPlayerFrames(v.look, state, facing)
      : getFrames(v.char, state, facing)
    const tex =
      frames[
        phase >= 0
          ? Math.min(frames.length - 1, Math.floor(phase * frames.length))
          : Math.floor(v.animTime * anims[state].fps) % frames.length
      ]!
    v.body.texture = tex
    v.flash.texture = tex
  }

  private renderProjectiles(dt: number) {
    const live = new Set<number>()
    for (const pr of this.sim.projectiles) {
      live.add(pr.id)
      let s = this.projectiles.get(pr.id)
      if (!s) {
        s = new Sprite(Texture.WHITE)
        s.anchor.set(0.5)
        const look = pr.skill.look ?? 'bolt'
        if (look === 'bolt') {
          s.setSize(3, 3)
          s.tint = pr.skill.light ? rgbHex(pr.skill.light) : 0xffd080
        } else {
          // Thin streak along the flight direction, snapped to 8 directions (no smooth rotation).
          const len = look === 'arrow' ? 5 : 3
          const a = Math.round(Math.atan2(pr.vy, pr.vx) / (Math.PI / 4)) * (Math.PI / 4)
          s.setSize(len, 1)
          s.rotation = a
          s.tint = look === 'arrow' ? (pr.skill.light ? 0xffb060 : 0xe8dcc0) : 0xc8d0e0
        }
        this.fx.layer.addChild(s)
        this.projectiles.set(pr.id, s)
      }
      s.position.set(Math.round(pr.x), Math.round(pr.y))
      if (pr.skill.light && Math.random() < dt * 40)
        this.fx.mote(pr.x, pr.y, pr.skill.light ?? [1, 1, 1], -pr.vx * 0.1, -pr.vy * 0.1, 0.3)
    }
    for (const [id, s] of this.projectiles)
      if (!live.has(id)) {
        s.destroy()
        this.projectiles.delete(id)
      }
  }

  private grantXp(xp: number) {
    const capped = this.char.level === MAX_LEVEL
    const levels = gainXp(this.char, xp)
    if (levels > 0) {
      const p = this.sim.player
      this.applyStats()
      p.hp = p.stats.maxHp // level-up fully heals
      this.fx.sparks(p.m.x, p.m.y - 10, [1, 0.85, 0.4], 40, 70, -50, 0.9)
      this.fx.ring(p.m.x, p.m.y - 4, 4, 28, [1, 0.85, 0.5], 0.5)
      this.fx.flash(p.m.x, p.m.y - 10, [1, 0.85, 0.5], 90, 1.2, 0.6)
      if (capped) this.onToast(`Paragon ${this.char.paragon.level}! · New point (T)`, 'reward')
      else this.onLevelUp(this.char.level)
    }
    this.emitCharacter()
  }

  private renderDrops() {
    const live = new Set<number>()
    const minRank = RARITIES.indexOf(this.lootFilter)
    const labels: { v: DropView; x: number; y: number }[] = []
    for (const d of this.sim.drops) {
      live.add(d.id)
      let v = this.dropViews.get(d.id)
      if (!v) v = this.makeDropView(d)
      // Pop out of the corpse with a little hop.
      const age = this.time - v.born
      const hop = age < 0.35 ? Math.sin((age / 0.35) * Math.PI) * 8 : 0
      v.sprite.position.set(Math.round(d.x), Math.round(d.y - hop))
      v.sprite.zIndex = d.y - 100 // under characters standing on it
      if (v.beam) {
        v.beam.position.set(Math.round(d.x), Math.round(d.y - 2))
        v.beam.alpha = 0.55 + 0.25 * Math.sin(this.time * 3 + d.id)
      }
      if (v.label) {
        const show =
          d.loot.kind === 'companion' ||
          d.loot.kind === 'sigil' ||
          (d.loot.kind === 'item' && RARITIES.indexOf(d.loot.item.rarity) >= minRank)
        v.label.style.display = show ? '' : 'none'
        if (show)
          labels.push({
            v,
            x: (d.x - this.camX) * this.scale,
            y: (d.y - 14 - this.camY) * this.scale,
          })
      }
    }
    // Stack overlapping labels upward (nearest-to-bottom keeps its spot) so nearby drops stay readable.
    const H = 17
    const placed: { l: number; r: number; y: number }[] = []
    labels.sort((a, b) => b.y - a.y)
    for (const lb of labels) {
      if (!lb.v.labelW) lb.v.labelW = lb.v.label!.offsetWidth
      const l = lb.x - lb.v.labelW / 2 - 2
      const r = lb.x + lb.v.labelW / 2 + 2
      let y = lb.y
      for (
        let i = 0;
        i < 20 && placed.some((p) => p.l < r && l < p.r && Math.abs(p.y - y) < H);
        i++
      )
        y -= H
      placed.push({ l, r, y })
      lb.v.label!.style.transform = `translate(${Math.round(lb.x)}px, ${Math.round(y)}px) translate(-50%, -100%)`
    }
    for (const [id, v] of this.dropViews)
      if (!live.has(id)) {
        v.sprite.destroy()
        v.beam?.destroy()
        v.label?.remove()
        this.dropViews.delete(id)
      }
  }

  private makeDropView(d: Drop): DropView {
    const loot = d.loot
    const tex =
      loot.kind === 'item'
        ? Texture.from(iconCanvas(loot.item.base))
        : loot.kind === 'companion'
          ? Texture.from(iconCanvas(companionDef(loot.id).portrait))
          : loot.kind === 'sigil'
            ? Texture.from(iconCanvas('sigil'))
            : loot.kind === 'shards'
              ? Texture.from(iconCanvas('shard'))
              : Texture.from(iconCanvas(loot.kind))
    const sprite = new Sprite(tex)
    sprite.anchor.set(0.5, 1)
    sprite.scale.set(loot.kind === 'item' ? 0.75 : loot.kind === 'companion' ? 0.45 : 0.6)
    this.entityLayer.addChild(sprite)
    let beam: Sprite | null = null
    let label: HTMLDivElement | null = null
    let light: DropView['light'] = null
    if (loot.kind === 'item' || loot.kind === 'companion' || loot.kind === 'sigil') {
      const special = loot.kind !== 'item'
      const color =
        loot.kind === 'companion'
          ? '#5ff0d0'
          : loot.kind === 'sigil'
            ? '#d08cff'
            : RARITY[loot.item.rarity].color
      label = document.createElement('div')
      label.className = 'loot-label'
      label.textContent =
        loot.kind === 'companion'
          ? `★ ${companionDef(loot.id).name}`
          : loot.kind === 'sigil'
            ? 'Rift Sigil'
            : loot.item.name
      label.style.color = color
      this.labelLayer.appendChild(label)
      if (special || BEAM_RARITIES.includes(loot.item.rarity)) {
        beam = new Sprite(this.beamTex)
        beam.anchor.set(0.5, 1)
        beam.tint = parseInt(color.slice(1), 16)
        beam.blendMode = 'add'
        this.fx.layer.addChild(beam)
        light = {
          x: d.x,
          y: d.y - 4,
          radius: 36,
          color: hexRgb(color),
          intensity: 0.9,
          flicker: false,
          haze: 0.6,
        }
      }
    }
    const v: DropView = { sprite, beam, label, labelW: 0, light, born: this.time }
    this.dropViews.set(d.id, v)
    return v
  }

  private renderProps() {
    const bossAlive = this.sim.units.some((u) => u.def.ai?.type === 'boss' && !u.dead)
    for (const pr of this.props) {
      if (pr.kind === 'node') {
        // Swap to the depleted look while it regrows (texture changes only on state flips).
        const want = this.nodeReady(pr) ? pr.name! : DEPLETED[NODES[pr.name!]!.prof]!
        if (pr.sprite.label !== want) {
          pr.sprite.label = want
          pr.sprite.texture = Texture.from(iconCanvas(want))
        }
        continue
      }
      if (pr.kind !== 'portal') continue
      pr.sprite.visible = !bossAlive
      pr.sprite.scale.set(1 + 0.05 * Math.sin(this.time * 4), 1)
    }
  }

  private propLights(): (MapLight & { haze: number })[] {
    return this.props
      .filter((pr) => pr.kind === 'portal' && pr.sprite.visible)
      .map((pr) => ({
        x: pr.x,
        y: pr.y - 12,
        radius: 70,
        color: [0.7, 0.45, 1],
        intensity: 0.75,
        flicker: true,
        haze: 1,
      }))
  }

  /** Renders just the entity layer (with the camera) into `mask`. */
  private renderMask() {
    const hide = [this.level.below, this.sunShadows, this.level.above, this.weatherFx.layer]
    for (const c of hide) c.visible = false
    this.app.renderer.render({ container: this.world, target: this.mask, clear: true })
    for (const c of hide) c.visible = true
  }

  /** Night creatures and the Gilded Thief glow. */
  /**
   * Height of a light carried `up` px above the feet at (x, y). Standing just below a wall that
   * point is inside the wall tile, where the shadow pass would bury it; drop it onto the feet's
   * tile instead.
   */
  private lightY(x: number, y: number, up: number) {
    const m = this.level.map
    const T = m.tileSize
    const ty = Math.floor((y - up) / T)
    const solid = m.occluder[ty * m.width + Math.floor(x / T)]
    return solid ? Math.max(y - up, Math.floor(y / T) * T + 0.5) : y - up
  }

  private glowLights(): (MapLight & { haze: number })[] {
    return this.sim.units
      .filter((u) => u.def.glow && !u.dead)
      .map((u) => ({
        x: u.m.x,
        y: this.lightY(u.m.x, u.m.y, 8),
        radius: 40,
        color: [...u.def.glow!] as [number, number, number],
        intensity: 0.8,
        flicker: true,
        haze: 0.8,
      }))
  }

  private eventLights(): (MapLight & { haze: number })[] {
    const ev = this.event
    if (!ev || ev.status !== 'active' || ev.kind !== 'rift') return []
    return [
      {
        x: ev.x,
        y: ev.y - 12,
        radius: 110,
        color: [0.8, 0.3, 1],
        intensity: 1,
        flicker: true,
        haze: 1.2,
      },
    ]
  }

  /** Elites carry a colored aura so they read as dangerous from across the room. */
  private eliteLights(): (MapLight & { haze: number })[] {
    return this.sim.units
      .filter((u) => u.elite && !u.dead)
      .map((u) => ({
        x: u.m.x,
        y: this.lightY(u.m.x, u.m.y, 8),
        radius: 34,
        color: ELITE_COLOR[u.elite!],
        intensity: 0.9,
        flicker: true,
        haze: 0.6,
      }))
  }

  /** Fog-of-war minimap: reveals tiles around the player as they explore. */
  private drawMinimap() {
    if (this.levelId.kind !== 'dungeon') return
    const { map } = this.level
    const T = map.tileSize
    const p = this.sim.player.m
    const px = Math.floor(p.x / T)
    const py = Math.floor(p.y / T)
    const R = 7
    for (let y = py - R; y <= py + R; y++)
      for (let x = px - R; x <= px + R; x++)
        if (
          x >= 0 &&
          y >= 0 &&
          x < map.width &&
          y < map.height &&
          (x - px) ** 2 + (y - py) ** 2 <= R * R
        )
          this.explored[y * map.width + x] = 1
    const g = this.minimap.getContext('2d')!
    g.clearRect(0, 0, this.minimap.width, this.minimap.height)
    for (let i = 0; i < this.explored.length; i++) {
      if (!this.explored[i]) continue
      g.fillStyle = map.water[i] ? '#24427a' : map.solid[i] ? '#1b1420' : '#58476e' // kit palette: floor i, walls k
      g.fillRect((i % map.width) * 2, Math.floor(i / map.width) * 2, 2, 2)
    }
    const dot = (x: number, y: number, color: string, size = 2) => {
      const tx = Math.floor(x / T)
      const ty = Math.floor((y - 1) / T)
      if (!this.explored[ty * map.width + tx]) return
      g.fillStyle = color
      g.fillRect(tx * 2 - (size >> 1), ty * 2 - (size >> 1), size + 1, size + 1)
    }
    for (const o of map.objects) if (o.type === 'exit') dot(o.x, o.y, '#ffd34a', 3)
    for (const pr of this.props) if (pr.kind === 'chest') dot(pr.x, pr.y, '#e0a030')
    g.fillStyle = '#ffffff'
    g.fillRect(px * 2 - 1, py * 2 - 1, 3, 3)
  }

  private drawHpBars() {
    const g = this.hpBars.clear()
    const pv = this.views.get(this.sim.player.id)
    const a = this.activity
    if (a && pv) {
      if (a.kind === 'gather') {
        // Channel bar over the player.
        const x = pv.root.x - 10
        const y = pv.root.y - 30
        g.rect(x - 1, y - 1, 22, 4).fill(0x1a0f0a)
        g.rect(x, y, Math.max(1, Math.round((20 * a.t) / a.total)), 2).fill(0xffe070)
      } else {
        // Fishing line from the rod tip to the bobber, which dips on a bite.
        const dip =
          a.phase === 'bite' ? 2 + Math.round(Math.sin(this.time * 30)) : a.phase === 'reel' ? 1 : 0
        const bob = Math.round(Math.sin(this.time * 3)) * (a.phase === 'wait' ? 1 : 0)
        this.bobber?.position.set(a.x, a.y + dip + bob)
        if (this.bobber) this.bobber.zIndex = a.y
        const [fx, fy] = DIR_VEC[this.sim.player.m.facing]
        g.moveTo(pv.root.x + fx * 6, pv.root.y - 16 + fy * 4)
          .quadraticCurveTo(
            (pv.root.x + a.x) / 2,
            Math.min(pv.root.y, a.y) - 14,
            a.x,
            a.y - 4 + dip,
          )
          .stroke({ color: 0xe8e0c8, width: 1, alpha: 0.7 })
        if (a.phase === 'bite')
          g.circle(a.x, a.y - 1, 3 + Math.sin(this.time * 20)).stroke({
            color: 0xffffff,
            width: 1,
            alpha: 0.8,
          })
      }
    }
    for (const u of this.sim.units) {
      if (u.team !== 'enemy' || u.dead) continue
      const v = this.views.get(u.id)!
      // Telegraph for area attacks: a ring that fills in during the windup.
      const a = u.action
      if (a && !a.fired && (a.skill.kind === 'slam' || a.skill.kind === 'spin')) {
        const k = Math.min(1, a.t / a.skill.windup)
        g.circle(v.root.x, v.root.y - 2, a.skill.range * k).fill({
          color: 0xff3020,
          alpha: 0.12 + 0.1 * k,
        })
        g.circle(v.root.x, v.root.y - 2, a.skill.range).stroke({
          color: 0xff5040,
          width: 1,
          alpha: 0.5,
        })
      }
      if (u.hp >= u.stats.maxHp || u.def.ai?.type === 'boss') continue
      const top = v.root.y - characters[v.char].body[1] - 5
      const w = 14
      const x = v.root.x - w / 2
      g.rect(x - 1, top - 1, w + 2, 4).fill(0x1a0f0a)
      g.rect(x, top, Math.max(1, Math.round((w * u.hp) / u.stats.maxHp)), 2).fill(
        u.elite ? 0xffc030 : 0xe04030,
      )
    }
  }

  private updateCamera(dt: number) {
    const { map } = this.level
    const p = this.views.get(this.sim.player.id)!.root.position
    const tx = p.x - VIEW.w / 2
    const ty = p.y - 12 - VIEW.h / 2 // center on the body, not the feet
    if (Number.isNaN(this.camX)) [this.camX, this.camY] = [tx, ty] // first frame: snap
    const k = 1 - Math.exp(-10 * dt) // frame-rate independent smoothing
    this.camX += (tx - this.camX) * k
    this.camY += (ty - this.camY) * k
    const clamp = (v: number, size: number, view: number) =>
      size <= view ? (size - view) / 2 : Math.min(Math.max(v, 0), size - view)
    this.camX = clamp(this.camX, map.width * map.tileSize, VIEW.w)
    this.camY = clamp(this.camY, map.height * map.tileSize, VIEW.h)

    // Pixel-perfect world at integer camera; the leftover fraction shifts the upscaled canvas smoothly.
    const [sx, sy] = this.fx.shakeOffset()
    const ix = Math.floor(this.camX)
    const iy = Math.floor(this.camY)
    this.world.position.set(BORDER - ix + sx, BORDER - iy + sy)
    this.overlay.position.copyFrom(this.world.position)
    const s = this.scale
    this.app.canvas.style.transform = `translate(${-(BORDER + this.camX - ix) * s}px, ${-(BORDER + this.camY - iy) * s}px)`

    for (const c of this.level.chunks)
      c.container.visible =
        c.x < ix + VIEW.w + BORDER &&
        c.x + c.size > ix - BORDER &&
        c.y < iy + VIEW.h + BORDER &&
        c.y + c.size > iy - BORDER
  }

  private drawDebug() {
    const g = this.debugGfx.clear()
    const { map } = this.level
    const T = map.tileSize
    const x0 = Math.floor(this.camX / T)
    const y0 = Math.floor(this.camY / T)
    for (let ty = y0; ty <= y0 + VIEW.h / T + 1; ty++)
      for (let tx = x0; tx <= x0 + VIEW.w / T + 1; tx++)
        if (isSolid(map, tx, ty)) g.rect(tx * T, ty * T, T, T)
    g.stroke({ color: 0xff4040, width: 1, alpha: 0.6 })
    for (const { m, def, dead } of this.sim.units) {
      if (dead) continue
      g.rect(m.x - m.w / 2, m.y - m.h, m.w, m.h).stroke({ color: 0x40ff80, width: 1 })
      g.circle(m.x, m.y - BODY, def.radius).stroke({ color: 0x40c0ff, width: 1, alpha: 0.7 })
    }
  }

  private snapshot(fps: number): HudSnapshot {
    const pu = this.sim.player
    const m = pu.m
    const T = this.level.map.tileSize
    return {
      fps,
      paused: this.paused,
      debug: this.debug,
      entities: this.sim.units.length,
      chunks: `${this.level.chunks.filter((c) => c.container.visible).length}/${this.level.chunks.length}`,
      lights: this.lighting.visibleLights,
      clock: clockLabel(this.timeOfDay),
      quality: this.lighting.quality,
      auto: this.auto ? this.autoDoing || 'idle' : null,
      hp: Math.max(0, Math.ceil(pu.hp)),
      maxHp: pu.stats.maxHp,
      level: this.char.level,
      xpFrac: this.char.xp / xpBar(this.char),
      paragon: this.char.paragon.level,
      gold: this.char.gold,
      potions: this.char.potions,
      potionCd: this.potionCd / POTION_COOLDOWN,
      dead: pu.dead,
      place: this.place,
      boss: (() => {
        const b = this.sim.units.find((u) => u.def.ai?.type === 'boss' && !u.dead)
        return b ? { name: unitName(b.kind), hp: Math.ceil(b.hp), maxHp: b.stats.maxHp } : null
      })(),
      followers: activeParty(this.char).map((c) => {
        const d = companionDef(c.id)
        return { name: d.name, portrait: d.portrait, level: c.level, bond: c.bond }
      }),
      shards: this.char.shards,
      weather: this.outdoors ? WEATHER[this.weather.kind].name : '',
      canInteract: !!this.near,
      activity: (() => {
        const a = this.activity
        if (!a) return null
        if (a.kind === 'gather')
          return { kind: 'gather', label: NODES[a.node]!.name, frac: a.t / a.total }
        const r = a.reel
        return r
          ? {
              kind: 'fish',
              phase: a.phase,
              fish: r.fish,
              zone: r.zone,
              size: r.size,
              progress: r.progress,
            }
          : { kind: 'fish', phase: a.phase }
      })(),
      buffs: this.char.buffs.map((b) => ({
        icon: BUFFS[b.id]!.icon,
        name: BUFFS[b.id]!.name,
        left: Math.max(0, Math.round(b.until - Date.now() / 1000)),
      })),
      title: this.char.title,
      event: (() => {
        const ev = this.event
        if (!ev || ev.status !== 'active') return null
        const tx = ev.main && !ev.main.dead ? ev.main.m.x : ev.x
        const ty = ev.main && !ev.main.dead ? ev.main.m.y : ev.y
        const sx = tx - this.camX
        const sy = ty - this.camY
        const on = sx > 0 && sx < VIEW.w && sy > 0 && sy < VIEW.h
        return {
          name: WORLD_EVENTS[ev.kind].name,
          goal: WORLD_EVENTS[ev.kind].goal,
          left: Math.max(0, Math.ceil(WORLD_EVENTS[ev.kind].time - ev.t)),
          wave: ev.kind === 'rift' ? ev.wave : 0,
          dir: on ? null : Math.atan2(sy - VIEW.h / 2, sx - VIEW.w / 2),
        }
      })(),
      cooldowns: Object.fromEntries(
        this.skills.map((id) => {
          const full = SKILLS[id].cooldown * (1 - pu.stats.cdr) * (pu.stats.skill[id]?.cd ?? 1)
          return [id, Math.max(0, (pu.cooldowns[id] ?? 0) / full)]
        }),
      ),
      player: {
        x: Math.round(m.x),
        y: Math.round(m.y),
        tx: Math.floor(m.x / T),
        ty: Math.floor(m.y / T),
        state: m.state,
        facing: m.facing,
      },
    }
  }

  /**
   * Largest integer scale *in device pixels* that fits, so every world pixel is an exact square of
   * physical pixels; on high-DPI phones that gives a much bigger view than whole CSS pixels would.
   * `scale` is CSS px per world px (fractional when devicePixelRatio isn't 1).
   */
  fit(width: number, height: number) {
    if (!this.app.renderer) return // resize before init finished; fit runs again after
    // Phones held upright get a tall view; the controls live in the space below it.
    const dpr = window.devicePixelRatio || 1
    const portrait = height > width
    if (portrait) {
      // 270 world px across; as tall as fits above ~270 CSS px of thumb room for the controls.
      const k = Math.max(1, Math.floor((width * dpr) / 270))
      this.setView(270, Math.max(300, Math.min(480, Math.floor(((height - 270) * dpr) / k))))
    } else this.setView(480, 270)
    this.viewport.style.alignSelf = portrait ? 'start' : ''
    const fitK = Math.min((width * dpr) / VIEW.w, (height * dpr) / VIEW.h)
    // Uneven nearest-neighbor steps shimmer while the camera scrolls (tablet "flicker"), so only
    // tiny embedded frames, where rounding down would waste a third of the space, fill fractionally.
    const k = dpr >= 2 && fitK < 3 ? Math.max(1, fitK) : Math.max(1, Math.floor(fitK))
    this.scale = k / dpr
    const s = this.scale
    Object.assign(this.viewport.style, { width: `${VIEW.w * s}px`, height: `${VIEW.h * s}px` })
    document.documentElement.style.setProperty('--view-h', `${VIEW.h * s}px`) // portrait controls sit below
    Object.assign(this.app.canvas.style, {
      width: `${(VIEW.w + BORDER * 2) * s}px`,
      height: `${(VIEW.h + BORDER * 2) * s}px`,
    })
  }

  /** Resizes the world view (orientation change): canvas, entity mask and filter area. */
  private setView(w: number, h: number) {
    if (VIEW.w === w && VIEW.h === h) return
    Object.assign(VIEW, { w, h })
    const [W, H] = [w + BORDER * 2, h + BORDER * 2]
    this.app.renderer.resize(W, H)
    this.mask.resize(W, H)
    this.scene.filterArea = new Rectangle(0, 0, W, H)
    this.camX = this.camY = NaN // re-centre on the player
  }

  destroy() {
    this.input?.destroy()
    this.app.destroy(true, { children: true })
    this.viewport.remove()
  }
}
