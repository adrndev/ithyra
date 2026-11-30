import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import type { MapLight } from '@ithyra/shared'

type RGB = [number, number, number]
type FxLight = MapLight & { haze: number }

// 3×5 pixel digits, row-major.
const GLYPHS: Record<string, string> = {
  '0': '111101101101111',
  '1': '010110010010111',
  '2': '111001111100111',
  '3': '111001111001111',
  '4': '101101111001001',
  '5': '111100111001111',
  '6': '111100111101111',
  '7': '111001010010010',
  '8': '111101111101111',
  '9': '111101111001111',
}

/** Pixel-font number with a 1px dark outline, crisp at world resolution. */
function numberTexture(text: string, color: string): Texture {
  const c = document.createElement('canvas')
  c.width = text.length * 4 + 1
  c.height = 7
  const g = c.getContext('2d')!
  const lit: [number, number][] = []
  ;[...text].forEach((ch, i) => {
    const bits = GLYPHS[ch] ?? ''
    for (let p = 0; p < bits.length; p++)
      if (bits[p] === '1') lit.push([1 + i * 4 + (p % 3), 1 + Math.floor(p / 3)])
  })
  g.fillStyle = '#1a0f0a'
  for (const [x, y] of lit) g.fillRect(x - 1, y - 1, 3, 3)
  g.fillStyle = color
  for (const [x, y] of lit) g.fillRect(x, y, 1, 1)
  return Texture.from(c)
}

const hex = ([r, g, b]: RGB) =>
  (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255)

interface Timed {
  life: number
  max: number
}
interface Particle extends Timed {
  s: Sprite
  vx: number
  vy: number
  grav: number
}
interface Floater extends Timed {
  s: Sprite
}
interface Shape extends Timed {
  g: Graphics
  draw: (g: Graphics, k: number) => void
}
interface Flash extends Timed {
  l: FxLight
  base: number
}

/**
 * Combat feedback, drawn unlit above the lit scene (so sparks read as emissive):
 * particles, damage numbers, swooshes/rings, transient lights, screen shake, hit-stop, aberration.
 */
export class Fx {
  readonly layer = new Container()
  private additive = new Container()
  private particles: Particle[] = []
  private floaters: Floater[] = []
  private shapes: Shape[] = []
  private flashes: Flash[] = []
  trauma = 0
  hitstop = 0
  aberration = 0

  constructor() {
    this.additive.blendMode = 'add'
    this.layer.addChild(this.additive)
  }

  number(
    x: number,
    y: number,
    amount: number,
    style: 'enemy' | 'crit' | 'player' | 'dot' | 'heal',
  ) {
    const color = {
      enemy: '#fff4e0',
      crit: '#ffd34a',
      player: '#ff5a4a',
      dot: '#ff9a3c',
      heal: '#7dff8a',
    }[style]
    const s = new Sprite(numberTexture(String(amount), color))
    s.anchor.set(0.5, 1)
    if (style === 'crit') s.scale.set(2)
    // Move up until clear of every live number's box, so simultaneous hits never merge into "1117".
    const nx = Math.round(x + (Math.random() - 0.5) * 6)
    let ny = Math.round(y - 10)
    const clash = (f: Floater) =>
      Math.abs(f.s.x - nx) < (f.s.width + s.width) / 2 + 2 &&
      Math.abs(f.s.y - ny) < (f.s.height + s.height) / 2 + 1
    for (let i = 0; i < 8 && this.floaters.some(clash); i++) ny -= 7
    s.position.set(nx, ny)
    this.layer.addChild(s)
    this.floaters.push({ s, life: 0.7, max: 0.7 })
  }

  sparks(x: number, y: number, color: RGB, n: number, speed: number, grav = 0, life = 0.35) {
    for (let i = 0; i < n; i++) {
      const s = new Sprite(Texture.WHITE)
      s.setSize(1, 1)
      s.tint = hex(color)
      s.position.set(x, y)
      this.additive.addChild(s)
      const a = Math.random() * Math.PI * 2
      const v = speed * (0.4 + Math.random() * 0.6)
      const l = life * (0.6 + Math.random() * 0.4)
      this.particles.push({ s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, grav, life: l, max: l })
    }
  }

  /** One-off particle with a given velocity (projectile trails). */
  mote(x: number, y: number, color: RGB, vx: number, vy: number, life: number) {
    const s = new Sprite(Texture.WHITE)
    s.setSize(1, 1)
    s.tint = hex(color)
    s.position.set(x, y)
    this.additive.addChild(s)
    this.particles.push({ s, vx, vy, grav: -20, life, max: life })
  }

  ring(x: number, y: number, r0: number, r1: number, color: RGB, dur: number) {
    this.shape(dur, (g, k) => {
      const r = r0 + (r1 - r0) * (1 - k * k) // ease-out: fast burst, slow fade
      g.circle(x, y, r).stroke({ color: hex(color), width: 1, alpha: k * k * 0.45 }) // subtle: hint the area, let sparks carry the impact
    })
  }

  /** Slash swoosh: a fading arc in the attack direction. */
  arc(x: number, y: number, dx: number, dy: number, range: number, deg: number, color: RGB) {
    const a = Math.atan2(dy, dx)
    const h = (deg / 2) * (Math.PI / 180)
    // Crescent: bright 2px leading edge with fainter bands inside, sweeping slightly wider as it fades.
    this.shape(0.2, (g, k) => {
      const sweep = h * (1.25 - k * 0.25)
      for (const [dr, w, al] of [
        [0, 2, 1],
        [3, 2, 0.55],
        [6, 1, 0.3],
      ] as const)
        g.arc(x, y, range - dr, a - sweep, a + sweep).stroke({
          color: hex(color),
          width: w,
          alpha: k * al,
        })
    })
  }

  flash(x: number, y: number, color: RGB, radius: number, intensity: number, dur: number) {
    this.flashes.push({
      l: { x, y, radius, color, intensity, flicker: false, haze: 0.5 },
      base: intensity,
      life: dur,
      max: dur,
    })
  }

  shake(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount)
  }

  /** Lights for the lighting pass this frame. */
  get lights(): FxLight[] {
    return this.flashes.map((f) => f.l)
  }

  /** Camera offset from trauma; squared so small hits barely move it and big ones really kick. */
  shakeOffset(): [number, number] {
    const m = this.trauma * this.trauma * 5
    return [Math.round((Math.random() * 2 - 1) * m), Math.round((Math.random() * 2 - 1) * m)]
  }

  update(dt: number) {
    this.trauma = Math.max(0, this.trauma - dt * 1.8)
    this.aberration = Math.max(0, this.aberration - dt * 3)
    this.hitstop = Math.max(0, this.hitstop - dt)
    const age = <T extends Timed>(list: T[], kill: (t: T) => void) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const t = list[i]!
        t.life -= dt
        if (t.life <= 0) {
          kill(t)
          list.splice(i, 1)
        }
      }
    }
    for (const p of this.particles) {
      p.vy += p.grav * dt
      p.s.x += p.vx * dt
      p.s.y += p.vy * dt
      p.s.alpha = p.life / p.max
    }
    age(this.particles, (p) => p.s.destroy())
    for (const f of this.floaters) {
      const k = f.life / f.max
      f.s.y -= dt * 24 * k // decelerating rise
      f.s.alpha = Math.min(1, k * 3)
    }
    age(this.floaters, (f) => f.s.destroy({ texture: true }))
    for (const s of this.shapes) s.draw(s.g.clear(), s.life / s.max)
    age(this.shapes, (s) => s.g.destroy())
    for (const f of this.flashes) f.l.intensity = f.base * (f.life / f.max)
    age(this.flashes, () => {})
  }

  /** Drops every effect (level change). */
  clear() {
    for (const p of this.particles) p.s.destroy()
    for (const f of this.floaters) f.s.destroy({ texture: true })
    for (const s of this.shapes) s.g.destroy()
    this.particles = []
    this.floaters = []
    this.shapes = []
    this.flashes = []
    this.trauma = this.hitstop = this.aberration = 0
  }

  private shape(dur: number, draw: Shape['draw']) {
    const g = new Graphics()
    this.additive.addChild(g)
    this.shapes.push({ g, draw, life: dur, max: dur })
  }
}
