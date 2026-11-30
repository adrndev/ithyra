import { Texture } from 'pixi.js'
import { manifest, type AssetKey } from './manifest'

const cache = new Map<AssetKey, Texture>()

/** Placeholder: flat block with a light top edge and dark outline, so shapes read under lighting later. */
function placeholder({ w, h, color }: { w: number; h: number; color: string }): Texture {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')!
  g.fillStyle = color
  g.fillRect(0, 0, w, h)
  g.fillStyle = 'rgba(255,255,255,0.25)'
  g.fillRect(0, 0, w, 1)
  g.strokeStyle = 'rgba(0,0,0,0.45)'
  g.strokeRect(0.5, 0.5, w - 1, h - 1)
  return Texture.from(canvas)
}

export function getTexture(key: AssetKey): Texture {
  let tex = cache.get(key)
  if (!tex) cache.set(key, (tex = placeholder(manifest[key])))
  return tex
}
