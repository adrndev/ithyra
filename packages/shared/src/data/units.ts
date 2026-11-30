import type { Stats } from '../sim/stats'
import type { LootDef } from '../items/loot'
import type { SkillId } from './skills'

export interface UnitDef {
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
  // Companions: base stats at level 1; companionStats() scales them (see data/companions).
  brann: {
    stats: { ...base, maxHp: 140, damage: [6, 9], armor: 16, speed: 86 },
    radius: 7,
    hitbox: { w: 10, h: 6 },
    xp: 0,
  },
  lys: {
    stats: { ...base, maxHp: 80, damage: [6, 10], armor: 4, critChance: 0.12, speed: 92 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 0,
  },
  fighter: {
    stats: { ...base, maxHp: 110, damage: [6, 9], armor: 9, speed: 88 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 0,
  },
  archer: {
    stats: { ...base, maxHp: 75, damage: [5, 9], armor: 3, critChance: 0.1, speed: 90 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 0,
  },
  cleric: {
    stats: { ...base, maxHp: 85, damage: [4, 7], armor: 5, speed: 86 },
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
    stats: { ...base, maxHp: 600, damage: [12, 18], armor: 15, speed: 42 },
    radius: 12,
    hitbox: { w: 18, h: 10 },
    xp: 200,
    loot: { item: 1, items: 3, minRarity: 'rare', gold: [40, 80], potion: 1 },
    ai: { type: 'boss', skill: 'boss_fan', aggro: 220, leash: 9999 },
  },
} satisfies Record<string, UnitDef>

export type UnitKind = keyof typeof UNITS
