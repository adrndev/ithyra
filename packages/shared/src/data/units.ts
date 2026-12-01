import type { Stats } from '../sim/stats'
import type { LootDef } from '../items/loot'
import type { SkillId } from './skills'

export interface UnitDef {
  /** Display name (bestiary, boss bar); defaults to the kind. */
  name?: string
  stats: Stats
  /** Hurtbox radius, px. */
  radius: number
  hitbox: { w: number; h: number }
  xp: number
  loot?: LootDef
  /** Light the unit gives off (night creatures), linear RGB. */
  glow?: readonly [number, number, number]
  /** Gilded Thief: drops this much gold whenever it is hit. */
  goldOnHit?: readonly [number, number]
  ai?: {
    /** flee: runs from the player (Gilded Thief). */
    type: 'melee' | 'ranged' | 'charger' | 'boss' | 'flee'
    skill: SkillId
    aggro: number
    leash: number
    /** ranged: preferred distance band; charger: max charge distance in `keep[1]`. */
    keep?: readonly [number, number]
    /** boss: slam up close, fan at range, charge to close in; `adds` join at half health. */
    kit?: { slam: SkillId; fan: SkillId; charge: SkillId; adds: string }
  }
}

const base = { level: 1, critChance: 0.05, critMult: 1.5 }

export const UNITS = {
  warden: {
    stats: { ...base, maxHp: 120, damage: [8, 12], armor: 10, critChance: 0.1, speed: 90 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 0,
  },
  ranger: {
    stats: { ...base, maxHp: 100, damage: [8, 12], armor: 6, critChance: 0.1, speed: 95 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 0,
  },
  arcanist: {
    stats: { ...base, maxHp: 90, damage: [8, 12], armor: 4, critChance: 0.08, speed: 88 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 0,
  },
  // Shade class (the night monster below is also called shade).
  assassin: {
    stats: {
      ...base,
      maxHp: 100,
      damage: [8, 12],
      armor: 6,
      critChance: 0.15,
      critMult: 1.75,
      speed: 100,
    },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 0,
  },
  slime: {
    stats: { ...base, maxHp: 32, damage: [4, 6], armor: 2, speed: 52 },
    radius: 7,
    hitbox: { w: 10, h: 6 },
    xp: 8,
    loot: { item: 0.14, gold: [1, 4], potion: 0.06 },
    ai: { type: 'melee', skill: 'bite', aggro: 110, leash: 260 },
  },
  pyromancer: {
    stats: { ...base, maxHp: 24, damage: [5, 8], armor: 0, speed: 58 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 12,
    loot: { item: 0.2, gold: [2, 6], potion: 0.08 },
    ai: { type: 'ranged', skill: 'firebolt', aggro: 140, leash: 280, keep: [70, 130] },
  },
  boar: {
    stats: { ...base, maxHp: 64, damage: [8, 12], armor: 8, speed: 46 },
    radius: 9,
    hitbox: { w: 14, h: 8 },
    xp: 18,
    loot: { item: 0.28, gold: [3, 8], potion: 0.1 },
    ai: { type: 'charger', skill: 'charge', aggro: 120, leash: 260, keep: [0, 110] },
  },
  // Night only (map spawns with `when: night`): fast, fragile, hits with shadow.
  shade: {
    stats: { ...base, maxHp: 38, damage: [6, 9], armor: 1, speed: 74 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 16,
    glow: [0.45, 0.35, 1],
    loot: { item: 0.25, gold: [2, 7], potion: 0.06 },
    ai: { type: 'melee', skill: 'claw', aggro: 130, leash: 300 },
  },
  // World events
  thief: {
    stats: { ...base, maxHp: 160, damage: [1, 1], armor: 10, speed: 78 },
    radius: 7,
    hitbox: { w: 10, h: 6 },
    xp: 60,
    glow: [1, 0.8, 0.3],
    goldOnHit: [3, 8],
    loot: { item: 1, items: 2, minRarity: 'rare', gold: [40, 80], potion: 0.5 },
    ai: { type: 'flee', skill: 'bite', aggro: 9999, leash: 9999 },
  },
  cart: {
    stats: { ...base, maxHp: 400, damage: [0, 0], armor: 12, speed: 26 },
    radius: 10,
    hitbox: { w: 16, h: 8 },
    xp: 0,
  },
  mimic: {
    stats: { ...base, maxHp: 90, damage: [10, 14], armor: 6, speed: 70 },
    radius: 8,
    hitbox: { w: 12, h: 6 },
    xp: 30,
    loot: { item: 1, items: 2, minRarity: 'rare', gold: [10, 20], potion: 0.5 },
    ai: { type: 'melee', skill: 'bite', aggro: 200, leash: 400 },
  },
  boss: {
    name: 'The Bone Warden',
    stats: { ...base, maxHp: 600, damage: [12, 18], armor: 15, speed: 42 },
    radius: 12,
    hitbox: { w: 18, h: 10 },
    xp: 200,
    loot: {
      item: 1,
      items: 3,
      minRarity: 'rare',
      gold: [40, 80],
      potion: 1,
      shards: [5, 10],
      companion: { id: 'boneling', chance: 0.3 },
    },
    ai: { type: 'boss', skill: 'boss_fan', aggro: 220, leash: 9999 },
  },

  // --- Phase 10 families -----------------------------------------------------
  // Fae (Whisperwood): wolves in packs, glowing pixies, slow bramble brutes.
  wolf: {
    name: 'Grey Wolf',
    stats: { ...base, maxHp: 40, damage: [6, 9], armor: 3, speed: 82 },
    radius: 7,
    hitbox: { w: 12, h: 6 },
    xp: 14,
    loot: { item: 0.18, gold: [2, 5], potion: 0.06 },
    ai: { type: 'melee', skill: 'bite', aggro: 140, leash: 300 },
  },
  pixie: {
    name: 'Thornpixie',
    stats: { ...base, maxHp: 28, damage: [6, 9], armor: 0, speed: 70 },
    radius: 5,
    hitbox: { w: 8, h: 6 },
    xp: 15,
    glow: [1, 0.85, 0.45],
    loot: { item: 0.22, gold: [2, 6], potion: 0.08 },
    ai: { type: 'ranged', skill: 'fae_bolt', aggro: 150, leash: 300, keep: [70, 130] },
  },
  bramble: {
    name: 'Bramble Brute',
    stats: { ...base, maxHp: 120, damage: [10, 15], armor: 14, speed: 36 },
    radius: 10,
    hitbox: { w: 16, h: 8 },
    xp: 26,
    loot: { item: 0.3, gold: [4, 9], potion: 0.1 },
    ai: { type: 'melee', skill: 'maul', aggro: 110, leash: 240 },
  },
  // Drowned (Saltglass Coast, Sunken Temple): armored crabs, drowned sailors, sirens.
  crab: {
    name: 'Saltshell Crab',
    stats: { ...base, maxHp: 70, damage: [7, 11], armor: 18, speed: 50 },
    radius: 8,
    hitbox: { w: 14, h: 6 },
    xp: 18,
    loot: { item: 0.22, gold: [3, 7], potion: 0.08 },
    ai: { type: 'melee', skill: 'pinch', aggro: 110, leash: 240 },
  },
  drowned: {
    name: 'Drowned Sailor',
    stats: { ...base, maxHp: 60, damage: [8, 12], armor: 6, speed: 48 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 18,
    glow: [0.3, 0.7, 0.65],
    loot: { item: 0.24, gold: [3, 9], potion: 0.08 },
    ai: { type: 'melee', skill: 'claw', aggro: 130, leash: 280 },
  },
  siren: {
    name: 'Siren',
    stats: { ...base, maxHp: 40, damage: [7, 10], armor: 2, speed: 60 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 20,
    glow: [0.5, 0.8, 1],
    loot: { item: 0.26, gold: [3, 8], potion: 0.1 },
    ai: { type: 'ranged', skill: 'tide_bolt', aggro: 150, leash: 300, keep: [80, 140] },
  },
  // Cavern (Hollowroot Caves): fast spiders, web spinners, stone golems.
  spider: {
    name: 'Cave Spider',
    stats: { ...base, maxHp: 36, damage: [6, 9], armor: 2, speed: 86 },
    radius: 7,
    hitbox: { w: 12, h: 6 },
    xp: 14,
    loot: { item: 0.18, gold: [2, 6], potion: 0.06 },
    ai: { type: 'melee', skill: 'venom_bite', aggro: 140, leash: 300 },
  },
  spinner: {
    name: 'Web Spinner',
    stats: { ...base, maxHp: 34, damage: [5, 8], armor: 2, speed: 56 },
    radius: 7,
    hitbox: { w: 12, h: 6 },
    xp: 16,
    loot: { item: 0.22, gold: [2, 6], potion: 0.08 },
    ai: { type: 'ranged', skill: 'web', aggro: 150, leash: 300, keep: [60, 120] },
  },
  golem: {
    name: 'Stone Golem',
    stats: { ...base, maxHp: 150, damage: [12, 18], armor: 22, speed: 34 },
    radius: 10,
    hitbox: { w: 16, h: 8 },
    xp: 30,
    loot: { item: 0.32, gold: [4, 10], potion: 0.1 },
    ai: { type: 'charger', skill: 'charge', aggro: 120, leash: 260, keep: [0, 120] },
  },
  weaver: {
    name: 'Mother Weaver',
    stats: { ...base, maxHp: 900, damage: [13, 19], armor: 16, speed: 50 },
    radius: 13,
    hitbox: { w: 22, h: 10 },
    xp: 320,
    glow: [0.6, 1, 0.4],
    loot: { item: 1, items: 3, minRarity: 'rare', gold: [60, 110], potion: 1, shards: [6, 12] },
    ai: {
      type: 'boss',
      skill: 'venom_fan',
      aggro: 220,
      leash: 9999,
      kit: { slam: 'web_slam', fan: 'venom_fan', charge: 'charge', adds: 'spider' },
    },
  },
  tidecaller: {
    name: 'The Tidecaller',
    stats: { ...base, maxHp: 1100, damage: [14, 21], armor: 18, speed: 44 },
    radius: 13,
    hitbox: { w: 20, h: 10 },
    xp: 420,
    glow: [0.45, 0.75, 1],
    loot: { item: 1, items: 4, minRarity: 'rare', gold: [80, 140], potion: 1, shards: [8, 14] },
    ai: {
      type: 'boss',
      skill: 'tide_fan',
      aggro: 220,
      leash: 9999,
      kit: { slam: 'tide_slam', fan: 'tide_fan', charge: 'charge', adds: 'drowned' },
    },
  },
  stalagmaw: {
    name: 'The Stalagmaw',
    stats: { ...base, maxHp: 1000, damage: [13, 20], armor: 24, speed: 40 },
    radius: 13,
    hitbox: { w: 22, h: 10 },
    xp: 360,
    glow: [0.55, 0.85, 1],
    loot: { item: 1, items: 3, minRarity: 'rare', gold: [70, 120], potion: 1, shards: [7, 13] },
    ai: {
      type: 'boss',
      skill: 'dripstone_fan',
      aggro: 220,
      leash: 9999,
      kit: { slam: 'cave_in', fan: 'dripstone_fan', charge: 'charge', adds: 'golem' },
    },
  },
} satisfies Record<string, UnitDef>

export const unitName = (kind: string) =>
  (UNITS as Record<string, UnitDef>)[kind]?.name ?? kind[0]!.toUpperCase() + kind.slice(1)

export type UnitKind = keyof typeof UNITS
