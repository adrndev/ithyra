import type { Mods } from './items'
import type { UnitKind } from './units'

// Followers (GDD §5): companions never fight. They follow the player and turn their level, gear,
// talents, traits and bond into bonuses for the player.

/** Flavor + which aura a follower gives. */
export type Role = 'tank' | 'fighter' | 'archer' | 'healer'

export interface TalentDef {
  id: string
  name: string
  /** 0 or 1: the two branches of the tree. */
  branch: 0 | 1
  /** Row 0..2; row r unlocks after 2·r points in its branch. */
  tier: 0 | 1 | 2
  desc: string
  /** Bonus to the player per rank. */
  mods: Mods
}
export const TALENT_MAX = 3

export interface CompanionClass {
  name: string
  role: Role
  /** Character sprite key (client asset manifest). */
  sprite: string
  /** pxl portrait key (art/town.px.js). */
  portrait: string
  /** Bonus to the player per follower level. */
  aura: Mods
  auraDesc: string
  branches: readonly [string, string]
  talents: readonly TalentDef[]
}

const t = (
  id: string,
  name: string,
  branch: 0 | 1,
  tier: 0 | 1 | 2,
  desc: string,
  mods: Mods,
): TalentDef => ({ id, name, branch, tier, desc, mods })

const TANK = [
  t('bulwark', 'Bulwark', 0, 0, '+4% armor per rank', { armorPct: 4 }),
  t('stout', 'Stout', 0, 1, '+4% health per rank', { hpPct: 4 }),
  t('iron', 'Iron Will', 0, 2, '+10 armor per rank', { armor: 10 }),
  t('heft', 'Heft', 1, 0, '+3% damage per rank', { damagePct: 3 }),
  t('grit', 'Grit', 1, 1, '+1% life steal per rank', { lifeSteal: 1 }),
  t('crush', 'Crushing Blows', 1, 2, '+8% crit damage per rank', { critMult: 8 }),
]
const FIGHTER = [
  t('edge', 'Keen Edge', 0, 0, '+3% damage per rank', { damagePct: 3 }),
  t('precise', 'Precision', 0, 1, '+1% crit chance per rank', { critChance: 1 }),
  t('execute', 'Executioner', 0, 2, '+8% crit damage per rank', { critMult: 8 }),
  t('mail', 'Mail Drills', 1, 0, '+4% armor per rank', { armorPct: 4 }),
  t('second', 'Second Wind', 1, 1, '+0.4 health/s per rank', { hpRegen: 0.4 }),
  t('veteran', 'Veteran', 1, 2, '+4% health per rank', { hpPct: 4 }),
]
const ARCHER = [
  t('aim', 'Steady Aim', 0, 0, '+1% crit chance per rank', { critChance: 1 }),
  t('deadeye', 'Deadeye', 0, 1, '+8% crit damage per rank', { critMult: 8 }),
  t('hunter', 'Hunter', 0, 2, '+3% damage per rank', { damagePct: 3 }),
  t('fleet', 'Fleet Foot', 1, 0, '+2% move speed per rank', { moveSpeedPct: 2 }),
  t('scout', 'Scout', 1, 1, '+4 magic find per rank', { magicFind: 4 }),
  t('forager', 'Forager', 1, 2, '+5% gold find per rank', { goldFind: 5 }),
]
const HEALER = [
  t('mend', 'Mending', 0, 0, '+0.5 health/s per rank', { hpRegen: 0.5 }),
  t('ward', 'Ward', 0, 1, '+4% health per rank', { hpPct: 4 }),
  t('grace', 'Grace', 0, 2, '+1.5% cooldown reduction per rank', { cdr: 1.5 }),
  t('zeal', 'Zeal', 1, 0, '+3% damage per rank', { damagePct: 3 }),
  t('radiance', 'Radiance', 1, 1, '+1% crit chance per rank', { critChance: 1 }),
  t('lantern', 'Lanternkeeper', 1, 2, '+8 light radius per rank', { lightRadius: 8 }),
]

export const COMPANION_CLASSES = {
  brann: {
    name: 'Shieldbearer',
    role: 'tank',
    sprite: 'brann',
    portrait: 'portrait_brann',
    aura: { armorPct: 1, hpPct: 0.5 },
    auraDesc: 'armor and health',
    branches: ['Wall', 'Hammer'],
    talents: TANK,
  },
  lys: {
    name: 'Ranger',
    role: 'archer',
    sprite: 'lys',
    portrait: 'portrait_lys',
    aura: { critChance: 0.25, critMult: 1 },
    auraDesc: 'critical hits',
    branches: ['Marksman', 'Wayfarer'],
    talents: ARCHER,
  },
  fighter: {
    name: 'Sellsword',
    role: 'fighter',
    sprite: 'fighter',
    portrait: 'portrait_merc_fighter',
    aura: { damagePct: 1 },
    auraDesc: 'damage',
    branches: ['Blade', 'Guard'],
    talents: FIGHTER,
  },
  archer: {
    name: 'Bowhand',
    role: 'archer',
    sprite: 'archer',
    portrait: 'portrait_merc_archer',
    aura: { critChance: 0.25, critMult: 1 },
    auraDesc: 'critical hits',
    branches: ['Marksman', 'Wayfarer'],
    talents: ARCHER,
  },
  cleric: {
    name: 'Hedge Cleric',
    role: 'healer',
    sprite: 'cleric',
    portrait: 'portrait_merc_cleric',
    aura: { hpRegen: 0.15, hpPct: 0.3 },
    auraDesc: 'health and regeneration',
    branches: ['Mercy', 'Wrath'],
    talents: HEALER,
  },
} as const satisfies Record<string, CompanionClass>
export type CompanionClassId = keyof typeof COMPANION_CLASSES
export const MERC_CLASSES = ['fighter', 'archer', 'cleric'] as const satisfies CompanionClassId[]

/** Fixed for story followers, random (1–2) for mercenaries. All apply to the player. */
export const TRAITS = {
  brave: { name: 'Brave', desc: '+4% health', mods: { hpPct: 4 } },
  fierce: { name: 'Fierce', desc: '+4% damage', mods: { damagePct: 4 } },
  keen: { name: 'Keen-eyed', desc: '+2% crit chance', mods: { critChance: 2 } },
  tough: { name: 'Tough', desc: '+6% armor', mods: { armorPct: 6 } },
  swift: { name: 'Swift', desc: '+4% move speed', mods: { moveSpeedPct: 4 } },
  greedy: { name: 'Greedy', desc: '+15% gold find', mods: { goldFind: 15 } },
  lucky: { name: 'Lucky', desc: '+10 magic find', mods: { magicFind: 10 } },
  frail: { name: 'Frail', desc: '−3% health', mods: { hpPct: -3 } },
  clumsy: { name: 'Clumsy', desc: '−1% crit chance', mods: { critChance: -1 } },
} as const satisfies Record<string, { name: string; desc: string; mods: Mods }>
export type TraitId = keyof typeof TRAITS
export const GOOD_TRAITS: TraitId[] = [
  'brave',
  'fierce',
  'keen',
  'tough',
  'swift',
  'greedy',
  'lucky',
]
export const BAD_TRAITS: TraitId[] = ['frail', 'clumsy']

/** Story followers: recruited by quest (data/quests.ts), never dismissed. */
export const STORY_COMPANIONS = {
  brann: { name: 'Brann', traits: ['brave', 'tough'] },
  lys: { name: 'Lys', traits: ['keen', 'swift'] },
} as const satisfies Record<string, { name: string; traits: TraitId[] }>

export const MERC_NAMES = [
  'Aldo', 'Berit', 'Corwin', 'Dagny', 'Edda', 'Falk', 'Greta', 'Hosk', 'Ilsa', 'Jory',
  'Kaia', 'Lenn', 'Mira', 'Nils', 'Orla', 'Pim', 'Runa', 'Sten', 'Tove', 'Ulf',
] // prettier-ignore

/** Bond passives (GDD 5.3), cumulative. Bond 10's combo ability comes later. */
export const BOND_PERKS: { level: number; desc: string; mods: Mods }[] = [
  { level: 3, desc: '+2% damage', mods: { damagePct: 2 } },
  { level: 5, desc: '+3% health', mods: { hpPct: 3 } },
  { level: 7, desc: '+2% crit chance', mods: { critChance: 2 } },
  { level: 10, desc: '+4% damage, +4% health', mods: { damagePct: 4, hpPct: 4 } },
]
export const MAX_BOND = 10
/** Active followers (MMO towns stay readable); pets are separate. */
export const PARTY_SIZE = 1
/** Share of a follower's gear stats that pass to the player. */
export const FOLLOWER_GEAR_SHARE = 0.5

/** Pets: tamed from weakened monsters with a Taming Charm. Bonuses go to the player. */
export const PETS = {
  slime: { name: 'Slimeling', desc: '+10 magic find, wider pickup', mods: { magicFind: 10 } },
  boar: { name: 'Piglet', desc: '+15% gold find, wider pickup', mods: { goldFind: 15 } },
} as const satisfies Partial<Record<UnitKind, { name: string; desc: string; mods: Mods }>>
export type PetKind = keyof typeof PETS
export const CHARM_PRICE = 120
/** A monster can be tamed below this health fraction. */
export const TAME_HP = 0.35
/** Extra loot pickup radius with a pet out, px. */
export const PET_PICKUP = 24
