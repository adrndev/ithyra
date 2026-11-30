import { describe, expect, it } from 'vitest'
import { createRng } from '../rng/rng'
import { mitigation, rollDamage, type Stats } from './stats'
import { applyStatus, isStunned, speedMult, tickStatuses, type Status } from './status'

const s = (o: Partial<Stats> = {}): Stats => ({
  level: 1,
  maxHp: 100,
  damage: [10, 10],
  armor: 0,
  critChance: 0,
  critMult: 2,
  speed: 50,
  ...o,
})

describe('rollDamage', () => {
  it('applies coefficient, crit and armor mitigation, never below 1', () => {
    const rng = createRng(1)
    expect(rollDamage(s(), s(), 1.5, rng)).toEqual({ amount: 15, crit: false })
    expect(rollDamage(s({ critChance: 1 }), s(), 1, rng)).toEqual({ amount: 20, crit: true })
    expect(mitigation(50, 1)).toBe(0.5)
    expect(rollDamage(s(), s({ armor: 50 }), 1, rng).amount).toBe(5)
    expect(rollDamage(s({ damage: [0, 0] }), s(), 1, rng).amount).toBe(1)
  })
})

describe('statuses', () => {
  it('refreshes, ticks burn damage, and expires', () => {
    const list: Status[] = []
    applyStatus(list, { kind: 'burn', time: 1, power: 4 })
    applyStatus(list, { kind: 'burn', time: 0.5, power: 6 })
    applyStatus(list, { kind: 'slow', time: 2, power: 0.5 })
    expect(list).toHaveLength(2)
    expect(tickStatuses(list, 0.5)).toBe(3) // 6 dps * 0.5 s
    expect(speedMult(list)).toBe(0.5)
    expect(tickStatuses(list, 0.6)).toBeCloseTo(6 * 0.5) // only the remaining 0.5 s burns
    expect(list.map((x) => x.kind)).toEqual(['slow'])
    applyStatus(list, { kind: 'stun', time: 0.1, power: 0 })
    expect(isStunned(list)).toBe(true)
    tickStatuses(list, 1)
    expect(list).toEqual([])
  })
})
