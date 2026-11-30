import { describe, expect, it } from 'vitest'
import { createCharacter, computeStats, turnInQuest } from '../character/character'
import { QUESTS } from '../data/quests'
import {
  canRankTalent,
  companionStats,
  dismissCompanion,
  equipCompanion,
  gainBond,
  gainCompanionXp,
  giveGift,
  hireMercenary,
  rankTalent,
  refreshTavern,
  rollMercenaries,
  toggleParty,
} from './companions'
import { generateItem } from '../items/items'
import { createRng } from '../rng/rng'

describe('companions', () => {
  it('tavern rolls the same mercs per day; hiring costs gold and fills the party', () => {
    expect(rollMercenaries('2026-01-01', 5)).toEqual(rollMercenaries('2026-01-01', 5))
    const c = createCharacter()
    refreshTavern(c, '2026-01-01')
    const m = c.tavern.list[0]!
    expect(hireMercenary(c, 0)).toBeNull() // broke
    c.gold = 10_000
    expect(hireMercenary(c, 0)!.id).toBe(m.id)
    expect(c.party).toEqual([m.id])
    expect(c.tavern.list).toHaveLength(2)
    hireMercenary(c, 0)
    hireMercenary(c, 0)
    expect(c.party).toHaveLength(2) // party is full; the third waits in the roster
    expect(toggleParty(c, c.companions[2]!.id)).toBe(false)
    expect(dismissCompanion(c, c.companions[0]!.id)).toBe(true)
    expect(c.party).toHaveLength(1)
  })

  it('levels, talents with tier gates, gear and bond all change stats', () => {
    const c = createCharacter()
    c.gold = 10_000
    refreshTavern(c, 'd')
    const m = hireMercenary(c, 0)! // fighter
    const s0 = companionStats(m)
    gainCompanionXp(m, 1e9, 4)
    expect(m.level).toBe(4) // capped at the player's level
    expect(canRankTalent(m, 'execute')).toBe(false) // tier 2 needs 4 points in branch
    expect(rankTalent(m, 'edge')).toBe(true)
    const s1 = companionStats(m)
    expect(s1.maxHp).toBeGreaterThan(s0.maxHp)
    expect(s1.damage[1]).toBeGreaterThan(s0.damage[1])
    c.bag[0] = {
      id: 's',
      base: 'iron_sword',
      rarity: 'common',
      ilvl: 5,
      name: 'Iron Sword',
      affixes: [],
    }
    expect(equipCompanion(c, m.id, 0)).toBe(true)
    expect(companionStats(m).damage[1]).toBeGreaterThan(s1.damage[1])
    c.bag[1] = generateItem(createRng(2), { ilvl: 5, rarity: 'epic' })
    expect(giveGift(c, m.id, 1)).toBe(1)
    expect(c.bag[1]).toBeNull()
    expect(gainBond(m, 10_000)).toBe(9)
    expect(companionStats(m).maxHp).toBeGreaterThan(companionStats({ ...m, bond: 0 }).maxHp)
  })

  it('story companion joins via quest turn-in; party traits buff the player', () => {
    const c = createCharacter()
    const q = QUESTS.find((x) => x.id === 'c2')!
    c.quests.c2 = { step: 1, progress: 0, status: 'complete' }
    const mf0 = computeStats(c).magicFind
    const res = turnInQuest(c, q, 's')!
    expect(res.companion?.name).toBe('Lys')
    expect(c.party).toEqual(['lys'])
    c.companions[0]!.traits.push('lucky')
    expect(computeStats(c).magicFind).toBe(mf0 + 10)
  })
})
