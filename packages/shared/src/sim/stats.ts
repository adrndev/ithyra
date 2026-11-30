import type { Rng } from '../rng/rng'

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

/** Fraction of damage blocked by armor; scales with attacker level so armor never caps out. */
export const mitigation = (armor: number, attackerLevel: number) =>
  armor / (armor + 50 * attackerLevel)

export function rollDamage(att: Stats, def: Stats, coef: number, rng: Rng) {
  const crit = rng.chance(att.critChance)
  const raw = rng.range(att.damage[0], att.damage[1]) * coef * (crit ? att.critMult : 1)
  return { amount: Math.max(1, Math.round(raw * (1 - mitigation(def.armor, att.level)))), crit }
}
