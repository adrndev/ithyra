import type { Status } from '../sim/status'
import type { Element } from '../world/weather'

/**
 * Every attack is a skill: windup (telegraph) → effect → recovery.
 * - melee: arc in front of the caster
 * - spin/slam: circle around the caster
 * - dash: caster rushes forward for `dashTime`, hitting each target once
 * - projectile: fires a bolt
 * - heal: restores health to the ally it was cast at (companions)
 */
export interface SkillDef {
  id: string
  kind: 'melee' | 'spin' | 'slam' | 'dash' | 'projectile' | 'heal'
  cooldown: number
  windup: number
  recovery: number
  /** Damage coefficient applied to the caster's base damage. */
  coef: number
  /** melee/projectile: reach in px; spin/slam: radius. */
  range: number
  /** melee: full arc in degrees. */
  arc?: number
  knockback: number
  /** Movement speed multiplier while the skill is active. */
  moveMult: number
  dashSpeed?: number
  dashTime?: number
  projectileSpeed?: number
  /** Projectiles per cast, spread evenly over `spread` degrees. */
  count?: number
  spread?: number
  /** Light color for projectiles/flashes (linear RGB). */
  light?: [number, number, number]
  status?: Status
  /** Enemies hit switch their attention to the caster. */
  taunt?: boolean
  /** Weather/night scale damage by element (world/weather.ts). Default physical. */
  element?: Element
}

const skill = <T extends Record<string, Omit<SkillDef, 'id'>>>(defs: T) =>
  Object.fromEntries(Object.entries(defs).map(([id, d]) => [id, { id, ...d }])) as {
    [K in keyof T]: SkillDef
  }

export const SKILLS = skill({
  // Boss (Bone Warden)
  boss_slam: {
    kind: 'slam',
    cooldown: 5,
    windup: 0.9,
    recovery: 0.6,
    coef: 1.8,
    range: 58,
    knockback: 220,
    moveMult: 0,
    light: [1, 0.4, 0.3],
    status: { kind: 'slow', time: 2, power: 0.4 },
  },
  boss_fan: {
    kind: 'projectile',
    cooldown: 3.2,
    windup: 0.6,
    recovery: 0.4,
    coef: 0.8,
    range: 170,
    knockback: 50,
    moveMult: 0,
    projectileSpeed: 110,
    count: 5,
    spread: 60,
    light: [0.6, 0.4, 1],
  },
  // Warden
  slash: {
    kind: 'melee',
    cooldown: 0.38,
    windup: 0.07,
    recovery: 0.16,
    coef: 1,
    range: 26,
    arc: 130,
    knockback: 90,
    moveMult: 0.45,
  },
  bash: {
    kind: 'dash',
    cooldown: 4,
    windup: 0.05,
    recovery: 0.2,
    coef: 1.2,
    range: 14,
    knockback: 170,
    moveMult: 0,
    dashSpeed: 270,
    dashTime: 0.18,
    status: { kind: 'stun', time: 1.2, power: 0 },
  },
  whirlwind: {
    kind: 'spin',
    cooldown: 5,
    windup: 0.12,
    recovery: 0.25,
    coef: 1.6,
    range: 36,
    knockback: 150,
    moveMult: 0.3,
  },
  slam: {
    kind: 'slam',
    cooldown: 8,
    windup: 0.32,
    recovery: 0.3,
    coef: 2.2,
    range: 52,
    knockback: 120,
    moveMult: 0,
    light: [1, 0.75, 0.45],
    status: { kind: 'slow', time: 2.5, power: 0.5 },
  },
  // Companions
  cleave: {
    kind: 'melee',
    cooldown: 0.9,
    windup: 0.18,
    recovery: 0.25,
    coef: 1,
    range: 22,
    arc: 140,
    knockback: 70,
    moveMult: 0.3,
  },
  taunt: {
    kind: 'slam',
    cooldown: 9,
    windup: 0.3,
    recovery: 0.3,
    coef: 0.6,
    range: 56,
    knockback: 60,
    moveMult: 0,
    light: [1, 0.55, 0.3],
    taunt: true,
  },
  arrow: {
    kind: 'projectile',
    cooldown: 1.1,
    windup: 0.3,
    recovery: 0.2,
    coef: 1,
    range: 170,
    knockback: 30,
    moveMult: 0,
    projectileSpeed: 210,
    light: [0.9, 0.95, 0.7],
  },
  volley: {
    kind: 'projectile',
    cooldown: 7,
    windup: 0.45,
    recovery: 0.3,
    coef: 0.8,
    range: 170,
    knockback: 40,
    moveMult: 0,
    projectileSpeed: 200,
    count: 5,
    spread: 40,
    light: [0.9, 0.95, 0.7],
  },
  smite: {
    kind: 'projectile',
    cooldown: 1.5,
    windup: 0.4,
    recovery: 0.25,
    coef: 0.9,
    range: 150,
    knockback: 30,
    moveMult: 0,
    projectileSpeed: 150,
    light: [1, 0.9, 0.5],
    element: 'holy',
  },
  heal: {
    kind: 'heal',
    cooldown: 4,
    windup: 0.5,
    recovery: 0.3,
    coef: 2.2,
    range: 140,
    knockback: 0,
    moveMult: 0,
    light: [0.45, 1, 0.55],
    element: 'holy',
  },
  // Enemies
  claw: {
    kind: 'melee',
    cooldown: 1,
    windup: 0.3,
    recovery: 0.25,
    coef: 1,
    range: 16,
    arc: 110,
    knockback: 50,
    moveMult: 0,
    element: 'shadow',
  },
  bite: {
    kind: 'melee',
    cooldown: 1.3,
    windup: 0.4,
    recovery: 0.3,
    coef: 1,
    range: 14,
    arc: 100,
    knockback: 60,
    moveMult: 0,
  },
  firebolt: {
    kind: 'projectile',
    cooldown: 2.4,
    windup: 0.55,
    recovery: 0.3,
    coef: 1,
    range: 150,
    knockback: 40,
    moveMult: 0,
    projectileSpeed: 130,
    light: [1, 0.5, 0.15],
    status: { kind: 'burn', time: 2, power: 3 },
    element: 'fire',
  },
  charge: {
    kind: 'dash',
    cooldown: 4.5,
    windup: 0.75,
    recovery: 0.6,
    coef: 1.4,
    range: 14,
    knockback: 220,
    moveMult: 0,
    dashSpeed: 230,
    dashTime: 0.5,
  },
})

export type SkillId = keyof typeof SKILLS
