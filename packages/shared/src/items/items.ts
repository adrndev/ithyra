import type { Rng } from '../rng/rng'
import {
  AFFIXES,
  BASES,
  LEGENDARIES,
  RARITIES,
  RARITY,
  SETS,
  type AffixDef,
  type BaseId,
  type LegendaryId,
  type Mods,
  type Rarity,
  type SetId,
  type Slot,
  type StatKey,
  type WeaponKind,
} from '../data/items'
import { gemMods } from '../data/crafting'

export interface ItemAffix {
  stat: StatKey
  value: number
  /** 1-based tier; higher is better. */
  tier: number
}

export interface Item {
  id: string
  base: BaseId
  rarity: Rarity
  ilvl: number
  name: string
  affixes: ItemAffix[]
  legendary?: LegendaryId
  /** Blacksmith upgrades (+1…+5): each adds 10% to implicit and affix values. */
  upgrade?: number
  set?: { id: SetId; piece: string }
  /** Gem sockets (blacksmith adds them; gem material ids or null for empty). */
  sockets?: (string | null)[]
  /** Times reforged (cost doubles). */
  reforges?: number
}

/** Bad-luck protection state, persisted per character. */
export interface LootLuck {
  /** Item rolls since the last legendary. */
  legendaryPity: number
}

/** After this many item rolls without a legendary, its chance ramps up. */
export const PITY_START = 120
const PITY_STEP = 0.5 // extra legendary weight per roll past PITY_START (base weight 4 of ~1000)

export function rollRarity(rng: Rng, magicFind: number, luck: LootLuck): Rarity {
  const mf = 1 + magicFind / 100
  const weights = RARITIES.map((r) => {
    let w = RARITY[r].weight * (r === 'common' ? 1 : mf)
    if (r === 'legendary') w += Math.max(0, luck.legendaryPity - PITY_START) * PITY_STEP
    return w
  })
  let roll = rng.next() * weights.reduce((a, b) => a + b)
  let i = 0
  while ((roll -= weights[i]!) > 0) i++
  const rarity = RARITIES[i]!
  luck.legendaryPity = rarity === 'legendary' ? 0 : luck.legendaryPity + 1
  return rarity
}

function weightedPick<T extends { weight: number }>(rng: Rng, list: T[]): T {
  let roll = rng.next() * list.reduce((a, b) => a + b.weight, 0)
  for (const x of list) if ((roll -= x.weight) <= 0) return x
  return list[list.length - 1]!
}

const DECIMAL_STATS = new Set<StatKey>(['hpRegen'])

/**
 * Rolls `count` distinct affixes for a slot; `exclude` stats are never picked (reforge).
 * `perfect`: best eligible tier at its max value (mythics).
 */
export function rollAffixes(
  rng: Rng,
  slot: Slot,
  ilvl: number,
  count: number,
  exclude: StatKey[] = [],
  perfect = false,
): ItemAffix[] {
  let pool = AFFIXES.filter(
    (a) =>
      (a.slots === 'any' || a.slots.includes(slot)) &&
      a.tiers[0]![0] <= ilvl &&
      !exclude.includes(a.stat),
  )
  const out: ItemAffix[] = []
  for (let n = 0; n < count && pool.length; n++) {
    const def: AffixDef = weightedPick(rng, pool)
    pool = pool.filter((a) => a !== def)
    const eligible = def.tiers.filter((t) => t[0] <= ilvl)
    // Usually the best tier the item level allows, sometimes one below.
    const tier = eligible.length - (!perfect && eligible.length > 1 && rng.chance(0.35) ? 2 : 1)
    const [, min, max] = eligible[tier]!
    const raw = perfect ? max : rng.range(min, max)
    out.push({
      stat: def.stat,
      value: DECIMAL_STATS.has(def.stat) ? Math.round(raw * 10) / 10 : Math.round(raw),
      tier: tier + 1,
    })
  }
  return out
}

function itemName(rng: Rng, baseName: string, affixes: ItemAffix[]): string {
  const defs = affixes.map((a) => AFFIXES.find((d) => d.stat === a.stat)!)
  const prefix = defs.find((d) => d.prefix)?.prefix
  const suffix = defs.find((d) => d.suffix)?.suffix
  const usePrefix = prefix && (!suffix || affixes.length > 1 || rng.chance(0.5))
  const useSuffix = suffix && (!prefix || affixes.length > 1 || !usePrefix)
  return [usePrefix ? prefix : '', baseName, useSuffix ? suffix : ''].filter(Boolean).join(' ')
}

const newId = (rng: Rng) => rng.int(0, 2 ** 30).toString(36) + rng.int(0, 2 ** 30).toString(36)

export interface ItemOptions {
  ilvl: number
  magicFind?: number
  luck?: LootLuck
  /** Force a rarity (chests, tests). */
  rarity?: Rarity
  /** The finder's class weapons: 60% of drops skip weapons they can't use (class-smart loot). */
  weapons?: readonly WeaponKind[]
  /** Chance a legendary becomes a mythic (difficulty; data/endgame). */
  mythic?: number
}

export function generateItem(rng: Rng, opts: ItemOptions): Item {
  const ilvl = Math.max(1, Math.floor(opts.ilvl))
  let rarity =
    opts.rarity ?? rollRarity(rng, opts.magicFind ?? 0, opts.luck ?? { legendaryPity: 0 })
  const count = () => rng.int(...RARITY[rarity].affixes)

  if (rarity === 'legendary' || rarity === 'mythic') {
    // Mythic = a legendary with perfect rolls and one extra affix.
    if (rarity === 'legendary' && opts.mythic && rng.chance(opts.mythic)) rarity = 'mythic'
    const mythic = rarity === 'mythic'
    const smartLeg = opts.weapons && rng.chance(0.6) // class-smart: weapons you can wield
    const options = (Object.keys(LEGENDARIES) as LegendaryId[]).filter((k) => {
      const w = (BASES[LEGENDARIES[k].base] as { weapon?: WeaponKind }).weapon
      return LEGENDARIES[k].level <= ilvl && (!smartLeg || !w || opts.weapons!.includes(w))
    })
    if (options.length) {
      const id = rng.pick(options)
      const def = LEGENDARIES[id]
      return {
        id: newId(rng),
        base: def.base,
        rarity,
        ilvl,
        name: def.name,
        legendary: id,
        affixes: rollAffixes(rng, BASES[def.base].slot, ilvl, count(), [], mythic),
      }
    }
    rarity = 'epic'
  }
  if (rarity === 'set') {
    const pieces = (Object.keys(SETS) as SetId[]).flatMap((set) =>
      (
        Object.entries(SETS[set].pieces) as [
          string,
          { name: string; base: BaseId; level: number },
        ][]
      )
        .filter(([, p]) => p.level <= ilvl)
        .map(([piece, p]) => ({ set, piece, p })),
    )
    if (pieces.length) {
      const { set, piece, p } = rng.pick(pieces)
      return {
        id: newId(rng),
        base: p.base,
        rarity,
        ilvl,
        name: p.name,
        set: { id: set, piece },
        affixes: rollAffixes(rng, BASES[p.base].slot, ilvl, count()),
      }
    }
    rarity = 'rare'
  }
  const smart = opts.weapons && rng.chance(0.6)
  const bases = (Object.keys(BASES) as BaseId[]).filter((b) => {
    const w = (BASES[b] as { weapon?: WeaponKind }).weapon
    return BASES[b].level <= ilvl && (!smart || !w || opts.weapons!.includes(w))
  })
  // Favor bases near the item level so better bases replace starter ones as you progress.
  const base = weightedPick(
    rng,
    bases.map((b) => ({ b, weight: 1 + BASES[b].level / 3 })),
  ).b
  const affixes = rollAffixes(rng, BASES[base].slot, ilvl, count())
  const name = rarity === 'common' ? BASES[base].name : itemName(rng, BASES[base].name, affixes)
  return { id: newId(rng), base, rarity, ilvl, name, affixes }
}

/** Everything an item contributes on its own (set bonuses depend on other pieces; see character stats). */
export function itemMods(item: Item): Mods[] {
  const base = BASES[item.base]
  const k = 1 + 0.1 * (item.upgrade ?? 0)
  const scale = (m: Mods): Mods =>
    Object.fromEntries(
      Object.entries(m).map(([key, v]) => [
        key,
        typeof v === 'number' ? Math.round(v * k * 10) / 10 : v,
      ]),
    )
  const mods: Mods[] = []
  if ('implicit' in base) mods.push(scale(base.implicit))
  mods.push(scale(Object.fromEntries(item.affixes.map((a) => [a.stat, a.value]))))
  if (item.legendary) mods.push(LEGENDARIES[item.legendary].mods) // powers don't scale
  for (const g of item.sockets ?? []) if (g) mods.push(gemMods(g)) // gems don't scale either
  return mods
}
