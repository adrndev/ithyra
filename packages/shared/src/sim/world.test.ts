import { describe, expect, it } from 'vitest'
import { SIM_DT } from './balance'
import { createWorld, stepWorld, type PlayerInput, type SimWorld, type WorldMap } from './world'

const T = 16
/** Open W×H map; `walls` are tile coords that block movement, sight and projectiles. */
function map(W: number, H: number, walls: [number, number][] = []): WorldMap {
  const solid = new Uint8Array(W * H)
  for (const [x, y] of walls) solid[y * W + x] = 1
  return { width: W, height: H, tileSize: T, solid, occluder: solid }
}
const at = (tx: number, ty: number) => ({ x: (tx + 0.5) * T, y: (ty + 1) * T - 1 })
const idle = (w: SimWorld, extra: Partial<PlayerInput> = {}): PlayerInput => ({
  x: 0,
  y: 0,
  dodge: false,
  aimX: w.player.m.x,
  aimY: w.player.m.y,
  skill: null,
  ...extra,
})
const run = (w: SimWorld, seconds: number, input: (w: SimWorld) => PlayerInput = idle) => {
  const events = []
  for (let i = 0; i < seconds / SIM_DT; i++) {
    w.events.length = 0
    stepWorld(w, input(w), SIM_DT)
    events.push(...w.events)
  }
  return events
}

describe('stepWorld', () => {
  it('player kills a slime with slashes, gets its xp, and it respawns only once the player is away', () => {
    const w = createWorld(map(40, 10), 1, { kind: 'warden', ...at(5, 5) }, [
      { kind: 'slime', ...at(6, 5) },
    ])
    const slime = w.units[1]!
    const events = run(w, 4, (w) =>
      idle(w, { skill: 'slash', aimX: slime.m.x, aimY: slime.m.y - 6 }),
    )
    expect(events.some((e) => e.type === 'hit' && e.target === slime.id)).toBe(true)
    expect(events).toContainEqual(expect.objectContaining({ type: 'death', kind: 'slime', xp: 5 }))
    expect(w.units).toHaveLength(1)
    run(w, 30) // player still close: no respawn
    expect(w.units).toHaveLength(1)
    w.player.m.x = at(35, 5).x
    run(w, 1)
    expect(w.units.map((u) => u.kind)).toEqual(['warden', 'slime'])
  })

  it('melee enemies path around walls to reach and hurt the player', () => {
    // wall column at x=8 from y=0..7, gap at y=8..9
    const walls = Array.from({ length: 8 }, (_, y) => [8, y] as [number, number])
    const w = createWorld(map(20, 10, walls), 2, { kind: 'warden', ...at(10, 2) }, [
      { kind: 'slime', ...at(6, 2) },
    ])
    w.units[1]!.aggro = true // it saw the player before the wall was between them
    const events = run(w, 10)
    expect(events.some((e) => e.type === 'hit' && e.target === w.player.id)).toBe(true)
  })

  it('ranged enemies only shoot with line of sight; bolts burn', () => {
    const w = createWorld(
      map(30, 10, [
        [10, 4],
        [10, 5],
        [10, 6],
      ]),
      3,
      { kind: 'warden', ...at(14, 5) },
      [{ kind: 'pyromancer', ...at(6, 5) }],
    )
    w.units[1]!.aggro = true
    w.units[1]!.m.speed = 0 // pinned: can't walk around the wall
    expect(run(w, 3).some((e) => e.type === 'fire')).toBe(false)
    w.player.m.y = at(14, 1).y // step out from behind the wall
    const events = run(w, 4)
    expect(events.some((e) => e.type === 'fire' && e.skill === 'firebolt')).toBe(true)
    expect(events.some((e) => e.type === 'hit' && e.dot)).toBe(true)
  })

  it('rolling grants i-frames', () => {
    const w = createWorld(map(30, 10), 4, { kind: 'warden', ...at(10, 5) }, [
      { kind: 'slime', ...at(11, 5) },
    ])
    w.units[1]!.aggro = true
    w.player.m.state = 'roll'
    w.player.m.rollTime = 99 // keep rolling (in place: roll direction blocked by nothing, but we pin it)
    const events = run(w, 3, (w) => {
      w.player.m.x = at(10, 5).x
      return idle(w)
    })
    expect(events.some((e) => e.type === 'hit' && e.target === w.player.id)).toBe(false)
  })

  it('enemies pulled past their leash go home and heal', () => {
    const w = createWorld(map(60, 6), 5, { kind: 'warden', ...at(55, 3) }, [
      { kind: 'boar', ...at(8, 3) },
    ])
    const boar = w.units[1]!
    boar.hp = 10
    boar.aggro = true
    boar.m.x = at(30, 3).x // dragged far from home (leash 260px ≈ 16 tiles)
    run(w, 12)
    expect(boar.returning).toBe(false)
    expect(boar.hp).toBe(boar.def.stats.maxHp)
    expect(Math.abs(boar.m.x - boar.homeX)).toBeLessThan(8)
  })
})
