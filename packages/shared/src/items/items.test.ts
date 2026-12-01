import { describe, expect, it } from 'vitest'
import { createRng } from '../rng/rng'
import { AFFIXES, BASES, RARITY, type Rarity } from '../data/items'
import { generateItem, PITY_START, rollRarity, type LootLuck } from './items'

describe('generateItem', () => {
  it('respects rarity affix counts, slot affix rules, item-level tiers and base levels over many rolls', () => {
    const rng = createRng('items')
    const counts: Partial<Record<Rarity, number>> = {}
    for (let i = 0; i < 20_000; i++) {
      const ilvl = rng.int(1, 20)
      const item = generateItem(rng, { ilvl })
      counts[item.rarity] = (counts[item.rarity] ?? 0) + 1
      const base = BASES[item.base]
      expect(base.level).toBeLessThanOrEqual(ilvl)
      const [, hi] = RARITY[item.rarity].affixes
      expect(item.affixes.length).toBeLessThanOrEqual(hi)
      expect(new Set(item.affixes.map((a) => a.stat)).size).toBe(item.affixes.length) // no duplicate stats
      for (const a of item.affixes) {
        const def = AFFIXES.find((d) => d.stat === a.stat)!
        expect(def.slots === 'any' || def.slots.includes(base.slot)).toBe(true)
        const tier = def.tiers[a.tier - 1]!
        expect(tier[0]).toBeLessThanOrEqual(ilvl)
        expect(a.value).toBeGreaterThanOrEqual(tier[1] - 0.05)
        expect(a.value).toBeLessThanOrEqual(tier[2] + 0.05)
      }
    }
    // Rough distribution: commons dominate, legendaries are rare but exist.
    expect(counts.common! / 20_000).toBeGreaterThan(0.5)
    expect(counts.legendary ?? 0).toBeGreaterThan(20)
    expect((counts.legendary ?? 0) / 20_000).toBeLessThan(0.01)
  })

  it('names magic items from their affixes and keeps legendary names', () => {
    const rng = createRng('names')
    const rare = generateItem(rng, { ilvl: 10, rarity: 'rare' })
    expect(rare.name).toContain(BASES[rare.base].name)
    expect(rare.name).not.toBe(BASES[rare.base].name)
    const leg = generateItem(rng, { ilvl: 10, rarity: 'legendary' })
    expect(leg.legendary).toBeDefined()
    const set = generateItem(rng, { ilvl: 10, rarity: 'set' })
    expect(set.set?.id).toBe('ashen')
  })
})

describe('rollRarity', () => {
  it('magic find raises non-common odds; pity guarantees legendaries eventually', () => {
    const share = (mf: number) => {
      const rng = createRng('mf')
      const luck: LootLuck = { legendaryPity: 0 }
      let magic = 0
      for (let i = 0; i < 20_000; i++) if (rollRarity(rng, mf, luck) !== 'common') magic++
      return magic / 20_000
    }
    expect(share(100)).toBeGreaterThan(share(0) + 0.1)

    const rng = createRng('pity')
    const luck: LootLuck = { legendaryPity: 0 }
    let longest = 0
    let streak = 0
    for (let i = 0; i < 50_000; i++) {
      streak = rollRarity(rng, 0, luck) === 'legendary' ? 0 : streak + 1
      longest = Math.max(longest, streak)
    }
    expect(longest).toBeLessThan(PITY_START + 250)
  })
})

describe('Phase 10 loot', () => {
  it('higher item levels bring tier 2-3 bases; class-smart drops favor usable weapons', () => {
    const rng = createRng('tiers')
    const weaponOf = (b: string) => (BASES[b as keyof typeof BASES] as { weapon?: string }).weapon
    let high = 0
    let usable = 0
    let weapons = 0
    for (let i = 0; i < 600; i++) {
      const it = generateItem(rng, { ilvl: 26, rarity: 'rare', weapons: ['bow'] })
      if (BASES[it.base].level >= 14) high++
      const w = weaponOf(it.base)
      if (w) {
        weapons++
        if (w === 'bow') usable++
      }
    }
    expect(high).toBeGreaterThan(200)
    // 60% of drops are class-smart: usable weapons about double from ~25% to ~50%
    expect(usable / weapons).toBeGreaterThan(0.4)
  })
})
