import type { Mods } from './items'

// Followers (GDD §5): companions never fight. They follow the player and turn their level, gear,
// talents, traits and bond into bonuses for the player.

/** Which talent tree a companion uses. */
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

export const TALENT_TREES: Record<
  Role,
  { branches: readonly [string, string]; talents: readonly TalentDef[] }
> = {
  tank: { branches: ['Wall', 'Hammer'], talents: TANK },
  fighter: { branches: ['Blade', 'Guard'], talents: FIGHTER },
  archer: { branches: ['Marksman', 'Wayfarer'], talents: ARCHER },
  healer: { branches: ['Mercy', 'Wrath'], talents: HEALER },
}

/** Fixed per companion. All apply to the player. */
export const TRAITS = {
  brave: { name: 'Brave', desc: '+4% health', mods: { hpPct: 4 } },
  fierce: { name: 'Fierce', desc: '+4% damage', mods: { damagePct: 4 } },
  keen: { name: 'Keen-eyed', desc: '+2% crit chance', mods: { critChance: 2 } },
  tough: { name: 'Tough', desc: '+6% armor', mods: { armorPct: 6 } },
  swift: { name: 'Swift', desc: '+4% move speed', mods: { moveSpeedPct: 4 } },
  greedy: { name: 'Greedy', desc: '+15% gold find', mods: { goldFind: 15 } },
  lucky: { name: 'Lucky', desc: '+10 magic find', mods: { magicFind: 10 } },
} as const satisfies Record<string, { name: string; desc: string; mods: Mods }>
export type TraitId = keyof typeof TRAITS

/** Shop currencies. Rift Shards come from world events, elites and duplicate companions. */
export type Currency = 'gold' | 'scrap' | 'shards'

export type CompanionSource =
  | { kind: 'quest'; quest: string }
  | { kind: 'shop'; npc: string; currency: Currency; price: number }
  | { kind: 'drop'; from: string }
  | { kind: 'tame'; unit: string }

export interface CompanionDef {
  name: string
  title: string
  role: Role
  /** Walkers path around obstacles (A*); fliers glide over everything. */
  move: 'walk' | 'fly'
  /** Character sprite key (client asset manifest) and draw scale. */
  sprite: string
  scale?: number
  /** pxl portrait key (art/town.px.js). */
  portrait: string
  /** Bonus to the player per companion level. */
  aura: Mods
  auraDesc: string
  traits: readonly TraitId[]
  source: CompanionSource
  /** Widens the player's loot pickup while following. */
  pickup?: boolean
  /** Glows (fliers), linear RGB. */
  light?: readonly [number, number, number]
}

const C = (d: CompanionDef) => d

/** The collection (GDD §5). Ids are stable save keys. */
export const COMPANIONS = {
  brann: C({
    name: 'Brann',
    title: 'Dwarven Shieldbearer',
    role: 'tank',
    move: 'walk',
    sprite: 'brann',
    portrait: 'portrait_brann',
    aura: { armorPct: 1, hpPct: 0.5 },
    auraDesc: 'armor and health',
    traits: ['brave', 'tough'],
    source: { kind: 'quest', quest: 'c1' },
  }),
  mirelle: C({
    name: 'Mirelle',
    title: 'Fae-touched Lightbearer',
    role: 'healer',
    move: 'walk',
    sprite: 'mirelle',
    portrait: 'portrait_mirelle',
    aura: { hpRegen: 0.15, lightRadius: 1 },
    auraDesc: 'regeneration and light radius',
    traits: ['keen', 'lucky'],
    source: { kind: 'quest', quest: 'c3' },
    light: [1, 0.85, 0.5],
  }),
  kett: C({
    name: 'Kett',
    title: 'Salt-scarred Corsair',
    role: 'fighter',
    move: 'walk',
    sprite: 'kett',
    portrait: 'portrait_kett',
    aura: { damagePct: 0.8, critMult: 1 },
    auraDesc: 'damage and critical damage',
    traits: ['fierce', 'greedy'],
    source: { kind: 'quest', quest: 'c4' },
  }),
  lys: C({
    name: 'Lys',
    title: 'Elven Ranger',
    role: 'archer',
    move: 'walk',
    sprite: 'lys',
    portrait: 'portrait_lys',
    aura: { critChance: 0.25, critMult: 1 },
    auraDesc: 'critical hits',
    traits: ['keen', 'swift'],
    source: { kind: 'quest', quest: 'c2' },
  }),
  edda: C({
    name: 'Edda',
    title: 'Sellsword',
    role: 'fighter',
    move: 'walk',
    sprite: 'fighter',
    portrait: 'portrait_merc_fighter',
    aura: { damagePct: 1 },
    auraDesc: 'damage',
    traits: ['fierce'],
    source: { kind: 'shop', npc: 'innkeeper', currency: 'gold', price: 400 },
  }),
  corwin: C({
    name: 'Corwin',
    title: 'Hedge Cleric',
    role: 'healer',
    move: 'walk',
    sprite: 'cleric',
    portrait: 'portrait_merc_cleric',
    aura: { hpRegen: 0.15, hpPct: 0.3 },
    auraDesc: 'health and regeneration',
    traits: ['brave'],
    source: { kind: 'shop', npc: 'innkeeper', currency: 'gold', price: 650 },
  }),
  jory: C({
    name: 'Jory',
    title: 'Bowhand',
    role: 'archer',
    move: 'walk',
    sprite: 'archer',
    portrait: 'portrait_merc_archer',
    aura: { critChance: 0.25, critMult: 1 },
    auraDesc: 'critical hits',
    traits: ['lucky'],
    source: { kind: 'shop', npc: 'innkeeper', currency: 'shards', price: 40 },
  }),
  wisp: C({
    name: 'Lantern Wisp',
    title: 'Drifting Light',
    role: 'healer',
    move: 'fly',
    sprite: 'wisp',
    portrait: 'portrait_wisp',
    aura: { lightRadius: 2, magicFind: 0.5 },
    auraDesc: 'light radius and magic find',
    traits: ['lucky'],
    source: { kind: 'shop', npc: 'innkeeper', currency: 'shards', price: 25 },
    light: [0.7, 0.85, 1],
  }),
  owl: C({
    name: 'Clockwork Owl',
    title: 'Brass Familiar',
    role: 'archer',
    move: 'fly',
    sprite: 'owl',
    portrait: 'portrait_owl',
    aura: { critChance: 0.2, cdr: 0.1 },
    auraDesc: 'crit chance and cooldowns',
    traits: ['keen'],
    source: { kind: 'shop', npc: 'smith', currency: 'scrap', price: 80 },
  }),
  bat: C({
    name: 'Crypt Bat',
    title: 'Echo in the Dark',
    role: 'fighter',
    move: 'fly',
    sprite: 'bat',
    portrait: 'portrait_bat',
    aura: { lifeSteal: 0.1 },
    auraDesc: 'life steal',
    traits: ['swift'],
    source: { kind: 'drop', from: 'Rare find in iron and gilded chests' },
  }),
  boneling: C({
    name: 'Boneling',
    title: "The Warden's Last Shard",
    role: 'tank',
    move: 'walk',
    sprite: 'boneling',
    portrait: 'portrait_boneling',
    aura: { armorPct: 1.2 },
    auraDesc: 'armor',
    traits: ['tough'],
    source: { kind: 'drop', from: 'Dropped by the Bone Warden' },
  }),
  ember: C({
    name: 'Ember Sprite',
    title: 'Spark of the Rift',
    role: 'fighter',
    move: 'fly',
    sprite: 'ember',
    portrait: 'portrait_ember',
    aura: { damagePct: 0.6, burnOnHit: 0.2 },
    auraDesc: 'damage and burning hits',
    traits: ['fierce'],
    source: { kind: 'drop', from: 'Sometimes found when a Rift Breach is sealed' },
    light: [1, 0.55, 0.2],
  }),
  slimeling: C({
    name: 'Slimeling',
    title: 'Squishy Friend',
    role: 'healer',
    move: 'walk',
    sprite: 'slime',
    scale: 0.55,
    portrait: 'portrait_slimeling',
    aura: { magicFind: 1 },
    auraDesc: 'magic find',
    traits: ['lucky'],
    source: { kind: 'tame', unit: 'slime' },
    pickup: true,
  }),
  piglet: C({
    name: 'Piglet',
    title: 'Truffle Hunter',
    role: 'tank',
    move: 'walk',
    sprite: 'boar',
    scale: 0.55,
    portrait: 'portrait_piglet',
    aura: { goldFind: 1.5 },
    auraDesc: 'gold find',
    traits: ['greedy'],
    source: { kind: 'tame', unit: 'boar' },
    pickup: true,
  }),
} as const satisfies Record<string, CompanionDef>
export type CompanionId = keyof typeof COMPANIONS
export const companionDef = (id: string): CompanionDef => COMPANIONS[id as CompanionId]

/** Bond passives (GDD 5.3), cumulative. Bond 10's combo ability comes later. */
export const BOND_PERKS: { level: number; desc: string; mods: Mods }[] = [
  { level: 3, desc: '+2% damage', mods: { damagePct: 2 } },
  { level: 5, desc: '+3% health', mods: { hpPct: 3 } },
  { level: 7, desc: '+2% crit chance', mods: { critChance: 2 } },
  { level: 10, desc: '+4% damage, +4% health', mods: { damagePct: 4, hpPct: 4 } },
]
export const MAX_BOND = 10
/** Companions following at once. */
export const PARTY_SIZE = 2
/** Share of a companion's gear stats that pass to the player. */
export const FOLLOWER_GEAR_SHARE = 0.5
/** A companion you already own drops/unlocks as Rift Shards instead. */
export const DUPLICATE_SHARDS = 15

export const CHARM_PRICE = 120
/** A monster can be tamed below this health fraction. */
export const TAME_HP = 0.35
/** Extra loot pickup radius from `pickup` companions, px. */
export const COMPANION_PICKUP = 24
