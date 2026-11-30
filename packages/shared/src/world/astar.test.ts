import { describe, expect, it } from 'vitest'
import { findPath } from './astar'

const grid = (rows: string[]) => ({
  width: rows[0]!.length,
  height: rows.length,
  tileSize: 16,
  solid: Uint8Array.from(rows.join('').split(''), (c) => (c === '#' ? 1 : 0)),
})

describe('findPath', () => {
  it('walks around a wall without cutting corners', () => {
    const g = grid([
      '.....', //
      '.###.',
      '.#...',
      '.#.#.',
      '.....',
    ])
    const p = findPath(g, 0, 2, 2, 2)!
    expect(p.at(-1)).toEqual([2, 2])
    // Every step is to a free tile and moves at most one tile in each axis.
    let [x, y] = [0, 2]
    for (const [nx, ny] of p) {
      expect(g.solid[ny * 5 + nx]).toBe(0)
      expect(Math.max(Math.abs(nx - x), Math.abs(ny - y))).toBe(1)
      if (nx !== x && ny !== y) {
        expect(g.solid[y * 5 + nx]).toBe(0) // no corner cutting
        expect(g.solid[ny * 5 + x]).toBe(0)
      }
      ;[x, y] = [nx, ny]
    }
  })

  it('takes diagonals in the open, and fails on walled-off or blocked targets', () => {
    const open = grid(['....', '....', '....', '....'])
    expect(findPath(open, 0, 0, 3, 3)).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
    ])
    expect(findPath(open, 1, 1, 1, 1)).toEqual([])
    const boxed = grid(['..#..', '..#..', '..#..'])
    expect(findPath(boxed, 0, 0, 4, 0)).toBeNull()
    expect(findPath(boxed, 0, 0, 2, 0)).toBeNull()
  })
})
