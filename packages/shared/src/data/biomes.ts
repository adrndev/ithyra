import type { RoomShape } from '../dungeon/generate'
import type { UnitKind } from './units'

/** Dungeon biomes (GDD §7): enemy pool, boss, room shapes, water and light palette. */
export type BiomeId = 'crypt' | 'cave' | 'temple'

export interface BiomeDef {
  name: string
  /** Weighted by repetition. */
  enemies: readonly UnitKind[]
  boss: UnitKind
  shapes: readonly RoomShape[]
  /** Chance a side room gets a pool, and the pool's size (fraction of the room). */
  pools: number
  poolSize: number
  /** Wall-face light chance (torches, glow mushrooms, braziers). */
  lights: number
  /** Fixed ambient light underground. */
  ambient: { color: [number, number, number]; saturation: number }
}

export const BIOMES: Record<BiomeId, BiomeDef> = {
  crypt: {
    name: 'Crypt',
    enemies: ['slime', 'slime', 'pyromancer', 'boar'],
    boss: 'boss',
    shapes: ['rect', 'rect', 'round', 'cross', 'pillars', 'cave'],
    pools: 0.3,
    poolSize: 0.2,
    lights: 0.12,
    ambient: { color: [0.34, 0.32, 0.42], saturation: 0.7 },
  },
  cave: {
    name: 'Hollowroot Caves',
    enemies: ['spider', 'spider', 'spinner', 'golem'],
    boss: 'weaver',
    shapes: ['cave', 'cave', 'cave', 'round', 'rect'],
    pools: 0.25,
    poolSize: 0.18,
    lights: 0.08,
    ambient: { color: [0.36, 0.4, 0.34], saturation: 0.75 },
  },
  temple: {
    name: 'Sunken Temple',
    enemies: ['drowned', 'drowned', 'siren', 'crab'],
    boss: 'tidecaller',
    shapes: ['rect', 'pillars', 'pillars', 'cross', 'round'],
    pools: 0.85,
    poolSize: 0.28,
    lights: 0.14,
    ambient: { color: [0.26, 0.36, 0.44], saturation: 0.8 },
  },
}
