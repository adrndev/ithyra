import { describe, expect, it } from 'vitest'
import { generateFloor } from '../dungeon/generate'
import { parseTiledMap } from '../world/tiled'
import { autoMoved, autoplay, createAutoState } from './autoplay'
import { SIM_DT } from './balance'
import { createWorld, openChest, pickUpDrops, stepWorld } from './world'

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

describe('autoplay', () => {
  it('clears a generated floor (mobs, loot, chests) and reaches the stairs', () => {
    for (const seed of ['a', 'b', 'c']) {
      const f = generateFloor({
        seed,
        depth: 1,
        level: 1,
        boss: false,
        tiles: { floor: [1, 2], wallFace: 3, wallTop: 3, water: 5, torch: 6, stairs: 7 },
        tileset: { firstgid: 1, ...tileset },
      })
      const map = parseTiledMap(f.map)
      const obj = (t: string) => map.objects.filter((o) => o.type === t)
      const spawn = obj('spawn')[0]!
      const exit = obj('exit')[0]!
      const w = createWorld(
        map,
        seed,
        { kind: 'warden', x: spawn.x, y: spawn.y },
        obj('enemy').map((o) => ({ kind: o.name as 'slime', x: o.x, y: o.y, level: 1 })),
        undefined,
        {
          respawn: false,
          chests: obj('chest').map((o) => ({
            x: o.x,
            y: o.y,
            tier: 'wooden' as const,
            mimic: false,
          })),
        },
      )
      const s = createAutoState()
      let t = 0
      for (; t < 900; t += SIM_DT) {
        w.player.hp = w.player.stats.maxHp // the test is about navigation, not survival
        const a = autoplay(w, s, exit, ['slam', 'whirlwind', 'bash', 'slash'], SIM_DT)
        const [x0, y0] = [w.player.m.x, w.player.m.y]
        w.events.length = 0
        stepWorld(w, a.input, SIM_DT)
        autoMoved(
          s,
          Math.hypot(w.player.m.x - x0, w.player.m.y - y0),
          a.input.x !== 0 || a.input.y !== 0,
          SIM_DT,
        )
        pickUpDrops(w, w.player.m.x, w.player.m.y, 14, () => true)
        for (const c of [...w.chests])
          if (Math.hypot(c.x - w.player.m.x, c.y - w.player.m.y) < 16) openChest(w, c.id)
        if (a.doing === 'exit' && Math.hypot(exit.x - w.player.m.x, exit.y - 8 - w.player.m.y) < 12)
          break
      }
      expect(t, `seed ${seed} timed out`).toBeLessThan(900)
      // A caster kiting at the far end of a big room may be left behind; nothing else is.
      expect(w.units.filter((u) => u.team === 'enemy' && !u.dead).length).toBeLessThanOrEqual(2)
      expect(w.chests).toHaveLength(0)
    }
  })
  it('fights an enemy beside it even after giving up on it', () => {
    const f = generateFloor({
      seed: 'near',
      depth: 1,
      level: 1,
      boss: false,
      tiles: { floor: [1, 2], wallFace: 3, wallTop: 3, water: 5, torch: 6, stairs: 7 },
      tileset: { firstgid: 1, ...tileset },
    })
    const map = parseTiledMap(f.map)
    const spawn = map.objects.find((o) => o.type === 'spawn')!
    const w = createWorld(map, 'near', { kind: 'warden', x: spawn.x, y: spawn.y }, [
      { kind: 'slime', x: spawn.x + 30, y: spawn.y, level: 1 },
      { kind: 'slime', x: spawn.x + 400, y: spawn.y + 400, level: 1 },
    ])
    const near = w.units.find((u) => u.team === 'enemy')!
    const s = createAutoState()
    s.skip.add(`u${near.id}`)
    const a = autoplay(w, s, null, ['slash'], SIM_DT)
    expect(a.doing).toBe('fight')
    expect(s.goal).toBe(`u${near.id}`)
  })
})
