import { describe, expect, it } from 'vitest'
import { SIM_DT } from './balance'
import {
  addCompanion,
  createWorld,
  stepWorld,
  type CompanionBrain,
  type PlayerInput,
  type SimWorld,
  type WorldMap,
} from './world'
import { companionStats, createCompanion } from '../companions/companions'
import type { CompanionClassId } from '../data/companions'
import { COMPANION_CLASSES } from '../data/companions'

const T = 16
const open = (W: number, H: number): WorldMap => {
  const solid = new Uint8Array(W * H)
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
function ally(
  w: SimWorld,
  cls: CompanionClassId,
  tx: number,
  ty: number,
  brain: Partial<CompanionBrain> = {},
) {
  const c = createCompanion(cls, cls, cls, 3, [])
  const def = COMPANION_CLASSES[cls]
  return addCompanion(w, def.unit, at(tx, ty).x, at(tx, ty).y, companionStats(c), {
    role: def.role,
    tactic: 'aggressive',
    focusElites: false,
    skills: def.skills,
    slot: 0,
    ...brain,
  })
}

describe('companions in the sim', () => {
  it('a fighter engages and kills an enemy near the player on its own', () => {
    const w = createWorld(open(30, 12), 1, { kind: 'warden', ...at(5, 5) }, [
      { kind: 'slime', ...at(12, 5) },
    ])
    const f = ally(w, 'fighter', 6, 6)
    const events = run(w, 8)
    expect(events.some((e) => e.type === 'hit' && e.target !== w.player.id)).toBe(true)
    expect(events).toContainEqual(expect.objectContaining({ type: 'death', kind: 'slime' }))
    expect(f.dead).toBe(false)
  })

  it('follow tactic never starts a fight, and idles in formation near the player', () => {
    const w = createWorld(open(30, 12), 2, { kind: 'warden', ...at(5, 5) }, [
      { kind: 'slime', ...at(20, 5) },
    ])
    const f = ally(w, 'fighter', 10, 8, { tactic: 'follow' })
    run(w, 4)
    expect(w.units.find((u) => u.kind === 'slime')!.hp).toBe(
      w.units.find((u) => u.kind === 'slime')!.stats.maxHp,
    )
    expect(Math.hypot(f.m.x - w.player.m.x, f.m.y - w.player.m.y)).toBeLessThan(40)
  })

  it('enemies can target companions; a beaten companion is downed and the player revives it', () => {
    const w = createWorld(open(30, 12), 3, { kind: 'warden', ...at(3, 5) }, [
      { kind: 'boar', ...at(9, 5), level: 8 },
    ])
    const a = ally(w, 'archer', 8, 5, { tactic: 'follow' })
    const boar = w.units.find((u) => u.kind === 'boar')!
    boar.aggro = true
    boar.target = a.id
    const events = run(w, 12)
    expect(events.some((e) => e.type === 'hit' && e.target === a.id)).toBe(true)
    expect(events.some((e) => e.type === 'downed' && e.unit === a.id)).toBe(true)
    expect(a.downed && !a.dead).toBe(true)
    // Downed units are ignored: the boar goes for the player now. Remove it and revive by hand.
    w.units = w.units.filter((u) => u !== boar)
    Object.assign(w.player.m, { x: a.m.x + 8, y: a.m.y })
    const ev = run(w, 1.7, (w) => idle(w, { revive: true }))
    expect(ev).toContainEqual({ type: 'revive', unit: a.id })
    expect(a.hp).toBeCloseTo(a.stats.maxHp * 0.5, -1)
  })

  it('a cleric heals the hurt player', () => {
    const w = createWorld(open(20, 10), 4, { kind: 'warden', ...at(5, 5) }, [])
    ally(w, 'cleric', 7, 5, { tactic: 'support' })
    w.player.hp = 20
    const events = run(w, 2)
    expect(events.some((e) => e.type === 'heal' && e.target === w.player.id)).toBe(true)
    expect(w.player.hp).toBeGreaterThan(30)
  })
})
