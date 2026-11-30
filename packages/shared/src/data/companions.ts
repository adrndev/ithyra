import type { Mods } from './items'
import type { SkillId } from './skills'
import type { UnitKind } from './units'

/** How a companion fights; drives its AI (sim/world.ts `companionIntent`). */
export type Role = 'tank' | 'fighter' | 'archer' | 'healer'

/** AI presets (GDD 5.3). Follow = never starts fights; Support = heals early, fights from the back. */
export const TACTICS = ['aggressive', 'defensive', 'support', 'follow'] as const
export type Tactic = (typeof TACTICS)[number]
export const TACTIC_INFO: Record<Tactic, string> = {
  aggressive: 'Charges any enemy in sight.',
  defensive: 'Only fights what threatens you.',
  support: 'Heals early, stays behind you.',
  follow: 'Never starts a fight.',
}

export interface TalentDef {
  id: string
  name: string
  /** 0 or 1: the two branches of the tree. */
  branch: 0 | 1
  /** Row 0..2; row r unlocks after 2·r points in its branch. */
  tier: 0 | 1 | 2
  desc: string
  /** Per rank. */
  mods: Mods
}
export const TALENT_MAX = 3

export interface CompanionClass {
  name: string
  role: Role
  unit: UnitKind
  /** [basic attack, special]. */
  skills: readonly [SkillId, SkillId]
  /** pxl portrait key (art/town.px.js). */
  portrait: string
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
  t('bulwark', 'Bulwark', 0, 0, '+8% armor per rank', { armorPct: 8 }),
  t('stout', 'Stout', 0, 1, '+8% health per rank', { hpPct: 8 }),
  t('rally', 'Rallying Roar', 0, 2, 'Taunt cooldown −12% per rank', {
    skill: { taunt: { cd: 0.88 } },
  }),
  t('heft', 'Heft', 1, 0, '+6% damage per rank', { damagePct: 6 }),
  t('sweep', 'Wide Sweep', 1, 1, 'Cleave damage +12% per rank', {
    skill: { cleave: { dmg: 1.12 } },
  }),
  t('grit', 'Grit', 1, 2, '+3% life steal per rank', { lifeSteal: 3 }),
]
const FIGHTER = [
  t('edge', 'Keen Edge', 0, 0, '+6% damage per rank', { damagePct: 6 }),
  t('flurry', 'Flurry', 0, 1, 'Whirlwind cooldown −12% per rank', {
    skill: { whirlwind: { cd: 0.88 } },
  }),
  t('execute', 'Executioner', 0, 2, '+15% crit damage per rank', { critMult: 15 }),
  t('mail', 'Mail Drills', 1, 0, '+6% armor per rank', { armorPct: 6 }),
  t('second', 'Second Wind', 1, 1, '+0.6 health/s per rank', { hpRegen: 0.6 }),
  t('veteran', 'Veteran', 1, 2, '+8% health per rank', { hpPct: 8 }),
]
const ARCHER = [
  t('aim', 'Steady Aim', 0, 0, '+2% crit chance per rank', { critChance: 2 }),
  t('broad', 'Broadheads', 0, 1, 'Arrow damage +12% per rank', { skill: { arrow: { dmg: 1.12 } } }),
  t('rain', 'Arrow Rain', 0, 2, 'Volley cooldown −12% per rank', {
    skill: { volley: { cd: 0.88 } },
  }),
  t('fleet', 'Fleet Foot', 1, 0, '+5% move speed per rank', { moveSpeedPct: 5 }),
  t('hunter', 'Hunter', 1, 1, '+6% damage per rank', { damagePct: 6 }),
  t('scout', 'Scout', 1, 2, '+5 magic find per rank (party)', { magicFind: 5 }),
]
const HEALER = [
  t('mend', 'Mending', 0, 0, 'Heal power +12% per rank', { skill: { heal: { dmg: 1.12 } } }),
  t('grace', 'Grace', 0, 1, 'Heal cooldown −10% per rank', { skill: { heal: { cd: 0.9 } } }),
  t('ward', 'Ward', 0, 2, '+8% health per rank', { hpPct: 8 }),
  t('zeal', 'Zeal', 1, 0, '+6% damage per rank', { damagePct: 6 }),
  t('radiance', 'Radiance', 1, 1, 'Smite damage +12% per rank', {
    skill: { smite: { dmg: 1.12 } },
  }),
  t('focus', 'Focus', 1, 2, '+4% cooldown reduction per rank', { cdr: 4 }),
]

export const COMPANION_CLASSES = {
  brann: {
    name: 'Shieldbearer',
    role: 'tank',
    unit: 'brann',
    skills: ['cleave', 'taunt'],
    portrait: 'portrait_brann',
    branches: ['Wall', 'Hammer'],
    talents: TANK,
  },
  lys: {
    name: 'Ranger',
    role: 'archer',
    unit: 'lys',
    skills: ['arrow', 'volley'],
    portrait: 'portrait_lys',
    branches: ['Marksman', 'Wayfarer'],
    talents: ARCHER,
  },
  fighter: {
    name: 'Sellsword',
    role: 'fighter',
    unit: 'fighter',
    skills: ['slash', 'whirlwind'],
    portrait: 'portrait_merc_fighter',
    branches: ['Blade', 'Guard'],
    talents: FIGHTER,
  },
  archer: {
    name: 'Bowhand',
    role: 'archer',
    unit: 'archer',
    skills: ['arrow', 'volley'],
    portrait: 'portrait_merc_archer',
    branches: ['Marksman', 'Wayfarer'],
    talents: ARCHER,
  },
  cleric: {
    name: 'Hedge Cleric',
    role: 'healer',
    unit: 'cleric',
    skills: ['smite', 'heal'],
    portrait: 'portrait_merc_cleric',
    branches: ['Mercy', 'Wrath'],
    talents: HEALER,
  },
} as const satisfies Record<string, CompanionClass>
export type CompanionClassId = keyof typeof COMPANION_CLASSES
export const MERC_CLASSES = ['fighter', 'archer', 'cleric'] as const satisfies CompanionClassId[]

/** Fixed for story companions, random (1–2) for mercenaries. `party` mods go to the player. */
export const TRAITS = {
  brave: { name: 'Brave', desc: '+10% health', mods: { hpPct: 10 } },
  fierce: { name: 'Fierce', desc: '+10% damage', mods: { damagePct: 10 } },
  keen: { name: 'Keen-eyed', desc: '+5% crit chance', mods: { critChance: 5 } },
  tough: { name: 'Tough', desc: '+15% armor', mods: { armorPct: 15 } },
  swift: { name: 'Swift', desc: '+10% move speed', mods: { moveSpeedPct: 10 } },
  greedy: { name: 'Greedy', desc: '+15% gold find (party)', mods: {}, party: { goldFind: 15 } },
  lucky: { name: 'Lucky', desc: '+10 magic find (party)', mods: {}, party: { magicFind: 10 } },
  frail: { name: 'Frail', desc: '−10% health', mods: { hpPct: -10 } },
  clumsy: { name: 'Clumsy', desc: '−3% crit chance', mods: { critChance: -3 } },
} as const satisfies Record<string, { name: string; desc: string; mods: Mods; party?: Mods }>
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

/** Story companions: recruited by quest (data/quests.ts), never dismissed. */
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
  { level: 3, desc: '+5% damage', mods: { damagePct: 5 } },
  { level: 5, desc: '+10% health', mods: { hpPct: 10 } },
  { level: 7, desc: '+5% crit chance', mods: { critChance: 5 } },
  { level: 10, desc: '+10% damage, +10% health', mods: { damagePct: 10, hpPct: 10 } },
]
export const MAX_BOND = 10
export const PARTY_SIZE = 2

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
