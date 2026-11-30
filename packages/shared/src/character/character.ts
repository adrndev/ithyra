import {
  BASES,
  EQUIP_SLOTS,
  SETS,
  slotOf,
  type EquipSlot,
  type Mods,
  type SetId,
  type StatKey,
} from '../data/items'
import type { SkillId } from '../data/skills'
import { UNITS } from '../data/units'
import { createRng } from '../rng/rng'
import { generateItem, itemMods, type Item, type LootLuck } from '../items/items'
import { acceptQuest, type QuestDef, type QuestState } from '../quests/quests'
import { combatStats, type CombatStats } from '../sim/stats'
import { partyMods, unlockCompanion, type Companion } from '../companions/companions'
import {
  bestiaryBonus,
  buffMods,
  createCraftingState,
  type CraftingState,
} from '../crafting/crafting'

export const ATTRS = ['str', 'dex', 'vit', 'int', 'spi'] as const
export type Attr = (typeof ATTRS)[number]
export const ATTR_INFO: Record<Attr, string> = {
  str: '+1% damage',
  dex: '+0.2% crit chance',
  vit: '+6 health',
  int: '+0.5% cooldown reduction',
  spi: '+0.1 health/s regen',
}
export const PLAYER_SKILLS = [
  'slash',
  'bash',
  'whirlwind',
  'slam',
] as const satisfies readonly SkillId[]
export type PlayerSkill = (typeof PLAYER_SKILLS)[number]

export const BAG_SIZE = 40
export const STASH_SIZE = 40
export const MAX_LEVEL = 60
export const MAX_SKILL_RANK = 5
/** Per skill rank: damage bonus. */
export const SKILL_RANK_DMG = 0.15

export interface Character extends CraftingState {
  level: number
  xp: number
  attrPoints: number
  attrs: Record<Attr, number>
  skillPoints: number
  skillRanks: Partial<Record<PlayerSkill, number>>
  equipment: Partial<Record<EquipSlot, Item>>
  bag: (Item | null)[]
  gold: number
  potions: number
  luck: LootLuck
  quests: Record<string, QuestState>
  /** Daily bounties: regenerated when the day changes. */
  bounties: { day: string; list: QuestDef[] }
  stash: (Item | null)[]
  scrap: number
  /** Recently sold items, newest first. */
  buyback: Item[]
  /** The companion collection. */
  companions: Companion[]
  /** Following companion ids (max PARTY_SIZE). */
  party: string[]
  /** Taming Charms. */
  charms: number
  /** Rift Shards: world events, elites and duplicate companions; spent on companions. */
  shards: number
}

export type ItemLoc = { bag: number } | { equip: EquipSlot }

export const xpToNext = (level: number) => Math.floor(100 * level ** 1.8 + 50 * level)

export function createCharacter(seed: string | number = 'starter'): Character {
  const rng = createRng(seed)
  const starter = (base: 'rusty_sword' | 'tin_lantern'): Item => ({
    id: rng.int(0, 2 ** 30).toString(36),
    base,
    rarity: 'common',
    ilvl: 1,
    name: BASES[base].name,
    affixes: [],
  })
  return {
    level: 1,
    xp: 0,
    attrPoints: 0,
    attrs: { str: 5, dex: 5, vit: 5, int: 5, spi: 5 },
    skillPoints: 0,
    skillRanks: {},
    equipment: { mainHand: starter('rusty_sword'), lantern: starter('tin_lantern') },
    bag: Array<Item | null>(BAG_SIZE).fill(null),
    gold: 0,
    potions: 2,
    luck: { legendaryPity: 0 },
    quests: {},
    bounties: { day: '', list: [] },
    stash: Array<Item | null>(STASH_SIZE).fill(null),
    scrap: 0,
    buyback: [],
    companions: [],
    party: [],
    charms: 0,
    shards: 0,
    ...createCraftingState(),
  }
}

/** Adds xp, applying level-ups; returns how many levels were gained. */
export function gainXp(c: Character, xp: number): number {
  let gained = 0
  c.xp += xp
  while (c.level < MAX_LEVEL && c.xp >= xpToNext(c.level)) {
    c.xp -= xpToNext(c.level)
    c.level++
    c.attrPoints += 5
    c.skillPoints++
    gained++
  }
  if (c.level === MAX_LEVEL) c.xp = 0 // shortcut: no paragon yet (Phase 12)
  return gained
}

export function spendAttr(c: Character, a: Attr): boolean {
  if (c.attrPoints <= 0) return false
  c.attrPoints--
  c.attrs[a]++
  return true
}

export function rankSkill(c: Character, s: PlayerSkill): boolean {
  if (c.skillPoints <= 0 || (c.skillRanks[s] ?? 0) >= MAX_SKILL_RANK) return false
  c.skillPoints--
  c.skillRanks[s] = (c.skillRanks[s] ?? 0) + 1
  return true
}

export function addToBag(c: Character, item: Item): boolean {
  const i = c.bag.indexOf(null)
  if (i < 0) return false
  c.bag[i] = item
  return true
}

const get = (c: Character, l: ItemLoc) => ('bag' in l ? c.bag[l.bag] : c.equipment[l.equip]) ?? null
function put(c: Character, l: ItemLoc, item: Item | null) {
  if ('bag' in l) c.bag[l.bag] = item
  else if (item) c.equipment[l.equip] = item
  else delete c.equipment[l.equip]
}
const fits = (item: Item | null, l: ItemLoc) =>
  !item || 'bag' in l || BASES[item.base].slot === slotOf(l.equip)

/** Moves/swaps an item between bag cells and equipment slots; refuses moves into the wrong slot. */
export function moveItem(c: Character, from: ItemLoc, to: ItemLoc): boolean {
  if ('bag' in from && (from.bag < 0 || from.bag >= BAG_SIZE)) return false
  if ('bag' in to && (to.bag < 0 || to.bag >= BAG_SIZE)) return false
  const a = get(c, from)
  const b = get(c, to)
  if (!a || !fits(a, to) || !fits(b, from)) return false
  put(c, to, a)
  put(c, from, b)
  return true
}

/** Equips a bag item into its natural slot (second ring slot if the first is taken). */
export function equipFromBag(c: Character, bagIndex: number): boolean {
  const item = c.bag[bagIndex]
  if (!item) return false
  const slot = BASES[item.base].slot
  const target: EquipSlot =
    slot === 'ring' ? (c.equipment.ring1 && !c.equipment.ring2 ? 'ring2' : 'ring1') : slot
  return moveItem(c, { bag: bagIndex }, { equip: target })
}

export function unequip(c: Character, slot: EquipSlot): boolean {
  const free = c.bag.indexOf(null)
  return free >= 0 && moveItem(c, { equip: slot }, { bag: free })
}

/** Active set bonuses: [set, equipped count, bonus mods]. */
export function setBonuses(c: Character): { set: SetId; count: number; mods: Mods[] }[] {
  const counts = new Map<SetId, number>()
  for (const s of EQUIP_SLOTS) {
    const set = c.equipment[s]?.set?.id
    if (set) counts.set(set, (counts.get(set) ?? 0) + 1)
  }
  return [...counts].map(([set, count]) => ({
    set,
    count,
    mods: SETS[set].bonuses.filter((b) => b.count <= count).map((b) => b.mods),
  }))
}

/** Final combat stats from class base, level, attributes, gear, set bonuses and skill ranks. */
export function computeStats(c: Character): CombatStats {
  const sum: Partial<Record<StatKey, number>> = {}
  const skill: CombatStats['skill'] = {}
  const add = (m: Mods) => {
    for (const [k, v] of Object.entries(m))
      if (k !== 'skill') sum[k as StatKey] = (sum[k as StatKey] ?? 0) + (v as number)
    for (const [id, sm] of Object.entries(m.skill ?? {})) {
      const cur = (skill[id as SkillId] ??= { cd: 1, dmg: 1 })
      cur.cd *= sm.cd ?? 1
      cur.dmg *= sm.dmg ?? 1
    }
  }
  for (const s of EQUIP_SLOTS) {
    const item = c.equipment[s]
    if (item) itemMods(item).forEach(add)
  }
  for (const b of setBonuses(c)) b.mods.forEach(add)
  partyMods(c).forEach(add)
  buffMods(c).forEach(add) // the caller prunes expired buffs first
  for (const id of PLAYER_SKILLS) {
    const rank = c.skillRanks[id] ?? 0
    if (rank) (skill[id] ??= { cd: 1, dmg: 1 }).dmg *= 1 + rank * SKILL_RANK_DMG
  }

  const v = (k: StatKey) => sum[k] ?? 0
  const attr = (a: Attr) => c.attrs[a] + v(a)
  const base = UNITS.warden.stats
  const weapon = c.equipment.mainHand
  const [wMin, wMax] =
    weapon && 'damage' in BASES[weapon.base]
      ? (BASES[weapon.base] as { damage: readonly [number, number] }).damage
      : [2, 4]
  const wk = 1 + 0.1 * (weapon?.upgrade ?? 0)
  const dmgMult = (1 + (v('damagePct') + attr('str')) / 100) * (1 + 0.04 * (c.level - 1))
  return {
    ...combatStats(base),
    level: c.level,
    maxHp: Math.round(
      (base.maxHp + 12 * (c.level - 1) + 6 * attr('vit') + v('maxHp')) * (1 + v('hpPct') / 100),
    ),
    damage: [
      Math.round((wMin * wk + v('damage')) * dmgMult),
      Math.round((wMax * wk + v('damage')) * dmgMult),
    ],
    armor: Math.round((base.armor + v('armor')) * (1 + v('armorPct') / 100)),
    critChance: Math.min(0.75, base.critChance + (0.2 * attr('dex') + v('critChance')) / 100),
    critMult: base.critMult + v('critMult') / 100,
    speed: base.speed * (1 + v('moveSpeedPct') / 100),
    lifeSteal: v('lifeSteal') / 100,
    hpRegen: 0.1 * attr('spi') + v('hpRegen'),
    cdr: Math.min(0.4, (0.5 * attr('int') + v('cdr')) / 100),
    burnOnHit: v('burnOnHit'),
    magicFind: v('magicFind'),
    goldFind: v('goldFind'),
    lightRadius: v('lightRadius'),
    skill,
    // Bestiary: bonus damage against monster kinds you've hunted a lot.
    vs: Object.fromEntries(
      Object.entries(c.bestiary)
        .map(([k, n]) => [k, 1 + bestiaryBonus(n) / 100] as const)
        .filter(([, m]) => m > 1),
    ),
  }
}

/** Moves items between bag and stash (swap). */
export function moveStash(
  c: Character,
  from: { bag: number } | { stash: number },
  to: { bag: number } | { stash: number },
): boolean {
  const list = (l: typeof from) => ('bag' in l ? c.bag : c.stash)
  const idx = (l: typeof from) => ('bag' in l ? l.bag : l.stash)
  const a = list(from)[idx(from)]
  if (!a) return false
  const b = list(to)[idx(to)] ?? null
  list(to)[idx(to)] = a
  list(from)[idx(from)] = b
  return true
}

export function takeQuest(c: Character, q: QuestDef): boolean {
  return acceptQuest(c, q)
}

/** Turns in a complete quest: xp, gold and an optional item (into the bag, or the stash if full). */
export function turnInQuest(c: Character, q: QuestDef, seed: string) {
  const st = c.quests[q.id]
  if (st?.status !== 'complete') return null
  st.status = 'done'
  c.gold += q.rewards.gold
  const levels = gainXp(c, q.rewards.xp)
  let item: Item | undefined
  if (q.rewards.item) {
    item = generateItem(createRng(`${seed}:${q.id}`), { ilvl: c.level, rarity: q.rewards.item })
    if (!addToBag(c, item)) {
      const i = c.stash.indexOf(null)
      if (i >= 0) c.stash[i] = item
    }
  }
  const companion = q.rewards.companion ? unlockCompanion(c, q.rewards.companion) : undefined
  return { levels, item, companion }
}
