import type { Rng } from '../rng/rng'
import { generateItem, type Item, type LootLuck } from './items'

export interface LootDef {
  /** Chance to drop an item. */
  item: number
  gold: readonly [number, number]
  potion: number
}

export type LootDrop =
  { kind: 'item'; item: Item } | { kind: 'gold'; amount: number } | { kind: 'potion' }

export function rollLoot(
  rng: Rng,
  def: LootDef,
  level: number,
  magicFind: number,
  goldFind: number,
  luck: LootLuck,
): LootDrop[] {
  const out: LootDrop[] = []
  if (rng.chance(def.item))
    out.push({ kind: 'item', item: generateItem(rng, { ilvl: level, magicFind, luck }) })
  if (rng.chance(0.6)) {
    const amount = Math.round(
      rng.range(def.gold[0], def.gold[1]) * (1 + level * 0.15) * (1 + goldFind / 100),
    )
    if (amount > 0) out.push({ kind: 'gold', amount })
  }
  if (rng.chance(def.potion)) out.push({ kind: 'potion' })
  return out
}
