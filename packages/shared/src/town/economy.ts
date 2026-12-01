import { BASES, type Rarity, type WeaponKind } from '../data/items'
import { generateItem, type Item } from '../items/items'
import { createRng } from '../rng/rng'
import { addToBag, type Character } from '../character/character'

const RARITY_VALUE: Record<Rarity, number> = {
  common: 1,
  uncommon: 2.5,
  rare: 6,
  epic: 14,
  legendary: 35,
  set: 28,
  mythic: 90,
}
const SCRAP: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 4,
  epic: 8,
  legendary: 15,
  set: 12,
  mythic: 40,
}
export const MAX_UPGRADE = 5
export const POTION_PRICE = 25
const BUYBACK_SIZE = 10

/** Base worth of an item; vendors buy at 25% and sell at 100%. */
export const itemValue = (it: Item) =>
  Math.round(8 * RARITY_VALUE[it.rarity] * (1 + it.ilvl * 0.15) * (1 + (it.upgrade ?? 0) * 0.25))
export const sellPrice = (it: Item) => Math.max(1, Math.round(itemValue(it) * 0.25))
export const scrapFor = (it: Item) => SCRAP[it.rarity] * (1 + (it.upgrade ?? 0))
export const upgradeCost = (it: Item) => {
  const n = (it.upgrade ?? 0) + 1
  return { scrap: 3 * n * n, gold: 40 * n * n }
}

/** Vendor stock for a day: fresh every dawn, scaled to the buyer's level. */
export function vendorStock(day: string, level: number, weapons?: readonly WeaponKind[]): Item[] {
  const rng = createRng(`stock:${day}`)
  const rarities: Rarity[] = [
    'common',
    'uncommon',
    'uncommon',
    'uncommon',
    'rare',
    'rare',
    'uncommon',
    'rare',
  ]
  return rarities.map((rarity) =>
    generateItem(rng, { ilvl: Math.max(1, level + rng.int(-1, 1)), rarity, weapons }),
  )
}

export function buyItem(c: Character, stock: Item[], i: number): boolean {
  const it = stock[i]
  if (!it || c.gold < itemValue(it) || !addToBag(c, it)) return false
  c.gold -= itemValue(it)
  stock.splice(i, 1)
  return true
}

export function buyPotion(c: Character): boolean {
  if (c.gold < POTION_PRICE) return false
  c.gold -= POTION_PRICE
  c.potions++
  return true
}

export function sellItem(c: Character, bagIndex: number): boolean {
  const it = c.bag[bagIndex]
  if (!it) return false
  c.gold += sellPrice(it)
  c.bag[bagIndex] = null
  c.buyback.unshift(it)
  c.buyback.length = Math.min(c.buyback.length, BUYBACK_SIZE)
  return true
}

/** Buy back a sold item for what the vendor paid. */
export function buyBack(c: Character, i: number): boolean {
  const it = c.buyback[i]
  if (!it || c.gold < sellPrice(it) || !addToBag(c, it)) return false
  c.gold -= sellPrice(it)
  c.buyback.splice(i, 1)
  return true
}

export function salvageItem(c: Character, bagIndex: number): number {
  const it = c.bag[bagIndex]
  if (!it) return 0
  const scrap = scrapFor(it)
  c.scrap += scrap
  c.bag[bagIndex] = null
  return scrap
}

/** +1 upgrade on a bag or equipped item: more stats and value, costs scrap and gold. */
export function upgradeItem(c: Character, it: Item): boolean {
  const cost = upgradeCost(it)
  if ((it.upgrade ?? 0) >= MAX_UPGRADE || c.scrap < cost.scrap || c.gold < cost.gold) return false
  c.scrap -= cost.scrap
  c.gold -= cost.gold
  it.upgrade = (it.upgrade ?? 0) + 1
  return true
}

/** Display name including the upgrade level, e.g. "Iron Sword +2". */
export const itemTitle = (it: Item) => `${it.name}${it.upgrade ? ` +${it.upgrade}` : ''}`
export const baseName = (it: Item) => BASES[it.base].name
