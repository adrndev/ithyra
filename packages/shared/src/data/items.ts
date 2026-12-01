import type { SkillId } from './skills'

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'set'] as const
export type Rarity = (typeof RARITIES)[number]

/** Display color (UI + loot beams) and how many random affixes the rarity rolls. */
export const RARITY: Record<
  Rarity,
  { color: string; affixes: readonly [number, number]; weight: number }
> = {
  common: { color: '#c8c8c8', affixes: [0, 0], weight: 600 },
  uncommon: { color: '#5fd35a', affixes: [1, 2], weight: 280 },
  rare: { color: '#4f9dff', affixes: [3, 4], weight: 90 },
  epic: { color: '#b45cff', affixes: [4, 5], weight: 25 },
  legendary: { color: '#ff9a2e', affixes: [3, 3], weight: 4 },
  set: { color: '#3fdc9e', affixes: [2, 3], weight: 2 },
}

export const SLOTS = [
  'mainHand',
  'offHand',
  'head',
  'chest',
  'gloves',
  'legs',
  'boots',
  'belt',
  'amulet',
  'ring',
  'lantern',
] as const
export type Slot = (typeof SLOTS)[number]
/** Character equipment positions (two rings). */
export const EQUIP_SLOTS = [
  'mainHand',
  'offHand',
  'head',
  'chest',
  'gloves',
  'legs',
  'boots',
  'belt',
  'amulet',
  'ring1',
  'ring2',
  'lantern',
] as const
export type EquipSlot = (typeof EQUIP_SLOTS)[number]
export const slotOf = (e: EquipSlot): Slot => (e === 'ring1' || e === 'ring2' ? 'ring' : e)

/**
 * Stat keys shared by affixes, implicits, legendary powers and set bonuses.
 * Percent-style stats are stored as percent numbers (12 = 12%).
 */
export type StatKey =
  | 'damage' // flat added to weapon damage
  | 'damagePct'
  | 'armor'
  | 'armorPct'
  | 'maxHp'
  | 'hpPct'
  | 'critChance'
  | 'critMult'
  | 'moveSpeedPct'
  | 'cdr'
  | 'lifeSteal'
  | 'hpRegen'
  | 'magicFind'
  | 'goldFind'
  | 'lightRadius'
  | 'burnOnHit'
  | 'str'
  | 'dex'
  | 'vit'
  | 'int'
  | 'spi'

export type Mods = Partial<Record<StatKey, number>> & {
  /** Per-skill multipliers: cd < 1 shortens cooldown, dmg > 1 boosts damage. */
  skill?: Partial<Record<SkillId, { cd?: number; dmg?: number }>>
}

/** Which classes can wield a weapon base (data/classes.ts `weapons`). */
export type WeaponKind = 'sword' | 'axe' | 'bow' | 'wand' | 'dagger'

export interface BaseDef {
  name: string
  slot: Slot
  weapon?: WeaponKind
  /** Minimum item level for this base to drop. */
  level: number
  /** Weapons: base damage range. */
  damage?: readonly [number, number]
  implicit?: Mods
}

export const BASES = {
  rusty_sword: {
    name: 'Rusty Sword',
    slot: 'mainHand',
    weapon: 'sword',
    level: 1,
    damage: [6, 10],
  },
  hand_axe: {
    name: 'Hand Axe',
    slot: 'mainHand',
    weapon: 'axe',
    level: 2,
    damage: [5, 12],
    implicit: { critChance: 3 },
  },
  iron_sword: { name: 'Iron Sword', slot: 'mainHand', weapon: 'sword', level: 5, damage: [10, 15] },
  steel_sword: {
    name: 'Steel Sword',
    slot: 'mainHand',
    weapon: 'sword',
    level: 10,
    damage: [15, 22],
  },
  // Bows are two-handed (no off-hand); wands cast, daggers crit.
  short_bow: { name: 'Short Bow', slot: 'mainHand', weapon: 'bow', level: 1, damage: [6, 10] },
  hunting_bow: { name: 'Hunting Bow', slot: 'mainHand', weapon: 'bow', level: 5, damage: [11, 16] },
  longbow: { name: 'Longbow', slot: 'mainHand', weapon: 'bow', level: 10, damage: [16, 24] },
  apprentice_wand: {
    name: 'Apprentice Wand',
    slot: 'mainHand',
    weapon: 'wand',
    level: 1,
    damage: [5, 9],
    implicit: { cdr: 2 },
  },
  oak_wand: {
    name: 'Oak Wand',
    slot: 'mainHand',
    weapon: 'wand',
    level: 5,
    damage: [9, 14],
    implicit: { cdr: 3 },
  },
  crystal_wand: {
    name: 'Crystal Wand',
    slot: 'mainHand',
    weapon: 'wand',
    level: 10,
    damage: [14, 21],
    implicit: { cdr: 4 },
  },
  rusty_dagger: {
    name: 'Rusty Dagger',
    slot: 'mainHand',
    weapon: 'dagger',
    level: 1,
    damage: [4, 8],
    implicit: { critChance: 3 },
  },
  stiletto: {
    name: 'Stiletto',
    slot: 'mainHand',
    weapon: 'dagger',
    level: 5,
    damage: [8, 13],
    implicit: { critChance: 4 },
  },
  kris: {
    name: 'Kris',
    slot: 'mainHand',
    weapon: 'dagger',
    level: 10,
    damage: [12, 19],
    implicit: { critChance: 5 },
  },
  wooden_shield: { name: 'Wooden Shield', slot: 'offHand', level: 1, implicit: { armor: 8 } },
  iron_shield: { name: 'Iron Shield', slot: 'offHand', level: 6, implicit: { armor: 16 } },
  leather_cap: { name: 'Leather Cap', slot: 'head', level: 1, implicit: { armor: 4 } },
  chain_coif: { name: 'Chain Coif', slot: 'head', level: 6, implicit: { armor: 9 } },
  leather_vest: { name: 'Leather Vest', slot: 'chest', level: 1, implicit: { armor: 8 } },
  chain_mail: { name: 'Chain Mail', slot: 'chest', level: 6, implicit: { armor: 16 } },
  leather_gloves: { name: 'Leather Gloves', slot: 'gloves', level: 1, implicit: { armor: 3 } },
  chain_gauntlets: { name: 'Chain Gauntlets', slot: 'gloves', level: 6, implicit: { armor: 7 } },
  leather_pants: { name: 'Leather Pants', slot: 'legs', level: 1, implicit: { armor: 5 } },
  chain_leggings: { name: 'Chain Leggings', slot: 'legs', level: 6, implicit: { armor: 11 } },
  leather_boots: { name: 'Leather Boots', slot: 'boots', level: 1, implicit: { armor: 3 } },
  iron_greaves: { name: 'Iron Greaves', slot: 'boots', level: 6, implicit: { armor: 7 } },
  cord_belt: { name: 'Cord Belt', slot: 'belt', level: 1, implicit: { maxHp: 8 } },
  bone_amulet: { name: 'Bone Amulet', slot: 'amulet', level: 1 },
  copper_ring: { name: 'Copper Ring', slot: 'ring', level: 1 },
  tin_lantern: { name: 'Tin Lantern', slot: 'lantern', level: 1, implicit: { lightRadius: 10 } },
  brass_lantern: {
    name: 'Brass Lantern',
    slot: 'lantern',
    level: 5,
    implicit: { lightRadius: 20 },
  },
} as const satisfies Record<string, BaseDef>
export type BaseId = keyof typeof BASES

export interface AffixDef {
  stat: StatKey
  slots: readonly Slot[] | 'any'
  /** [min item level, min value, max value] — higher tiers unlock with item level. */
  tiers: readonly (readonly [number, number, number])[]
  weight: number
  /** Name fragment for generated names ("Fiery Sword", "Sword of the Bear"). */
  prefix?: string
  suffix?: string
}

const ARMOR: Slot[] = ['offHand', 'head', 'chest', 'gloves', 'legs', 'boots', 'belt']
const JEWELRY: Slot[] = ['amulet', 'ring']

export const AFFIXES: AffixDef[] = [
  {
    stat: 'damage',
    slots: ['mainHand', 'gloves', ...JEWELRY],
    tiers: [
      [1, 1, 3],
      [5, 3, 6],
      [10, 6, 10],
      [18, 10, 15],
    ],
    weight: 10,
    prefix: 'Sharp',
  },
  {
    stat: 'damagePct',
    slots: ['mainHand', 'amulet', 'gloves'],
    tiers: [
      [1, 5, 10],
      [6, 10, 18],
      [12, 18, 28],
      [20, 28, 40],
    ],
    weight: 8,
    prefix: 'Cruel',
  },
  {
    stat: 'armor',
    slots: ARMOR,
    tiers: [
      [1, 2, 5],
      [5, 5, 10],
      [10, 10, 18],
      [18, 18, 28],
    ],
    weight: 10,
    prefix: 'Sturdy',
  },
  {
    stat: 'armorPct',
    slots: ARMOR,
    tiers: [
      [3, 8, 15],
      [9, 15, 25],
      [16, 25, 40],
    ],
    weight: 6,
    prefix: 'Fortified',
  },
  {
    stat: 'maxHp',
    slots: 'any',
    tiers: [
      [1, 5, 12],
      [5, 12, 25],
      [10, 25, 45],
      [18, 45, 70],
    ],
    weight: 10,
    suffix: 'of the Bear',
  },
  {
    stat: 'hpPct',
    slots: ['chest', 'belt', 'amulet'],
    tiers: [
      [4, 4, 8],
      [10, 8, 14],
    ],
    weight: 4,
    suffix: 'of Vigor',
  },
  {
    stat: 'critChance',
    slots: ['mainHand', 'gloves', ...JEWELRY],
    tiers: [
      [1, 1, 3],
      [6, 3, 5],
      [12, 5, 8],
    ],
    weight: 6,
    suffix: 'of Precision',
  },
  {
    stat: 'critMult',
    slots: ['mainHand', 'amulet', 'ring'],
    tiers: [
      [2, 10, 20],
      [8, 20, 35],
      [15, 35, 55],
    ],
    weight: 5,
    prefix: 'Deadly',
  },
  {
    stat: 'moveSpeedPct',
    slots: ['boots'],
    tiers: [
      [1, 4, 8],
      [8, 8, 12],
    ],
    weight: 8,
    suffix: 'of Haste',
  },
  {
    stat: 'cdr',
    slots: ['head', 'amulet', 'offHand'],
    tiers: [
      [3, 2, 4],
      [10, 4, 7],
    ],
    weight: 4,
    suffix: 'of Focus',
  },
  {
    stat: 'lifeSteal',
    slots: ['mainHand', 'ring'],
    tiers: [
      [4, 1, 2],
      [12, 2, 4],
    ],
    weight: 3,
    prefix: 'Vampiric',
  },
  {
    stat: 'hpRegen',
    slots: ['chest', 'belt', 'ring'],
    tiers: [
      [1, 0.5, 1],
      [7, 1, 2],
      [14, 2, 3.5],
    ],
    weight: 5,
    suffix: 'of Renewal',
  },
  {
    stat: 'magicFind',
    slots: 'any',
    tiers: [
      [1, 3, 8],
      [8, 8, 15],
      [16, 15, 25],
    ],
    weight: 5,
    suffix: 'of Fortune',
  },
  {
    stat: 'goldFind',
    slots: 'any',
    tiers: [
      [1, 5, 15],
      [8, 15, 30],
    ],
    weight: 5,
    suffix: 'of Greed',
  },
  {
    stat: 'lightRadius',
    slots: ['lantern', 'head'],
    tiers: [
      [1, 4, 8],
      [8, 8, 14],
    ],
    weight: 6,
    prefix: 'Radiant',
  },
  {
    stat: 'str',
    slots: 'any',
    tiers: [
      [1, 1, 3],
      [6, 3, 6],
      [12, 6, 10],
    ],
    weight: 7,
    suffix: 'of Strength',
  },
  {
    stat: 'dex',
    slots: 'any',
    tiers: [
      [1, 1, 3],
      [6, 3, 6],
      [12, 6, 10],
    ],
    weight: 7,
    suffix: 'of Agility',
  },
  {
    stat: 'vit',
    slots: 'any',
    tiers: [
      [1, 1, 3],
      [6, 3, 6],
      [12, 6, 10],
    ],
    weight: 7,
    suffix: 'of the Ox',
  },
  {
    stat: 'int',
    slots: 'any',
    tiers: [
      [1, 1, 3],
      [6, 3, 6],
      [12, 6, 10],
    ],
    weight: 5,
    suffix: 'of the Owl',
  },
  {
    stat: 'spi',
    slots: 'any',
    tiers: [
      [1, 1, 3],
      [6, 3, 6],
      [12, 6, 10],
    ],
    weight: 5,
    suffix: 'of the Spirit',
  },
]

export interface UniqueDef {
  name: string
  base: BaseId
  /** One-line description shown in the tooltip. */
  power: string
  mods: Mods
  /** Lowest item level it can drop at. */
  level: number
}

export const LEGENDARIES = {
  emberheart: {
    name: 'Emberheart',
    base: 'bone_amulet',
    level: 1,
    power: 'Your hits set enemies ablaze (3 damage/s).',
    mods: { burnOnHit: 3 },
  },
  stormbreaker: {
    name: 'Stormbreaker',
    base: 'iron_sword',
    level: 5, // must be >= its base level
    power: 'Whirlwind: −50% cooldown, +40% damage.',
    mods: { skill: { whirlwind: { cd: 0.5, dmg: 1.4 } } },
  },
  bulwark: {
    name: 'Bulwark of Dawn',
    base: 'wooden_shield',
    level: 1,
    power: 'Shield Bash: double damage, −30% cooldown.',
    mods: { skill: { bash: { cd: 0.7, dmg: 2 } } },
  },
  vampire: {
    name: "Vampire's Kiss",
    base: 'copper_ring',
    level: 2,
    power: 'Heal for 6% of damage dealt.',
    mods: { lifeSteal: 6 },
  },
  wayfarer: {
    name: "Wayfarer's Stride",
    base: 'leather_boots',
    level: 1,
    power: '+25% movement speed, +10% damage.',
    mods: { moveSpeedPct: 25, damagePct: 10 },
  },
} as const satisfies Record<string, UniqueDef>
export type LegendaryId = keyof typeof LEGENDARIES

export const SETS = {
  ashen: {
    name: 'Ashen Warden',
    pieces: {
      ashen_helm: { name: 'Ashen Helm', base: 'leather_cap', level: 1 },
      ashen_mail: { name: 'Ashen Mail', base: 'leather_vest', level: 1 },
      ashen_grips: { name: 'Ashen Grips', base: 'leather_gloves', level: 1 },
    },
    /** Bonus unlocked at N equipped pieces. */
    bonuses: [
      { count: 2, text: '+25% armor', mods: { armorPct: 25 } },
      {
        count: 3,
        text: 'Ground Slam: −40% cooldown, +50% damage',
        mods: { skill: { slam: { cd: 0.6, dmg: 1.5 } } },
      },
    ],
  },
} as const satisfies Record<
  string,
  {
    name: string
    pieces: Record<string, { name: string; base: BaseId; level: number }>
    bonuses: readonly { count: number; text: string; mods: Mods }[]
  }
>
export type SetId = keyof typeof SETS

/** Tooltip text per stat; `{v}` is the value. */
export const STAT_LABELS: Record<StatKey, string> = {
  damage: '+{v} Damage',
  damagePct: '+{v}% Damage',
  armor: '+{v} Armor',
  armorPct: '+{v}% Armor',
  maxHp: '+{v} Health',
  hpPct: '+{v}% Health',
  critChance: '+{v}% Critical Chance',
  critMult: '+{v}% Critical Damage',
  moveSpeedPct: '+{v}% Movement Speed',
  cdr: '+{v}% Cooldown Reduction',
  lifeSteal: '{v}% Life Steal',
  hpRegen: '+{v} Health per Second',
  magicFind: '+{v}% Magic Find',
  goldFind: '+{v}% Gold Find',
  lightRadius: '+{v} Light Radius',
  burnOnHit: 'Hits burn for {v}/s',
  str: '+{v} Strength',
  dex: '+{v} Dexterity',
  vit: '+{v} Vitality',
  int: '+{v} Intelligence',
  spi: '+{v} Spirit',
}
