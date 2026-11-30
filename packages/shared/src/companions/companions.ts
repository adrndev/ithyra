// Followers (companions): roster, active follower, gear, leveling, bond, talents, tavern. GDD §5.
// They never fight; everything here becomes bonuses for the player (followerMods → computeStats).
import {
  BAD_TRAITS,
  BOND_PERKS,
  COMPANION_CLASSES,
  FOLLOWER_GEAR_SHARE,
  GOOD_TRAITS,
  MAX_BOND,
  MERC_CLASSES,
  MERC_NAMES,
  PARTY_SIZE,
  PETS,
  STORY_COMPANIONS,
  TALENT_MAX,
  TRAITS,
  type CompanionClassId,
  type PetKind,
  type TraitId,
} from '../data/companions'
import { BASES, type Mods, type Rarity, type Slot } from '../data/items'
import { itemMods, type Item } from '../items/items'
import { createRng } from '../rng/rng'
import type { Character } from '../character/character'

export const COMP_SLOTS = ['weapon', 'armor', 'trinket1', 'trinket2'] as const
export type CompSlot = (typeof COMP_SLOTS)[number]
/** Which item slots each companion slot accepts. */
export const COMP_SLOT_TAKES: Record<CompSlot, readonly Slot[]> = {
  weapon: ['mainHand'],
  armor: ['chest'],
  trinket1: ['amulet', 'ring'],
  trinket2: ['amulet', 'ring'],
}

export interface Companion {
  id: string
  cls: CompanionClassId
  name: string
  story: boolean
  level: number
  xp: number
  bond: number
  bondXp: number
  traits: TraitId[]
  equipment: Partial<Record<CompSlot, Item>>
  talents: Record<string, number>
  points: number
  /** Mercenaries in the tavern: price to hire. */
  cost?: number
}

export interface Pet {
  kind: PetKind
  name: string
}

export const companionXpToNext = (level: number) => Math.floor(80 * level ** 1.8 + 40 * level)
export const bondToNext = (bond: number) => 60 * (bond + 1)
export const GIFT_BOND: Record<Rarity, number> = {
  common: 8,
  uncommon: 16,
  rare: 35,
  epic: 70,
  legendary: 140,
  set: 110,
}
/** Bond gained per enemy killed while in the party. */
export const BOND_PER_KILL = 1

export function createCompanion(
  id: string,
  cls: CompanionClassId,
  name: string,
  level: number,
  traits: TraitId[],
  story = false,
): Companion {
  return {
    id,
    cls,
    name,
    story,
    level,
    xp: 0,
    bond: 0,
    bondXp: 0,
    traits,
    equipment: {},
    talents: {},
    points: level - 1,
  }
}

const scale = (m: Mods, k: number): Mods =>
  Object.fromEntries(
    Object.entries(m)
      .filter(([key]) => key !== 'skill')
      .map(([key, v]) => [key, Math.round((v as number) * k * 100) / 100]),
  )

/**
 * What a follower gives the player: role aura × level, a share of its gear, talents, traits and
 * bond perks. Summed by computeStats like gear mods.
 */
export function followerMods(c: Companion): Mods[] {
  const cls = COMPANION_CLASSES[c.cls]
  const list: Mods[] = [scale(cls.aura, c.level)]
  for (const s of COMP_SLOTS) {
    const it = c.equipment[s]
    if (it) list.push(...itemMods(it).map((m) => scale(m, FOLLOWER_GEAR_SHARE)))
  }
  for (const tl of cls.talents) {
    const rank = c.talents[tl.id] ?? 0
    if (rank) list.push(scale(tl.mods, rank))
  }
  for (const tr of c.traits) list.push(TRAITS[tr].mods)
  for (const p of BOND_PERKS) if (c.bond >= p.level) list.push(p.mods)
  return list
}

/** Bonuses from the active follower(s) and the pet, for the player's computeStats. */
export function partyMods(ch: Character): Mods[] {
  const list = activeParty(ch).flatMap(followerMods)
  if (ch.pet) list.push(PETS[ch.pet.kind].mods)
  return list
}

export const activeParty = (ch: Character) =>
  ch.party.map((id) => ch.companions.find((c) => c.id === id)).filter((c) => !!c)

/** Adds xp (capped at the player's level); returns levels gained. */
export function gainCompanionXp(c: Companion, xp: number, cap: number): number {
  let gained = 0
  c.xp += xp
  while (c.level < cap && c.xp >= companionXpToNext(c.level)) {
    c.xp -= companionXpToNext(c.level)
    c.level++
    c.points++
    gained++
  }
  if (c.level >= cap) c.xp = Math.min(c.xp, companionXpToNext(c.level) - 1)
  return gained
}

export function gainBond(c: Companion, amount: number): number {
  let gained = 0
  c.bondXp += amount
  while (c.bond < MAX_BOND && c.bondXp >= bondToNext(c.bond)) {
    c.bondXp -= bondToNext(c.bond)
    c.bond++
    gained++
  }
  if (c.bond === MAX_BOND) c.bondXp = 0
  return gained
}

const find = (ch: Character, id: string) => ch.companions.find((c) => c.id === id)

/** Gives a bag item as a gift; returns bond levels gained, or null if impossible. */
export function giveGift(ch: Character, id: string, bagIndex: number): number | null {
  const c = find(ch, id)
  const it = ch.bag[bagIndex]
  if (!c || !it || c.bond >= MAX_BOND) return null
  ch.bag[bagIndex] = null
  return gainBond(c, GIFT_BOND[it.rarity])
}

export function compSlotFor(c: Companion, item: Item): CompSlot | null {
  const slot = BASES[item.base].slot
  if (COMP_SLOT_TAKES.weapon.includes(slot)) return 'weapon'
  if (COMP_SLOT_TAKES.armor.includes(slot)) return 'armor'
  if (COMP_SLOT_TAKES.trinket1.includes(slot))
    return c.equipment.trinket1 && !c.equipment.trinket2 ? 'trinket2' : 'trinket1'
  return null
}

/** Equips a bag item on a companion, swapping the old piece into the bag. */
export function equipCompanion(ch: Character, id: string, bagIndex: number): boolean {
  const c = find(ch, id)
  const it = ch.bag[bagIndex]
  if (!c || !it) return false
  const slot = compSlotFor(c, it)
  if (!slot) return false
  ch.bag[bagIndex] = c.equipment[slot] ?? null
  c.equipment[slot] = it
  return true
}

export function unequipCompanion(ch: Character, id: string, slot: CompSlot): boolean {
  const c = find(ch, id)
  const free = ch.bag.indexOf(null)
  const it = c?.equipment[slot]
  if (!c || !it || free < 0) return false
  ch.bag[free] = it
  delete c.equipment[slot]
  return true
}

const spentIn = (c: Companion, branch: number) =>
  COMPANION_CLASSES[c.cls].talents
    .filter((t) => t.branch === branch)
    .reduce((n, t) => n + (c.talents[t.id] ?? 0), 0)

export function canRankTalent(c: Companion, talentId: string): boolean {
  const t = COMPANION_CLASSES[c.cls].talents.find((x) => x.id === talentId)
  return (
    !!t && c.points > 0 && (c.talents[t.id] ?? 0) < TALENT_MAX && spentIn(c, t.branch) >= 2 * t.tier
  )
}

export function rankTalent(c: Companion, talentId: string): boolean {
  if (!canRankTalent(c, talentId)) return false
  c.points--
  c.talents[talentId] = (c.talents[talentId] ?? 0) + 1
  return true
}

export const hireCost = (level: number, traits: TraitId[]) =>
  Math.round((60 + 40 * level) * (1 + 0.25 * traits.filter((t) => GOOD_TRAITS.includes(t)).length))

/** Today's three tavern mercenaries (deterministic per day). */
export function rollMercenaries(day: string, playerLevel: number): Companion[] {
  const rng = createRng(`tavern:${day}`)
  return [0, 1, 2].map((i) => {
    const cls = MERC_CLASSES[i]!
    const level = Math.max(1, playerLevel - 1 + rng.int(0, 1))
    const traits: TraitId[] = [rng.pick(GOOD_TRAITS)]
    if (rng.chance(0.35)) {
      const extra = rng.pick(rng.chance(0.5) ? GOOD_TRAITS : BAD_TRAITS)
      if (!traits.includes(extra)) traits.push(extra)
    }
    const m = createCompanion(`m${day}:${i}`, cls, rng.pick(MERC_NAMES), level, traits)
    m.cost = hireCost(level, traits)
    return m
  })
}

/** Refreshes the tavern when the day changes. */
export function refreshTavern(ch: Character, day: string) {
  if (ch.tavern.day === day) return
  const owned = new Set(ch.companions.map((c) => c.id))
  ch.tavern = { day, list: rollMercenaries(day, ch.level).filter((m) => !owned.has(m.id)) }
}

export function hireMercenary(ch: Character, i: number): Companion | null {
  const m = ch.tavern.list[i]
  if (!m || ch.gold < (m.cost ?? 0)) return null
  ch.gold -= m.cost ?? 0
  ch.tavern.list.splice(i, 1)
  delete m.cost
  ch.companions.push(m)
  if (ch.party.length < PARTY_SIZE) ch.party.push(m.id)
  return m
}

/** Mercenaries only; their gear goes back to the bag (refused when it doesn't fit). */
export function dismissCompanion(ch: Character, id: string): boolean {
  const c = find(ch, id)
  if (!c || c.story) return false
  const gear = COMP_SLOTS.map((s) => c.equipment[s]).filter((x) => !!x)
  if (ch.bag.filter((x) => !x).length < gear.length) return false
  for (const it of gear) ch.bag[ch.bag.indexOf(null)] = it
  ch.companions = ch.companions.filter((x) => x !== c)
  ch.party = ch.party.filter((x) => x !== id)
  return true
}

/** Starts / stops a follower following (max PARTY_SIZE; a new one replaces the oldest). */
export function toggleParty(ch: Character, id: string): boolean {
  if (ch.party.includes(id)) {
    ch.party = ch.party.filter((x) => x !== id)
    return true
  }
  if (!find(ch, id)) return false
  // Full: the new follower takes the oldest one's place.
  ch.party = [...ch.party, id].slice(-PARTY_SIZE)
  return true
}

export function recruitStory(ch: Character, cls: keyof typeof STORY_COMPANIONS): Companion {
  const existing = find(ch, cls)
  if (existing) return existing
  const def = STORY_COMPANIONS[cls]
  const c = createCompanion(cls, cls, def.name, ch.level, [...def.traits], true)
  ch.companions.push(c)
  if (ch.party.length < PARTY_SIZE) ch.party.push(c.id)
  return c
}
