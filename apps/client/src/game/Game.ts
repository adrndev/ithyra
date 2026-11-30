import {
  Application,
  Container,
  Graphics,
  Rectangle,
  Sprite,
  Texture,
  TextureSource,
} from 'pixi.js'
import {
  addToBag,
  BODY,
  clockLabel,
  computeStats,
  createCharacter,
  createWorld,
  equipFromBag,
  gainXp,
  moveItem,
  pickUpDrops,
  rankSkill,
  RARITIES,
  RARITY,
  setPlayerStats,
  spendAttr,
  unequip,
  xpToNext,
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
  type EquipSlot,
  type ItemLoc,
  type MapLight,
  type PlayerSkill as SheetSkill,
  type Rarity,
  type SimEvent,
  type SimWorld,
  type SkillId,
  type Unit,
  type UnitKind,
} from '@ithyra/shared'
import { anims, characters, type AnimState, type CharKey } from './assets/manifest'
import { getFrames } from './assets/textures'
import { BORDER, VIEW_H, VIEW_W } from './constants'
import { Input } from './input'
import { loadMap, type LoadedMap } from './map/loadMap'
import { Fx } from './render/Fx'
import { Lighting } from './render/Lighting'
import { QUALITY, type Quality } from './render/quality'
import { itemIconCanvas } from '../ui/itemIcon'

TextureSource.defaultOptions.scaleMode = 'nearest'

/** Player skills in priority order when several keys are held. */
const PLAYER_SKILLS = ['slam', 'whirlwind', 'bash', 'slash'] as const satisfies readonly SkillId[]
type PlayerSkill = (typeof PLAYER_SKILLS)[number]
const RESPAWN_DELAY = 3
/** A skill tapped while busy (e.g. during another attack's recovery) is retried for this long. */
const INPUT_BUFFER = 0.3
const PICKUP_RADIUS = 12
const POTION_COOLDOWN = 3
const POTION_HEAL = 0.5
/** Rarities that get a light beam + ground light. */
const BEAM_RARITIES: Rarity[] = ['rare', 'epic', 'legendary', 'set']

interface DropView {
  sprite: Sprite
  beam: Sprite | null
  label: HTMLDivElement | null
  /** Label width in screen px (measured once). */
  labelW: number
  light: (MapLight & { haze: number }) | null
  born: number
}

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

function pickupTexture(kind: 'gold' | 'potion'): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 8
  const g = c.getContext('2d')!
  if (kind === 'gold') {
    g.fillStyle = '#8a6010'
    g.fillRect(1, 4, 6, 3)
    g.fillStyle = '#ffd34a'
    g.fillRect(1, 3, 3, 3)
    g.fillRect(4, 4, 3, 2)
    g.fillStyle = '#fff4b0'
    g.fillRect(2, 3, 1, 1)
  } else {
    g.fillStyle = '#d8d0c0'
    g.fillRect(3, 0, 2, 2)
    g.fillStyle = '#c02030'
    g.fillRect(2, 2, 4, 5)
    g.fillStyle = '#ff6070'
    g.fillRect(3, 3, 1, 2)
  }
  return Texture.from(c)
}

interface View {
  root: Container
  body: Sprite
  /** Additive copy of the body for the white hit flash. */
  flash: Sprite
  char: CharKey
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
  hp: number
  maxHp: number
  level: number
  xpFrac: number
  gold: number
  potions: number
  potionCd: number
  dead: boolean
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
  /** 0..1, 0 = midnight. Starts at dusk so lights are visible right away. */
  private timeOfDay = 0.78
  private level!: LoadedMap
  private sim!: SimWorld
  private spawn = { x: 0, y: 0 }
  private views = new Map<number, View>()
  private projectiles = new Map<number, Sprite>()
  private npcs: View[] = []
  char: Character = createCharacter()
  stats: CombatStats = computeStats(this.char)
  /** Called whenever the character sheet changes (inventory, level, points). */
  onCharacter: (c: Character, s: CombatStats) => void = () => {}
  /** Called on level-up with the new level. */
  onLevelUp: (level: number) => void = () => {}
  /** Labels hidden below this rarity. */
  lootFilter: Rarity = 'common'
  private dropViews = new Map<number, DropView>()
  private labelLayer = document.createElement('div')
  private beamTex!: Texture
  private potionCd = 0
  private fullMsgCd = 0
  private buffered: { skill: PlayerSkill; t: number } | null = null
  private deathTimer = 0
  private camX = NaN
  private camY = NaN
  private scale = 1
  private acc = 0
  private paused = false
  private debug = false

  async init(host: HTMLElement, mapUrl: string, onHud: (s: HudSnapshot) => void) {
    const W = VIEW_W + BORDER * 2
    const H = VIEW_H + BORDER * 2
    // Custom shaders are GLSL only, so force WebGL even where WebGPU exists.
    await this.app.init({
      width: W,
      height: H,
      background: '#0b0b12',
      antialias: false,
      preference: 'webgl',
    })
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

    this.level = await loadMap(mapUrl)
    const { map } = this.level
    this.entityLayer.zIndex = 1
    this.level.above.zIndex = 2
    this.world.addChild(this.level.below, this.entityLayer, this.level.above)
    this.scene.addChild(this.world)
    this.scene.filterArea = new Rectangle(0, 0, W, H)
    this.lighting = new Lighting(map)
    this.scene.filters = this.lighting.filters
    this.overlay.addChild(this.hpBars, this.fx.layer, this.debugGfx)
    this.app.stage.addChild(this.scene, this.overlay)

    const spawn = map.objects.find((o) => o.type === 'spawn' && o.name === 'player')
    if (!spawn) throw new Error(`${mapUrl}: missing point object type "spawn" named "player"`)
    this.spawn = { x: spawn.x, y: spawn.y }
    const enemies = map.objects
      .filter((o) => o.type === 'enemy')
      .map((o) => {
        if (!(o.name in UNITS))
          throw new Error(`${mapUrl}: enemy "${o.name}" unknown; use one of ${Object.keys(UNITS)}`)
        return { kind: o.name as UnitKind, x: o.x, y: o.y }
      })
    this.sim = createWorld(map, mapUrl, { kind: 'warden', ...this.spawn }, enemies, this.char.luck)
    this.applyStats()
    for (const o of map.objects)
      if (o.type === 'npc') this.npcs.push(this.makeView('npc', o.x, o.y))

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
    if (!v) this.views.set(u.id, (v = this.makeView(u.kind as CharKey, u.m.x, u.m.y)))
    return v
  }

  private frame(dt: number) {
    const i = this.input
    if (i.consume('debug')) this.debug = !this.debug
    if (i.consume('pause')) this.paused = !this.paused
    if (i.consume('quality')) {
      const names = Object.keys(QUALITY) as Quality[]
      this.lighting.quality = names[(names.indexOf(this.lighting.quality) + 1) % names.length]!
      this.scene.filters = this.lighting.filters
    }
    if (this.paused) i.clearPressed()
    else {
      this.time += dt
      this.timeOfDay = (this.timeOfDay + (dt * (i.isDown('timeFast') ? 120 : 1)) / DAY_SECONDS) % 1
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
      if (this.sim.player.dead && (this.deathTimer -= dt) <= 0)
        respawnPlayer(this.sim, this.spawn.x, this.spawn.y)
    }
    this.render(this.paused || this.fx.hitstop > 0 ? 1 : this.acc / SIM_DT, this.paused ? 0 : dt)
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
    for (const a of PLAYER_SKILLS) if (i.consume(a)) this.buffered = { skill: a, t: INPUT_BUFFER }
    if (this.buffered && (this.buffered.t -= SIM_DT) <= 0) this.buffered = null
    const held = PLAYER_SKILLS.find((a) => i.isDown(a))
    const skill = this.buffered?.skill ?? held ?? null
    const [aimX, aimY] = this.mouseWorld()
    this.sim.events.length = 0
    stepWorld(
      this.sim,
      {
        x: i.axis('left', 'right'),
        y: i.axis('up', 'down'),
        dodge: i.consume('dodge'),
        aimX,
        aimY,
        skill,
      },
      SIM_DT,
    )
    for (const e of this.sim.events) {
      if (e.type === 'windup' && e.unit === this.sim.player.id && e.skill === this.buffered?.skill)
        this.buffered = null
      this.onEvent(e)
    }
    this.pickUp()
  }

  /** Walk-over pickup; items only while the bag has room. */
  private pickUp() {
    const p = this.sim.player
    if (p.dead) return
    let changed = false
    let full = false
    const taken = pickUpDrops(this.sim, p.m.x, p.m.y, PICKUP_RADIUS, (d) => {
      if (d.loot.kind !== 'item') return true
      if (addToBag(this.char, d.loot.item)) return true
      full = true
      return false
    })
    for (const d of taken) {
      if (d.loot.kind === 'gold') this.char.gold += d.loot.amount
      if (d.loot.kind === 'potion') this.char.potions++
      const color =
        d.loot.kind === 'item'
          ? hexRgb(RARITY[d.loot.item.rarity].color)
          : d.loot.kind === 'gold'
            ? ([1, 0.85, 0.3] as [number, number, number])
            : ([1, 0.4, 0.4] as [number, number, number])
      this.fx.sparks(d.x, d.y - 3, color, 6, 40, -40, 0.4)
      changed = true
    }
    if (full && this.fullMsgCd === 0) {
      this.fullMsgCd = 3
      this.onLevelUp(-1) // -1 = "bag full" toast
    }
    if (changed) this.emitCharacter()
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

  private applyStats() {
    this.stats = computeStats(this.char)
    setPlayerStats(this.sim, this.stats)
    this.emitCharacter()
  }

  private emitCharacter() {
    this.onCharacter(this.char, this.stats)
  }

  // --- API for the UI (inventory / character panels) ---
  moveItem(from: ItemLoc, to: ItemLoc) {
    if (moveItem(this.char, from, to)) this.applyStats()
  }
  equipFromBag(i: number) {
    if (equipFromBag(this.char, i)) this.applyStats()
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
  rankSkill(s: SheetSkill) {
    if (rankSkill(this.char, s)) this.applyStats()
  }
  /** Stats as they would be with bag item `i` equipped (for tooltip comparison). */
  previewEquip(i: number): CombatStats {
    const copy = structuredClone(this.char)
    equipFromBag(copy, i)
    return computeStats(copy)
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
        if (e.team === 'player') {
          this.deathTimer = RESPAWN_DELAY
          fx.shake(0.8)
        } else {
          this.grantXp(e.xp)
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
          fx.ring(e.x, e.y + BODY, 8, s.range, [0.9, 0.65, 0.35], 0.3)
          fx.sparks(e.x, e.y + BODY, [0.75, 0.6, 0.45], 30, 110, 160, 0.5)
          fx.flash(e.x, e.y + BODY, s.light!, 90, 0.9, 0.3)
          fx.shake(0.7)
        }
        if (s.kind === 'dash') fx.sparks(e.x, e.y + BODY, [0.7, 0.6, 0.5], 10, 50, 80)
        if (s.kind === 'projectile') fx.flash(e.x, e.y, s.light!, 30, 0.8, 0.15)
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
    this.renderProjectiles(dt)
    this.renderDrops()
    this.updateCamera(dt)
    this.drawHpBars()

    const p = this.views.get(this.sim.player.id)!.root.position
    Object.assign(this.lanternLight, {
      x: p.x,
      y: p.y - 10,
      intensity: this.sim.player.dead ? 0 : 0.5,
      radius: 70 + this.stats.lightRadius,
    })
    const projLights = this.sim.projectiles.map((pr) => ({
      x: pr.x,
      y: pr.y,
      radius: 48,
      color: pr.skill.light ?? ([1, 1, 1] as [number, number, number]),
      intensity: 1,
      flicker: true,
      haze: 1,
    }))
    const ix = Math.floor(this.camX)
    const iy = Math.floor(this.camY)
    this.lighting.aberration = this.fx.aberration
    this.lighting.update(ix - BORDER, iy - BORDER, this.time, this.timeOfDay, [
      ...this.level.map.lights,
      this.lanternLight,
      ...this.fx.lights,
      ...[...this.dropViews.values()].flatMap((v) => (v.light ? [v.light] : [])),
      ...projLights,
    ])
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
    const a = u.action
    // Attack frames follow the skill's phase (windup → strike) instead of a clock; dashes look like rolls.
    const state: AnimState = a && a.skill.kind !== 'dash' ? 'attack' : a?.fired ? 'roll' : m.state
    this.animate(v, state, m.facing, a && a.skill.kind !== 'dash' ? Number(a.fired) : -1, dt)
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

  /** frame >= 0 pins a frame (attacks); -1 = time-based animation. */
  private animate(
    v: View,
    state: AnimState,
    facing: Unit['m']['facing'],
    frame: number,
    dt: number,
  ) {
    const key = `${state}.${facing}`
    if (key !== v.anim) [v.anim, v.animTime] = [key, 0]
    v.animTime += dt
    const frames = getFrames(v.char, state, facing)
    const tex =
      frames[frame >= 0 ? frame : Math.floor(v.animTime * anims[state].fps) % frames.length]!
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
        s.setSize(3, 3)
        s.anchor.set(0.5)
        s.tint = 0xffd080
        this.fx.layer.addChild(s)
        this.projectiles.set(pr.id, s)
      }
      s.position.set(Math.round(pr.x), Math.round(pr.y))
      if (Math.random() < dt * 40)
        this.fx.mote(pr.x, pr.y, pr.skill.light ?? [1, 1, 1], -pr.vx * 0.1, -pr.vy * 0.1, 0.3)
    }
    for (const [id, s] of this.projectiles)
      if (!live.has(id)) {
        s.destroy()
        this.projectiles.delete(id)
      }
  }

  private grantXp(xp: number) {
    const levels = gainXp(this.char, xp)
    if (levels > 0) {
      const p = this.sim.player
      this.applyStats()
      p.hp = p.stats.maxHp // level-up fully heals
      this.fx.sparks(p.m.x, p.m.y - 10, [1, 0.85, 0.4], 40, 70, -50, 0.9)
      this.fx.ring(p.m.x, p.m.y - 4, 4, 28, [1, 0.85, 0.5], 0.5)
      this.fx.flash(p.m.x, p.m.y - 10, [1, 0.85, 0.5], 90, 1.2, 0.6)
      this.onLevelUp(this.char.level)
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
        const show = d.loot.kind === 'item' && RARITIES.indexOf(d.loot.item.rarity) >= minRank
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
        ? Texture.from(itemIconCanvas(loot.item.base, loot.item.rarity))
        : pickupTexture(loot.kind)
    const sprite = new Sprite(tex)
    sprite.anchor.set(0.5, 1)
    if (loot.kind === 'item') sprite.scale.set(0.75)
    this.entityLayer.addChild(sprite)
    let beam: Sprite | null = null
    let label: HTMLDivElement | null = null
    let light: DropView['light'] = null
    if (loot.kind === 'item') {
      const color = RARITY[loot.item.rarity].color
      label = document.createElement('div')
      label.className = 'loot-label'
      label.textContent = loot.item.name
      label.style.color = color
      this.labelLayer.appendChild(label)
      if (BEAM_RARITIES.includes(loot.item.rarity)) {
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

  private drawHpBars() {
    const g = this.hpBars.clear()
    for (const u of this.sim.units) {
      if (u.team !== 'enemy' || u.dead || u.hp >= u.def.stats.maxHp) continue
      const v = this.views.get(u.id)!
      const top = v.root.y - characters[v.char].body[1] - 5
      const w = 14
      const x = v.root.x - w / 2
      g.rect(x - 1, top - 1, w + 2, 4).fill(0x1a0f0a)
      g.rect(x, top, Math.max(1, Math.round((w * u.hp) / u.def.stats.maxHp)), 2).fill(0xe04030)
    }
  }

  private updateCamera(dt: number) {
    const { map } = this.level
    const p = this.views.get(this.sim.player.id)!.root.position
    const tx = p.x - VIEW_W / 2
    const ty = p.y - 12 - VIEW_H / 2 // center on the body, not the feet
    if (Number.isNaN(this.camX)) [this.camX, this.camY] = [tx, ty] // first frame: snap
    const k = 1 - Math.exp(-10 * dt) // frame-rate independent smoothing
    this.camX += (tx - this.camX) * k
    this.camY += (ty - this.camY) * k
    const clamp = (v: number, size: number, view: number) =>
      size <= view ? (size - view) / 2 : Math.min(Math.max(v, 0), size - view)
    this.camX = clamp(this.camX, map.width * map.tileSize, VIEW_W)
    this.camY = clamp(this.camY, map.height * map.tileSize, VIEW_H)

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
        c.x < ix + VIEW_W + BORDER &&
        c.x + c.size > ix - BORDER &&
        c.y < iy + VIEW_H + BORDER &&
        c.y + c.size > iy - BORDER
  }

  private drawDebug() {
    const g = this.debugGfx.clear()
    const { map } = this.level
    const T = map.tileSize
    const x0 = Math.floor(this.camX / T)
    const y0 = Math.floor(this.camY / T)
    for (let ty = y0; ty <= y0 + VIEW_H / T + 1; ty++)
      for (let tx = x0; tx <= x0 + VIEW_W / T + 1; tx++)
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
      hp: Math.max(0, Math.ceil(pu.hp)),
      maxHp: pu.stats.maxHp,
      level: this.char.level,
      xpFrac: this.char.xp / xpToNext(this.char.level),
      gold: this.char.gold,
      potions: this.char.potions,
      potionCd: this.potionCd / POTION_COOLDOWN,
      dead: pu.dead,
      cooldowns: Object.fromEntries(
        PLAYER_SKILLS.map((id) => {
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

  /** Largest integer scale that fits, so every world pixel is an exact square of screen pixels. */
  fit(width: number, height: number) {
    this.scale = Math.max(1, Math.floor(Math.min(width / VIEW_W, height / VIEW_H)))
    const s = this.scale
    Object.assign(this.viewport.style, { width: `${VIEW_W * s}px`, height: `${VIEW_H * s}px` })
    Object.assign(this.app.canvas.style, {
      width: `${(VIEW_W + BORDER * 2) * s}px`,
      height: `${(VIEW_H + BORDER * 2) * s}px`,
    })
  }

  destroy() {
    this.input?.destroy()
    this.app.destroy(true, { children: true })
    this.viewport.remove()
  }
}
