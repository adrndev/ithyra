import { Application, Container, Graphics, Rectangle, Sprite, TextureSource } from 'pixi.js'
import {
  clockLabel,
  createMover,
  DAY_SECONDS,
  isSolid,
  SIM_DT,
  stepMover,
  type MapLight,
  type Mover,
} from '@ithyra/shared'
import { anims, type CharKey } from './assets/manifest'
import { getFrames } from './assets/textures'
import { BORDER, VIEW_H, VIEW_W } from './constants'
import { Input } from './input'
import { loadMap, type LoadedMap } from './map/loadMap'
import { Lighting } from './render/Lighting'
import { QUALITY, type Quality } from './render/quality'

TextureSource.defaultOptions.scaleMode = 'nearest'

interface Actor {
  char: CharKey
  mover: Mover
  prevX: number
  prevY: number
  sprite: Sprite
  anim: string
  animTime: number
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
  player: { x: number; y: number; tx: number; ty: number; state: string; facing: string }
}

export class Game {
  readonly app = new Application()
  private readonly viewport = document.createElement('div')
  private input = new Input()
  private world = new Container({ sortableChildren: true })
  private entityLayer = new Container({ sortableChildren: true })
  private scene = new Container()
  private debugGfx = new Graphics()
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
  private actors: Actor[] = []
  private player!: Actor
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
    Object.assign(this.viewport.style, { position: 'relative', overflow: 'hidden' })
    Object.assign(this.app.canvas.style, { position: 'absolute', imageRendering: 'pixelated' })
    this.viewport.appendChild(this.app.canvas)
    host.appendChild(this.viewport)

    this.level = await loadMap(mapUrl)
    this.entityLayer.zIndex = 1
    this.level.above.zIndex = 2
    this.world.addChild(this.level.below, this.entityLayer, this.level.above)
    this.scene.addChild(this.world)
    this.scene.filterArea = new Rectangle(0, 0, W, H)
    this.lighting = new Lighting(this.level.map)
    this.scene.filters = this.lighting.filters
    this.app.stage.addChild(this.scene, this.debugGfx) // debug overlay stays unlit

    const spawn = this.level.map.objects.find((o) => o.type === 'spawn' && o.name === 'player')
    if (!spawn) throw new Error(`${mapUrl}: missing point object type "spawn" named "player"`)
    this.player = this.addActor('player', spawn.x, spawn.y)
    for (const o of this.level.map.objects) if (o.type === 'npc') this.addActor('npc', o.x, o.y)

    let hudTimer = 0
    this.app.ticker.add((t) => {
      const dt = Math.min(t.deltaMS / 1000, 0.25) // avoid a catch-up spiral after tab switches
      this.frame(dt)
      if ((hudTimer += dt) >= 0.25) {
        hudTimer = 0
        onHud(this.snapshot(Math.round(t.FPS)))
      }
    })
  }

  private addActor(char: CharKey, x: number, y: number): Actor {
    const sprite = new Sprite()
    sprite.anchor.set(0.5, 1)
    this.entityLayer.addChild(sprite)
    const actor: Actor = {
      char,
      mover: createMover(x, y),
      prevX: x,
      prevY: y,
      sprite,
      anim: '',
      animTime: 0,
    }
    this.actors.push(actor)
    return actor
  }

  private frame(dt: number) {
    if (this.input.consume('debug')) this.debug = !this.debug
    if (this.input.consume('pause')) this.paused = !this.paused
    if (this.input.consume('quality')) {
      const names = Object.keys(QUALITY) as Quality[]
      this.lighting.quality = names[(names.indexOf(this.lighting.quality) + 1) % names.length]!
      this.scene.filters = this.lighting.filters
    }
    if (!this.paused) {
      this.time += dt
      this.timeOfDay =
        (this.timeOfDay + (dt * (this.input.isDown('timeFast') ? 120 : 1)) / DAY_SECONDS) % 1
    }
    if (this.paused) this.input.clearPressed()
    else {
      this.acc += dt
      while (this.acc >= SIM_DT) {
        this.step()
        this.acc -= SIM_DT
      }
    }
    this.render(this.paused ? 1 : this.acc / SIM_DT, this.paused ? 0 : dt)
  }

  /** Fixed 60 Hz simulation step. */
  private step() {
    for (const a of this.actors) {
      a.prevX = a.mover.x
      a.prevY = a.mover.y
    }
    const i = this.input
    stepMover(
      this.player.mover,
      { x: i.axis('left', 'right'), y: i.axis('up', 'down'), dodge: i.consume('dodge') },
      SIM_DT,
      this.level.map,
    )
  }

  private render(alpha: number, dt: number) {
    for (const a of this.actors) {
      const { mover: m } = a
      const x = a.prevX + (m.x - a.prevX) * alpha
      const y = a.prevY + (m.y - a.prevY) * alpha
      a.sprite.position.set(Math.round(x), Math.round(y))
      a.sprite.zIndex = y
      const anim = `${m.state}.${m.facing}`
      if (anim !== a.anim) [a.anim, a.animTime] = [anim, 0]
      a.animTime += dt
      const frames = getFrames(a.char, m.state, m.facing)
      a.sprite.texture = frames[Math.floor(a.animTime * anims[m.state].fps) % frames.length]!
    }
    this.updateCamera(dt)
    const p = this.player.sprite.position
    Object.assign(this.lanternLight, { x: p.x, y: p.y - 10 })
    const ix = Math.floor(this.camX)
    const iy = Math.floor(this.camY)
    this.lighting.update(ix - BORDER, iy - BORDER, this.time, this.timeOfDay, [
      ...this.level.map.lights,
      this.lanternLight,
    ])
    if (this.debug) this.drawDebug()
    this.debugGfx.visible = this.debug
  }

  private updateCamera(dt: number) {
    const { map } = this.level
    const p = this.player.sprite.position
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
    const ix = Math.floor(this.camX)
    const iy = Math.floor(this.camY)
    this.world.position.set(BORDER - ix, BORDER - iy)
    this.debugGfx.position.copyFrom(this.world.position)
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
    for (const { mover: m } of this.actors) g.rect(m.x - m.w / 2, m.y - m.h, m.w, m.h)
    g.stroke({ color: 0x40ff80, width: 1 })
  }

  private snapshot(fps: number): HudSnapshot {
    const m = this.player.mover
    const T = this.level.map.tileSize
    return {
      fps,
      paused: this.paused,
      debug: this.debug,
      entities: this.actors.length,
      chunks: `${this.level.chunks.filter((c) => c.container.visible).length}/${this.level.chunks.length}`,
      lights: this.lighting.visibleLights,
      clock: clockLabel(this.timeOfDay),
      quality: this.lighting.quality,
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
    this.input.destroy()
    this.app.destroy(true, { children: true })
    this.viewport.remove()
  }
}
