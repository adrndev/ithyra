import type { Status } from '../sim/status'
import type { Element } from '../world/weather'

/**
 * Every attack is a skill: windup (telegraph) → effect → recovery.
 * - melee: arc in front of the caster
 * - spin/slam: circle around the caster
 * - dash: caster rushes forward for `dashTime`, hitting each target once
 * - projectile: fires a bolt
 */
export interface SkillDef {
  id: string
  kind: 'melee' | 'spin' | 'slam' | 'dash' | 'projectile'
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
  /** Weather/night scale damage by element (world/weather.ts). Default physical. */
  element?: Element
  /** How the client draws its projectiles (default: a glowing bolt). */
  look?: 'bolt' | 'arrow' | 'knife'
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
  // Ranger: bow shots, a spread volley, a tumble, and a flare that lights the dark.
  shot: {
    kind: 'projectile',
    cooldown: 0.42,
    windup: 0.08,
    recovery: 0.12,
    coef: 0.9,
    range: 180,
    knockback: 40,
    moveMult: 0.6,
    projectileSpeed: 280,
    look: 'arrow',
  },
  multishot: {
    kind: 'projectile',
    cooldown: 4,
    windup: 0.14,
    recovery: 0.2,
    coef: 0.75,
    range: 160,
    knockback: 60,
    moveMult: 0.3,
    projectileSpeed: 260,
    count: 5,
    spread: 44,
    look: 'arrow',
  },
  tumble: {
    kind: 'dash',
    cooldown: 3.5,
    windup: 0.03,
    recovery: 0.12,
    coef: 0.6,
    range: 12,
    knockback: 80,
    moveMult: 0,
    dashSpeed: 300,
    dashTime: 0.16,
  },
  flare: {
    kind: 'projectile',
    cooldown: 7,
    windup: 0.2,
    recovery: 0.25,
    coef: 2,
    range: 170,
    knockback: 100,
    moveMult: 0.2,
    projectileSpeed: 170,
    light: [1, 0.55, 0.25],
    status: { kind: 'burn', time: 3, power: 4 },
    element: 'fire',
    look: 'arrow',
  },
  // Arcanist: every spell is a light source.
  spark: {
    kind: 'projectile',
    cooldown: 0.5,
    windup: 0.1,
    recovery: 0.12,
    coef: 0.95,
    range: 160,
    knockback: 30,
    moveMult: 0.5,
    projectileSpeed: 230,
    light: [0.55, 0.75, 1],
    element: 'lightning',
  },
  fireball: {
    kind: 'projectile',
    cooldown: 3,
    windup: 0.28,
    recovery: 0.25,
    coef: 2.1,
    range: 170,
    knockback: 120,
    moveMult: 0.2,
    projectileSpeed: 170,
    light: [1, 0.5, 0.15],
    status: { kind: 'burn', time: 3, power: 5 },
    element: 'fire',
  },
  frost_nova: {
    kind: 'slam',
    cooldown: 7,
    windup: 0.2,
    recovery: 0.3,
    coef: 1.5,
    range: 58,
    knockback: 130,
    moveMult: 0,
    light: [0.6, 0.85, 1],
    status: { kind: 'slow', time: 3, power: 0.6 },
    element: 'frost',
  },
  arc_burst: {
    kind: 'projectile',
    cooldown: 5,
    windup: 0.18,
    recovery: 0.25,
    coef: 1.1,
    range: 140,
    knockback: 60,
    moveMult: 0.2,
    projectileSpeed: 210,
    count: 3,
    spread: 30,
    light: [0.75, 0.6, 1],
    element: 'lightning',
  },
  // Shade: fast blades, a shadow dash, a ring of knives and a finisher.
  stab: {
    kind: 'melee',
    cooldown: 0.3,
    windup: 0.05,
    recovery: 0.12,
    coef: 0.85,
    range: 22,
    arc: 90,
    knockback: 40,
    moveMult: 0.6,
  },
  shadowstep: {
    kind: 'dash',
    cooldown: 3.5,
    windup: 0.04,
    recovery: 0.12,
    coef: 1.4,
    range: 14,
    knockback: 90,
    moveMult: 0,
    dashSpeed: 340,
    dashTime: 0.16,
    element: 'shadow',
  },
  fan_of_knives: {
    kind: 'projectile',
    cooldown: 5,
    windup: 0.1,
    recovery: 0.2,
    coef: 0.8,
    range: 90,
    knockback: 50,
    moveMult: 0.3,
    projectileSpeed: 220,
    count: 8,
    spread: 315,
    element: 'shadow',
    look: 'knife',
  },
  eviscerate: {
    kind: 'melee',
    cooldown: 7,
    windup: 0.16,
    recovery: 0.25,
    coef: 3,
    range: 24,
    arc: 110,
    knockback: 140,
    moveMult: 0,
    status: { kind: 'stun', time: 0.6, power: 0 },
    element: 'shadow',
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
