import type { Mods } from './items'

/** Playable races (any race × any class). The race sets the body sprite and a small stat flavor. */
export type RaceId = 'drakon' | 'human' | 'elf' | 'dwarf' | 'orc'
/** The race a new character starts as (and the picker's first choice). */
export const DEFAULT_RACE: RaceId = 'drakon'

export interface RaceDef {
  name: string
  desc: string
  bonus: string
  mods: Mods
}

export const RACES: Record<RaceId, RaceDef> = {
  drakon: {
    name: 'Drakon',
    desc: 'Dragon-blooded wanderers whose scales still hold the heat of the old fires.',
    bonus: '+5% armor, +1 burn damage on hit',
    mods: { armorPct: 5, burnOnHit: 1 },
  },
  human: {
    name: 'Human',
    desc: 'Adaptable folk of Mossvale and the river towns.',
    bonus: '+5% magic find, +5% gold find',
    mods: { magicFind: 5, goldFind: 5 },
  },
  elf: {
    name: 'Elf',
    desc: 'Long-lived wanderers of Whisperwood, quick and keen-eyed.',
    bonus: '+3% crit chance, +3% move speed',
    mods: { critChance: 3, moveSpeedPct: 3 },
  },
  dwarf: {
    name: 'Dwarf',
    desc: 'Stout miners from under the hills. Hard to knock down.',
    bonus: '+8% armor, +15 health',
    mods: { armorPct: 8, maxHp: 15 },
  },
  orc: {
    name: 'Orc',
    desc: 'Exiles from the Ashen Wastes who hit hard and heal fast.',
    bonus: '+5% damage, +0.5 health/s',
    mods: { damagePct: 5, hpRegen: 0.5 },
  },
}
