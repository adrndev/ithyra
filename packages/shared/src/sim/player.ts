import { moveBox, type Box, type Grid } from '../world/collision'
import { PLAYER } from './balance'

export type Dir = 'down' | 'up' | 'left' | 'right'
export type MoveState = 'idle' | 'walk' | 'roll'

/** Movement intent from input (or AI later). x/y in -1..1; dodge is edge-triggered. */
export interface Intent {
  x: number
  y: number
  dodge: boolean
}

export interface Mover extends Box {
  facing: Dir
  state: MoveState
  rollX: number
  rollY: number
  rollTime: number
  rollCooldown: number
}

export function createMover(x: number, y: number): Mover {
  const { w, h } = PLAYER.hitbox
  return {
    x,
    y,
    w,
    h,
    facing: 'down',
    state: 'idle',
    rollX: 0,
    rollY: 1,
    rollTime: 0,
    rollCooldown: 0,
  }
}

const DIR_VEC: Record<Dir, [number, number]> = {
  down: [0, 1],
  up: [0, -1],
  left: [-1, 0],
  right: [1, 0],
}

/** 4-way facing from 8-way input; keeps the current facing while it is still one of the held directions. */
function faceFrom(x: number, y: number, current: Dir): Dir {
  const [cx, cy] = DIR_VEC[current]
  if ((cx !== 0 && Math.sign(x) === cx) || (cy !== 0 && Math.sign(y) === cy)) return current
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left'
  return y > 0 ? 'down' : 'up'
}

export function stepMover(m: Mover, intent: Intent, dt: number, grid: Grid) {
  m.rollCooldown = Math.max(0, m.rollCooldown - dt)
  const len = Math.hypot(intent.x, intent.y)
  const ix = len > 1 ? intent.x / len : intent.x
  const iy = len > 1 ? intent.y / len : intent.y

  if (m.state === 'roll') {
    m.rollTime -= dt
    if (m.rollTime <= 0) m.state = 'idle'
  } else if (intent.dodge && m.rollCooldown === 0) {
    const [fx, fy] = DIR_VEC[m.facing]
    const dirLen = Math.hypot(ix, iy)
    ;[m.rollX, m.rollY] = dirLen > 0 ? [ix / dirLen, iy / dirLen] : [fx, fy]
    m.state = 'roll'
    m.rollTime = PLAYER.rollDuration
    m.rollCooldown = PLAYER.rollDuration + PLAYER.rollCooldown
  }

  if (m.state === 'roll') {
    moveBox(grid, m, m.rollX * PLAYER.rollSpeed * dt, m.rollY * PLAYER.rollSpeed * dt)
    return
  }
  if (ix === 0 && iy === 0) {
    m.state = 'idle'
    return
  }
  m.state = 'walk'
  m.facing = faceFrom(ix, iy, m.facing)
  moveBox(grid, m, ix * PLAYER.speed * dt, iy * PLAYER.speed * dt)
}
