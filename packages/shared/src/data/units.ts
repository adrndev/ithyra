import type { Stats } from '../sim/stats'
import type { SkillId } from './skills'

export interface UnitDef {
  stats: Stats
  /** Hurtbox radius, px. */
  radius: number
  hitbox: { w: number; h: number }
  xp: number
  ai?: {
    type: 'melee' | 'ranged' | 'charger'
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
  slime: {
    stats: { ...base, maxHp: 32, damage: [4, 6], armor: 2, speed: 52 },
    radius: 7,
    hitbox: { w: 10, h: 6 },
    xp: 5,
    ai: { type: 'melee', skill: 'bite', aggro: 110, leash: 260 },
  },
  pyromancer: {
    stats: { ...base, maxHp: 24, damage: [5, 8], armor: 0, speed: 58 },
    radius: 6,
    hitbox: { w: 10, h: 6 },
    xp: 8,
    ai: { type: 'ranged', skill: 'firebolt', aggro: 140, leash: 280, keep: [70, 130] },
  },
  boar: {
    stats: { ...base, maxHp: 64, damage: [8, 12], armor: 8, speed: 46 },
    radius: 9,
    hitbox: { w: 14, h: 8 },
    xp: 12,
    ai: { type: 'charger', skill: 'charge', aggro: 120, leash: 260, keep: [0, 110] },
  },
} satisfies Record<string, UnitDef>

export type UnitKind = keyof typeof UNITS
