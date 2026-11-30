import { describe, expect, it } from 'vitest'
import { WEATHER_SEGMENT } from '../data/weather'
import { elementMods, weatherAt } from './weather'
import { dayPhase, sunAt, worldClock } from './time'

describe('weather', () => {
  it('is deterministic, follows the region table, and blends from the previous kind', () => {
    const kinds = new Set<string>()
    for (let i = 0; i < 400; i++) {
      const a = weatherAt('mossvale', i * WEATHER_SEGMENT + 100)
      expect(a).toEqual(weatherAt('mossvale', i * WEATHER_SEGMENT + 100))
      expect(a.blend).toBe(1)
      kinds.add(a.kind)
    }
    expect(kinds).toEqual(new Set(['clear', 'cloudy', 'rain', 'storm', 'fog', 'veil']))
    const start = weatherAt('mossvale', 7 * WEATHER_SEGMENT, 'storm')
    expect(start.params.rain).toBe(1)
    // At a segment start, params equal the previous weather's.
    const s = weatherAt('mossvale', 9 * WEATHER_SEGMENT)
    expect(s.blend).toBe(0)
    expect(s.params.clouds).toBeCloseTo(
      weatherAt('mossvale', 9 * WEATHER_SEGMENT - 1).params.clouds,
      5,
    )
  })

  it('rain weakens fire and boosts lightning; night favors shadow', () => {
    const rain = weatherAt('x', 0, 'rain').params
    expect(elementMods(rain, false)).toEqual({ fire: 0.8, lightning: 1.2 })
    expect(elementMods(weatherAt('x', 0, 'clear').params, true)).toEqual({
      shadow: 1.15,
      holy: 0.9,
    })
  })
})

describe('day cycle', () => {
  it('phases, shared clock and sun', () => {
    expect([0.1, 0.3, 0.5, 0.7, 0.9].map(dayPhase)).toEqual([
      'night',
      'dawn',
      'day',
      'dusk',
      'night',
    ])
    expect(worldClock(1440 * 3 + 720)).toEqual({ day: 3, time: 0.5 })
    expect(sunAt(0.1).strength).toBe(0)
    const dawn = sunAt(0.3)
    const noon = sunAt(0.5)
    expect(dawn.length).toBeGreaterThan(noon.length)
    expect(dawn.dx).toBeLessThan(0) // morning sun in the east throws shadows west
    expect(Math.sign(sunAt(0.7).dx)).toBe(-Math.sign(dawn.dx))
  })
})
