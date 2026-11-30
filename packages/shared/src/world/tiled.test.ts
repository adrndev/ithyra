import { describe, expect, it } from 'vitest'
import { parseTiledMap, type TiledMap } from './tiled'

const tileset = {
  name: 'ts',
  image: 'ts.png',
  imagewidth: 32,
  imageheight: 16,
  tilewidth: 16,
  tileheight: 16,
  columns: 2,
  tilecount: 2,
  tiles: [{ id: 1, properties: [{ name: 'collides', type: 'bool', value: true }] }],
}

const map = (over: Partial<TiledMap> = {}): TiledMap => ({
  orientation: 'orthogonal',
  infinite: false,
  width: 2,
  height: 2,
  tilewidth: 16,
  tileheight: 16,
  tilesets: [{ firstgid: 1, source: 'ts.tsj' }],
  layers: [
    { type: 'tilelayer', name: 'ground', data: [1, 2, 1, 0x80000001] }, // last gid is horizontally flipped
    {
      type: 'group',
      name: 'g',
      layers: [
        {
          type: 'tilelayer',
          name: 'roof',
          data: [0, 0, 1, 0],
          properties: [{ name: 'above', type: 'bool', value: true }],
        },
        {
          type: 'tilelayer',
          name: 'block',
          data: [0, 0, 1, 0],
          properties: [{ name: 'collision', type: 'bool', value: true }],
        },
      ],
    },
    {
      type: 'objectgroup',
      name: 'objects',
      objects: [{ id: 1, name: 'player', type: 'spawn', x: 8, y: 24, width: 0, height: 0 }],
    },
  ],
  ...over,
})

describe('parseTiledMap', () => {
  it('resolves external tilesets, layers, objects and collision', () => {
    const m = parseTiledMap(map(), { 'ts.tsj': tileset })
    expect(m.tilesets[0]).toMatchObject({ firstgid: 1, image: 'ts.png' })
    expect(m.tileLayers.map((l) => [l.name, l.above])).toEqual([
      ['ground', false],
      ['roof', true],
    ]) // collision layer not drawn
    expect(m.tileLayers[0]!.gids).toEqual([1, 2, 1, 1])
    expect([...m.solid]).toEqual([0, 1, 1, 0]) // tile property + collision layer
    expect(m.objects[0]).toMatchObject({ name: 'player', type: 'spawn', x: 8, y: 24 })
  })

  it('rejects unsupported maps with an actionable message', () => {
    expect(() => parseTiledMap(map({ infinite: true }), { 'ts.tsj': tileset })).toThrow(/Infinite/)
    expect(() => parseTiledMap(map())).toThrow(/ts.tsj/)
    const b64 = map({
      layers: [{ type: 'tilelayer', name: 'x', data: 'AAAA', encoding: 'base64' }],
    })
    expect(() => parseTiledMap(b64, { 'ts.tsj': tileset })).toThrow(/CSV/)
  })
})
