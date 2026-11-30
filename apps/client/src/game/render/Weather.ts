import { Container, Sprite, Texture } from 'pixi.js'
import type { MapLight, WeatherParams } from '@ithyra/shared'
import { VIEW_H, VIEW_W } from '../constants'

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
}

/** Target particle counts at full intensity. */
const MAX: Record<Kind, number> = { rain: 320, snow: 220, ash: 160, veil: 70 }
const FIREFLIES = 14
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
        p.x > camX + VIEW_W + MARGIN ||
        p.y < camY - MARGIN ||
        p.y > camY + VIEW_H + MARGIN * 3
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

    // Fireflies drift over open ground at night, blinking with a tiny light each.
    const n = Math.round(FIREFLIES * night * (1 - Math.min(1, w.rain + w.snow)))
    while (this.flies.length < n) {
      const x = rnd(camX, camX + VIEW_W)
      const y = rnd(camY, camY + VIEW_H)
      if (!isOpen(x, y)) break
      const s = new Sprite(Texture.WHITE)
      s.setSize(1, 1)
      s.tint = 0xd8ff80
      this.additive.addChild(s)
      this.flies.push({
        x,
        y,
        vx: rnd(-6, 6),
        vy: rnd(-4, 4),
        phase: rnd(0, 10),
        s,
        light: { x, y, radius: 12, color: [0.75, 1, 0.4], intensity: 0, flicker: false, haze: 0.6 },
      })
    }
    this.flies = this.flies.filter((f, i) => {
      const gone =
        i >= n ||
        f.x < camX - 60 ||
        f.x > camX + VIEW_W + 60 ||
        f.y < camY - 60 ||
        f.y > camY + VIEW_H + 60
      if (gone) {
        f.s.destroy()
        return false
      }
      f.phase += dt
      f.vx += rnd(-12, 12) * dt
      f.vy += rnd(-12, 12) * dt
      f.x += f.vx * dt
      f.y += f.vy * dt + Math.sin(f.phase * 1.7) * 3 * dt
      const blink = Math.max(0, Math.sin(f.phase * 1.3)) ** 3
      f.s.alpha = 0.2 + 0.8 * blink
      f.s.position.set(Math.round(f.x), Math.round(f.y - 8))
      Object.assign(f.light, { x: f.x, y: f.y - 8, intensity: 0.7 * blink })
      return true
    })
    this.lights = this.flies.map((f) => f.light)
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
    p.x = camX - MARGIN + Math.random() * (VIEW_W + MARGIN * 2)
    p.y = camY + Math.random() * (VIEW_H + top)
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
    this.parts = []
    this.splashes = []
    this.flies = []
    this.lights = []
  }
}
