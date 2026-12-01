// Weather kinds and per-region transition weights (GDD 9.2). Visual params are 0..1 targets
// the client blends between; `mf`/`gf` are loot bonuses while the weather lasts.
export interface WeatherDef {
  name: string
  clouds: number
  rain: number
  snow: number
  ash: number
  fog: number
  /** Ground wetness → puddles. */
  wet: number
  /** Chance per second of a lightning strike. */
  lightning: number
  /** Veil Storm: violet motes, rift events. */
  veil: number
  /** Ambient light multiplier. */
  dim: number
  mf: number
  gf: number
}

const W = (name: string, p: Partial<WeatherDef>): WeatherDef => ({
  name,
  clouds: 0,
  rain: 0,
  snow: 0,
  ash: 0,
  fog: 0,
  wet: 0,
  lightning: 0,
  veil: 0,
  dim: 1,
  mf: 0,
  gf: 0,
  ...p,
})

export const WEATHER = {
  clear: W('Clear', { clouds: 0.1 }),
  cloudy: W('Overcast', { clouds: 0.7, dim: 0.9 }),
  rain: W('Rain', { clouds: 0.9, rain: 0.6, wet: 1, dim: 0.78, mf: 5 }),
  storm: W('Thunderstorm', { clouds: 1, rain: 1, wet: 1, lightning: 0.18, dim: 0.62, mf: 15 }),
  fog: W('Fog', { clouds: 0.4, fog: 0.85, dim: 0.9, mf: 5 }),
  snow: W('Snow', { clouds: 0.8, snow: 0.7, dim: 0.95 }),
  ash: W('Ashfall', { clouds: 0.8, ash: 0.7, dim: 0.75 }),
  veil: W('Veil Storm', { clouds: 0.8, veil: 1, fog: 0.25, dim: 0.75, mf: 50, gf: 30 }),
} as const satisfies Record<string, WeatherDef>
export type WeatherKind = keyof typeof WEATHER

/** Markov weights: from → to → weight. */
export const REGION_WEATHER: Record<
  string,
  Partial<Record<WeatherKind, Partial<Record<WeatherKind, number>>>>
> = {
  mossvale: {
    clear: { clear: 5, cloudy: 3, fog: 1 },
    cloudy: { clear: 3, cloudy: 2, rain: 3, storm: 1, veil: 0.25 },
    rain: { cloudy: 3, rain: 2, storm: 2 },
    storm: { rain: 3, cloudy: 1 },
    fog: { clear: 2, cloudy: 2 },
    veil: { cloudy: 1, clear: 1 },
  },
  // Dense forest: fog rolls in often, soft rain, rare storms.
  whisperwood: {
    clear: { clear: 3, fog: 3, cloudy: 2 },
    fog: { fog: 3, clear: 1, cloudy: 2, rain: 1 },
    cloudy: { fog: 2, rain: 3, clear: 1, veil: 0.3 },
    rain: { rain: 2, fog: 2, cloudy: 2, storm: 0.5 },
    storm: { rain: 3, fog: 1 },
    veil: { fog: 1, cloudy: 1 },
  },
  // Open coast: bright days, sea squalls and thunderstorms off the water.
  saltglass: {
    clear: { clear: 5, cloudy: 3 },
    cloudy: { clear: 2, cloudy: 1, rain: 3, storm: 2, veil: 0.25 },
    rain: { cloudy: 2, rain: 2, storm: 3 },
    storm: { storm: 1, rain: 3, cloudy: 1 },
    fog: { clear: 2, cloudy: 1 },
    veil: { cloudy: 1, storm: 1 },
  },
}

/** Real seconds each weather lasts (the next one blends in over the first 20%). */
export const WEATHER_SEGMENT = 150
