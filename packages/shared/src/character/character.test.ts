import { describe, expect, it } from 'vitest'
import type { Item } from '../items/items'
import {
  addToBag,
  computeStats,
  createCharacter,
  equipFromBag,
  gainXp,
  moveItem,
  learnTalent,
  canLearnTalent,
  cantEquip,
  appearance,
  spendAttr,
  unequip,
  xpToNext,
} from './character'

let nextId = 0
const item = (o: Partial<Item> & Pick<Item, 'base'>): Item => ({
  id: String(nextId++),
  rarity: 'rare',
  ilvl: 5,
  name: 'x',
  affixes: [],
  ...o,
})

describe('character', () => {
  it('levels up across multiple thresholds, granting points', () => {
    const c = createCharacter()
    expect(gainXp(c, xpToNext(1) + xpToNext(2) + 5)).toBe(2)
    expect(c).toMatchObject({ level: 3, xp: 5, attrPoints: 10, skillPoints: 2 })
    expect(spendAttr(c, 'vit')).toBe(true)
    expect(c.attrs.vit).toBe(6)
    expect(learnTalent(c, 'edge')).toBe(true)
    expect(c.talents.edge).toBe(1)
  })

  it('equips into the right slot only, swaps, and fills the second ring slot', () => {
    const c = createCharacter()
    addToBag(c, item({ base: 'leather_boots' }))
    expect(moveItem(c, { bag: 0 }, { equip: 'head' })).toBe(false) // boots can't go on the head
    expect(equipFromBag(c, 0)).toBe(true)
    expect(c.equipment.boots?.base).toBe('leather_boots')
    addToBag(c, item({ base: 'copper_ring' }))
    addToBag(c, item({ base: 'copper_ring' }))
    equipFromBag(c, 0)
    equipFromBag(c, 1)
    expect([c.equipment.ring1?.base, c.equipment.ring2?.base]).toEqual([
      'copper_ring',
      'copper_ring',
    ])
    const oldSword = c.equipment.mainHand
    addToBag(c, item({ base: 'iron_sword' }))
    equipFromBag(c, 0)
    expect(c.bag[0]).toBe(oldSword) // swapped back into the bag cell
    expect(unequip(c, 'boots')).toBe(true)
    expect(c.equipment.boots).toBeUndefined()
  })

  it('derives stats from weapon, affixes, attributes, legendary powers, set bonuses and skill ranks', () => {
    const c = createCharacter()
    const before = computeStats(c)
    c.equipment.mainHand = item({
      base: 'iron_sword',
      affixes: [{ stat: 'damage', value: 5, tier: 2 }],
    })
    c.equipment.ring1 = item({ base: 'copper_ring', rarity: 'legendary', legendary: 'vampire' })
    c.equipment.offHand = item({
      base: 'iron_shield',
      affixes: [{ stat: 'vit', value: 10, tier: 3 }],
    })
    const after = computeStats(c)
    expect(after.damage[0]).toBeGreaterThan(before.damage[0] + 8)
    expect(after.lifeSteal).toBeCloseTo(0.06)
    expect(after.maxHp).toBe(before.maxHp + 60)
    expect(after.armor).toBeGreaterThan(before.armor)

    c.equipment.head = item({
      base: 'leather_cap',
      rarity: 'set',
      set: { id: 'ashen', piece: 'ashen_helm' },
    })
    c.equipment.chest = item({
      base: 'leather_vest',
      rarity: 'set',
      set: { id: 'ashen', piece: 'ashen_mail' },
    })
    const two = computeStats(c)
    expect(two.skill.slam).toBeUndefined()
    c.equipment.gloves = item({
      base: 'leather_gloves',
      rarity: 'set',
      set: { id: 'ashen', piece: 'ashen_grips' },
    })
    expect(computeStats(c).skill.slam).toEqual({ cd: 0.6, dmg: 1.5 })
  })
})

describe('classes and talents', () => {
  it('opens tiers after 2 points per tier in the branch; runes rewrite the skill', () => {
    const c = createCharacter('t', 'arcanist')
    c.skillPoints = 10
    expect(canLearnTalent(c, 'fuel')).toMatch(/Needs 2 points/)
    expect(canLearnTalent(c, 'edge')).toBe('Not your class')
    learnTalent(c, 'ember')
    learnTalent(c, 'ember')
    expect(learnTalent(c, 'fuel')).toBe(true)
    expect(computeStats(c).skill.fireball!.dmg).toBeCloseTo(1.12)
    learnTalent(c, 'fuel')
    learnTalent(c, 'cinders')
    learnTalent(c, 'cinders')
    expect(learnTalent(c, 'twin_flame')).toBe(true)
    expect(computeStats(c).skill.fireball!.patch).toEqual({ count: 2, spread: 14 })
    expect(c.skillPoints).toBe(3)
  })

  it('starts with the class weapon and refuses other classes’ weapons', () => {
    const r = createCharacter('r', 'ranger')
    expect(r.equipment.mainHand?.base).toBe('short_bow')
    expect(cantEquip(r, item({ base: 'iron_sword' }))).toMatch(/can't use swords/)
    expect(cantEquip(r, item({ base: 'wooden_shield' }))).toMatch(/both hands/)
    addToBag(r, item({ base: 'iron_sword' }))
    expect(equipFromBag(r, 0)).toBe(false)
  })

  it('Shades hit harder in the dark; the primary attribute drives damage', () => {
    const s = createCharacter('s', 'shade')
    const day = computeStats(s).damage[1]
    expect(computeStats(s, { dark: true }).damage[1]).toBeGreaterThan(day)
    s.attrs.dex += 50
    expect(computeStats(s).damage[1]).toBeGreaterThan(day)
  })
})

describe('races and appearance', () => {
  it('race bonuses apply; the hidden helmet keeps its stats but leaves the look', () => {
    const d = createCharacter('d', 'warden', 'dwarf')
    const h = createCharacter('h', 'warden', 'human')
    expect(computeStats(d).maxHp).toBe(computeStats(h).maxHp + 15)
    addToBag(d, item({ base: 'chain_coif' }))
    equipFromBag(d, 0)
    expect(appearance(d)).toEqual({
      race: 'dwarf',
      gear: { head: 'chain_coif', mainHand: 'rusty_sword' },
    })
    const armor = computeStats(d).armor
    d.hideHelmet = true
    expect(appearance(d).gear.head).toBeUndefined()
    expect(computeStats(d).armor).toBe(armor)
  })
})
