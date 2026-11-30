import { describe, expect, it } from 'vitest'
import { lineClear, type Grid } from './collision'
import { buildFlowField, flowDir } from './flowfield'

// 5x3, wall column at x=2 except an opening at the bottom row
// . . # . .
// . . # . .
// . . . . .
const solid = Uint8Array.from([0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0])
const g: Grid = { width: 5, height: 3, tileSize: 16, solid }

describe('flow field', () => {
  it('routes around walls without cutting corners', () => {
    const f = buildFlowField(g, 4, 0)
    expect(f.dist[0]).toBe(6) // (0,0) → down, around the wall end, up
    const [dx, dy] = flowDir(f, g, 1.5 * 16, 1.5 * 16)!
    expect(dy).toBeGreaterThan(0) // from (1,1) the next step is down/diagonally down, not through the wall
    expect(dx).toBeGreaterThanOrEqual(0)
    expect(flowDir(f, g, 4.5 * 16, 0.5 * 16)).toBeNull() // already at target
  })
})

describe('lineClear', () => {
  it('blocks lines through flagged tiles only', () => {
    expect(lineClear(g, solid, 8, 8, 72, 8)).toBe(false)
    expect(lineClear(g, solid, 8, 40, 72, 40)).toBe(true)
    expect(lineClear(g, solid, 8, 8, 8, 40)).toBe(true)
  })
})
