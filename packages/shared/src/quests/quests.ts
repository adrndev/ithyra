import type { Rarity } from '../data/items'
import { unitName, type UnitKind } from '../data/units'
import { BIOMES, type BiomeId } from '../data/biomes'
import { REGIONS, type RegionId } from '../data/regions'
import { createRng } from '../rng/rng'
import { NPCS } from '../data/npcs'
import { difficulty, RIFT } from '../data/endgame'

const npcName = (id: string) =>
  id === 'board' ? 'the bounty board' : (NPCS[id as keyof typeof NPCS]?.name ?? id)

export type Objective =
  | { type: 'kill'; kind?: UnitKind; elite?: boolean; count: number }
  | { type: 'chest'; count: number }
  /** Dungeon floor reached; `biome` defaults to the crypt (Act 1). */
  | { type: 'depth'; depth: number; biome?: BiomeId }
  /** Boss killed; `unit` defaults to the Bone Warden. */
  | { type: 'boss'; unit?: UnitKind }
  | { type: 'talk'; npc: string }
  | { type: 'visit'; region: RegionId }
  /** Endless Rift floor reached. */
  | { type: 'rift'; floor: number }
  /** Any dungeon boss killed on this difficulty or higher. */
  | { type: 'clear'; difficulty: number }

export interface QuestDef {
  id: string
  kind: 'main' | 'side' | 'bounty' | 'contract'
  name: string
  /** NPC id who offers it and takes it back ('board' = bounty board). */
  giver: string
  /** Offer text shown in dialogue. */
  text: string
  /** Shown when turning in. */
  done: string
  /** Completed in order. */
  objectives: Objective[]
  /** `companion`: a story companion joins on turn-in. */
  rewards: { xp: number; gold: number; item?: Rarity; companion?: string; cache?: boolean }
  requires?: string[]
  minLevel?: number
}

export interface QuestState {
  step: number
  progress: number
  /** active → complete (ready to turn in) → done (turned in). */
  status: 'active' | 'complete' | 'done'
}

export type QuestEvent =
  | { type: 'kill'; kind: UnitKind; elite: boolean }
  | { type: 'chest' }
  | { type: 'depth'; depth: number; biome: BiomeId }
  | { type: 'boss'; unit: UnitKind }
  | { type: 'talk'; npc: string }
  | { type: 'visit'; region: RegionId }
  | { type: 'rift'; floor: number }
  | { type: 'clear'; difficulty: number }

/** Has the quest log this shape (subset of Character) — keeps this module independent. */
export interface QuestLog {
  level: number
  quests: Record<string, QuestState>
}

const needed = (o: Objective) => (o.type === 'kill' || o.type === 'chest' ? o.count : 1)

export function canAccept(log: QuestLog, q: QuestDef): boolean {
  return (
    !log.quests[q.id] &&
    log.level >= (q.minLevel ?? 1) &&
    (q.requires ?? []).every((r) => log.quests[r]?.status === 'done')
  )
}

export function acceptQuest(log: QuestLog, q: QuestDef): boolean {
  if (!canAccept(log, q)) return false
  log.quests[q.id] = { step: 0, progress: 0, status: 'active' }
  return true
}

function matches(o: Objective, e: QuestEvent): number {
  switch (o.type) {
    case 'kill':
      return e.type === 'kill' && (!o.kind || o.kind === e.kind) && (!o.elite || e.elite) ? 1 : 0
    case 'chest':
      return e.type === 'chest' ? 1 : 0
    case 'depth':
      return e.type === 'depth' && e.depth >= o.depth && e.biome === (o.biome ?? 'crypt') ? 1 : 0
    case 'boss':
      return e.type === 'boss' && e.unit === (o.unit ?? 'boss') ? 1 : 0
    case 'talk':
      return e.type === 'talk' && e.npc === o.npc ? 1 : 0
    case 'visit':
      return e.type === 'visit' && e.region === o.region ? 1 : 0
    case 'rift':
      return e.type === 'rift' && e.floor >= o.floor ? 1 : 0
    case 'clear':
      return e.type === 'clear' && e.difficulty >= o.difficulty ? 1 : 0
  }
}

/** Applies a game event to every active quest; returns the ids that progressed. */
export function questEvent(log: QuestLog, defs: readonly QuestDef[], e: QuestEvent): string[] {
  const moved: string[] = []
  for (const q of defs) {
    const st = log.quests[q.id]
    if (st?.status !== 'active') continue
    const o = q.objectives[st.step]!
    const inc = matches(o, e)
    if (!inc) continue
    st.progress += inc
    moved.push(q.id)
    if (st.progress >= needed(o)) {
      st.step++
      st.progress = 0
      if (st.step >= q.objectives.length) st.status = 'complete'
    }
  }
  return moved
}

const plural = (name: string, n: number) =>
  n === 1
    ? name
    : name.endsWith('s')
      ? name
      : name.endsWith('f')
        ? `${name.slice(0, -1)}ves`
        : `${name}s`

export function objectiveText(o: Objective): string {
  switch (o.type) {
    case 'kill':
      return `Slay ${o.count} ${o.elite ? 'elite ' : ''}${o.kind ? plural(unitName(o.kind), o.count) : 'monsters'}`
    case 'chest':
      return `Open ${o.count} chest${o.count > 1 ? 's' : ''}`
    case 'depth':
      return `Reach ${BIOMES[o.biome ?? 'crypt'].name} floor ${o.depth}`
    case 'boss':
      return `Defeat ${unitName(o.unit ?? 'boss')}`
    case 'talk':
      return `Speak with ${npcName(o.npc)}`
    case 'visit':
      return `Travel to ${REGIONS[o.region].name}`
    case 'rift':
      return `Reach ${RIFT.name} floor ${o.floor}`
    case 'clear':
      return `Defeat a dungeon boss on ${difficulty(o.difficulty).name}+`
  }
}

/** Current objective line with progress, e.g. "Slay 5 slimes 2/5". */
export function progressText(q: QuestDef, st: QuestState): string {
  if (st.status !== 'active')
    return st.status === 'complete' ? `Return to ${npcName(q.giver)}` : 'Done'
  const o = q.objectives[st.step]!
  const n = needed(o)
  return n > 1 ? `${objectiveText(o)} ${st.progress}/${n}` : objectiveText(o)
}

/** Three daily bounties from the date (same for everyone that day). */
export function dailyBounties(day: string, level: number): QuestDef[] {
  const rng = createRng(`bounty:${day}`)
  // Bounties follow the player's level band: the region and dungeon they're working through.
  const band = level < 10 ? 'crypt' : level < 20 ? 'cave' : 'temple'
  const kinds: Record<BiomeId, UnitKind[]> = {
    crypt: ['slime', 'pyromancer', 'boar'],
    cave: ['wolf', 'pixie', 'bramble', 'spider'],
    temple: ['crab', 'drowned', 'siren'],
  }
  const pool: Objective[] = [
    { type: 'kill', kind: rng.pick(kinds[band]), count: rng.int(8, 14) },
    { type: 'chest', count: rng.int(2, 4) },
    { type: 'kill', elite: true, count: rng.int(1, 3) },
    { type: 'depth', depth: 3, biome: band },
    { type: 'kill', count: rng.int(25, 40) },
  ]
  const picks = [...pool].sort(() => rng.next() - 0.5).slice(0, 3)
  return picks.map((o, i) => ({
    id: `bounty:${day}:${i}`,
    kind: 'bounty',
    name: `Bounty: ${objectiveText(o)}`,
    giver: 'board',
    text: 'Posted by the Town Watch. Paid on completion.',
    done: 'The Watch pays its debts.',
    objectives: [o],
    rewards: { xp: 60 * level, gold: 40 + 15 * level, item: i === 0 ? 'rare' : undefined },
  }))
}
