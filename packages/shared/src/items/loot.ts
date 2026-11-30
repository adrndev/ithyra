import type { Rng } from '../rng/rng'
import { RARITIES, type Rarity } from '../data/items'
import { generateItem, type Item, type LootLuck } from './items'

export interface LootDef {
  /** Chance to drop an item (rolled `items` times). */
  item: number
  items?: number
  /** The first item is at least this rare (bosses, mimics, chests). */
  minRarity?: Rarity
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
  for (let n = 0; n < (def.items ?? 1); n++) {
    if (!rng.chance(def.item)) continue
    let item = generateItem(rng, { ilvl: level, magicFind, luck })
    if (n === 0 && def.minRarity && RARITIES.indexOf(item.rarity) < RARITIES.indexOf(def.minRarity))
      item = generateItem(rng, { ilvl: level, luck, rarity: def.minRarity })
    out.push({ kind: 'item', item })
  }
  if (rng.chance(0.6)) {
    const amount = Math.round(
      rng.range(def.gold[0], def.gold[1]) * (1 + level * 0.15) * (1 + goldFind / 100),
    )
    if (amount > 0) out.push({ kind: 'gold', amount })
  }
  if (rng.chance(def.potion)) out.push({ kind: 'potion' })
  return out
}

/** Chest tiers: more items and a better guaranteed first item. */
export const CHESTS = {
  wooden: { item: 0.9, items: 2, gold: [5, 12], potion: 0.3 },
  iron: { item: 1, items: 3, minRarity: 'rare', gold: [10, 25], potion: 0.5 },
  gilded: { item: 1, items: 4, minRarity: 'epic', gold: [25, 50], potion: 0.8 },
} as const satisfies Record<string, LootDef>
export type ChestTier = keyof typeof CHESTS
