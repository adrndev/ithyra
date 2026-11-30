/** Real seconds per in-game day. */
export const DAY_SECONDS = 24 * 60

type RGB = [number, number, number]

// [time of day 0..1 (0 = midnight), ambient light, saturation]
const KEYS: [number, RGB, number][] = [
  [0.0, [0.13, 0.15, 0.3], 0.6],
  [0.2, [0.13, 0.15, 0.3], 0.6],
  [0.27, [0.75, 0.55, 0.6], 0.85],
  [0.35, [1, 0.97, 0.92], 1.05],
  [0.65, [1, 0.97, 0.92], 1.05],
  [0.74, [0.9, 0.55, 0.42], 0.95],
  [0.82, [0.13, 0.15, 0.3], 0.6],
  [1.0, [0.13, 0.15, 0.3], 0.6],
]

/** Ambient light color and color-grade saturation for a time of day (wraps). */
export function ambientAt(time: number): { color: RGB; saturation: number } {
  const t = ((time % 1) + 1) % 1
  const i = KEYS.findIndex(([k]) => k > t) // KEYS ends at 1.0 > t, so i >= 1
  const [t0, c0, s0] = KEYS[i - 1]!
  const [t1, c1, s1] = KEYS[i]!
  const f = (t - t0) / (t1 - t0)
  return { color: c0.map((v, j) => v + (c1[j]! - v) * f) as RGB, saturation: s0 + (s1 - s0) * f }
}

export function clockLabel(time: number): string {
  const minutes = Math.floor((((time % 1) + 1) % 1) * 24 * 60)
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night'
/** Phase boundaries match the ambient keys: dawn 0.2–0.35, dusk 0.65–0.82. */
export function dayPhase(time: number): DayPhase {
  const t = ((time % 1) + 1) % 1
  return t < 0.2 || t >= 0.82 ? 'night' : t < 0.35 ? 'dawn' : t < 0.65 ? 'day' : 'dusk'
}
export const isNight = (time: number) => dayPhase(time) === 'night'

/** Shared world clock: everyone sees the same time of day (epoch seconds → day index + time). */
export function worldClock(epochSeconds: number): { day: number; time: number } {
  const days = epochSeconds / DAY_SECONDS
  return { day: Math.floor(days), time: days - Math.floor(days) }
}

/**
 * Sun for directional shadows: unit direction shadows fall toward, plus length and strength.
 * Rises in the east (shadows point west), sets in the west; long at dawn/dusk, none at night.
 */
export function sunAt(time: number): { dx: number; dy: number; length: number; strength: number } {
  const t = ((time % 1) + 1) % 1
  const k = (t - 0.25) / 0.5 // 0 at sunrise, 1 at sunset
  if (k <= 0 || k >= 1) return { dx: 0, dy: 1, length: 0, strength: 0 }
  const a = (k - 0.5) * Math.PI * 0.8 // swings from east to west through south
  const elev = Math.sin(k * Math.PI) // 0 at horizon, 1 at noon
  return {
    dx: Math.sin(a),
    dy: Math.cos(a) * 0.6,
    length: 6 + 26 * (1 - elev),
    strength: Math.min(1, elev * 3),
  }
}
