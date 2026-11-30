import { describe, expect, it } from 'vitest'
import { bakeTerrain, waterField } from './terrain'

// 4×4 map, T = 8: water (gid 2) fills the top-left 2×2, grass (gid 1) elsewhere.
const T = 8
const gids = [2, 2, 1, 1, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
const bake = () =>
  bakeTerrain({
    width: 4,
    height: 4,
    tileSize: T,
    gids,
    terrain: (g) => ({ group: g, rough: 0, edge: 1 }),
    tile: () => ({ data: new Uint8Array(4 * T * T), w: T, x: 0, y: 0 }),
  })

describe('bakeTerrain', () => {
  it('keeps straight edges on the tile seam and rounds the convex corner', () => {
    const { shown, width } = bake()
    const at = (x: number, y: number) => shown[y * width + x]
    expect(at(T * 2 - 1, 4)).toBe(2) // water just left of the vertical seam
    expect(at(T * 2, 4)).toBe(1)
    expect(at(T * 2 - 1, T * 2 - 1)).toBe(1) // the square's corner pixel is cut off
    expect(at(T, T)).toBe(2)
  })
})

describe('waterField', () => {
  it('measures shore distance and the run to the north shore', () => {
    const W = 5
    const mask = new Uint8Array(W * W)
    for (let y = 1; y < 4; y++) for (let x = 1; x < 4; x++) mask[y * W + x] = 1
    const f = waterField(mask, W, W)
    const px = (x: number, y: number) => [f[(y * W + x) * 4], f[(y * W + x) * 4 + 1]]
    expect(px(0, 0)).toEqual([0, 255])
    expect(px(2, 2)).toEqual([2, 2])
    expect(px(2, 1)).toEqual([1, 1])
  })
})
