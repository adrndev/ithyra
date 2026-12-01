// Companion collection (GDD §5): unlocked from quests, drops, taming and shops; up to PARTY_SIZE
// follow the player. They never fight: level, gear, talents, traits and bond become player bonuses
// (followerMods → partyMods → computeStats).
import {
  BOND_PERKS,
  COMPANIONS,
  DUPLICATE_SHARDS,
  FOLLOWER_GEAR_SHARE,
  MAX_BOND,
  PARTY_SIZE,
  TALENT_MAX,
  TALENT_TREES,
  TRAITS,
  companionDef,
  type CompanionDef,
  type CompanionId,
  type Currency,
} from '../data/companions'
import { BASES, type Mods, type Rarity, type Slot } from '../data/items'
import { itemMods, type Item } from '../items/items'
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

/** An owned companion; name, traits, aura and looks come from its catalog entry. */
export interface Companion {
  id: CompanionId
  level: number
  xp: number
  bond: number
  bondXp: number
  equipment: Partial<Record<CompSlot, Item>>
  talents: Record<string, number>
  points: number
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
  mythic: 300,
}
/** Bond gained per enemy killed while following. */
export const BOND_PER_KILL = 1

export const talentTree = (c: Companion) => TALENT_TREES[companionDef(c.id).role]

const scale = (m: Mods, k: number): Mods =>
  Object.fromEntries(
    Object.entries(m)
      .filter(([key]) => key !== 'skill')
      .map(([key, v]) => [key, Math.round((v as number) * k * 100) / 100]),
  )

/** What a companion gives the player: aura × level, half its gear, talents, traits, bond perks. */
export function followerMods(c: Companion): Mods[] {
  const def = companionDef(c.id)
  const list: Mods[] = [scale(def.aura, c.level)]
  for (const s of COMP_SLOTS) {
    const it = c.equipment[s]
    if (it) list.push(...itemMods(it).map((m) => scale(m, FOLLOWER_GEAR_SHARE)))
  }
  for (const tl of talentTree(c).talents) {
    const rank = c.talents[tl.id] ?? 0
    if (rank) list.push(scale(tl.mods, rank))
  }
  for (const tr of def.traits) list.push(TRAITS[tr].mods)
  for (const p of BOND_PERKS) if (c.bond >= p.level) list.push(p.mods)
  return list
}

export const activeParty = (ch: Character) =>
  ch.party.map((id) => ch.companions.find((c) => c.id === id)).filter((c) => !!c)

/** Bonuses from the companions following the player, for computeStats. */
export const partyMods = (ch: Character): Mods[] => activeParty(ch).flatMap(followerMods)

export const owns = (ch: Character, id: string) => ch.companions.some((c) => c.id === id)

/**
 * Adds a companion to the collection at the player's level (joins the party if there's room).
 * Owning it already pays out Rift Shards instead; returns null then.
 */
export function unlockCompanion(ch: Character, id: CompanionId): Companion | null {
  if (owns(ch, id)) {
    ch.shards += DUPLICATE_SHARDS
    return null
  }
  const c: Companion = {
    id,
    level: ch.level,
    xp: 0,
    bond: 0,
    bondXp: 0,
    equipment: {},
    talents: {},
    points: ch.level - 1,
  }
  ch.companions.push(c)
  if (ch.party.length < PARTY_SIZE) ch.party.push(id)
  return c
}

const wallet = (ch: Character, cur: Currency) =>
  cur === 'gold' ? ch.gold : cur === 'scrap' ? ch.scrap : ch.shards
function pay(ch: Character, cur: Currency, n: number) {
  if (cur === 'gold') ch.gold -= n
  else if (cur === 'scrap') ch.scrap -= n
  else ch.shards -= n
}

/** Companions an NPC sells. */
export const shopCompanions = (npc: string) =>
  (Object.entries(COMPANIONS) as [CompanionId, CompanionDef][]).filter(
    ([, d]) => d.source.kind === 'shop' && d.source.npc === npc,
  )

export function buyCompanion(ch: Character, id: CompanionId): Companion | null {
  const src = companionDef(id).source
  if (src.kind !== 'shop' || owns(ch, id) || wallet(ch, src.currency) < src.price) return null
  pay(ch, src.currency, src.price)
  return unlockCompanion(ch, id)
}

/** The companion a monster kind can be tamed into, if any. */
export const tameable = (kind: string): CompanionId | undefined =>
  (Object.entries(COMPANIONS) as [CompanionId, CompanionDef][]).find(
    ([, d]) => d.source.kind === 'tame' && d.source.unit === kind,
  )?.[0]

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
  talentTree(c)
    .talents.filter((t) => t.branch === branch)
    .reduce((n, t) => n + (c.talents[t.id] ?? 0), 0)

export function canRankTalent(c: Companion, talentId: string): boolean {
  const t = talentTree(c).talents.find((x) => x.id === talentId)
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

/** Starts / stops a companion following (max PARTY_SIZE; a new one replaces the oldest). */
export function toggleParty(ch: Character, id: string): boolean {
  if (ch.party.includes(id)) {
    ch.party = ch.party.filter((x) => x !== id)
    return true
  }
  if (!find(ch, id)) return false
  ch.party = [...ch.party, id].slice(-PARTY_SIZE)
  return true
}
