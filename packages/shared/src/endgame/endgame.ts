import type { Rng } from '../rng/rng'
import { createRng } from '../rng/rng'
import type { Mods } from '../data/items'
import {
  difficulty,
  DIFFICULTY_COUNT,
  PARAGON,
  PARAGON_XP_GROWTH,
  RIFT,
  SIGIL_CAP,
  SIGIL_MODS,
  type SigilModId,
} from '../data/endgame'
import type { QuestDef, Objective } from '../quests/quests'
import { objectiveText } from '../quests/quests'

/** Everything a run's difficulty, sigil and rift floor change, resolved to numbers the sim uses. */
export interface RunMods {
  hp: number
  dmg: number
  speed: number
  burn: number
  /** Extra elite chance per room (generator). */
  elite: number
  /** Player light radius multiplier. */
  light: number
  noRegen: boolean
  /** Bonus percents. */
  xp: number
  mf: number
  gold: number
  ilvl: number
  mythic: number
}

export interface RunSetup {
  difficulty: number
  sigil?: readonly SigilModId[]
  /** Endless Rift floor (1-based), 0/undefined outside the rift. */
  riftFloor?: number
}

export function runMods(s: RunSetup): RunMods {
  const d = difficulty(s.difficulty)
  const m: RunMods = {
    hp: d.hp,
    dmg: d.dmg,
    speed: 1,
    burn: 0,
    elite: 0,
    light: 1,
    noRegen: false,
    xp: d.xp,
    mf: d.mf,
    gold: d.gold,
    ilvl: d.ilvl,
    mythic: d.mythic,
  }
  for (const id of s.sigil ?? []) {
    const x = SIGIL_MODS[id]
    m.hp *= x.hp ?? 1
    m.dmg *= x.dmg ?? 1
    m.speed *= x.speed ?? 1
    m.burn += x.burn ?? 0
    m.elite += x.elite ?? 0
    m.light *= x.light ?? 1
    m.noRegen ||= !!x.noRegen
    m.xp += x.xp ?? 0
    m.mf += x.mf ?? 0
    m.gold += x.gold ?? 0
  }
  const f = Math.max(0, (s.riftFloor ?? 0) - 1)
  m.hp *= RIFT.hpPerFloor ** f
  m.dmg *= RIFT.dmgPerFloor ** f
  m.xp += RIFT.xpPerFloor * f
  m.mf += RIFT.mfPerFloor * f
  return m
}
export const NORMAL_MODS: RunMods = runMods({ difficulty: 0 })

/** Highest difficulty index a character of this level may pick. */
export function maxDifficulty(level: number): number {
  let t = 0
  while (t + 1 < DIFFICULTY_COUNT && difficulty(t + 1).minLevel <= level) t++
  return t
}

// --- sigils ---
export interface Sigil {
  id: string
  mods: SigilModId[]
}

/** 1–3 distinct modifiers; more of them at higher levels. */
export function rollSigil(rng: Rng, level: number): Sigil {
  const ids = Object.keys(SIGIL_MODS) as SigilModId[]
  const n = Math.min(
    3,
    rng.int(1, level >= 50 ? 3 : level >= 35 ? 2 : 1) + (rng.chance(0.2) ? 1 : 0),
  )
  const mods: SigilModId[] = []
  while (mods.length < n) {
    const m = rng.pick(ids)
    if (!mods.includes(m)) mods.push(m)
  }
  return { id: rng.int(0, 2 ** 30).toString(36), mods }
}

export const sigilName = (s: Sigil) =>
  `Sigil of ${s.mods.map((m) => SIGIL_MODS[m].name).join(', ')}`

/** Keeps the newest `SIGIL_CAP` sigils. */
export function addSigil(c: { sigils: Sigil[] }, s: Sigil) {
  c.sigils.push(s)
  if (c.sigils.length > SIGIL_CAP) c.sigils.shift()
}

/** Removes and returns a carried sigil (it is used up on entering). */
export function takeSigil(c: { sigils: Sigil[] }, id: string): Sigil | null {
  const i = c.sigils.findIndex((s) => s.id === id)
  return i < 0 ? null : c.sigils.splice(i, 1)[0]!
}

// --- Endless Rift ---
export const isGuardianFloor = (floor: number) => floor % RIFT.guardianEvery === 0
export const riftBiome = (floor: number) =>
  RIFT.biomes[Math.floor((floor - 1) / RIFT.guardianEvery) % RIFT.biomes.length]!
export const riftLevel = (charLevel: number, floor: number) =>
  charLevel + Math.floor((floor - 1) / RIFT.levelEvery)

export interface RiftResult {
  floor: number
  /** Seconds from entering floor 1 to the end. */
  time: number
}
/** Deeper wins; equal floors go to the faster run. */
export const betterRun = (a: RiftResult, b: RiftResult | null | undefined) =>
  !b || a.floor > b.floor || (a.floor === b.floor && a.time < b.time)

// --- Paragon ---
export interface ParagonState {
  level: number
  xp: number
  /** Points per node id. */
  nodes: Record<string, number>
}
export const createParagon = (): ParagonState => ({ level: 0, xp: 0, nodes: {} })

/** XP for the next Paragon level: the level-60 bar, growing a little each level. */
export const paragonXpToNext = (p: number, capXp: number) =>
  Math.round(capXp * (1 + PARAGON_XP_GROWTH * p))

export const paragonSpent = (p: ParagonState) => Object.values(p.nodes).reduce((a, b) => a + b, 0)
export const paragonPoints = (p: ParagonState) => p.level - paragonSpent(p)

export function spendParagon(p: ParagonState, id: string): boolean {
  const node = PARAGON.find((n) => n.id === id)
  if (!node || paragonPoints(p) <= 0 || (p.nodes[id] ?? 0) >= node.max) return false
  p.nodes[id] = (p.nodes[id] ?? 0) + 1
  return true
}

export const resetParagon = (p: ParagonState) => void (p.nodes = {})

export function paragonMods(
  p: ParagonState,
  primary: 'str' | 'dex' | 'int' | 'vit' | 'spi',
): Mods[] {
  const out: Mods[] = []
  for (const node of PARAGON) {
    const n = p.nodes[node.id] ?? 0
    if (!n) continue
    const m: Mods = {}
    for (const [k, v] of Object.entries(node.mods))
      if (typeof v === 'number') (m as Record<string, number>)[k] = v * n
    if (node.primary) m[primary] = (m[primary] ?? 0) + node.primary * n
    out.push(m)
  }
  return out
}

// --- weekly contracts ---
/** ISO week id, e.g. "2026-W49" (same for everyone that week). */
export function isoWeek(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7))
  const week = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7)
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

/** Three weekly contracts, each paid with a Rift Cache. */
export function weeklyContracts(week: string, level: number): QuestDef[] {
  const rng = createRng(`contract:${week}`)
  const top = Math.max(1, maxDifficulty(level) - 1)
  const pool: Objective[] = [
    level >= RIFT.minLevel
      ? { type: 'rift', floor: 5 * rng.int(1, 1 + Math.floor((level - RIFT.minLevel) / 10)) }
      : { type: 'kill', elite: true, count: 8 },
    { type: 'clear', difficulty: top },
    { type: 'kill', elite: true, count: rng.int(10, 16) },
    { type: 'kill', count: rng.int(150, 250) },
    { type: 'chest', count: rng.int(10, 15) },
  ]
  const picks = [
    pool[0]!,
    ...pool
      .slice(1)
      .sort(() => rng.next() - 0.5)
      .slice(0, 2),
  ]
  return picks.map((o, i) => ({
    id: `contract:${week}:${i}`,
    kind: 'contract',
    name: `Contract: ${objectiveText(o)}`,
    giver: 'board',
    text: 'A sealed contract from the Rift Wardens. Paid in a Rift Cache.',
    done: 'The Wardens send a Rift Cache, as promised.',
    objectives: [o],
    rewards: { xp: 300 * level, gold: 200 + 60 * level, cache: true },
  }))
}
