import { describe, expect, it } from 'vitest'
import { SIM_DT } from './balance'
import { createWorld, stepWorld, type PlayerInput, type SimWorld, type WorldMap } from './world'
import { runMods } from '../endgame/endgame'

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
    expect(events).toContainEqual(expect.objectContaining({ type: 'death', kind: 'slime', xp: 8 }))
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

describe('loot and gear effects', () => {
  it('dead enemies drop loot that can be picked up; life steal heals; cooldown reduction applies', async () => {
    const { UNITS } = await import('../data/units')
    const { pickUpDrops } = await import('./world')
    const w = createWorld(map(30, 10), 9, { kind: 'warden', ...at(5, 5) }, [
      { kind: 'slime', ...at(6, 5), level: 3 },
    ])
    const slime = w.units[1]!
    expect(slime.stats.maxHp).toBeGreaterThan(UNITS.slime.stats.maxHp) // level scaling
    slime.def = { ...slime.def, loot: { item: 1, gold: [5, 5], potion: 1 } }
    Object.assign(w.player.stats, { lifeSteal: 0.5, cdr: 0.4 })
    w.player.hp = 50
    const events = run(w, 4, (w) =>
      idle(w, { skill: 'slash', aimX: slime.m.x, aimY: slime.m.y - 6 }),
    )
    expect(w.player.hp).toBeGreaterThan(50)
    const kinds = events
      .filter((e) => e.type === 'drop')
      .map((e) => e.type === 'drop' && e.drop.loot.kind)
    expect(kinds).toContain('item')
    expect(kinds).toContain('potion')
    const item = w.drops.find((d) => d.loot.kind === 'item')!
    expect(item.loot.kind === 'item' && item.loot.item.ilvl).toBe(3)
    expect(pickUpDrops(w, slime.m.x, slime.m.y, 30, () => true).length).toBe(kinds.length)
    expect(w.drops).toEqual([])
    w.player.cooldowns = {}
    w.player.action = null // the held slash may still be recovering
    run(w, SIM_DT, (w) => idle(w, { skill: 'slash' }))
    expect(w.player.cooldowns.slash).toBeCloseTo(0.38 * 0.6) // 40% cdr
  })
})

describe('dungeon features', () => {
  it('chests drop tiered loot or wake a mimic; elites are tougher; dungeon enemies stay dead', async () => {
    const { openChest } = await import('./world')
    const { RARITIES } = await import('../data/items')
    const w = createWorld(
      map(30, 10),
      11,
      { kind: 'warden', ...at(5, 5) },
      [{ kind: 'slime', ...at(20, 5), elite: 'swift' }],
      undefined,
      {
        respawn: false,
        chests: [
          { ...at(8, 5), tier: 'gilded', mimic: false },
          { ...at(12, 5), tier: 'wooden', mimic: true },
        ],
      },
    )
    const [gilded, mimic] = w.chests
    openChest(w, gilded!.id)
    const items = w.drops.flatMap((d) => (d.loot.kind === 'item' ? [d.loot.item] : []))
    expect(items.length).toBeGreaterThanOrEqual(3)
    expect(RARITIES.indexOf(items[0]!.rarity)).toBeGreaterThanOrEqual(RARITIES.indexOf('epic'))
    openChest(w, mimic!.id)
    expect(w.units.some((u) => u.kind === 'mimic' && u.aggro)).toBe(true)
    expect(w.chests).toEqual([])

    const elite = w.units.find((u) => u.kind === 'slime')!
    expect(elite.stats.maxHp).toBeGreaterThan(70) // 32 × 2.5
    expect(elite.m.speed).toBeGreaterThan(70) // swift
    elite.hp = 0
    run(w, 40)
    expect(w.units.some((u) => u.kind === 'slime')).toBe(false) // no respawn in dungeons
  })

  it('the boss fires a 5-bolt fan and summons adds once at half health', () => {
    const w = createWorld(map(40, 20), 12, { kind: 'warden', ...at(5, 10) }, [
      { kind: 'boss', ...at(20, 10) },
    ])
    const boss = w.units[1]!
    boss.aggro = true
    w.player.hp = 99999
    const fired = run(w, 2).find((e) => e.type === 'fire' && e.skill === 'boss_fan')
    expect(fired).toBeDefined()
    // Up close it opens with the telegraphed slam.
    w.player.m.x = boss.m.x + 30
    w.player.m.y = boss.m.y
    boss.action = null
    boss.cooldowns = {}
    expect(run(w, 0.2).some((e) => e.type === 'windup' && e.skill === 'boss_slam')).toBe(true)
    boss.hp = boss.stats.maxHp * 0.4
    const events = run(w, 0.1)
    expect(events.filter((e) => e.type === 'summon')).toHaveLength(2)
    expect(run(w, 0.5).filter((e) => e.type === 'summon')).toHaveLength(0)
  })

  it('night spawns appear only at night and fade at dawn; rain weakens fire', () => {
    const w = createWorld(map(40, 10), 9, { kind: 'warden', ...at(2, 5) }, [
      { kind: 'shade', ...at(30, 5), when: 'night' },
    ])
    expect(w.units).toHaveLength(1)
    w.conditions.night = true
    run(w, 26)
    expect(w.units.map((u) => u.kind)).toEqual(['warden', 'shade'])
    w.conditions.night = false
    const ev = run(w, 0.1)
    expect(ev).toContainEqual(expect.objectContaining({ type: 'vanish' }))
    expect(w.units).toHaveLength(1)

    const dmg = (fire: number) => {
      const v = createWorld(map(20, 10), 4, { kind: 'warden', ...at(5, 5) }, [
        { kind: 'pyromancer', ...at(10, 5), level: 5 },
      ])
      v.elementMult = { fire }
      v.units[1]!.aggro = true
      let sum = 0
      for (const e of run(v, 20))
        if (e.type === 'hit' && e.target === v.player.id && !e.dot) sum += e.amount
      return sum
    }
    expect(dmg(0.8)).toBeLessThan(dmg(1))
  })
})

describe('run mods', () => {
  it('difficulty makes monsters tougher and their deaths worth more', () => {
    const spawn = [{ kind: 'slime' as const, ...at(30, 5) }]
    const normal = createWorld(map(40, 10), 1, { kind: 'warden', ...at(5, 5) }, spawn)
    const torment = createWorld(map(40, 10), 1, { kind: 'warden', ...at(5, 5) }, spawn, undefined, {
      mods: runMods({ difficulty: 5 }),
    })
    expect(torment.units[1]!.stats.maxHp).toBeGreaterThan(normal.units[1]!.stats.maxHp * 3)
    for (const w of [normal, torment]) w.units[1]!.hp = 0
    const xp = [normal, torment].map(
      (w) => run(w, SIM_DT).find((e) => e.type === 'death')! as { xp: number },
    )
    expect(xp[1]!.xp).toBeGreaterThan(xp[0]!.xp * 2)
  })
})
