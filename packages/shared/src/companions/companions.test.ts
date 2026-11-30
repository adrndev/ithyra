import { describe, expect, it } from 'vitest'
import { createCharacter, computeStats, turnInQuest } from '../character/character'
import { QUESTS } from '../data/quests'
import { COMPANIONS, DUPLICATE_SHARDS } from '../data/companions'
import {
  buyCompanion,
  canRankTalent,
  equipCompanion,
  followerMods,
  gainBond,
  gainCompanionXp,
  giveGift,
  rankTalent,
  shopCompanions,
  tameable,
  toggleParty,
  unlockCompanion,
} from './companions'
import { generateItem } from '../items/items'
import { createRng } from '../rng/rng'

describe('companion collection', () => {
  it('every catalog entry has a way to get it; shops price in their currency', () => {
    for (const d of Object.values(COMPANIONS)) expect(d.source.kind).toBeTruthy()
    expect(shopCompanions('innkeeper').map(([id]) => id)).toEqual([
      'edda',
      'corwin',
      'jory',
      'wisp',
    ])
    expect(tameable('slime')).toBe('slimeling')
    const c = createCharacter()
    expect(buyCompanion(c, 'owl')).toBeNull() // no scrap
    c.scrap = 100
    expect(buyCompanion(c, 'owl')!.id).toBe('owl')
    expect(c.scrap).toBe(20)
    expect(buyCompanion(c, 'owl')).toBeNull() // already owned
    expect(buyCompanion(c, 'brann')).toBeNull() // quest only
  })

  it('unlocks join the party up to two; duplicates become Rift Shards; toggling swaps', () => {
    const c = createCharacter()
    unlockCompanion(c, 'wisp')
    unlockCompanion(c, 'bat')
    unlockCompanion(c, 'boneling')
    expect(c.party).toEqual(['wisp', 'bat'])
    expect(unlockCompanion(c, 'bat')).toBeNull()
    expect(c.shards).toBe(DUPLICATE_SHARDS)
    expect(toggleParty(c, 'boneling')).toBe(true)
    expect(c.party).toEqual(['bat', 'boneling'])
  })

  it('level, talents (tier-gated), half of the gear and bond all become player bonuses', () => {
    const c = createCharacter()
    const m = unlockCompanion(c, 'edda')! // damage aura
    expect(followerMods(m)[0]).toEqual({ damagePct: 1 })
    gainCompanionXp(m, 1e9, 4)
    expect(m.level).toBe(4) // capped at the player's level
    expect(followerMods(m)[0]).toEqual({ damagePct: 4 })
    expect(canRankTalent(m, 'execute')).toBe(false) // tier 2 needs 4 points in its branch
    expect(rankTalent(m, 'edge')).toBe(true)
    expect(followerMods(m)).toContainEqual({ damagePct: 3 })
    c.bag[0] = {
      id: 's',
      base: 'iron_sword',
      rarity: 'uncommon',
      ilvl: 5,
      name: 'Keen Iron Sword',
      affixes: [{ stat: 'magicFind', value: 20, tier: 1 }],
    }
    const mf = computeStats(c).magicFind
    expect(equipCompanion(c, m.id, 0)).toBe(true)
    expect(computeStats(c).magicFind).toBe(mf + 10) // half of the companion's gear
    c.bag[1] = generateItem(createRng(2), { ilvl: 5, rarity: 'epic' })
    expect(giveGift(c, m.id, 1)).toBe(1)
    const hp = computeStats(c).maxHp
    expect(gainBond(m, 10_000)).toBe(9)
    expect(computeStats(c).maxHp).toBeGreaterThan(hp) // bond perks
  })

  it('story companion joins via quest turn-in; its traits buff the player', () => {
    const c = createCharacter()
    const q = QUESTS.find((x) => x.id === 'c2')!
    c.quests.c2 = { step: 1, progress: 0, status: 'complete' }
    const crit = computeStats(c).critChance
    const res = turnInQuest(c, q, 's')!
    expect(res.companion?.id).toBe('lys')
    expect(c.party).toEqual(['lys'])
    expect(computeStats(c).critChance).toBeGreaterThan(crit) // keen trait + crit aura
  })
})
