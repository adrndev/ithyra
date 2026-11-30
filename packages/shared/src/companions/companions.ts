// Companions: roster, party, gear, leveling, bond, talents, tavern mercenaries. GDD §5.
import {
  BAD_TRAITS,
  BOND_PERKS,
  COMPANION_CLASSES,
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
  type Tactic,
  type TraitId,
} from '../data/companions'
import { BASES, type Mods, type Rarity, type Slot, type StatKey } from '../data/items'
import type { SkillId } from '../data/skills'
import { UNITS } from '../data/units'
import { itemMods, type Item } from '../items/items'
import { createRng } from '../rng/rng'
import { combatStats, type CombatStats } from '../sim/stats'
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
  tactic: Tactic
  /** Prefer elites when picking a target. */
  focusElites: boolean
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
    tactic: COMPANION_CLASSES[cls].role === 'healer' ? 'support' : 'aggressive',
    focusElites: false,
    equipment: {},
    talents: {},
    points: level - 1,
  }
}

const sumMods = (list: Mods[]) => {
  const sum: Partial<Record<StatKey, number>> = {}
  const skill: CombatStats['skill'] = {}
  for (const m of list) {
    for (const [k, v] of Object.entries(m))
      if (k !== 'skill') sum[k as StatKey] = (sum[k as StatKey] ?? 0) + (v as number)
    for (const [id, sm] of Object.entries(m.skill ?? {})) {
      const cur = (skill[id as SkillId] ??= { cd: 1, dmg: 1 })
      cur.cd *= sm.cd ?? 1
      cur.dmg *= sm.dmg ?? 1
    }
  }
  return { v: (k: StatKey) => sum[k] ?? 0, skill }
}

const pow = (m: Mods, n: number): Mods[] => Array<Mods>(n).fill(m)

/** Everything that modifies a companion: gear, talents, traits, bond perks. */
function companionMods(c: Companion): Mods[] {
  const list: Mods[] = []
  for (const s of COMP_SLOTS) {
    const it = c.equipment[s]
    if (it) list.push(...itemMods(it))
  }
  for (const tl of COMPANION_CLASSES[c.cls].talents)
    list.push(...pow(tl.mods, c.talents[tl.id] ?? 0))
  for (const tr of c.traits) list.push(TRAITS[tr].mods)
  for (const p of BOND_PERKS) if (c.bond >= p.level) list.push(p.mods)
  return list
}

export function companionStats(c: Companion): CombatStats {
  const base = UNITS[COMPANION_CLASSES[c.cls].unit].stats
  const { v, skill } = sumMods(companionMods(c))
  const L = c.level - 1
  const w = c.equipment.weapon
  // Weapons add part of their damage (companions are support, not a second player).
  const wd =
    w && 'damage' in BASES[w.base]
      ? (BASES[w.base] as { damage: readonly [number, number] }).damage.map(
          (d) => d * 0.6 * (1 + 0.1 * (w.upgrade ?? 0)),
        )
      : [0, 0]
  const mult = (1 + v('damagePct') / 100) * (1 + 0.06 * L)
  return {
    ...combatStats(base),
    level: c.level,
    maxHp: Math.round((base.maxHp * (1 + 0.12 * L) + v('maxHp')) * (1 + v('hpPct') / 100)),
    damage: [
      Math.round((base.damage[0] + wd[0]! + v('damage')) * mult),
      Math.round((base.damage[1] + wd[1]! + v('damage')) * mult),
    ],
    armor: Math.round((base.armor + 2 * L + v('armor')) * (1 + v('armorPct') / 100)),
    critChance: Math.min(0.6, base.critChance + v('critChance') / 100),
    critMult: base.critMult + v('critMult') / 100,
    speed: base.speed * (1 + v('moveSpeedPct') / 100),
    lifeSteal: v('lifeSteal') / 100,
    hpRegen: 0.3 + 0.05 * L + v('hpRegen'),
    cdr: Math.min(0.4, v('cdr') / 100),
    burnOnHit: v('burnOnHit'),
    skill,
  }
}

/** Bonuses the active party and pet give the player (party traits, scout talent, pet). */
export function partyMods(ch: Character): Mods[] {
  const list: Mods[] = []
  for (const c of activeParty(ch)) {
    for (const tr of c.traits) {
      const t = TRAITS[tr] as { party?: Mods }
      if (t.party) list.push(t.party)
    }
    for (const tl of COMPANION_CLASSES[c.cls].talents)
      if (tl.mods.magicFind)
        list.push(...pow({ magicFind: tl.mods.magicFind }, c.talents[tl.id] ?? 0))
  }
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

/** Adds to / removes from the active party (max PARTY_SIZE). */
export function toggleParty(ch: Character, id: string): boolean {
  if (ch.party.includes(id)) {
    ch.party = ch.party.filter((x) => x !== id)
    return true
  }
  if (ch.party.length >= PARTY_SIZE || !find(ch, id)) return false
  ch.party.push(id)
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
