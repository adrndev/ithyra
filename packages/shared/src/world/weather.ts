import {
  REGION_WEATHER,
  WEATHER,
  WEATHER_SEGMENT,
  type WeatherDef,
  type WeatherKind,
} from '../data/weather'
import { createRng } from '../rng/rng'

export type WeatherParams = Omit<WeatherDef, 'name'>
const KEYS = Object.keys(WEATHER.clear).filter((k) => k !== 'name') as (keyof WeatherParams)[]

function next(region: string, from: WeatherKind, seg: number): WeatherKind {
  const table = REGION_WEATHER[region]?.[from] ?? { clear: 1 }
  const entries = Object.entries(table) as [WeatherKind, number][]
  let r = createRng(`weather:${region}:${seg}`).next() * entries.reduce((s, [, w]) => s + w, 0)
  for (const [k, w] of entries) if ((r -= w) < 0) return k
  return entries[entries.length - 1]![0]
}

/** Weather kind of a segment: a Markov chain replayed from a fixed lookback (deterministic). */
function kindAt(region: string, seg: number): WeatherKind {
  let k: WeatherKind = 'clear'
  for (let s = seg - 12; s <= seg; s++) k = next(region, k, s)
  return k
}

/**
 * Weather at a world time (seconds), the same for every player. `params` blend from the previous
 * weather over the first 20% of the segment; `force` (dev/tests) pins a kind.
 */
export function weatherAt(region: string, seconds: number, force?: WeatherKind) {
  const seg = Math.floor(seconds / WEATHER_SEGMENT)
  const kind = force ?? kindAt(region, seg)
  const prev = force ?? kindAt(region, seg - 1)
  const f = Math.min(1, (seconds / WEATHER_SEGMENT - seg) / 0.2)
  const s = f * f * (3 - 2 * f)
  const params = Object.fromEntries(
    KEYS.map((k) => [k, WEATHER[prev][k] + (WEATHER[kind][k] - WEATHER[prev][k]) * s]),
  ) as WeatherParams
  return { kind, prev, blend: s, params }
}

export type Element = 'physical' | 'fire' | 'lightning' | 'frost' | 'holy' | 'shadow'

/** Damage multipliers by element from weather and night (GDD 4: elemental + weather). */
export function elementMods(w: WeatherParams, night: boolean): Partial<Record<Element, number>> {
  const m: Partial<Record<Element, number>> = {}
  const mul = (e: Element, k: number) => (m[e] = (m[e] ?? 1) * k)
  if (w.rain > 0.3) {
    mul('fire', 0.8)
    mul('lightning', 1.2)
  }
  if (w.snow > 0.3) mul('frost', 1.15)
  if (night) {
    mul('shadow', 1.15)
    mul('holy', 0.9)
  }
  return m
}
