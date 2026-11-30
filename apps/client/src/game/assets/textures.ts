import { Texture } from 'pixi.js'
import { anims, characters, FRAME, type AnimState, type CharKey, type Dir } from './manifest'
import { DIR_VEC } from '@ithyra/shared'

const cache = new Map<string, Texture[]>()

/** Placeholder frame: shaded body with "eyes" on the facing side and a walk bob, so motion reads clearly. */
function drawFrame(
  color: string,
  body: readonly [number, number],
  state: AnimState,
  dir: Dir,
  i: number,
): Texture {
  const c = document.createElement('canvas')
  c.width = c.height = FRAME
  const g = c.getContext('2d')!
  const rolling = state === 'roll'
  const bw = rolling ? body[0] + 2 : body[0]
  const bh = rolling ? Math.round(body[1] * 0.6) : body[1]
  const bob = state === 'walk' ? i % 2 : state === 'idle' ? i : 0
  // attack: frame 0 pulls back (windup), frame 1 lunges toward the facing direction
  const [fx, fy] = DIR_VEC[dir]
  const lunge = state === 'attack' ? (i === 0 ? -2 : 3) : 0
  const x = Math.round((FRAME - bw) / 2 + fx * lunge)
  const y = Math.round(FRAME - bh - bob + Math.min(0, fy * lunge))
  g.fillStyle = 'rgba(0,0,0,0.35)'
  g.fillRect(x, FRAME - 2, bw, 2) // contact shadow
  g.fillStyle = color
  g.fillRect(x, y, bw, bh)
  g.fillStyle = 'rgba(255,255,255,0.3)'
  g.fillRect(x, y, bw, 2)
  g.strokeStyle = 'rgba(0,0,0,0.6)'
  g.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1)
  g.fillStyle = '#111'
  const ey = y + 5
  if (dir === 'down') {
    g.fillRect(x + 3, ey, 2, 2)
    g.fillRect(x + bw - 5, ey, 2, 2)
  }
  if (dir === 'left') g.fillRect(x + 2, ey, 2, 2)
  if (dir === 'right') g.fillRect(x + bw - 4, ey, 2, 2)
  if (dir === 'up') g.fillRect(x + 2, y + 2, bw - 4, 3)
  return Texture.from(c)
}

export function getFrames(char: CharKey, state: AnimState, dir: Dir): Texture[] {
  const key = `${char}.${state}.${dir}`
  let frames = cache.get(key)
  if (!frames) {
    frames = Array.from({ length: anims[state].frames }, (_, i) =>
      drawFrame(characters[char].color, characters[char].body, state, dir, i),
    )
    cache.set(key, frames)
  }
  return frames
}
