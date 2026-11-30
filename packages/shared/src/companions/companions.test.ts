import { describe, expect, it } from 'vitest'
import { createCharacter, computeStats, turnInQuest } from '../character/character'
import { QUESTS } from '../data/quests'
import {
  canRankTalent,
  followerMods,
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
    // One follower at a time: the newcomer waits in the roster until called.
    expect(c.party).toEqual([m.id])
    const other = c.companions[1]!.id
    expect(toggleParty(c, other)).toBe(true) // takes over following
    expect(c.party).toEqual([other])
    expect(dismissCompanion(c, other)).toBe(true)
    expect(c.party).toEqual([])
  })

  it('level, talents (tier-gated), half of the gear and bond all become player bonuses', () => {
    const c = createCharacter()
    c.gold = 10_000
    refreshTavern(c, 'd')
    const m = hireMercenary(c, 0)! // sellsword: damage aura
    m.traits = []
    expect(followerMods(m)[0]).toEqual({ damagePct: m.level })
    gainCompanionXp(m, 1e9, 4)
    expect(m.level).toBe(4) // capped at the player's level
    expect(followerMods(m)[0]).toEqual({ damagePct: 4 }) // aura grows with level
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
    expect(computeStats(c).magicFind).toBe(mf + 10) // half of the follower's gear
    c.bag[1] = generateItem(createRng(2), { ilvl: 5, rarity: 'epic' })
    expect(giveGift(c, m.id, 1)).toBe(1)
    expect(c.bag[1]).toBeNull()
    const hp = computeStats(c).maxHp
    expect(gainBond(m, 10_000)).toBe(9)
    expect(computeStats(c).maxHp).toBeGreaterThan(hp) // bond perks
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
