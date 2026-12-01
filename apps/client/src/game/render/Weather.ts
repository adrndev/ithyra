import { Container, Sprite, Texture } from 'pixi.js'
import type { MapLight, WeatherParams } from '@ithyra/shared'
import { VIEW } from '../constants'

type Kind = 'rain' | 'snow' | 'ash' | 'veil'
interface Particle {
  s: Sprite
  kind: Kind
  /** Ground position (world px) and height above it. */
  x: number
  y: number
  z: number
  vz: number
  phase: number
}
interface Splash {
  s: Sprite
  life: number
}
interface Firefly {
  x: number
  y: number
  vx: number
  vy: number
  phase: number
  s: Sprite
  light: MapLight & { haze: number }
  /** Water fireflies stay hovering over the pond they were born over. */
  home?: { x: number; y: number }
}
export interface Ripple {
  x: number
  y: number
  age: number
  strength: number
}
interface Drop {
  s: Sprite
  x: number
  y: number
  z: number
  vx: number
  vz: number
}

interface DripSource {
  x: number
  /** Tip (screen y of the stalactite's point) and the floor it drips onto. */
  tipY: number
  groundY: number
  timer: number
}
interface Drip {
  s: Sprite
  x: number
  y: number
  z: number
  vz: number
  /** Seconds left swelling at the tip before it lets go. */
  hang: number
}

/** Target particle counts at full intensity. */
const MAX: Record<Kind, number> = { rain: 320, snow: 220, ash: 160, veil: 70 }
const FIREFLIES = 14
const WATER_FIREFLIES = 18
const RIPPLE_LIFE = 1.6
const MARGIN = 40

/**
 * Weather particles in world space (inside the lit scene, so rain glints near lights and vanishes
 * into the dark elsewhere). Particles fall from a height onto a ground point in view; rain splashes
 * on landing (ripple rings on water). Also night fireflies with tiny lights.
 */
export class WeatherFx {
  readonly layer = new Container()
  private additive = new Container()
  private parts: Particle[] = []
  private splashes: Splash[] = []
  private flies: Firefly[] = []
  private drops: Drop[] = []
  private rippleTimer = 1
  private dripSources: DripSource[] = []
  private dripping: Drip[] = []
  private ceiling = false
  private ceilingTimer = 0
  /** A drop landed (sound): position and whether it hit water. */
  onDrip: (x: number, y: number, water: boolean) => void = () => {}
  /** Fish rings for the lighting pass (lighting.frag draws them). */
  ripples: Ripple[] = []
  /** Lights the fireflies give off this frame. */
  lights: (MapLight & { haze: number })[] = []

  constructor() {
    this.additive.blendMode = 'add'
    this.layer.addChild(this.additive)
  }

  update(
    dt: number,
    camX: number,
    camY: number,
    w: WeatherParams,
    wind: number,
    night: number,
    isWater: (x: number, y: number) => boolean,
    isOpen: (x: number, y: number) => boolean,
    /** Water at least a few px from the shore (fish live there). */
    isDeep: (x: number, y: number) => boolean,
  ) {
    const want: Record<Kind, number> = {
      rain: Math.round(MAX.rain * w.rain),
      snow: Math.round(MAX.snow * w.snow),
      ash: Math.round(MAX.ash * w.ash),
      veil: Math.round(MAX.veil * w.veil),
    }
    const have: Record<Kind, number> = { rain: 0, snow: 0, ash: 0, veil: 0 }
    for (const p of this.parts) have[p.kind]++
    for (const kind of Object.keys(want) as Kind[])
      for (let i = have[kind]; i < want[kind]; i++) this.spawn(kind, camX, camY, true)

    const rnd = (a: number, b: number) => a + Math.random() * (b - a)
    this.parts = this.parts.filter((p) => {
      p.z += p.vz * dt
      p.phase += dt
      // Wind pushes falling particles sideways in proportion to their fall.
      p.x +=
        wind * dt * (p.kind === 'rain' ? 1 : 0.6) +
        (p.kind === 'snow' ? Math.sin(p.phase * 2) * 8 * dt : 0)
      const offscreen =
        p.x < camX - MARGIN ||
        p.x > camX + VIEW.w + MARGIN ||
        p.y < camY - MARGIN ||
        p.y > camY + VIEW.h + MARGIN * 3
      const landed = p.kind === 'veil' ? p.z > 70 : p.z <= 0
      if (landed || offscreen) {
        if (landed && p.kind === 'rain') this.splash(p.x, p.y, isWater(p.x, p.y))
        // Recycle while the weather still wants this many; otherwise retire.
        if (have[p.kind]-- > want[p.kind]) {
          p.s.destroy()
          return false
        }
        this.respawn(p, camX, camY, false)
      }
      p.s.position.set(Math.round(p.x), Math.round(p.y - p.z))
      if (p.kind === 'veil') p.s.alpha = Math.sin((p.z / 70) * Math.PI) * 0.9
      if (p.kind === 'ash') p.s.alpha = 0.8
      return true
    })

    this.splashes = this.splashes.filter((s) => {
      s.life -= dt
      s.s.alpha = Math.max(0, s.life / 0.18) * 0.7
      if (s.life > 0) return true
      s.s.destroy()
      return false
    })

    // Fish: now and then a ring spreads where one rose (sometimes it jumps: a few droplets).
    this.ripples = this.ripples.filter((r) => (r.age += dt) < RIPPLE_LIFE)
    if ((this.rippleTimer -= dt) <= 0) {
      this.rippleTimer = rnd(0.6, 2.2)
      for (let t = 0; t < 12; t++) {
        const x = Math.round(rnd(camX, camX + VIEW.w))
        const y = Math.round(rnd(camY, camY + VIEW.h))
        if (!isDeep(x, y)) continue
        if (this.ripples.length < 8) this.ripples.push({ x, y, age: 0, strength: rnd(0.6, 1) })
        if (Math.random() < 0.3) this.jump(x, y)
        break
      }
    }
    this.drops = this.drops.filter((d) => {
      d.vz -= 260 * dt
      d.z += d.vz * dt
      d.x += d.vx * dt
      if (d.z <= 0) {
        d.s.destroy()
        return false
      }
      d.s.position.set(Math.round(d.x), Math.round(d.y - d.z))
      return true
    })

    this.updateDrips(dt, camX, camY, isWater, isOpen)

    // Fireflies drift over open ground at night, blinking with a tiny light each; more of them
    // hover low over ponds and lakes, where their light pools on the water.
    const calm = night * (1 - Math.min(1, w.rain + w.snow))
    const n = Math.round(FIREFLIES * calm)
    const nWater = Math.round(WATER_FIREFLIES * calm)
    const count = (water: boolean) => this.flies.filter((f) => !!f.home === water).length
    for (let i = count(false); i < n; i++) {
      const x = rnd(camX, camX + VIEW.w)
      const y = rnd(camY, camY + VIEW.h)
      if (!isOpen(x, y)) break
      this.fly(x, y)
    }
    for (let i = count(true), t = 0; i < nWater && t < 20; t++) {
      const x = rnd(camX - 30, camX + VIEW.w + 30)
      const y = rnd(camY - 30, camY + VIEW.h + 30)
      if (!isWater(x, y)) continue
      this.fly(x, y, true)
      i++
    }
    let open = n
    let water = nWater
    this.flies = this.flies.filter((f) => {
      const gone =
        (f.home ? water-- : open--) <= 0 ||
        f.x < camX - 60 ||
        f.x > camX + VIEW.w + 60 ||
        f.y < camY - 60 ||
        f.y > camY + VIEW.h + 60
      if (gone) {
        f.s.destroy()
        return false
      }
      f.phase += dt
      f.vx += rnd(-12, 12) * dt
      f.vy += rnd(-12, 12) * dt
      if (f.home) {
        // A soft tether keeps it over its pond.
        f.vx += (f.home.x - f.x) * 0.5 * dt
        f.vy += (f.home.y - f.y) * 0.5 * dt
        f.vx *= 1 - dt * 0.4
        f.vy *= 1 - dt * 0.4
      }
      f.x += f.vx * dt
      f.y += f.vy * dt + Math.sin(f.phase * 1.7) * 3 * dt
      const blink = Math.max(0, Math.sin(f.phase * 1.3)) ** 3
      const alt = f.home ? 5 : 8
      f.s.alpha = 0.2 + 0.8 * blink
      f.s.position.set(Math.round(f.x), Math.round(f.y - alt))
      Object.assign(f.light, { x: f.x, y: f.y - alt, intensity: (f.home ? 0.9 : 0.7) * blink })
      return true
    })
    this.lights = this.flies.map((f) => f.light)
  }

  /** Stalactite tips for this level; `ceiling`: also drip from the unseen roof over open floor. */
  setDrips(tips: { x: number; y: number }[], ceiling: boolean) {
    this.dripSources = tips.map((t) => ({
      x: Math.round(t.x),
      tipY: t.y,
      groundY: t.y + 8 + Math.floor(Math.random() * 5),
      timer: Math.random() * 5,
    }))
    this.ceiling = ceiling
  }

  private updateDrips(
    dt: number,
    camX: number,
    camY: number,
    isWater: (x: number, y: number) => boolean,
    isOpen: (x: number, y: number) => boolean,
  ) {
    const rnd = (a: number, b: number) => a + Math.random() * (b - a)
    const inView = (x: number, y: number) =>
      x > camX - 16 && x < camX + VIEW.w + 16 && y > camY - 16 && y < camY + VIEW.h + 40
    for (const src of this.dripSources) {
      if ((src.timer -= dt) > 0 || !inView(src.x, src.tipY)) continue
      src.timer = rnd(2.5, 7)
      this.drip(src.x, src.groundY, src.groundY - src.tipY, rnd(0.5, 1.1))
    }
    // Drops from the dark roof: they appear mid-air (the ceiling is out of sight) and fall.
    if (this.ceiling && (this.ceilingTimer -= dt) <= 0) {
      this.ceilingTimer = rnd(0.35, 0.9)
      const x = Math.round(rnd(camX, camX + VIEW.w))
      const y = Math.round(rnd(camY + 20, camY + VIEW.h))
      if (isOpen(x, y) || isWater(x, y)) this.drip(x, y, rnd(45, 80), 0)
    }
    this.dripping = this.dripping.filter((d) => {
      if (d.hang > 0) {
        // Swelling at the tip: a dim pixel that brightens before it falls.
        d.hang -= dt
        d.s.alpha = 0.35 + 0.5 * (1 - Math.min(1, d.hang))
      } else {
        d.vz -= 300 * dt
        d.z += d.vz * dt
        d.s.alpha = 0.9
        d.s.height = d.vz < -90 ? 3 : 2 // streaks once it's fast
      }
      if (d.z <= 0) {
        const water = isWater(d.x, d.y)
        if (water && this.ripples.length < 8)
          this.ripples.push({ x: d.x, y: d.y, age: 0.35, strength: 0.55 })
        else this.splash(d.x, d.y, water)
        // A couple of droplets bounce off the floor / surface.
        for (let i = 0; i < 2; i++) {
          const s = new Sprite(Texture.WHITE)
          s.setSize(1, 1)
          s.tint = 0xcfe6ff
          this.layer.addChild(s)
          this.drops.push({
            s,
            x: d.x,
            y: d.y,
            z: 1,
            vx: (i ? 1 : -1) * rnd(8, 16),
            vz: rnd(28, 45),
          })
        }
        this.onDrip(d.x, d.y, water)
        d.s.destroy()
        return false
      }
      d.s.position.set(d.x, Math.round(d.y - d.z))
      return true
    })
  }

  private drip(x: number, y: number, z: number, hang: number) {
    const s = new Sprite(Texture.WHITE)
    s.setSize(1, 2)
    s.anchor.set(0, 1)
    s.tint = 0xcfe6ff
    this.layer.addChild(s)
    this.dripping.push({ s, x, y, z, vz: 0, hang })
  }

  private fly(x: number, y: number, water = false) {
    const rnd = (a: number, b: number) => a + Math.random() * (b - a)
    const s = new Sprite(Texture.WHITE)
    s.setSize(1, 1)
    s.tint = water ? 0xb8ffb0 : 0xd8ff80
    this.additive.addChild(s)
    this.flies.push({
      x,
      y,
      vx: rnd(-6, 6),
      vy: rnd(-4, 4),
      phase: rnd(0, 10),
      s,
      light: { x, y, radius: 12, color: [0.75, 1, 0.4], intensity: 0, flicker: false, haze: 0.6 },
      home: water ? { x, y } : undefined,
    })
  }

  /** A fish breaks the surface: 3-5 droplets arc up and fall back. */
  private jump(x: number, y: number) {
    const n = 3 + Math.floor(Math.random() * 3)
    for (let i = 0; i < n; i++) {
      const s = new Sprite(Texture.WHITE)
      s.setSize(1, 1)
      s.tint = 0xd8ecff
      this.layer.addChild(s)
      const a = (i / n) * Math.PI * 2
      this.drops.push({ s, x, y, z: 1, vx: Math.cos(a) * 14, vz: 55 + Math.random() * 30 })
    }
  }

  private spawn(kind: Kind, camX: number, camY: number, anywhere: boolean) {
    const s = new Sprite(Texture.WHITE)
    const p: Particle = { s, kind, x: 0, y: 0, z: 0, vz: 0, phase: Math.random() * 6 }
    if (kind === 'rain') {
      s.setSize(1, 6)
      s.tint = 0xd0dcff
      s.alpha = 0.75
    } else if (kind === 'snow') {
      s.setSize(1, 1)
      s.tint = 0xffffff
      s.alpha = 0.9
    } else if (kind === 'ash') {
      s.setSize(1, 1)
      s.tint = Math.random() < 0.15 ? 0xff9a40 : 0x5a5058
    } else {
      s.setSize(1, 1)
      s.tint = 0xc890ff
    }
    ;(kind === 'veil' || (kind === 'ash' && s.tint === 0xff9a40)
      ? this.additive
      : this.layer
    ).addChild(s)
    this.respawn(p, camX, camY, anywhere)
    this.parts.push(p)
  }

  /** New ground target in (or just above) the view; `anywhere` scatters heights for a full sky. */
  private respawn(p: Particle, camX: number, camY: number, anywhere: boolean) {
    const top = { rain: 220, snow: 160, ash: 160, veil: 0 }[p.kind]
    p.x = camX - MARGIN + Math.random() * (VIEW.w + MARGIN * 2)
    p.y = camY + Math.random() * (VIEW.h + top)
    p.z = p.kind === 'veil' ? 0 : anywhere ? Math.random() * top : top * (0.8 + Math.random() * 0.2)
    p.vz = { rain: -430, snow: -32, ash: -40, veil: 22 }[p.kind] * (0.85 + Math.random() * 0.3)
  }

  private splash(x: number, y: number, water: boolean) {
    const s = new Sprite(Texture.WHITE)
    // Ripple on water reads as a short ring (3 px), on ground as a tiny upward fleck.
    s.setSize(water ? 3 : 1, water ? 1 : 2)
    s.anchor.set(0.5, 1)
    s.tint = water ? 0xb8cce8 : 0x8fa4c8
    s.position.set(Math.round(x), Math.round(y))
    this.layer.addChild(s)
    this.splashes.push({ s, life: water ? 0.25 : 0.12 })
  }

  clear() {
    for (const p of this.parts) p.s.destroy()
    for (const s of this.splashes) s.s.destroy()
    for (const f of this.flies) f.s.destroy()
    for (const d of this.drops) d.s.destroy()
    for (const d of this.dripping) d.s.destroy()
    this.dripping = []
    this.dripSources = []
    this.ceiling = false
    this.drops = []
    this.ripples = []
    this.parts = []
    this.splashes = []
    this.flies = []
    this.lights = []
  }
}
