import {
  BASES,
  EQUIP_SLOTS,
  SETS,
  slotOf,
  type BaseId,
  type EquipSlot,
  type Mods,
  type SetId,
  type StatKey,
} from '../data/items'
import type { SkillDef, SkillId } from '../data/skills'
import { UNITS } from '../data/units'
import { DEFAULT_RACE, RACES, type RaceId } from '../data/races'
import { CLASSES, classMods, TALENTS, TIER_POINTS, talentDef, type ClassId } from '../data/classes'
import { createRng } from '../rng/rng'
import { generateItem, itemMods, type Item, type LootLuck } from '../items/items'
import { acceptQuest, type QuestDef, type QuestState } from '../quests/quests'
import { combatStats, type CombatStats } from '../sim/stats'
import { partyMods, unlockCompanion, type Companion } from '../companions/companions'
import {
  addSigil,
  createParagon,
  paragonMods,
  paragonXpToNext,
  type ParagonState,
  type RiftResult,
  type Sigil,
} from '../endgame/endgame'
import { CHESTS, rollLoot } from '../items/loot'
import {
  bestiaryBonus,
  buffMods,
  createCraftingState,
  type CraftingState,
} from '../crafting/crafting'

export const ATTRS = ['str', 'dex', 'vit', 'int', 'spi'] as const
export type Attr = (typeof ATTRS)[number]
const ATTR_INFO: Record<Attr, string> = {
  str: '',
  dex: '+0.2% crit chance',
  vit: '+6 health',
  int: '+0.5% cooldown reduction',
  spi: '+0.1 health/s regen',
}
/** What a point in an attribute does for this class (the primary also gives +1% damage). */
export const attrInfo = (cls: ClassId, a: Attr) =>
  [CLASSES[cls].primary === a && '+1% damage', ATTR_INFO[a]].filter(Boolean).join(', ') || '—'

export const BAG_SIZE = 40
export const STASH_SIZE = 40
export const MAX_LEVEL = 60

export interface Character extends CraftingState {
  cls: ClassId
  race: RaceId
  /** Helmet hidden on the sprite (its stats still count). */
  hideHelmet: boolean
  level: number
  xp: number
  attrPoints: number
  attrs: Record<Attr, number>
  skillPoints: number
  /** Talent ranks by node id (data/classes TALENTS). */
  talents: Record<string, number>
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
  /** Post-60 progression. */
  paragon: ParagonState
  /** Carried Rift Sigils (used up when entering a dungeon with one). */
  sigils: Sigil[]
  /** Last picked dungeon difficulty (data/endgame index). */
  difficulty: number
  /** Personal best in the Endless Rift. */
  riftBest: RiftResult | null
  /** Weekly contracts: regenerated when the ISO week changes. */
  contracts: { week: string; list: QuestDef[] }
}

export type ItemLoc = { bag: number } | { equip: EquipSlot }

export const xpToNext = (level: number) => Math.floor(100 * level ** 1.8 + 50 * level)

export function createCharacter(
  seed: string | number = 'starter',
  cls: ClassId = 'warden',
  race: RaceId = DEFAULT_RACE,
): Character {
  const rng = createRng(seed)
  const starter = (base: BaseId): Item => ({
    id: rng.int(0, 2 ** 30).toString(36),
    base,
    rarity: 'common',
    ilvl: 1,
    name: BASES[base].name,
    affixes: [],
  })
  return {
    cls,
    race,
    hideHelmet: false,
    level: 1,
    xp: 0,
    attrPoints: 0,
    attrs: { str: 5, dex: 5, vit: 5, int: 5, spi: 5 },
    skillPoints: 0,
    talents: {},
    equipment: { mainHand: starter(CLASSES[cls].starter), lantern: starter('tin_lantern') },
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
    paragon: createParagon(),
    sigils: [],
    difficulty: 0,
    riftBest: null,
    contracts: { week: '', list: [] },
    ...createCraftingState(),
  }
}

/** XP for the next level, or the next Paragon level at the cap. */
export const xpBar = (c: Character) =>
  c.level < MAX_LEVEL ? xpToNext(c.level) : paragonXpToNext(c.paragon.level, xpToNext(MAX_LEVEL))

/** Adds xp, applying level-ups (Paragon levels past the cap); returns how many were gained. */
export function gainXp(c: Character, xp: number): number {
  let gained = 0
  c.xp += xp
  while (c.xp >= xpBar(c)) {
    c.xp -= xpBar(c)
    if (c.level < MAX_LEVEL) {
      c.level++
      c.attrPoints += 5
      c.skillPoints++
    } else c.paragon.level++
    gained++
  }
  return gained
}

export function spendAttr(c: Character, a: Attr): boolean {
  if (c.attrPoints <= 0) return false
  c.attrPoints--
  c.attrs[a]++
  return true
}

/** Points spent in one branch of the character's tree. */
export const branchPoints = (c: Character, branch: number) =>
  TALENTS.filter((t) => t.cls === c.cls && t.branch === branch).reduce(
    (n, t) => n + (c.talents[t.id] ?? 0),
    0,
  )

/** Why a talent can't take another point, or null if it can. */
export function canLearnTalent(c: Character, id: string): string | null {
  const t = talentDef(id)
  if (!t || t.cls !== c.cls) return 'Not your class'
  if ((c.talents[id] ?? 0) >= t.max) return 'Maxed'
  if (branchPoints(c, t.branch) < t.tier * TIER_POINTS)
    return `Needs ${t.tier * TIER_POINTS} points in ${CLASSES[c.cls].branches[t.branch]}`
  if (c.skillPoints <= 0) return 'No skill points'
  return null
}

export function learnTalent(c: Character, id: string): boolean {
  if (canLearnTalent(c, id)) return false
  c.skillPoints--
  c.talents[id] = (c.talents[id] ?? 0) + 1
  return true
}

/** Refunds every talent point. shortcut: free respec; charge gold once the economy is server-side. */
export function resetTalents(c: Character) {
  c.skillPoints += Object.values(c.talents).reduce((a, b) => a + b, 0)
  c.talents = {}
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
/** Why this character can't wear an item (class weapons, two-handed bows), or null. */
export function cantEquip(c: Character, item: Item): string | null {
  const b = BASES[item.base] as { slot: string; weapon?: string }
  const cls = CLASSES[c.cls]
  if (b.weapon && !(cls.weapons as readonly string[]).includes(b.weapon))
    return `${cls.name}s can't use ${b.weapon}s`
  if (b.slot === 'offHand' && cls.twoHanded) return 'Bows need both hands'
  return null
}
const fits = (c: Character, item: Item | null, l: ItemLoc) =>
  !item || 'bag' in l || (BASES[item.base].slot === slotOf(l.equip) && !cantEquip(c, item))

/** Moves/swaps an item between bag cells and equipment slots; refuses moves into the wrong slot. */
export function moveItem(c: Character, from: ItemLoc, to: ItemLoc): boolean {
  if ('bag' in from && (from.bag < 0 || from.bag >= BAG_SIZE)) return false
  if ('bag' in to && (to.bag < 0 || to.bag >= BAG_SIZE)) return false
  const a = get(c, from)
  const b = get(c, to)
  if (!a || !fits(c, a, to) || !fits(c, b, from)) return false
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

/**
 * Final combat stats from class base, level, attributes, gear, set bonuses and talents.
 * `dark`: night outdoors or underground (Shade passive).
 */
export function computeStats(c: Character, opts: { dark?: boolean } = {}): CombatStats {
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
  add(classMods(c.cls, !!opts.dark))
  add(RACES[c.race].mods)
  paragonMods(c.paragon, CLASSES[c.cls].primary).forEach(add)
  for (const [id, rank] of Object.entries(c.talents)) {
    const t = talentDef(id)
    if (!t || t.cls !== c.cls || !rank) continue
    for (let r = 0; r < rank; r++) if (t.mods) add(t.mods)
    if (t.rune) {
      const cur = (skill[t.rune.skill] ??= { cd: 1, dmg: 1 })
      cur.patch = { ...cur.patch, ...t.rune.patch } as Partial<SkillDef>
    }
  }

  const v = (k: StatKey) => sum[k] ?? 0
  const attr = (a: Attr) => c.attrs[a] + v(a)
  const cls = CLASSES[c.cls]
  const base = UNITS[cls.unit].stats
  const weapon = c.equipment.mainHand
  const [wMin, wMax] =
    weapon && 'damage' in BASES[weapon.base]
      ? (BASES[weapon.base] as { damage: readonly [number, number] }).damage
      : [2, 4]
  const wk = 1 + 0.1 * (weapon?.upgrade ?? 0)
  const dmgMult = (1 + (v('damagePct') + attr(cls.primary)) / 100) * (1 + 0.04 * (c.level - 1))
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
    critMult: (base.critMult ?? 1.5) + v('critMult') / 100,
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

/** Slots drawn on the character sprite, back to front for a body facing the viewer. */
export const VISIBLE_SLOTS = [
  'legs',
  'boots',
  'chest',
  'gloves',
  'head',
  'offHand',
  'mainHand',
] as const
export type VisibleSlot = (typeof VISIBLE_SLOTS)[number]

/**
 * What a character looks like: race body + the base item worn in each visible slot. Small and
 * serializable, so it can ride along in multiplayer snapshots (other players see your gear).
 */
export interface Appearance {
  race: RaceId
  gear: Partial<Record<VisibleSlot, BaseId>>
}

export function appearance(c: Character): Appearance {
  const gear: Appearance['gear'] = {}
  for (const s of VISIBLE_SLOTS) {
    const it = c.equipment[s]
    if (it && !(s === 'head' && c.hideHelmet)) gear[s] = it.base
  }
  return { race: c.race, gear }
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
  const companion = q.rewards.companion
    ? unlockCompanion(c, q.rewards.companion as Parameters<typeof unlockCompanion>[1])
    : undefined
  const cache = q.rewards.cache ? openCache(c, `${seed}:${q.id}:cache`) : undefined
  return { levels, item, companion, cache }
}

/** A Rift Cache straight into the character: items to bag (or stash), gold, shards, sigils. */
export function openCache(c: Character, seed: string): Item[] {
  const items: Item[] = []
  for (const d of rollLoot(createRng(seed), CHESTS.cache, c.level, 0, 0, c.luck)) {
    if (d.kind === 'item') {
      items.push(d.item)
      if (!addToBag(c, d.item)) {
        const i = c.stash.indexOf(null)
        if (i >= 0) c.stash[i] = d.item
      }
    }
    if (d.kind === 'gold') c.gold += d.amount
    if (d.kind === 'potion') c.potions++
    if (d.kind === 'shards') c.shards += d.amount
    if (d.kind === 'sigil') addSigil(c, d.sigil)
  }
  return items
}
