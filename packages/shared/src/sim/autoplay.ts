import { SKILLS, type SkillId } from '../data/skills'
import { findPath } from '../world/astar'
import { BODY, type PlayerInput, type SimWorld } from './world'

/**
 * Dungeon autoplay (mobile-MMO "auto battle"): fight the nearest enemy, grab loot, open chests,
 * then walk to the exit. Paths are A* over the tile grid; anything it can't reach or finish
 * within a while is skipped, so it never gets stuck on one goal.
 */
export interface AutoState {
  path: [number, number][]
  /** Goal key ("u12", "d4", "c7", "exit") and its tile. */
  goal: string
  goalTile: number
  repath: number
  stuck: number
  /** Seconds without getting closer to the current goal (`best` = closest so far). */
  busy: number
  best: number
  /** Target's HP last frame: hurting it counts as progress too. */
  hp: number
  skip: Set<string>
  /** Goals with no path at all; unlike `skip`, a nearby attacker in here stays ignored. */
  blocked: Set<string>
  /** Sweeps over skipped goals before taking the exit. */
  retries: number
}

export const createAutoState = (): AutoState => ({
  path: [],
  goal: '',
  goalTile: -1,
  repath: 0,
  stuck: 0,
  busy: 0,
  best: Infinity,
  hp: Infinity,
  skip: new Set(),
  blocked: new Set(),
  retries: 0,
})

/** Seconds without progress before a goal is given up (mob behind water, loot the bag can't take). */
const GIVE_UP = 4
const POTION_AT = 0.35
const THREAT_NEAR = 70
const THREAT_AGGRO = 160

export interface AutoResult {
  input: PlayerInput
  /** The caller drinks a potion if it has one off cooldown. */
  potion: boolean
  /** What it's doing, for the HUD. */
  doing: 'fight' | 'loot' | 'chest' | 'exit' | 'idle'
}

export function autoplay(
  w: SimWorld,
  s: AutoState,
  exit: { x: number; y: number } | null,
  skills: readonly SkillId[],
  dt: number,
): AutoResult {
  const p = w.player
  const idle: AutoResult = {
    input: { x: 0, y: 0, dodge: false, aimX: p.m.x, aimY: p.m.y - BODY, skill: null },
    potion: false,
    doing: 'idle',
  }
  if (p.dead) return idle
  const dist = (x: number, y: number) => Math.hypot(x - p.m.x, y - p.m.y)
  const ok = (key: string) => !s.skip.has(key)

  // Priority: enemies, then loot, then chests, then the exit.
  let target: { key: string; x: number; y: number; doing: AutoResult['doing'] } | null = null
  const nearest = <T extends { x: number; y: number }>(list: T[], key: (t: T) => string) => {
    let best: T | null = null
    for (const t of list)
      if (ok(key(t)) && (!best || dist(t.x, t.y) < dist(best.x, best.y))) best = t
    return best
  }
  // Only the exit left but some goals were given up: sweep again (mobs wander back into reach).
  const open = [
    ...w.units.filter((u) => u.team === 'enemy' && !u.dead).map((u) => `u${u.id}`),
    ...w.drops.map((d) => `d${d.id}`),
    ...w.chests.map((c) => `c${c.id}`),
  ]
  if (open.length && s.retries < 2 && open.every((k) => s.skip.has(k))) {
    s.skip.clear()
    s.blocked.clear()
    s.retries++
  }
  const foes = w.units
    .filter((u) => u.team === 'enemy' && !u.dead)
    .map((u) => ({ u, x: u.m.x, y: u.m.y }))
  // Never walk past a fight: anything close, or hunting us, is fought even if given up before.
  const threats = foes.filter(
    (f) =>
      !s.blocked.has(`u${f.u.id}`) &&
      (dist(f.x, f.y) < THREAT_NEAR || (f.u.aggro && dist(f.x, f.y) < THREAT_AGGRO)),
  )
  for (const t of threats) s.skip.delete(`u${t.u.id}`)
  const foe = nearest(threats, (t) => `u${t.u.id}`) ?? nearest(foes, (t) => `u${t.u.id}`)
  const drop = nearest(w.drops, (d) => `d${d.id}`)
  const chest = nearest(w.chests, (c) => `c${c.id}`)
  // Grab nearby loot before walking off to a distant fight (drops expire).
  const lootFirst = drop && dist(drop.x, drop.y) < 150 && !(foe && dist(foe.x, foe.y) < 100)
  if (foe && !lootFirst) target = { key: `u${foe.u.id}`, x: foe.x, y: foe.y, doing: 'fight' }
  else if (drop) target = { key: `d${drop.id}`, x: drop.x, y: drop.y, doing: 'loot' }
  else if (chest) target = { key: `c${chest.id}`, x: chest.x, y: chest.y, doing: 'chest' }
  else if (exit && ok('exit')) target = { key: 'exit', x: exit.x, y: exit.y - 8, doing: 'exit' }
  if (!target) {
    s.skip.clear() // nothing left: retry what was given up (a mob may have walked into reach)
    return idle
  }

  if (target.key !== s.goal)
    [s.goal, s.busy, s.best, s.hp, s.goalTile, s.path, s.repath] = [
      target.key,
      0,
      Infinity,
      Infinity,
      -1,
      [],
      0,
    ]
  const result: AutoResult = { ...idle, doing: target.doing }
  result.potion = p.hp < p.stats.maxHp * POTION_AT
  const d = dist(target.x, target.y)
  const giveUp = () => {
    s.skip.add(target.key)
    s.goal = ''
    return idle
  }
  // Progress = hurting the foe or shortening the remaining route; none for a while → give up.
  const hp = foe && target.doing === 'fight' ? foe.u.hp : Infinity
  const progress = (left: number) => {
    if (left < s.best - 2 || hp < s.hp) [s.best, s.busy] = [Math.min(left, s.best), 0]
    else s.busy += dt
    s.hp = hp
    return s.busy <= (target.doing === 'fight' ? GIVE_UP * 2 : GIVE_UP)
  }

  if (foe && target.doing === 'fight') {
    result.input.aimX = foe.x
    result.input.aimY = foe.y - BODY
    // Strongest ready skill whose reach covers the foe; the basic attack otherwise.
    result.input.skill =
      skills.find((id) => !(p.cooldowns[id]! > 0) && d <= SKILLS[id].range + 10) ?? null
    // Roll in on casters that back away (pyromancers keep 70-130 px).
    result.input.dodge = d > 30 && d < 90 && foe.u.def.ai?.type === 'ranged'
    if (d < 20) return progress(d) ? result : giveUp() // in melee: stand and swing
  } else if (d < 4) return progress(d) ? result : giveUp()

  // Walk the A* path; re-plan when the goal moves to another tile or we're wedged.
  const T = w.map.tileSize
  const pt = [Math.floor(p.m.x / T), Math.floor(p.m.y / T)] as const
  const gt = [Math.floor(target.x / T), Math.floor(target.y / T)] as const
  const tile = gt[1] * w.map.width + gt[0]
  s.repath -= dt
  if ((tile !== s.goalTile && s.repath <= 0) || s.stuck > 0.5) {
    const path = findPath(w.map, pt[0], pt[1], gt[0], gt[1], 6000)
    if (!path) {
      s.blocked.add(target.key)
      return giveUp()
    }
    ;[s.path, s.goalTile, s.repath, s.stuck] = [path, tile, 0.3, 0]
  }
  while (s.path.length && s.path[0]![0] === pt[0] && s.path[0]![1] === pt[1]) s.path.shift()
  const [wx, wy] = s.path.length
    ? [(s.path[0]![0] + 0.5) * T, (s.path[0]![1] + 0.5) * T]
    : [target.x, target.y]
  const wd = Math.hypot(wx - p.m.x, wy - p.m.y) || 1
  if (!progress(s.path.length * T + wd)) return giveUp()
  result.input.x = (wx - p.m.x) / wd
  result.input.y = (wy - p.m.y) / wd
  return result
}

/** Call after the step with the distance moved, to detect being wedged on a corner. */
export function autoMoved(s: AutoState, moved: number, wanted: boolean, dt: number) {
  s.stuck = wanted && moved < 0.05 ? s.stuck + dt : 0
}
