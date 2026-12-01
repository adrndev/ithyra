import type { Rng } from '../rng/rng'
import type { SkillDef, SkillId } from '../data/skills'

export interface Stats {
  level: number
  maxHp: number
  /** Base damage range per hit, before skill coefficient. */
  damage: readonly [number, number]
  armor: number
  critChance: number
  critMult: number
  /** Walk speed, px/s. */
  speed: number
}

/** Stats plus the modifiers gear and attributes can add (enemies get zeros). */
export interface CombatStats extends Stats {
  /** Fraction of damage dealt healed back. */
  lifeSteal: number
  hpRegen: number
  /** Cooldown reduction fraction. */
  cdr: number
  /** Burn damage per second applied on hit (0 = none). */
  burnOnHit: number
  magicFind: number
  goldFind: number
  lightRadius: number
  /** Per-skill multipliers, and talent runes that rewrite the skill (`patch`). */
  skill: Partial<Record<SkillId, { cd: number; dmg: number; patch?: Partial<SkillDef> }>>
  /** Damage multiplier against a unit kind (bestiary). */
  vs?: Partial<Record<string, number>>
}

export const combatStats = (s: Stats): CombatStats => ({
  ...s,
  lifeSteal: 0,
  hpRegen: 0,
  cdr: 0,
  burnOnHit: 0,
  magicFind: 0,
  goldFind: 0,
  lightRadius: 0,
  skill: {},
})

/** Fraction of damage blocked by armor; scales with attacker level so armor never caps out. */
export const mitigation = (armor: number, attackerLevel: number) =>
  armor / (armor + 50 * attackerLevel)

export function rollDamage(att: Stats, def: Stats, coef: number, rng: Rng) {
  const crit = rng.chance(att.critChance)
  const raw = rng.range(att.damage[0], att.damage[1]) * coef * (crit ? att.critMult : 1)
  return { amount: Math.max(1, Math.round(raw * (1 - mitigation(def.armor, att.level)))), crit }
}
