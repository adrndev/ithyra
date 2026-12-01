import type { BiomeId } from './biomes'

/** Overworld regions (GDD §2): map, level band and the dungeon beneath. */
export type RegionId = 'mossvale' | 'whisperwood' | 'saltglass'

export interface RegionDef {
  name: string
  /** Tiled map under public/maps. */
  map: string
  levels: readonly [number, number]
  biome: BiomeId
}

export const REGIONS: Record<RegionId, RegionDef> = {
  mossvale: { name: 'Mossvale', map: 'test-field.tmj', levels: [1, 10], biome: 'crypt' },
  whisperwood: { name: 'Whisperwood', map: 'whisperwood.tmj', levels: [10, 20], biome: 'cave' },
  saltglass: { name: 'Saltglass Coast', map: 'saltglass.tmj', levels: [20, 30], biome: 'temple' },
}
