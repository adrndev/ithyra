import { Application, Container, Sprite, TextureSource } from 'pixi.js'
import { getTexture } from './assets/textures'
import { TILE, VIEW_H, VIEW_W } from './constants'

TextureSource.defaultOptions.scaleMode = 'nearest'

/** Owns the Pixi app. The world renders at VIEW_W×VIEW_H and is integer-upscaled by CSS. */
export class Game {
  readonly app = new Application()

  async init(host: HTMLElement, onFps: (fps: number) => void) {
    await this.app.init({ width: VIEW_W, height: VIEW_H, background: '#0b0b12', antialias: false })
    const canvas = this.app.canvas
    canvas.style.imageRendering = 'pixelated'
    host.appendChild(canvas)

    const world = new Container()
    for (let y = 0; y < VIEW_H; y += TILE)
      for (let x = 0; x < VIEW_W; x += TILE)
        world.addChild(Object.assign(new Sprite(getTexture('tile.grass')), { x, y }))
    const player = new Sprite(getTexture('player.idle'))
    player.anchor.set(0.5, 1)
    player.position.set(VIEW_W / 2, VIEW_H / 2)
    world.addChild(player)
    this.app.stage.addChild(world)

    let acc = 0
    this.app.ticker.add((t) => {
      acc += t.deltaMS
      if (acc >= 500) {
        acc = 0
        onFps(Math.round(t.FPS))
      }
    })
  }

  /** Largest integer scale that fits, so every world pixel is an exact square of screen pixels. */
  fit(width: number, height: number) {
    const scale = Math.max(1, Math.floor(Math.min(width / VIEW_W, height / VIEW_H)))
    Object.assign(this.app.canvas.style, {
      width: `${VIEW_W * scale}px`,
      height: `${VIEW_H * scale}px`,
    })
  }

  destroy() {
    this.app.destroy(true, { children: true })
  }
}
