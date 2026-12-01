import { describe, expect, it } from 'vitest'
import {
  addSigil,
  betterRun,
  isGuardianFloor,
  isoWeek,
  maxDifficulty,
  paragonPoints,
  riftBiome,
  rollSigil,
  runMods,
  spendParagon,
  weeklyContracts,
} from './endgame'
import { difficulty, SIGIL_CAP } from '../data/endgame'
import {
  computeStats,
  createCharacter,
  gainXp,
  MAX_LEVEL,
  turnInQuest,
  xpBar,
} from '../character/character'
import { createRng } from '../rng/rng'
import { generateItem } from '../items/items'
import { acceptQuest, questEvent } from '../quests/quests'

describe('difficulty & run mods', () => {
  it('scales up monotonically and unlocks by level', () => {
    for (let t = 1; t < 19; t++) {
      expect(difficulty(t).hp).toBeGreaterThan(difficulty(t - 1).hp)
      expect(difficulty(t).mf).toBeGreaterThanOrEqual(difficulty(t - 1).mf)
    }
    expect(difficulty(3).name).toBe('Torment I')
    expect(difficulty(18).name).toBe('Torment XVI')
    expect(maxDifficulty(1)).toBe(1)
    expect(maxDifficulty(30)).toBe(3)
    expect(maxDifficulty(60)).toBe(18)
  })

  it('stacks sigil mods and rift floors on top of the difficulty', () => {
    const base = runMods({ difficulty: 2 })
    const m = runMods({ difficulty: 2, sigil: ['fortified', 'barren'], riftFloor: 3 })
    expect(m.hp).toBeCloseTo(base.hp * 1.6 * 1.09 ** 2)
    expect(m.noRegen).toBe(true)
    expect(m.mf).toBeGreaterThan(base.mf + 25)
  })
})

describe('sigils', () => {
  it('rolls 1–3 distinct mods and caps the pouch', () => {
    const rng = createRng('s')
    const c = { sigils: [] as ReturnType<typeof rollSigil>[] }
    for (let i = 0; i < 40; i++) {
      const s = rollSigil(rng, 60)
      expect(new Set(s.mods).size).toBe(s.mods.length)
      expect(s.mods.length).toBeGreaterThanOrEqual(1)
      expect(s.mods.length).toBeLessThanOrEqual(3)
      addSigil(c, s)
    }
    expect(c.sigils.length).toBe(SIGIL_CAP)
  })
})

describe('rift', () => {
  it('guardians every 5 floors, biomes rotate, deeper beats faster', () => {
    expect([4, 5, 10].map(isGuardianFloor)).toEqual([false, true, true])
    expect([1, 5, 6, 11, 16].map(riftBiome)).toEqual(['crypt', 'crypt', 'cave', 'temple', 'crypt'])
    expect(betterRun({ floor: 8, time: 900 }, { floor: 7, time: 100 })).toBe(true)
    expect(betterRun({ floor: 7, time: 200 }, { floor: 7, time: 100 })).toBe(false)
    expect(betterRun({ floor: 1, time: 1 }, null)).toBe(true)
  })
})

describe('paragon', () => {
  it('xp past the cap becomes paragon levels and points that add stats', () => {
    const c = createCharacter('p')
    while (c.level < MAX_LEVEL) gainXp(c, xpBar(c))
    expect(c.paragon.level).toBe(0)
    gainXp(c, xpBar(c) * 2.5) // bar grows a little per level, so this is 2 levels
    expect(c.paragon.level).toBe(2)
    const before = computeStats(c)
    expect(spendParagon(c.paragon, 'p_dmg')).toBe(true)
    expect(spendParagon(c.paragon, 'p_primary')).toBe(true)
    expect(spendParagon(c.paragon, 'p_dmg')).toBe(false)
    expect(paragonPoints(c.paragon)).toBe(0)
    expect(computeStats(c).damage[1]).toBeGreaterThan(before.damage[1])
  })
})

describe('mythic items', () => {
  it('legendaries can upgrade to mythics with perfect rolls and an extra affix', () => {
    const rng = createRng('m')
    const it = generateItem(rng, { ilvl: 60, rarity: 'legendary', mythic: 1 })
    expect(it.rarity).toBe('mythic')
    expect(it.legendary).toBeDefined()
    expect(it.affixes.length).toBe(4)
    const plain = generateItem(rng, { ilvl: 60, rarity: 'legendary' })
    expect(plain.rarity).toBe('legendary')
  })
})

describe('weekly contracts', () => {
  it('same contracts for the whole week; completing one pays a Rift Cache', () => {
    expect(isoWeek(new Date('2026-12-01'))).toBe('2026-W49')
    expect(isoWeek(new Date('2026-12-06'))).toBe('2026-W49')
    expect(isoWeek(new Date('2026-12-07'))).toBe('2026-W50')
    const a = weeklyContracts('2026-W49', 40)
    expect(a).toEqual(weeklyContracts('2026-W49', 40))
    expect(a.length).toBe(3)
    expect(a[0]!.objectives[0]!.type).toBe('rift')

    const c = createCharacter('w')
    c.level = 40
    const q = a[0]!
    acceptQuest(c, q)
    questEvent(c, a, { type: 'rift', floor: 50 })
    expect(c.quests[q.id]!.status).toBe('complete')
    const r = turnInQuest(c, q, 'seed')!
    expect(
      r.cache!.some((i) => i.rarity === 'legendary' || i.rarity === 'mythic' || i.rarity === 'set'),
    ).toBe(true)
    expect(c.shards).toBeGreaterThan(0)
  })
})
