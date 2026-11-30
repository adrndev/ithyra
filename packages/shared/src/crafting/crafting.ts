// Phase 11 systems: professions, gathering, fishing (bite table + reel minigame), crafting,
// buffs, tools, blacksmith sockets/gems/reforge, bestiary, codex and achievements.
import {
  ACHIEVEMENTS,
  BESTIARY_TIERS,
  BUFFS,
  FISH,
  MAX_PROF_LEVEL,
  MAX_TOOL,
  NODES,
  PROFESSIONS,
  RECIPES,
  TOOLS,
  gemMods,
  parseGem,
  toolCost,
  type AchievementDef,
  type Profession,
  type Tool,
} from '../data/crafting'
import { BASES, type Mods, type Slot } from '../data/items'
import { rollAffixes, type Item } from '../items/items'
import type { Rng } from '../rng/rng'
import type { Character } from '../character/character'

export type Counters = Record<AchievementDef['stat'], number>

/** Everything Phase 11 adds to the character sheet (merged into Character). */
export interface CraftingState {
  /** Material pouch: stacks without using bag slots. */
  materials: Record<string, number>
  professions: Record<Profession, { level: number; xp: number }>
  tools: Record<Tool, number>
  /** Active timed buffs; `until` in epoch seconds. */
  buffs: { id: string; until: number }[]
  /** Kills per monster kind. */
  bestiary: Record<string, number>
  codex: { fish: Record<string, { count: number; best: number }>; items: string[] }
  counters: Counters
  achievements: string[]
  title: string | null
}

export function createCraftingState(): CraftingState {
  return {
    materials: {},
    professions: Object.fromEntries(
      PROFESSIONS.map((p) => [p, { level: 1, xp: 0 }]),
    ) as CraftingState['professions'],
    tools: { pickaxe: 1, sickle: 1, hatchet: 1, rod: 1 },
    buffs: [],
    bestiary: {},
    codex: { fish: {}, items: [] },
    counters: {
      kills: 0,
      fish: 0,
      gathered: 0,
      crafted: 0,
      level: 0,
      companions: 0,
      boss: 0,
      lakelord: 0,
      events: 0,
    },
    achievements: [],
    title: null,
  }
}

// --- professions ---
export const profXpToNext = (level: number) => Math.floor(40 * level ** 1.5)

export function gainProf(c: Character, p: Profession, xp: number): number {
  const s = c.professions[p]
  let gained = 0
  s.xp += xp
  while (s.level < MAX_PROF_LEVEL && s.xp >= profXpToNext(s.level)) {
    s.xp -= profXpToNext(s.level)
    s.level++
    gained++
  }
  return gained
}

const addMat = (c: Character, id: string, n: number) =>
  (c.materials[id] = (c.materials[id] ?? 0) + n)
export const hasMats = (c: Character, mats: Record<string, number>) =>
  Object.entries(mats).every(([id, n]) => (c.materials[id] ?? 0) >= n)
const takeMats = (c: Character, mats: Record<string, number>) => {
  for (const [id, n] of Object.entries(mats)) c.materials[id] = (c.materials[id] ?? 0) - n
}

// --- gathering ---
export type GatherResult =
  | { ok: false; reason: string }
  | { ok: true; drops: [string, number][]; profLevels: number; xp: number }

/** One gather from a node: yields scale with the tool tier; moonpetal doubles at night. */
export function gather(c: Character, node: string, rng: Rng, night: boolean): GatherResult {
  const def = NODES[node]
  if (!def) return { ok: false, reason: 'Nothing to gather' }
  if (c.professions[def.prof].level < def.level)
    return { ok: false, reason: `Needs ${def.prof} ${def.level}` }
  const tool = (Object.keys(TOOLS) as Tool[]).find((t) => TOOLS[t] === def.prof)!
  const tier = c.tools[tool]
  const drops: [string, number][] = def.yields.map(([id, lo, hi]) => [
    id,
    rng.int(lo, hi + tier - 1) * (def.night && night ? 2 : 1),
  ])
  for (const [id, chance] of def.extras ?? []) if (rng.chance(chance)) drops.push([id, 1])
  for (const [id, n] of drops) addMat(c, id, n)
  c.counters.gathered++
  return { ok: true, drops, profLevels: gainProf(c, def.prof, def.xp), xp: def.xp }
}

// --- fishing ---
/** Which fish bites: weights filtered by fishing level and boosted by time/weather. */
export function rollFish(
  rng: Rng,
  cond: { night: boolean; rain: boolean; storm: boolean },
  fishLevel: number,
  rod: number,
): { id: string; size: number } {
  const pool = Object.entries(FISH)
    .filter(([, f]) => f.level <= fishLevel + rod - 1)
    .map(([id, f]) => {
      // Conditional fish only bite in their weather/time, and bite eagerly then.
      const needs = [f.night && !cond.night, f.rain && !cond.rain, f.storm && !cond.storm]
      const w = needs.some(Boolean) ? 0 : f.weight * (f.night || f.rain || f.storm ? 3 : 1)
      return [id, w * (id === 'goldfin' || id === 'lakelord' ? 1 + 0.25 * (rod - 1) : 1)] as const
    })
  let r = rng.next() * pool.reduce((s, [, w]) => s + w, 0)
  let id = 'perch'
  for (const [fid, w] of pool)
    if ((r -= w) < 0) {
      id = fid
      break
    }
  const [lo, hi] = FISH[id]!.size
  return { id, size: Math.round(rng.range(lo, hi) * 100) / 100 }
}

/** Seconds until a bite; better rods bite sooner. */
export const biteDelay = (rng: Rng, rod: number) => rng.range(2, 6) / (1 + 0.2 * (rod - 1))

/**
 * Reel minigame (0..1 bar): the fish darts around; holding lifts the catch zone, letting go lets
 * it sink. Progress fills while the fish is inside the zone and drains outside it.
 */
export interface Reel {
  fish: number
  fishTarget: number
  zone: number
  zoneV: number
  size: number
  progress: number
  fight: number
  rng: Rng
}
export function createReel(id: string, rod: number, rng: Rng): Reel {
  const fight = FISH[id]!.fight
  return {
    fish: 0.5,
    fishTarget: 0.5,
    zone: 0.4,
    zoneV: 0,
    size: Math.max(0.14, 0.3 - fight * 0.12 + 0.02 * (rod - 1)),
    progress: 0.3,
    fight,
    rng,
  }
}
export function stepReel(r: Reel, holding: boolean, dt: number): 'won' | 'lost' | null {
  // Fish picks new targets more often, and further away, the harder it fights.
  if (r.rng.chance(dt * (0.8 + 2.5 * r.fight))) r.fishTarget = r.rng.range(0, 1)
  r.fish += (r.fishTarget - r.fish) * Math.min(1, dt * (1 + 3 * r.fight))
  r.zoneV += (holding ? 2.6 : -2.2) * dt
  r.zoneV *= Math.exp(-2 * dt)
  r.zone = Math.min(1 - r.size, Math.max(0, r.zone + r.zoneV * dt))
  if (r.zone === 0 || r.zone === 1 - r.size) r.zoneV *= -0.3
  const inside = r.fish >= r.zone && r.fish <= r.zone + r.size
  r.progress = Math.min(1, Math.max(0, r.progress + (inside ? 0.32 : -0.22) * dt))
  return r.progress >= 1 ? 'won' : r.progress <= 0 ? 'lost' : null
}

/** A landed fish: pouch, fish log, counters and fishing xp. Returns profession levels gained. */
export function recordCatch(c: Character, id: string, size: number): number {
  addMat(c, id, 1)
  const log = (c.codex.fish[id] ??= { count: 0, best: 0 })
  log.count++
  log.best = Math.max(log.best, size)
  c.counters.fish++
  if (id === 'lakelord') c.counters.lakelord++
  return gainProf(c, 'fishing', FISH[id]!.xp)
}

// --- crafting & buffs ---
export function canCraft(c: Character, id: string): string | null {
  const r = RECIPES[id]
  if (!r) return 'Unknown recipe'
  if (r.prof && c.professions[r.prof].level < r.level) return `Needs ${r.prof} ${r.level}`
  if (!hasMats(c, r.inputs)) return 'Missing materials'
  if ((r.gold ?? 0) > c.gold) return 'Not enough gold'
  return null
}

export function craft(c: Character, id: string, now: number): boolean {
  if (canCraft(c, id)) return false
  const r = RECIPES[id]!
  takeMats(c, r.inputs)
  c.gold -= r.gold ?? 0
  const out = r.output
  if ('potion' in out) c.potions += out.potion
  else if ('buff' in out) applyBuff(c, out.buff, now)
  else addMat(c, out.material, out.count)
  if (r.prof) gainProf(c, r.prof, r.xp)
  c.counters.crafted++
  return true
}

/** One elixir and one food at a time; a new one replaces the old in its slot. */
export function applyBuff(c: Character, id: string, now: number) {
  const def = BUFFS[id]!
  c.buffs = c.buffs.filter((b) => BUFFS[b.id]!.slot !== def.slot)
  c.buffs.push({ id, until: now + def.duration })
}
/** Drops expired buffs; returns true if any expired (stats need a recompute). */
export function pruneBuffs(c: Character, now: number): boolean {
  const n = c.buffs.length
  c.buffs = c.buffs.filter((b) => b.until > now)
  return c.buffs.length !== n
}
export const buffMods = (c: Character): Mods[] => c.buffs.map((b) => BUFFS[b.id]!.mods)

export function upgradeTool(c: Character, t: Tool): boolean {
  const tier = c.tools[t]
  if (tier >= MAX_TOOL) return false
  const cost = toolCost(tier)
  if (c.gold < cost.gold || !hasMats(c, cost.mats)) return false
  c.gold -= cost.gold
  takeMats(c, cost.mats)
  c.tools[t]++
  return true
}

// --- blacksmith: sockets, gems, reforge ---
export const maxSockets = (slot: Slot) => (slot === 'mainHand' || slot === 'chest' ? 2 : 1)
export const socketCost = (it: Item) => {
  const n = it.sockets?.length ?? 0
  return { gold: 200 * (n + 1), scrap: 20 * (n + 1) }
}
export function addSocket(c: Character, it: Item): boolean {
  const n = it.sockets?.length ?? 0
  const cost = socketCost(it)
  if (n >= maxSockets(BASES[it.base].slot) || c.gold < cost.gold || c.scrap < cost.scrap)
    return false
  c.gold -= cost.gold
  c.scrap -= cost.scrap
  it.sockets = [...(it.sockets ?? []), null]
  return true
}
export function insertGem(c: Character, it: Item, i: number, gem: string): boolean {
  if (!it.sockets || it.sockets[i] !== null || !parseGem(gem) || (c.materials[gem] ?? 0) < 1)
    return false
  c.materials[gem]!--
  it.sockets[i] = gem
  return true
}
export const UNSOCKET_GOLD = 50
/** Jeweler takes the gem back out (intact) for a fee. */
export function removeGem(c: Character, it: Item, i: number): boolean {
  const gem = it.sockets?.[i]
  if (!gem || c.gold < UNSOCKET_GOLD) return false
  c.gold -= UNSOCKET_GOLD
  addMat(c, gem, 1)
  it.sockets![i] = null
  return true
}
export const socketMods = (it: Item): Mods[] =>
  (it.sockets ?? []).filter((g) => !!g).map((g) => gemMods(g!))

export const reforgeCost = (it: Item) => {
  const n = it.reforges ?? 0
  return { gold: 100 * (n + 1), scrap: 10 * 2 ** Math.min(n, 6) }
}
/** Rerolls one affix into a different one the slot allows (cost doubles per reforge). */
export function reforge(c: Character, it: Item, i: number, rng: Rng): boolean {
  const cost = reforgeCost(it)
  if (!it.affixes[i] || it.legendary || c.gold < cost.gold || c.scrap < cost.scrap) return false
  const others = new Set(it.affixes.filter((_, j) => j !== i).map((a) => a.stat))
  const fresh = rollAffixes(rng, BASES[it.base].slot, it.ilvl, 1, [...others, it.affixes[i]!.stat])
  if (!fresh.length) return false
  c.gold -= cost.gold
  c.scrap -= cost.scrap
  it.affixes[i] = fresh[0]!
  it.reforges = (it.reforges ?? 0) + 1
  return true
}

// --- bestiary, codex, achievements ---
/** Bonus damage % against a kind from kills of it. */
export const bestiaryBonus = (kills: number) =>
  BESTIARY_TIERS.reduce((b, [n, pct]) => (kills >= n ? pct : b), 0)

export function recordKill(c: Character, kind: string, boss: boolean) {
  c.bestiary[kind] = (c.bestiary[kind] ?? 0) + 1
  c.counters.kills++
  if (boss) c.counters.boss++
}

/** Remembers an item for the codex (bases and legendaries ever found). */
export function noteItem(c: Character, it: Item) {
  for (const key of [it.base, it.legendary].filter((k) => !!k) as string[])
    if (!c.codex.items.includes(key)) c.codex.items.push(key)
}

export const achievementProgress = (c: Character, a: AchievementDef) =>
  a.stat === 'level' ? c.level : a.stat === 'companions' ? c.companions.length : c.counters[a.stat]

/** Unlocks every newly reached achievement; returns their ids. */
export function checkAchievements(c: Character): string[] {
  const fresh = Object.entries(ACHIEVEMENTS)
    .filter(([id, a]) => !c.achievements.includes(id) && achievementProgress(c, a) >= a.goal)
    .map(([id]) => id)
  c.achievements.push(...fresh)
  return fresh
}

export function setTitle(c: Character, achievement: string | null): boolean {
  if (achievement === null) return !(c.title = null)
  const t = ACHIEVEMENTS[achievement]?.title
  if (!t || !c.achievements.includes(achievement)) return false
  c.title = t
  return true
}
