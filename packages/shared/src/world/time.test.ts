import { describe, expect, it } from 'vitest'
import { ambientAt, clockLabel } from './time'

describe('ambientAt', () => {
  it('is bright at noon, dark at midnight, and continuous across the wrap', () => {
    expect(ambientAt(0.5).color[0]).toBeGreaterThan(0.9)
    expect(ambientAt(0).color[0]).toBeLessThan(0.2)
    expect(ambientAt(0.9999).color[2]).toBeCloseTo(ambientAt(0).color[2], 3)
    expect(ambientAt(1.5)).toEqual(ambientAt(0.5))
    expect(ambientAt(-0.5)).toEqual(ambientAt(0.5))
  })

  it('formats the clock', () => {
    expect(clockLabel(0.75)).toBe('18:00')
    expect(clockLabel(0)).toBe('00:00')
  })
})
