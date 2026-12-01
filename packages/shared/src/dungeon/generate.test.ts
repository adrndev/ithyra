import { describe, expect, it } from 'vitest'
import { parseTiledMap } from '../world/tiled'
import { floodDistances, generateFloor, type DungeonOptions } from './generate'

const tileset = {
  name: 't',
  image: 't.png',
  imagewidth: 16,
  imageheight: 16,
  tilewidth: 16,
  tileheight: 16,
  columns: 1,
  tilecount: 9,
  tiles: [
    { id: 5, properties: [{ name: 'light', type: 'color', value: '#ffa050' }] },
    { id: 2, properties: [{ name: 'collides', type: 'bool', value: true }] },
    {
      id: 4,
      properties: [
        { name: 'water', type: 'bool', value: true },
        { name: 'collides', type: 'bool', value: true },
      ],
    },
  ],
}
const opts = (seed: string | number, o: Partial<DungeonOptions> = {}): DungeonOptions => ({
  seed,
  depth: 1,
  level: 2,
  boss: false,
  tiles: { floor: [1, 2], wallFace: 3, wallTop: 3, water: 5, torch: 6, stairs: 7 },
  tileset: { firstgid: 1, ...tileset },
  ...o,
})

describe('generateFloor', () => {
  it('is deterministic per seed and differs across seeds', () => {
    const a = JSON.stringify(generateFloor(opts('x')).map)
    expect(JSON.stringify(generateFloor(opts('x')).map)).toBe(a)
    expect(JSON.stringify(generateFloor(opts('y')).map)).not.toBe(a)
  })

  it('always connects start, exit, chests and enemies over 300 seeds, fast', () => {
    const t0 = performance.now()
    for (let s = 0; s < 300; s++) {
      const boss = s % 5 === 0
      const f = generateFloor(opts(s, { boss, depth: 1 + (s % 4) }))
      const m = parseTiledMap(f.map)
      // Walkable = not solid (water is solid); flood from the player spawn tile.
      const walk = Uint8Array.from(m.solid, (v) => (v ? 0 : 1))
      const spawn = m.objects.find((o) => o.type === 'spawn')!
      const tile = (o: { x: number; y: number }) =>
        [Math.floor(o.x / 16), Math.floor((o.y - 1) / 16)] as const
      const dist = floodDistances(walk, m.width, m.height, ...tile(spawn))
      const reach = (o: { x: number; y: number }) => dist[tile(o)[1] * m.width + tile(o)[0]]! >= 0
      for (const o of m.objects)
        expect(reach(o), `seed ${s}: ${o.type} ${o.name} unreachable`).toBe(true)
      expect(m.objects.filter((o) => o.type === 'exit')).toHaveLength(1)
      expect(m.objects.some((o) => o.type === 'enemy' && o.name === 'boss')).toBe(boss)
      expect(m.lights.length).toBeGreaterThan(0) // wall torches
    }
    expect((performance.now() - t0) / 300).toBeLessThan(50)
  })

  it('biomes set the enemy pool, the boss and how wet the floor is', () => {
    const water = (biome: 'crypt' | 'temple') => {
      let n = 0
      for (let i = 0; i < 20; i++) {
        const f = generateFloor(opts(`w${i}`, { biome }))
        n += (f.map.layers[0] as { data: number[] }).data.filter((g) => g === 5).length
      }
      return n
    }
    expect(water('temple')).toBeGreaterThan(water('crypt') * 2)
    const cave = generateFloor(opts('c', { biome: 'cave', boss: true }))
    const names = (cave.map.layers[4] as { objects: { type: string; name: string }[] }).objects
      .filter((o) => o.type === 'enemy')
      .map((o) => o.name)
    expect(names).toContain('weaver')
    expect(names.every((n) => ['spider', 'spinner', 'golem', 'weaver'].includes(n))).toBe(true)
  })

  it('grotto floors are one connected cave with lakes, stalagmites and drips', () => {
    const tiles = { ...opts(0).tiles, stalagmite: 8, stalactites: [9, 9] }
    const t0 = performance.now()
    for (let s = 0; s < 40; s++) {
      const boss = s % 4 === 0
      const f = generateFloor(opts(`g${s}`, { biome: 'grotto', boss, tiles }))
      const m = parseTiledMap(f.map)
      const walk = Uint8Array.from(m.solid, (v) => (v ? 0 : 1))
      const tile = (o: { x: number; y: number }) =>
        [Math.floor(o.x / 16), Math.floor((o.y - 1) / 16)] as const
      const dist = floodDistances(
        walk,
        m.width,
        m.height,
        ...tile(m.objects.find((o) => o.type === 'spawn')!),
      )
      for (const o of m.objects.filter((o) => o.type !== 'drip'))
        expect(dist[tile(o)[1] * m.width + tile(o)[0]]! >= 0, `seed g${s}: ${o.type}`).toBe(true)
      // Every walkable tile belongs to the one cave.
      expect(
        walk.every((v, i) => !v || dist[i]! >= 0),
        `seed g${s}: split cave`,
      ).toBe(true)
      expect(f.rooms.length).toBeGreaterThanOrEqual(4)
      expect(m.objects.some((o) => o.type === 'drip')).toBe(true)
      expect(m.objects.some((o) => o.type === 'enemy' && o.name === 'stalagmaw')).toBe(boss)
      expect(m.tileLayers.some((l) => l.above && l.gids.includes(9))).toBe(true)
      expect(m.tileLayers.some((l) => l.gids.includes(8))).toBe(true)
    }
    expect((performance.now() - t0) / 40).toBeLessThan(150)
  })
})
