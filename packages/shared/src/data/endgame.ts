import type { Mods } from './items'
import type { BiomeId } from './biomes'

/**
 * Endgame tuning (GDD 3.3 Paragon, 7.3 difficulty / sigils / Endless Rift, 8.2 mythics).
 * Difficulty index: 0 Normal, 1 Veteran, 2 Elite, 3… Torment I–XVI.
 */
export const TORMENT_TIERS = 16
export const DIFFICULTY_COUNT = 3 + TORMENT_TIERS

export interface Difficulty {
  name: string
  minLevel: number
  /** Monster health / damage multipliers. */
  hp: number
  dmg: number
  /** Bonus percents. */
  xp: number
  mf: number
  gold: number
  /** Added to the item level of drops. */
  ilvl: number
  /** Chance that a legendary rolls as a mythic. */
  mythic: number
}

const BASE_TIERS: Difficulty[] = [
  { name: 'Normal', minLevel: 1, hp: 1, dmg: 1, xp: 0, mf: 0, gold: 0, ilvl: 0, mythic: 0.001 },
  {
    name: 'Veteran',
    minLevel: 1,
    hp: 1.5,
    dmg: 1.3,
    xp: 25,
    mf: 15,
    gold: 15,
    ilvl: 0,
    mythic: 0.001,
  },
  {
    name: 'Elite',
    minLevel: 10,
    hp: 2.2,
    dmg: 1.6,
    xp: 60,
    mf: 35,
    gold: 35,
    ilvl: 1,
    mythic: 0.002,
  },
]
const ROMAN = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
  'XIII',
  'XIV',
  'XV',
  'XVI',
]

export function difficulty(t: number): Difficulty {
  if (t < 3) return BASE_TIERS[Math.max(0, t)]!
  const n = Math.min(TORMENT_TIERS, t - 2) // Torment n
  return {
    name: `Torment ${ROMAN[n - 1]}`,
    minLevel: 28 + 2 * n, // T I at 30 … T XVI at 60
    hp: 3 * 1.22 ** (n - 1),
    dmg: 1.9 * 1.12 ** (n - 1),
    xp: 75 + 25 * n,
    mf: 50 + 20 * n,
    gold: 50 + 20 * n,
    ilvl: 1 + Math.floor(n / 4),
    mythic: 0.002 * (n + 1),
  }
}

/** Sigil modifiers: harder runs that pay more (GDD 7.3). */
export interface SigilModDef {
  name: string
  text: string
  hp?: number
  dmg?: number
  speed?: number
  /** Burn per second on every monster hit. */
  burn?: number
  /** Extra chance per room for an elite. */
  elite?: number
  /** Player light radius multiplier. */
  light?: number
  /** No health regeneration, half life steal. */
  noRegen?: boolean
  xp?: number
  mf?: number
  gold?: number
}

const SIGIL_DEFS = {
  darkness: { name: 'Darkness', text: 'Your light shrinks by half', light: 0.5, mf: 30 },
  fortified: { name: 'Fortified', text: 'Monsters have +60% health', hp: 1.6, mf: 25, xp: 15 },
  brutal: { name: 'Brutal', text: 'Monsters deal +40% damage', dmg: 1.4, xp: 25 },
  frenzied: { name: 'Frenzied', text: 'Monsters move 30% faster', speed: 1.3, xp: 20 },
  horde: { name: 'Horde', text: 'Elites in most rooms', elite: 0.5, mf: 30 },
  molten: { name: 'Molten', text: 'Every monster burns on hit', burn: 3, xp: 20, gold: 20 },
  barren: {
    name: 'Barren',
    text: 'No health regen, half life steal',
    noRegen: true,
    gold: 40,
    xp: 15,
  },
} as const satisfies Record<string, SigilModDef>
export type SigilModId = keyof typeof SIGIL_DEFS
export const SIGIL_MODS: Record<SigilModId, SigilModDef> = SIGIL_DEFS

/** Sigils carried at once (oldest is dropped past this). */
export const SIGIL_CAP = 12
/** Sigil drop chance: elites / bosses (level 20+). */
export const SIGIL_DROP = { elite: 0.06, boss: 0.5, minLevel: 20 }

/** The Endless Rift (The Undercroft): floor scaling and guardians (GDD 7.3). */
export const RIFT = {
  name: 'The Undercroft',
  minLevel: 20,
  /** A guardian (biome boss) every N floors, then a Rift Cache. */
  guardianEvery: 5,
  /** Biomes cycle every `guardianEvery` floors. */
  biomes: ['crypt', 'cave', 'temple'] as readonly BiomeId[],
  /** Compounding per floor past the first. */
  hpPerFloor: 1.09,
  dmgPerFloor: 1.05,
  xpPerFloor: 6,
  mfPerFloor: 3,
  /** Monster level +1 every N floors. */
  levelEvery: 5,
}

/** Paragon (post-60): XP keeps flowing into uncapped levels, 1 point each (GDD 3.3). */
export const PARAGON_XP_GROWTH = 0.02
export type ParagonGroup = 'core' | 'offense' | 'defense' | 'utility'
export interface ParagonNode {
  id: string
  group: ParagonGroup
  name: string
  /** Mods per point; `primary` = the class's primary attribute. */
  mods: Mods
  primary?: number
  /** Max points (Infinity = endless sink). */
  max: number
}
export const PARAGON_GROUPS: Record<ParagonGroup, string> = {
  core: 'Core',
  offense: 'Offense',
  defense: 'Defense',
  utility: 'Utility',
}
export const PARAGON: ParagonNode[] = [
  { id: 'p_primary', group: 'core', name: 'Main attribute', mods: {}, primary: 5, max: Infinity },
  { id: 'p_vit', group: 'core', name: 'Vitality', mods: { vit: 5 }, max: Infinity },
  { id: 'p_speed', group: 'core', name: 'Movement speed', mods: { moveSpeedPct: 0.5 }, max: 20 },
  { id: 'p_dmg', group: 'offense', name: 'Damage', mods: { damagePct: 1 }, max: 50 },
  { id: 'p_crit', group: 'offense', name: 'Crit chance', mods: { critChance: 0.1 }, max: 50 },
  { id: 'p_critdmg', group: 'offense', name: 'Crit damage', mods: { critMult: 1 }, max: 50 },
  { id: 'p_cdr', group: 'offense', name: 'Cooldown reduction', mods: { cdr: 0.2 }, max: 50 },
  { id: 'p_hp', group: 'defense', name: 'Health', mods: { hpPct: 0.5 }, max: 50 },
  { id: 'p_armor', group: 'defense', name: 'Armor', mods: { armorPct: 1 }, max: 50 },
  { id: 'p_regen', group: 'defense', name: 'Regeneration', mods: { hpRegen: 0.5 }, max: 50 },
  { id: 'p_leech', group: 'defense', name: 'Life steal', mods: { lifeSteal: 0.05 }, max: 50 },
  { id: 'p_mf', group: 'utility', name: 'Magic find', mods: { magicFind: 2 }, max: 50 },
  { id: 'p_gf', group: 'utility', name: 'Gold find', mods: { goldFind: 3 }, max: 50 },
  { id: 'p_light', group: 'utility', name: 'Light radius', mods: { lightRadius: 2 }, max: 10 },
]
