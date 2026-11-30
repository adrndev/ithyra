/** Real seconds per in-game day. */
export const DAY_SECONDS = 24 * 60

type RGB = [number, number, number]

// [time of day 0..1 (0 = midnight), ambient light, saturation]
const KEYS: [number, RGB, number][] = [
  [0.0, [0.1, 0.12, 0.26], 0.6],
  [0.2, [0.1, 0.12, 0.26], 0.6],
  [0.27, [0.75, 0.55, 0.6], 0.85],
  [0.35, [1, 0.97, 0.92], 1.05],
  [0.65, [1, 0.97, 0.92], 1.05],
  [0.74, [0.9, 0.55, 0.42], 0.95],
  [0.82, [0.1, 0.12, 0.26], 0.6],
  [1.0, [0.1, 0.12, 0.26], 0.6],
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
