import type { WeaponKind } from '../data/items'
import { createRng, type Rng } from '../rng/rng'
import { SKILLS, type SkillDef, type SkillId } from '../data/skills'
import { UNITS, type UnitDef, type UnitKind } from '../data/units'
import { lineClear, moveBox, type Grid } from '../world/collision'
import { buildFlowField, flowDir, type FlowField } from '../world/flowfield'
import { createMover, DIR_VEC, dirOf, stepMover, type Intent, type Mover } from './player'
import { CHESTS, rollLoot, type ChestTier, type LootDef, type LootDrop } from '../items/loot'
import { NORMAL_MODS, type RunMods } from '../endgame/endgame'
import { SIGIL_DROP } from '../data/endgame'
import type { EliteAffix } from '../dungeon/generate'
import type { Element } from '../world/weather'
import type { LootLuck } from '../items/items'
import { combatStats, rollDamage, type CombatStats } from './stats'
import { applyStatus, isStunned, speedMult, tickStatuses, type Status } from './status'

export type Team = 'player' | 'enemy'

export interface Action {
  skill: SkillDef
  t: number
  dx: number
  dy: number
  fired: boolean
  /** Ids already hit (dashes hit each target once). */
  hit: number[]
}

export interface Unit {
  id: number
  kind: UnitKind
  team: Team
  def: UnitDef
  /** Live stats: enemies scale with level, the player's come from the character sheet. */
  stats: CombatStats
  m: Mover
  hp: number
  statuses: Status[]
  cooldowns: Partial<Record<SkillId, number>>
  action: Action | null
  kbX: number
  kbY: number
  dotAcc: number
  homeX: number
  homeY: number
  aggro: boolean
  returning: boolean
  dead: boolean
  elite?: EliteAffix
  /** Boss: the half-health summon already happened. */
  phase2?: boolean
  /** Enemies: which player-side unit they are after. */
  target?: number
  /** Caravan cart: walks this route (px) and reports when it arrives. */
  escort?: { path: [number, number][]; i: number }
  /** Fleeing units: current run direction (radians), turned when blocked. */
  fleeA?: number
}

export interface Projectile {
  id: number
  team: Team
  owner: Unit
  skill: SkillDef
  x: number
  y: number
  vx: number
  vy: number
  life: number
}

export type SimEvent =
  | {
      type: 'hit'
      target: number
      amount: number
      crit: boolean
      dot: boolean
      x: number
      y: number
    }
  | {
      type: 'death'
      unit: number
      kind: UnitKind
      team: Team
      x: number
      y: number
      xp: number
      elite: boolean
    }
  | { type: 'windup'; unit: number; skill: SkillId }
  | { type: 'fire'; unit: number; skill: SkillId; x: number; y: number; dx: number; dy: number }
  | { type: 'impact'; skill: SkillId; x: number; y: number }
  | { type: 'drop'; drop: Drop }
  | { type: 'chest'; chest: Chest }
  | { type: 'summon'; unit: number; x: number; y: number }

  /** A timed spawn left (daybreak) or an event unit escaped. */
  | { type: 'vanish'; unit: number; x: number; y: number }
  | { type: 'chest_spawn'; chest: Chest }
  | { type: 'escort_done'; unit: number }

export interface WorldMap extends Grid {
  /** Blocks sight and projectiles (walls, not water). */
  occluder: Uint8Array
}

/** Loot lying on the ground. */
export interface Drop {
  id: number
  x: number
  y: number
  loot: LootDrop
  /** Seconds until it despawns. */
  ttl: number
}

export interface Chest {
  id: number
  x: number
  y: number
  tier: ChestTier
  mimic: boolean
}

/** Map spawns can be limited to night, day or storms (map object property `when`). */
export type SpawnWhen = 'night' | 'day' | 'storm'

export interface UnitSpawn {
  kind: UnitKind
  x: number
  y: number
  level?: number
  elite?: EliteAffix
  when?: SpawnWhen
}

export interface WorldConditions {
  night: boolean
  storm: boolean
}

interface Spawner {
  when?: SpawnWhen
  kind: UnitKind
  level: number
  elite?: EliteAffix
  x: number
  y: number
  unit: Unit | null
  timer: number
}

export interface SimWorld {
  map: WorldMap
  rng: Rng
  units: Unit[]
  projectiles: Projectile[]
  spawners: Spawner[]
  /** Filled during a step; the client reads and clears them. */
  events: SimEvent[]
  player: Unit
  flow: FlowField | null
  nextId: number
  drops: Drop[]
  chests: Chest[]
  /** Enemies come back after death (overworld) or stay dead (dungeons). */
  respawn: boolean
  /** The player's bad-luck protection (persisted on the character). */
  luck: LootLuck
  /** Set by the client from the world clock and weather. */
  conditions: WorldConditions
  /** The player's class weapons, for class-smart drops (set by the client). */
  weapons?: readonly WeaponKind[]
  /** Weather/night damage multipliers per element (world/weather.ts elementMods). */
  elementMult: Partial<Record<Element, number>>
  /** Difficulty, sigil and rift floor (endgame/endgame.ts runMods). */
  mods: RunMods
}

export interface PlayerInput extends Intent {
  aimX: number
  aimY: number
  skill: SkillId | null
}

const BONE_WARDEN_KIT = { slam: 'boss_slam', fan: 'boss_fan', charge: 'charge' } as const

/** Hit tests use a point this far above the feet (roughly the body center). */
export const BODY = 6
const RESPAWN_TIME = 25
const RESPAWN_MIN_DIST = 220

const PROJECTILE_RADIUS = 3
export const DROP_TTL = 180

export function createWorld(
  map: WorldMap,
  seed: number | string,
  player: { kind: UnitKind; x: number; y: number },
  spawns: UnitSpawn[],
  luck: LootLuck = { legendaryPity: 0 },
  opts: {
    respawn?: boolean
    chests?: Omit<Chest, 'id'>[]
    conditions?: WorldConditions
    mods?: RunMods
  } = {},
): SimWorld {
  const w = {
    map,
    rng: createRng(seed),
    units: [],
    projectiles: [],
    events: [],
    flow: null,
    nextId: 1,
    drops: [],
    chests: [],
    respawn: opts.respawn ?? true,
    luck,
    conditions: opts.conditions ?? { night: false, storm: false },
    elementMult: {},
    mods: opts.mods ?? NORMAL_MODS,
  } as unknown as SimWorld
  w.player = spawnUnit(w, player.kind, 'player', player.x, player.y)
  w.spawners = spawns.map((s) => ({
    ...s,
    level: s.level ?? 1,
    unit: active(w, s.when) ? spawnUnit(w, s.kind, 'enemy', s.x, s.y, s.level ?? 1, s.elite) : null,
    timer: 0,
  }))
  w.chests = (opts.chests ?? []).map((c) => ({ ...c, id: w.nextId++ }))
  return w
}

const active = (w: SimWorld, when?: SpawnWhen) =>
  !when ||
  (when === 'night'
    ? w.conditions.night
    : when === 'day'
      ? !w.conditions.night
      : w.conditions.storm)

export function spawnUnit(
  w: SimWorld,
  kind: UnitKind,
  team: Team,
  x: number,
  y: number,
  level = 1,
  elite?: EliteAffix,
): Unit {
  const def: UnitDef = UNITS[kind]
  const L = level - 1
  const stats = combatStats({
    ...def.stats,
    level,
    maxHp: Math.round(def.stats.maxHp * (1 + 0.3 * L)),
    damage: [def.stats.damage[0] * (1 + 0.2 * L), def.stats.damage[1] * (1 + 0.2 * L)],
    armor: def.stats.armor + 2 * L,
  })
  if (elite) {
    // Elites: tougher, hit harder, plus one affix expressed through normal combat stats.
    stats.maxHp = Math.round(stats.maxHp * 2.5)
    stats.damage = [stats.damage[0] * 1.4, stats.damage[1] * 1.4]
    if (elite === 'molten') stats.burnOnHit = 4
    if (elite === 'swift') stats.speed *= 1.45
    if (elite === 'vampiric') stats.lifeSteal = 0.3
  }
  if (team === 'enemy') {
    const m = w.mods
    stats.maxHp = Math.round(stats.maxHp * m.hp)
    stats.damage = [stats.damage[0] * m.dmg, stats.damage[1] * m.dmg]
    stats.speed *= m.speed
    stats.burnOnHit = Math.max(stats.burnOnHit, m.burn)
  }
  const u: Unit = {
    id: w.nextId++,
    kind,
    team,
    def,
    stats,
    m: createMover(x, y, stats.speed, def.hitbox),
    elite,
    hp: stats.maxHp,
    statuses: [],
    cooldowns: {},
    action: null,
    kbX: 0,
    kbY: 0,
    dotAcc: 0,
    homeX: x,
    homeY: y,
    aggro: false,
    returning: false,
    dead: false,
  }
  w.units.push(u)
  return u
}

export function respawnPlayer(w: SimWorld, x: number, y: number) {
  const p = w.player
  Object.assign(p, {
    hp: p.stats.maxHp,
    dead: false,
    statuses: [],
    action: null,
    kbX: 0,
    kbY: 0,
  })
  Object.assign(p.m, { x, y, state: 'idle' })
  for (const u of w.units)
    if (u.team === 'enemy') Object.assign(u, { aggro: false, returning: true, target: undefined })
}

const alive = (w: SimWorld, team: Team) => w.units.filter((u) => u.team === team && !u.dead)
const dist = (a: Unit, b: Unit) => Math.hypot(a.m.x - b.m.x, a.m.y - b.m.y)
const sees = (w: SimWorld, a: Unit, b: Unit) =>
  lineClear(w.map, w.map.occluder, a.m.x, a.m.y - BODY, b.m.x, b.m.y - BODY)
const foesOf = (w: SimWorld, u: Unit) => alive(w, u.team === 'player' ? 'enemy' : 'player')

function tryCast(w: SimWorld, u: Unit, id: SkillId, tx: number, ty: number): boolean {
  if (
    u.action ||
    u.dead ||
    (u.cooldowns[id] ?? 0) > 0 ||
    u.m.state === 'roll' ||
    isStunned(u.statuses)
  )
    return false
  let dx = tx - u.m.x
  let dy = ty - (u.m.y - BODY)
  const len = Math.hypot(dx, dy)
  if (len < 0.001) [dx, dy] = DIR_VEC[u.m.facing]
  else [dx, dy] = [dx / len, dy / len]
  const patch = u.stats.skill[id]?.patch
  const def = patch ? { ...SKILLS[id], ...patch } : SKILLS[id] // talent runes rewrite the skill
  u.action = { skill: def, t: 0, dx, dy, fired: false, hit: [] }
  u.cooldowns[id] = def.cooldown * (1 - u.stats.cdr) * (u.stats.skill[id]?.cd ?? 1)
  u.m.facing = dirOf(dx, dy)
  w.events.push({ type: 'windup', unit: u.id, skill: id })
  return true
}

function damage(
  w: SimWorld,
  src: Unit,
  target: Unit,
  skill: SkillDef,
  fromX: number,
  fromY: number,
) {
  if (target.dead || target.m.state === 'roll') return // rolling = i-frames
  const el = w.elementMult[skill.element ?? 'physical'] ?? 1
  const vs = src.stats.vs?.[target.kind] ?? 1
  const coef = skill.coef * (src.stats.skill[skill.id as SkillId]?.dmg ?? 1) * el * vs
  const { amount, crit } = rollDamage(src.stats, target.stats, coef, w.rng)
  target.hp -= amount
  if (src.stats.lifeSteal && !src.dead)
    src.hp = Math.min(src.stats.maxHp, src.hp + amount * src.stats.lifeSteal)
  const fire = w.elementMult.fire ?? 1
  if (src.stats.burnOnHit)
    applyStatus(target.statuses, { kind: 'burn', time: 2, power: src.stats.burnOnHit * fire })
  const dx = target.m.x - fromX
  const dy = target.m.y - fromY
  const len = Math.hypot(dx, dy) || 1
  target.kbX += (dx / len) * skill.knockback
  target.kbY += (dy / len) * skill.knockback
  if (skill.status)
    applyStatus(
      target.statuses,
      skill.status.kind === 'burn'
        ? { ...skill.status, power: skill.status.power * fire }
        : skill.status,
    )
  const gold = target.def.goldOnHit
  if (gold)
    dropLoot(
      w,
      target.m.x,
      target.m.y,
      { kind: 'gold', amount: w.rng.int(gold[0], gold[1]) },
      8,
      16,
    )
  if (isStunned(target.statuses)) target.action = null // stuns interrupt casts
  if (target.team === 'enemy') {
    ;[target.aggro, target.returning] = [true, false]
    // An idle enemy turns on whoever hit it.
    if (target.target === undefined) target.target = src.id
  }
  w.events.push({
    type: 'hit',
    target: target.id,
    amount,
    crit,
    dot: false,
    x: target.m.x,
    y: target.m.y - BODY,
  })
}

/** The skill's effect, at the end of its windup. */
function fire(w: SimWorld, u: Unit, a: Action) {
  const s = a.skill
  const cx = u.m.x
  const cy = u.m.y - BODY
  w.events.push({
    type: 'fire',
    unit: u.id,
    skill: s.id as SkillId,
    x: cx,
    y: cy,
    dx: a.dx,
    dy: a.dy,
  })
  if (s.kind === 'projectile') {
    const v = s.projectileSpeed!
    const n = s.count ?? 1
    const base = Math.atan2(a.dy, a.dx)
    const step = n > 1 ? ((s.spread ?? 0) * (Math.PI / 180)) / (n - 1) : 0
    for (let k = 0; k < n; k++) {
      const ang = base + (k - (n - 1) / 2) * step
      const [dx, dy] = [Math.cos(ang), Math.sin(ang)]
      w.projectiles.push({
        id: w.nextId++,
        team: u.team,
        owner: u,
        skill: s,
        x: cx + dx * 6,
        y: cy + dy * 6,
        vx: dx * v,
        vy: dy * v,
        life: s.range / v,
      })
    }
    return
  }
  if (s.kind === 'dash') return // hits happen while moving, in updateAction
  const cosHalf = Math.cos(((s.arc ?? 360) / 2) * (Math.PI / 180))
  for (const t of foesOf(w, u)) {
    const dx = t.m.x - cx
    const dy = t.m.y - BODY - cy
    const d = Math.hypot(dx, dy)
    if (d > s.range + t.def.radius) continue
    if (s.kind === 'melee' && d > 6 && (dx * a.dx + dy * a.dy) / d < cosHalf) continue
    damage(w, u, t, s, cx, u.m.y)
  }
}

function updateAction(w: SimWorld, u: Unit, dt: number) {
  const a = u.action
  if (!a) return
  const s = a.skill
  a.t += dt
  if (!a.fired && a.t >= s.windup) {
    a.fired = true
    fire(w, u, a)
  }
  const dashEnd = s.windup + (s.dashTime ?? 0)
  if (s.kind === 'dash' && a.fired && a.t <= dashEnd) {
    const v = s.dashSpeed! * dt
    moveBox(w.map, u.m, a.dx * v, a.dy * v)
    for (const t of foesOf(w, u)) {
      if (a.hit.includes(t.id) || Math.hypot(t.m.x - u.m.x, t.m.y - u.m.y) > s.range + t.def.radius)
        continue
      a.hit.push(t.id)
      damage(w, u, t, s, u.m.x, u.m.y)
    }
  }
  if (a.t >= dashEnd + s.recovery) u.action = null
}

/** Moves a unit for one step given its intent, respecting stuns, slows and its current action. */
function moveUnit(w: SimWorld, u: Unit, intent: Intent, dt: number) {
  const a = u.action
  // Dodging cancels the recovery of a normal attack (not a dash or charge).
  if (a && intent.dodge && a.fired && a.skill.kind !== 'dash') u.action = null
  const act = u.action
  const frozen = isStunned(u.statuses) || (act?.skill.kind === 'dash' && act.fired)
  const mult = frozen ? 0 : speedMult(u.statuses) * (act ? act.skill.moveMult : 1)
  const still: Intent = { x: 0, y: 0, dodge: false }
  stepMover(
    u.m,
    mult === 0 ? still : { ...intent, dodge: !act && intent.dodge },
    dt,
    w.map,
    mult,
    !!act,
  )
}

const toward = (u: Unit, tx: number, ty: number, speed = 1): Intent => {
  const dx = tx - u.m.x
  const dy = ty - u.m.y
  const d = Math.hypot(dx, dy) || 1
  return { x: (dx / d) * speed, y: (dy / d) * speed, dodge: false }
}
const NONE: Intent = { x: 0, y: 0, dodge: false }

/** Toward the player along the shared flow field (around walls), straight when it fails. */
function pathToPlayer(w: SimWorld, u: Unit): Intent {
  const p = w.player
  if (sees(w, u, p)) return toward(u, p.m.x, p.m.y)
  const dir = w.flow && flowDir(w.flow, w.map, u.m.x, u.m.y)
  return dir ? { x: dir[0], y: dir[1], dodge: false } : toward(u, p.m.x, p.m.y)
}

/** Enemy's current target: keeps it while valid, else the nearest visible player-side unit. */
function enemyTarget(w: SimWorld, u: Unit): Unit | null {
  const kept = u.target !== undefined && alive(w, 'player').find((x) => x.id === u.target)
  if (kept) return kept
  const ai = u.def.ai!
  let best: Unit | null = null
  let bestD = u.aggro ? Infinity : ai.aggro
  for (const t of alive(w, 'player')) {
    const d = dist(u, t)
    if (d < bestD && sees(w, u, t)) [best, bestD] = [t, d]
  }
  // Aggroed but nobody in sight: hunt the player (the flow field leads there).
  if (!best && u.aggro && !w.player.dead) best = w.player
  u.target = best?.id
  return best
}

function enemyIntent(w: SimWorld, u: Unit): Intent {
  const ai = u.def.ai!
  if (u.returning) {
    if (Math.hypot(u.homeX - u.m.x, u.homeY - u.m.y) < 6)
      Object.assign(u, { returning: false, hp: u.stats.maxHp })
    return u.returning ? toward(u, u.homeX, u.homeY) : NONE
  }
  if (w.player.dead) return NONE
  if (ai.type === 'flee') return fleeIntent(w, u)

  const p = enemyTarget(w, u)
  if (!p) return NONE
  const d = dist(u, p)
  const see = sees(w, u, p)
  if (!u.aggro && d < ai.aggro && see) u.aggro = true
  if (u.aggro && Math.hypot(u.homeX - u.m.x, u.homeY - u.m.y) > ai.leash) {
    Object.assign(u, { aggro: false, returning: true, target: undefined })
    return toward(u, u.homeX, u.homeY)
  }
  if (!u.aggro) return NONE

  const chase = (): Intent => {
    // Straight at the target when the way is clear and close; otherwise follow the flow field.
    if ((see && d < 48) || p !== w.player) return toward(u, p.m.x, p.m.y)
    return pathToPlayer(w, u)
  }
  const skill = SKILLS[ai.skill]
  const cast = () => tryCast(w, u, ai.skill, p.m.x, p.m.y - BODY)

  if (ai.type === 'melee') {
    if (see && d <= skill.range + p.def.radius + u.def.radius) cast()
    return chase()
  }
  if (ai.type === 'boss') {
    // Rotation by situation: slam up close, fan at range, charge to close distance.
    const ready = (id: SkillId) => (u.cooldowns[id] ?? 0) <= 0
    const kit = ai.kit ?? BONE_WARDEN_KIT
    if (d < 64 && ready(kit.slam)) tryCast(w, u, kit.slam, p.m.x, p.m.y - BODY)
    else if (see && ready(kit.fan)) tryCast(w, u, kit.fan, p.m.x, p.m.y - BODY)
    else if (see && d > 90 && ready(kit.charge)) tryCast(w, u, kit.charge, p.m.x, p.m.y - BODY)
    return chase()
  }
  if (ai.type === 'charger') {
    if (see && d <= ai.keep![1]) cast()
    return chase()
  }
  // ranged: hold a distance band, shoot when in sight
  const [near, far] = ai.keep!
  if (see && d <= skill.range) cast()
  if (!see || d > far) return chase()
  if (d < near) return toward(u, 2 * u.m.x - p.m.x, 2 * u.m.y - p.m.y)
  return NONE
}

/** Run from the player; when a wall stops us, turn and keep going. */
function fleeIntent(w: SimWorld, u: Unit): Intent {
  const p = w.player
  const d = dist(u, p)
  if (d > 160) return NONE // far enough: catch a breath (and let the player catch up)
  const away = Math.atan2(u.m.y - p.m.y, u.m.x - p.m.x)
  if (
    u.fleeA === undefined ||
    Math.abs(Math.atan2(Math.sin(u.fleeA - away), Math.cos(u.fleeA - away))) > 1.6
  )
    u.fleeA = away
  const T = w.map.tileSize
  const ahead = (a: number) =>
    !w.map.solid[
      Math.floor((u.m.y + Math.sin(a) * 12) / T) * w.map.width +
        Math.floor((u.m.x + Math.cos(a) * 12) / T)
    ]
  if (!ahead(u.fleeA)) {
    for (const turn of [0.6, -0.6, 1.2, -1.2, 1.8, -1.8])
      if (ahead(u.fleeA + turn)) {
        u.fleeA += turn
        break
      }
  }
  return { x: Math.cos(u.fleeA), y: Math.sin(u.fleeA), dodge: false }
}

/** Caravan cart: follows its route. */
function escortIntent(w: SimWorld, u: Unit): Intent {
  const e = u.escort!
  const [tx, ty] = e.path[e.i] ?? e.path[e.path.length - 1]!
  if (Math.hypot(tx - u.m.x, ty - u.m.y) < 6) {
    if (e.i === e.path.length - 1) {
      if (!u.returning) w.events.push({ type: 'escort_done', unit: u.id })
      u.returning = true // reused as "arrived"
      return NONE
    }
    e.i++
  }
  return toward(u, tx, ty)
}

/** Pushes overlapping enemies apart (and off the player) so packs don't stack into one sprite. */
// shortcut: O(n²) over live units; fine for tens of units, add a spatial hash when rooms hold 100+.
function separate(w: SimWorld) {
  const units = w.units.filter((u) => !u.dead)
  for (let i = 0; i < units.length; i++)
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i]!
      const b = units[j]!
      // The caravan cart rolls through its own escort.
      if ((a.escort || b.escort) && a.team === b.team) continue
      const dx = b.m.x - a.m.x
      const dy = b.m.y - a.m.y
      const d = Math.hypot(dx, dy)
      const overlap = a.def.radius + b.def.radius - d
      if (overlap <= 0) continue
      const [nx, ny] = d > 0.01 ? [dx / d, dy / d] : [1, 0]
      // The player is never shoved around by bodies; everyone else splits the push.
      const pa = a === w.player ? 0 : b === w.player ? 1 : 0.5
      moveBox(w.map, a.m, -nx * overlap * pa, -ny * overlap * pa)
      moveBox(w.map, b.m, nx * overlap * (1 - pa), ny * overlap * (1 - pa))
    }
}

function stepProjectiles(w: SimWorld, dt: number) {
  const T = w.map.tileSize
  w.projectiles = w.projectiles.filter((p) => {
    const steps = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * dt) / 4))
    for (let i = 0; i < steps; i++) {
      p.x += (p.vx * dt) / steps
      p.y += (p.vy * dt) / steps
      const tx = Math.floor(p.x / T)
      const ty = Math.floor(p.y / T)
      const wall =
        tx < 0 ||
        ty < 0 ||
        tx >= w.map.width ||
        ty >= w.map.height ||
        w.map.occluder[ty * w.map.width + tx]
      const target = alive(w, p.team === 'player' ? 'enemy' : 'player').find(
        (t) =>
          t.m.state !== 'roll' &&
          Math.hypot(t.m.x - p.x, t.m.y - BODY - p.y) < t.def.radius + PROJECTILE_RADIUS,
      )
      if (target) damage(w, p.owner, target, p.skill, p.x - p.vx, p.y - p.vy + BODY)
      if (wall || target) {
        w.events.push({ type: 'impact', skill: p.skill.id as SkillId, x: p.x, y: p.y })
        return false
      }
    }
    p.life -= dt
    if (p.life <= 0) w.events.push({ type: 'impact', skill: p.skill.id as SkillId, x: p.x, y: p.y })
    return p.life > 0
  })
}

export function stepWorld(w: SimWorld, input: PlayerInput, dt: number) {
  const p = w.player
  // Rebuild the shared path field when the player enters a new tile.
  const T = w.map.tileSize
  const ptx = Math.floor(p.m.x / T)
  const pty = Math.floor(p.m.y / T)
  if (!p.dead && (!w.flow || w.flow.tx !== ptx || w.flow.ty !== pty))
    w.flow = buildFlowField(w.map, ptx, pty)

  for (const u of w.units) {
    if (u.dead) continue
    for (const id in u.cooldowns) u.cooldowns[id as SkillId]! -= dt
    u.hp = Math.min(u.stats.maxHp, u.hp + u.stats.hpRegen * dt)
    u.dotAcc += tickStatuses(u.statuses, dt)
    if (u.dotAcc >= 1) {
      const n = Math.floor(u.dotAcc)
      u.dotAcc -= n
      u.hp -= n
      w.events.push({
        type: 'hit',
        target: u.id,
        amount: n,
        crit: false,
        dot: true,
        x: u.m.x,
        y: u.m.y - BODY,
      })
    }

    let intent: Intent
    if (u === p) {
      if (input.skill) tryCast(w, u, input.skill, input.aimX, input.aimY)
      intent = input
    } else intent = u.escort ? escortIntent(w, u) : u.def.ai ? enemyIntent(w, u) : NONE
    moveUnit(w, u, intent, dt)
    updateAction(w, u, dt)

    if (Math.abs(u.kbX) + Math.abs(u.kbY) > 1) {
      moveBox(w.map, u.m, u.kbX * dt, u.kbY * dt)
      const k = Math.exp(-14 * dt)
      u.kbX *= k
      u.kbY *= k
    } else u.kbX = u.kbY = 0
  }

  stepProjectiles(w, dt)
  separate(w)

  for (const u of w.units)
    if (u.def.ai?.type === 'boss' && !u.dead && !u.phase2 && u.hp < u.stats.maxHp / 2) {
      u.phase2 = true
      for (const dx of [-24, 24]) {
        const kind = (u.def.ai.kit?.adds ?? 'slime') as UnitKind
        const add = spawnUnit(w, kind, 'enemy', u.m.x + dx, u.m.y + 8, u.stats.level)
        add.aggro = true
        w.events.push({ type: 'summon', unit: add.id, x: add.m.x, y: add.m.y })
      }
    }

  for (const u of w.units) {
    if (u.dead || u.hp > 0) continue
    Object.assign(u, { dead: true, action: null })
    w.events.push({
      type: 'death',
      unit: u.id,
      kind: u.kind,
      team: u.team,
      x: u.m.x,
      y: u.m.y,
      xp: Math.round(
        u.def.xp * (1 + 0.25 * (u.stats.level - 1)) * (u.elite ? 3 : 1) * (1 + w.mods.xp / 100),
      ),
      elite: !!u.elite,
    })
    if (u.def.loot) {
      const ps = p.stats
      // Elites: triple item chance and a few Rift Shards.
      const boss = u.def.ai?.type === 'boss'
      const sigil =
        u.stats.level >= SIGIL_DROP.minLevel && (boss || u.elite)
          ? boss
            ? SIGIL_DROP.boss
            : SIGIL_DROP.elite
          : 0
      const def = u.elite
        ? { ...u.def.loot, item: Math.min(1, u.def.loot.item * 3), shards: [1, 3] as const, sigil }
        : { ...u.def.loot, sigil }
      const mf = ps.magicFind + (u.elite ? 100 : 0)
      // Scatter around the corpse so several drops don't stack into one pickup.
      for (const loot of rollWorldLoot(w, def, u.stats.level, mf))
        dropLoot(w, u.m.x, u.m.y, loot, 4, 14)
    }
  }
  w.units = w.units.filter((u) => !u.dead || u === p)

  w.drops = w.drops.filter((d) => (d.ttl -= dt) > 0)

  for (const s of w.respawn ? w.spawners : []) {
    if (!active(w, s.when)) {
      // Night creatures fade at dawn unless they're mid-fight.
      if (s.unit && !s.unit.dead && !s.unit.aggro) vanish(w, s.unit)
      // Ready to reappear the moment their time comes again.
      if (s.unit?.dead) [s.unit, s.timer] = [null, 0]
      continue
    }
    if (s.unit && !s.unit.dead) continue
    if (s.unit) [s.unit, s.timer] = [null, RESPAWN_TIME]
    s.timer -= dt
    if (s.timer <= 0 && Math.hypot(p.m.x - s.x, p.m.y - s.y) > RESPAWN_MIN_DIST)
      s.unit = spawnUnit(w, s.kind, 'enemy', s.x, s.y, s.level, s.elite)
  }
}

/** Applies new stats (gear/level change), keeping the same health fraction. */
export function setUnitStats(u: Unit, stats: CombatStats) {
  const frac = u.hp / u.stats.maxHp
  u.stats = stats
  u.m.speed = stats.speed
  if (!u.dead) u.hp = Math.max(1, Math.round(frac * stats.maxHp))
}

export const setPlayerStats = (w: SimWorld, stats: CombatStats) => setUnitStats(w.player, stats)

/** Removes and returns the drops within `radius` of (x, y) that `accept` takes. */
export function pickUpDrops(
  w: SimWorld,
  x: number,
  y: number,
  radius: number,
  accept: (d: Drop) => boolean,
): Drop[] {
  const taken = w.drops.filter((d) => Math.hypot(d.x - x, d.y - y) <= radius && accept(d))
  if (taken.length) w.drops = w.drops.filter((d) => !taken.includes(d))
  return taken
}

/** Puts loot on the ground at a random spot `r0..r1` px around (x, y). */
export function dropLoot(
  w: SimWorld,
  x: number,
  y: number,
  loot: LootDrop,
  r0: number,
  r1: number,
) {
  const a = w.rng.range(0, Math.PI * 2)
  const r = w.rng.range(r0, r1)
  const drop: Drop = {
    id: w.nextId++,
    x: x + Math.cos(a) * r,
    y: y + Math.sin(a) * r * 0.6,
    loot,
    ttl: DROP_TTL,
  }
  w.drops.push(drop)
  w.events.push({ type: 'drop', drop })
}

/** Places a new chest (event rewards). */
export function spawnChest(w: SimWorld, x: number, y: number, tier: ChestTier): Chest {
  const chest: Chest = { id: w.nextId++, x, y, tier, mimic: false }
  w.chests.push(chest)
  w.events.push({ type: 'chest_spawn', chest })
  return chest
}

/** Removes a unit without a death (escaped, tamed, timed out). */
export function vanish(w: SimWorld, u: Unit) {
  u.dead = true
  w.events.push({ type: 'vanish', unit: u.id, x: u.m.x, y: u.m.y })
}

/** Opens a chest: rolls its loot onto the ground, or wakes the mimic hiding in it. */
export function openChest(w: SimWorld, id: number) {
  const c = w.chests.find((x) => x.id === id)
  if (!c) return
  w.chests = w.chests.filter((x) => x !== c)
  w.events.push({ type: 'chest', chest: c })
  if (c.mimic) {
    const m = spawnUnit(w, 'mimic', 'enemy', c.x, c.y, w.player.stats.level + 1)
    m.aggro = true
    return
  }
  const ps = w.player.stats
  for (const loot of rollWorldLoot(w, CHESTS[c.tier], ps.level, ps.magicFind))
    dropLoot(w, c.x, c.y + 4, loot, 14, 26)
}

/** rollLoot with the player's finds and the run's difficulty bonuses. */
const rollWorldLoot = (w: SimWorld, def: LootDef, level: number, mf: number) =>
  rollLoot(
    w.rng,
    def,
    level + w.mods.ilvl,
    mf + w.mods.mf,
    w.player.stats.goldFind + w.mods.gold,
    w.luck,
    w.weapons,
    w.mods.mythic,
  )
