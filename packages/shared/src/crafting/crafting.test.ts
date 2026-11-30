import { describe, expect, it } from 'vitest'
import { createCharacter, computeStats } from '../character/character'
import { FISH, RECIPES } from '../data/crafting'
import { createRng } from '../rng/rng'
import type { Item } from '../items/items'
import { itemMods } from '../items/items'
import {
  addSocket,
  applyBuff,
  canCraft,
  checkAchievements,
  craft,
  createReel,
  gather,
  insertGem,
  pruneBuffs,
  recordCatch,
  recordKill,
  reforge,
  removeGem,
  rollFish,
  setTitle,
  stepReel,
  upgradeTool,
} from './crafting'

const sword = (): Item => ({
  id: 's',
  base: 'iron_sword',
  rarity: 'rare',
  ilvl: 10,
  name: 'Sword',
  affixes: [
    { stat: 'damage', value: 5, tier: 2 },
    { stat: 'critChance', value: 3, tier: 1 },
  ],
})

describe('gathering & tools', () => {
  it('gives materials scaled by the tool, gates by profession level, levels the profession', () => {
    const c = createCharacter()
    expect(gather(c, 'iron_vein', createRng(1), false)).toMatchObject({ ok: false })
    const r = gather(c, 'copper_vein', createRng(1), false)
    expect(r.ok && r.drops[0]![0]).toBe('copper_ore')
    expect(c.materials.copper_ore).toBeGreaterThanOrEqual(1)
    expect(c.counters.gathered).toBe(1)
    // Moonpetal doubles at night.
    c.professions.herbalism.level = 3
    const day = gather(c, 'moonpetal', createRng(5), false)
    const night = gather(c, 'moonpetal', createRng(5), true)
    expect(night.ok && day.ok && night.drops[0]![1]).toBe(day.ok && day.drops[0]![1] * 2)
    // Tool upgrade costs gold and materials.
    Object.assign(c, { gold: 1000 })
    c.materials = { copper_ore: 10, oak_log: 10 }
    expect(upgradeTool(c, 'pickaxe')).toBe(true)
    expect(c.tools.pickaxe).toBe(2)
    expect(c.materials.copper_ore).toBe(6)
  })
})

describe('fishing', () => {
  it('weather/time fish only bite in their conditions; the reel can be won by tracking the fish', () => {
    const seen = (cond: { night: boolean; rain: boolean; storm: boolean }) => {
      const s = new Set<string>()
      for (let i = 0; i < 400; i++) s.add(rollFish(createRng(i), cond, 10, 1).id)
      return s
    }
    const clearDay = seen({ night: false, rain: false, storm: false })
    expect(clearDay.has('moonfish') || clearDay.has('storm_eel') || clearDay.has('trout')).toBe(
      false,
    )
    const stormyNight = seen({ night: true, rain: true, storm: true })
    expect(stormyNight.has('storm_eel') && stormyNight.has('moonfish')).toBe(true)
    // Low level: only early fish.
    for (let i = 0; i < 100; i++)
      expect(
        FISH[rollFish(createRng(i), { night: true, rain: true, storm: true }, 1, 1).id]!.level,
      ).toBeLessThanOrEqual(1)

    // A player who holds whenever the fish is above the zone's middle lands a perch...
    const r = createReel('perch', 1, createRng(3))
    let out = null
    for (let i = 0; i < 60 * 30 && !out; i++)
      out = stepReel(r, r.fish > r.zone + r.size / 2, 1 / 60)
    expect(out).toBe('won')
    // ...and doing nothing loses it.
    const idle = createReel('perch', 1, createRng(3))
    let lost = null
    for (let i = 0; i < 60 * 30 && !lost; i++) lost = stepReel(idle, false, 1 / 60)
    expect(lost).toBe('lost')

    const c = createCharacter()
    recordCatch(c, 'perch', 0.6)
    recordCatch(c, 'perch', 0.9)
    expect(c.codex.fish.perch).toEqual({ count: 2, best: 0.9 })
    expect(c.materials.perch).toBe(2)
  })
})

describe('crafting & buffs', () => {
  it('crafts potions and elixirs from materials; one buff per slot; buffs feed stats and expire', () => {
    const c = createCharacter()
    expect(canCraft(c, 'health_potion')).toBe('Missing materials')
    c.materials = { sunroot: 6, moonpetal: 1, perch: 1 }
    const pots = c.potions
    expect(craft(c, 'health_potion', 0)).toBe(true)
    expect(c.potions).toBe(pots + 1)
    expect(canCraft(c, 'might')).toBe('Needs alchemy 2')
    c.professions.alchemy.level = 2
    const dmg = computeStats(c).damage[1]
    expect(craft(c, 'might', 100)).toBe(true)
    expect(computeStats(c).damage[1]).toBeGreaterThan(dmg)
    applyBuff(c, 'fortune', 100) // same slot: replaces Might
    expect(c.buffs.map((b) => b.id)).toEqual(['fortune'])
    expect(pruneBuffs(c, 100 + 601)).toBe(true)
    expect(c.buffs).toEqual([])
    // Gem cutting at the jeweler.
    c.materials.ruby_1 = 3
    c.gold = 100
    expect(craft(c, 'cut_ruby_2', 0)).toBe(true)
    expect(c.materials.ruby_2).toBe(1)
    expect(Object.keys(RECIPES).length).toBeGreaterThan(10)
  })
})

describe('blacksmith', () => {
  it('sockets take gems (which count as item stats), gems come back out, reforge swaps one affix', () => {
    const c = createCharacter()
    Object.assign(c, { gold: 5000, scrap: 500 })
    const it = sword()
    expect(addSocket(c, it)).toBe(true)
    expect(addSocket(c, it)).toBe(true)
    expect(addSocket(c, it)).toBe(false) // weapons: 2 max
    c.materials.ruby_3 = 1
    expect(insertGem(c, it, 0, 'ruby_3')).toBe(true)
    expect(itemMods(it)).toContainEqual({ damagePct: 7 })
    expect(removeGem(c, it, 0)).toBe(true)
    expect(c.materials.ruby_3).toBe(1)
    const before = it.affixes[1]!.stat
    expect(reforge(c, it, 1, createRng(9))).toBe(true)
    expect(it.affixes[1]!.stat).not.toBe(before)
    expect(it.affixes[1]!.stat).not.toBe('damage')
    expect(it.reforges).toBe(1)
  })
})

describe('bestiary & achievements', () => {
  it('kills unlock bonus damage vs that kind; achievements unlock titles', () => {
    const c = createCharacter()
    for (let i = 0; i < 10; i++) recordKill(c, 'slime', false)
    expect(computeStats(c).vs).toEqual({ slime: 1.02 })
    expect(checkAchievements(c)).toEqual(['first_blood'])
    expect(checkAchievements(c)).toEqual([])
    c.counters.fish = 50
    expect(checkAchievements(c)).toContain('angler')
    expect(setTitle(c, 'angler')).toBe(true)
    expect(c.title).toBe('the Angler')
    expect(setTitle(c, 'slayer')).toBe(false)
  })
})
