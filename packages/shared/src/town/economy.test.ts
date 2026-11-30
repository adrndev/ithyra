import { describe, expect, it } from 'vitest'
import { addToBag, computeStats, createCharacter } from '../character/character'
import { createRng } from '../rng/rng'
import { generateItem } from '../items/items'
import {
  buyBack,
  buyItem,
  itemValue,
  MAX_UPGRADE,
  salvageItem,
  sellItem,
  sellPrice,
  upgradeItem,
  vendorStock,
} from './economy'

describe('economy', () => {
  it('buys, sells at 25%, buys back, and refuses without gold or space', () => {
    const c = createCharacter()
    const stock = vendorStock('2026-11-30', 3)
    expect(stock).toHaveLength(8)
    expect(buyItem(c, stock, 0)).toBe(false) // broke
    c.gold = 10_000
    const item = stock[0]!
    expect(buyItem(c, stock, 0)).toBe(true)
    expect(c.gold).toBe(10_000 - itemValue(item))
    const slot = c.bag.indexOf(item)
    expect(sellItem(c, slot)).toBe(true)
    expect(c.gold).toBe(10_000 - itemValue(item) + sellPrice(item))
    expect(c.buyback[0]).toBe(item)
    expect(buyBack(c, 0)).toBe(true)
    expect(c.bag).toContain(item)
  })

  it('salvages into scrap and upgrades up to +5, raising stats', () => {
    const c = createCharacter()
    const rng = createRng('eco')
    addToBag(c, generateItem(rng, { ilvl: 5, rarity: 'epic' }))
    expect(salvageItem(c, 0)).toBe(8)
    expect(c.scrap).toBe(8)
    c.scrap = 1000
    c.gold = 100_000
    const sword = c.equipment.mainHand!
    const before = computeStats(c).damage[1]
    for (let i = 0; i < MAX_UPGRADE; i++) expect(upgradeItem(c, sword)).toBe(true)
    expect(upgradeItem(c, sword)).toBe(false) // capped
    expect(sword.upgrade).toBe(5)
    expect(computeStats(c).damage[1]).toBeGreaterThan(before)
  })
})
