import { describe, expect, it } from 'vitest'
import { createRng } from './rng'

describe('createRng', () => {
  it('is deterministic per seed and differs across seeds', () => {
    const seq = (s: string | number) => Array.from({ length: 5 }, createRng(s).next)
    expect(seq('dungeon-42')).toEqual(seq('dungeon-42'))
    expect(seq(1)).not.toEqual(seq(2))
  })

  it('int() stays in inclusive bounds and hits every value roughly uniformly', () => {
    const rng = createRng('dist')
    const counts = [0, 0, 0, 0, 0, 0]
    for (let i = 0; i < 60_000; i++) counts[rng.int(0, 5)]!++
    for (const c of counts) expect(c).toBeGreaterThan(9_500)
    expect(counts.reduce((a, b) => a + b)).toBe(60_000)
  })

  it('fork() depends only on seed + label, not on prior draws', () => {
    const a = createRng(7)
    const b = createRng(7)
    b.next()
    b.next()
    expect(a.fork('floor-1').next()).toBe(b.fork('floor-1').next())
    expect(a.fork('floor-1').next()).not.toBe(a.fork('floor-2').next())
  })

  it('pick() throws on empty arrays', () => {
    expect(() => createRng(1).pick([])).toThrow()
  })
})
