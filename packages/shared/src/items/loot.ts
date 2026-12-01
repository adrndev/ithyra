import type { Rng } from '../rng/rng'
import { RARITIES, type Rarity, type WeaponKind } from '../data/items'
import { generateItem, type Item, type LootLuck } from './items'
import type { CompanionId } from '../data/companions'
import { rollSigil, type Sigil } from '../endgame/endgame'

export interface LootDef {
  /** Chance to drop an item (rolled `items` times). */
  item: number
  items?: number
  /** The first item is at least this rare (bosses, mimics, chests). */
  minRarity?: Rarity
  gold: readonly [number, number]
  potion: number
  /** A rare companion drop (data/companions). */
  companion?: { id: CompanionId; chance: number }
  /** Rift Shards dropped, [min, max] (elites, events). */
  shards?: readonly [number, number]
  /** Chance to drop a Rift Sigil. */
  sigil?: number
}

export type LootDrop =
  | { kind: 'item'; item: Item }
  | { kind: 'gold'; amount: number }
  | { kind: 'potion' }
  | { kind: 'companion'; id: CompanionId }
  | { kind: 'shards'; amount: number }
  | { kind: 'sigil'; sigil: Sigil }

export function rollLoot(
  rng: Rng,
  def: LootDef,
  level: number,
  magicFind: number,
  goldFind: number,
  luck: LootLuck,
  weapons?: readonly WeaponKind[],
  mythic = 0,
): LootDrop[] {
  const out: LootDrop[] = []
  for (let n = 0; n < (def.items ?? 1); n++) {
    if (!rng.chance(def.item)) continue
    let item = generateItem(rng, { ilvl: level, magicFind, luck, weapons, mythic })
    if (n === 0 && def.minRarity && RARITIES.indexOf(item.rarity) < RARITIES.indexOf(def.minRarity))
      item = generateItem(rng, { ilvl: level, luck, rarity: def.minRarity, weapons, mythic })
    out.push({ kind: 'item', item })
  }
  if (rng.chance(0.6)) {
    const amount = Math.round(
      rng.range(def.gold[0], def.gold[1]) * (1 + level * 0.15) * (1 + goldFind / 100),
    )
    if (amount > 0) out.push({ kind: 'gold', amount })
  }
  if (rng.chance(def.potion)) out.push({ kind: 'potion' })
  if (def.shards) out.push({ kind: 'shards', amount: rng.int(def.shards[0], def.shards[1]) })
  if (def.sigil && rng.chance(def.sigil)) out.push({ kind: 'sigil', sigil: rollSigil(rng, level) })
  if (def.companion && rng.chance(def.companion.chance))
    out.push({ kind: 'companion', id: def.companion.id })
  return out
}

/** Chest tiers: more items and a better guaranteed first item. */
export const CHESTS = {
  wooden: { item: 0.9, items: 2, gold: [5, 12], potion: 0.3 },
  iron: {
    item: 1,
    items: 3,
    minRarity: 'rare',
    gold: [10, 25],
    potion: 0.5,
    companion: { id: 'bat', chance: 0.04 },
  },
  gilded: {
    item: 1,
    items: 4,
    minRarity: 'epic',
    gold: [25, 50],
    potion: 0.8,
    shards: [3, 6],
    companion: { id: 'bat', chance: 0.08 },
  },
  /** Rift Cache: rift guardians and weekly contracts; a legendary is guaranteed. */
  cache: {
    item: 1,
    items: 4,
    minRarity: 'legendary',
    gold: [60, 120],
    potion: 1,
    shards: [8, 15],
    sigil: 0.5,
  },
} as const satisfies Record<string, LootDef>
export type ChestTier = keyof typeof CHESTS
