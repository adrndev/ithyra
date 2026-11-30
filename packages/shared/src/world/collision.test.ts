import { describe, expect, it } from 'vitest'
import { moveBox, type Grid } from './collision'

// 4x3 grid, wall column at x=2: tiles (2,0) (2,1) (2,2)
const grid: Grid = {
  width: 4,
  height: 3,
  tileSize: 16,
  solid: Uint8Array.from([0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]),
}

describe('moveBox', () => {
  it('stops flush against a wall and slides along it', () => {
    const b = { x: 16, y: 30, w: 10, h: 6 }
    moveBox(grid, b, 40, -5)
    expect(b.x).toBe(32 - 5) // right edge flush with wall at x=32
    expect(b.y).toBe(25) // vertical part of the move still applied
  })

  it('treats the map edge as solid, even for large moves', () => {
    const b = { x: 16, y: 30, w: 10, h: 6 }
    moveBox(grid, b, -100, 100)
    expect(b).toMatchObject({ x: 5, y: 48 })
  })
})
