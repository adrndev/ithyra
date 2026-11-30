import { createRng, type Rng } from '../rng/rng'
import { SKILLS, type SkillDef, type SkillId } from '../data/skills'
import { UNITS, type UnitDef, type UnitKind } from '../data/units'
import { lineClear, moveBox, type Grid } from '../world/collision'
import { buildFlowField, flowDir, type FlowField } from '../world/flowfield'
import { createMover, DIR_VEC, dirOf, stepMover, type Intent, type Mover } from './player'
import { CHESTS, rollLoot, type ChestTier, type LootDrop } from '../items/loot'
import type { EliteAffix } from '../dungeon/generate'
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

export interface UnitSpawn {
  kind: UnitKind
  x: number
  y: number
  level?: number
  elite?: EliteAffix
}

interface Spawner {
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
}

export interface PlayerInput extends Intent {
  aimX: number
  aimY: number
  skill: SkillId | null
}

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
  opts: { respawn?: boolean; chests?: Omit<Chest, 'id'>[] } = {},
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
  } as unknown as SimWorld
  w.player = spawnUnit(w, player.kind, 'player', player.x, player.y)
  w.spawners = spawns.map((s) => ({
    ...s,
    level: s.level ?? 1,
    unit: spawnUnit(w, s.kind, 'enemy', s.x, s.y, s.level ?? 1, s.elite),
    timer: 0,
  }))
  w.chests = (opts.chests ?? []).map((c) => ({ ...c, id: w.nextId++ }))
  return w
}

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
    if (u.team === 'enemy') Object.assign(u, { aggro: false, returning: true })
}

const alive = (w: SimWorld, team: Team) => w.units.filter((u) => u.team === team && !u.dead)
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
  u.action = { skill: SKILLS[id], t: 0, dx, dy, fired: false, hit: [] }
  u.cooldowns[id] = SKILLS[id].cooldown * (1 - u.stats.cdr) * (u.stats.skill[id]?.cd ?? 1)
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
  const coef = skill.coef * (src.stats.skill[skill.id as SkillId]?.dmg ?? 1)
  const { amount, crit } = rollDamage(src.stats, target.stats, coef, w.rng)
  target.hp -= amount
  if (src.stats.lifeSteal && !src.dead)
    src.hp = Math.min(src.stats.maxHp, src.hp + amount * src.stats.lifeSteal)
  if (src.stats.burnOnHit)
    applyStatus(target.statuses, { kind: 'burn', time: 2, power: src.stats.burnOnHit })
  const dx = target.m.x - fromX
  const dy = target.m.y - fromY
  const len = Math.hypot(dx, dy) || 1
  target.kbX += (dx / len) * skill.knockback
  target.kbY += (dy / len) * skill.knockback
  if (skill.status) applyStatus(target.statuses, skill.status)
  if (isStunned(target.statuses)) target.action = null // stuns interrupt casts
  if (target.team === 'enemy') [target.aggro, target.returning] = [true, false]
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

function enemyIntent(w: SimWorld, u: Unit): Intent {
  const ai = u.def.ai!
  const p = w.player
  const none: Intent = { x: 0, y: 0, dodge: false }
  const toward = (tx: number, ty: number): Intent => {
    const dx = tx - u.m.x
    const dy = ty - u.m.y
    const d = Math.hypot(dx, dy) || 1
    return { x: dx / d, y: dy / d, dodge: false }
  }

  if (u.returning) {
    if (Math.hypot(u.homeX - u.m.x, u.homeY - u.m.y) < 6)
      Object.assign(u, { returning: false, hp: u.stats.maxHp })
    return u.returning ? toward(u.homeX, u.homeY) : none
  }
  if (p.dead) return none

  const dist = Math.hypot(p.m.x - u.m.x, p.m.y - u.m.y)
  const sees = lineClear(w.map, w.map.occluder, u.m.x, u.m.y - BODY, p.m.x, p.m.y - BODY)
  if (!u.aggro && dist < ai.aggro && sees) u.aggro = true
  if (u.aggro && Math.hypot(u.homeX - u.m.x, u.homeY - u.m.y) > ai.leash) {
    Object.assign(u, { aggro: false, returning: true })
    return toward(u.homeX, u.homeY)
  }
  if (!u.aggro) return none

  const chase = (): Intent => {
    // Straight at the player when the way is clear and close; otherwise follow the flow field.
    if (sees && dist < 48) return toward(p.m.x, p.m.y)
    const dir = w.flow && flowDir(w.flow, w.map, u.m.x, u.m.y)
    return dir ? { x: dir[0], y: dir[1], dodge: false } : toward(p.m.x, p.m.y)
  }
  const skill = SKILLS[ai.skill]
  const cast = () => tryCast(w, u, ai.skill, p.m.x, p.m.y - BODY)

  if (ai.type === 'melee') {
    if (sees && dist <= skill.range + p.def.radius + u.def.radius) cast()
    return chase()
  }
  if (ai.type === 'boss') {
    // Rotation by situation: slam up close, fan at range, charge to close distance.
    const ready = (id: SkillId) => (u.cooldowns[id] ?? 0) <= 0
    if (dist < 64 && ready('boss_slam')) tryCast(w, u, 'boss_slam', p.m.x, p.m.y - BODY)
    else if (sees && ready('boss_fan')) tryCast(w, u, 'boss_fan', p.m.x, p.m.y - BODY)
    else if (sees && dist > 90 && ready('charge')) tryCast(w, u, 'charge', p.m.x, p.m.y - BODY)
    return chase()
  }
  if (ai.type === 'charger') {
    if (sees && dist <= ai.keep![1]) cast()
    return chase()
  }
  // ranged: hold a distance band, shoot when in sight
  const [near, far] = ai.keep!
  if (sees && dist <= skill.range) cast()
  if (!sees || dist > far) return chase()
  if (dist < near) {
    const away = toward(2 * u.m.x - p.m.x, 2 * u.m.y - p.m.y)
    return away
  }
  return none
}

/** Pushes overlapping enemies apart (and off the player) so packs don't stack into one sprite. */
// shortcut: O(n²) over live units; fine for tens of units, add a spatial hash when rooms hold 100+.
function separate(w: SimWorld) {
  const units = w.units.filter((u) => !u.dead)
  for (let i = 0; i < units.length; i++)
    for (let j = i + 1; j < units.length; j++) {
      const a = units[i]!
      const b = units[j]!
      if (a.team === 'player' && b.team === 'player') continue
      const dx = b.m.x - a.m.x
      const dy = b.m.y - a.m.y
      const d = Math.hypot(dx, dy)
      const overlap = a.def.radius + b.def.radius - d
      if (overlap <= 0) continue
      const [nx, ny] = d > 0.01 ? [dx / d, dy / d] : [1, 0]
      // Only enemies get pushed; the player is never shoved around by bodies.
      const pa = a.team === 'player' ? 0 : b.team === 'player' ? 1 : 0.5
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
    } else intent = enemyIntent(w, u)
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
        const add = spawnUnit(w, 'slime', 'enemy', u.m.x + dx, u.m.y + 8, u.stats.level)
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
      xp: Math.round(u.def.xp * (1 + 0.25 * (u.stats.level - 1)) * (u.elite ? 3 : 1)),
      elite: !!u.elite,
    })
    if (u.def.loot) {
      const ps = p.stats
      const def = u.elite ? { ...u.def.loot, item: Math.min(1, u.def.loot.item * 3) } : u.def.loot
      const mf = ps.magicFind + (u.elite ? 100 : 0)
      for (const loot of rollLoot(w.rng, def, u.stats.level, mf, ps.goldFind, w.luck)) {
        // Scatter around the corpse so several drops don't stack into one pickup.
        const a = w.rng.range(0, Math.PI * 2)
        const r = w.rng.range(4, 14)
        const drop: Drop = {
          id: w.nextId++,
          x: u.m.x + Math.cos(a) * r,
          y: u.m.y + Math.sin(a) * r * 0.6,
          loot,
          ttl: DROP_TTL,
        }
        w.drops.push(drop)
        w.events.push({ type: 'drop', drop })
      }
    }
  }
  w.units = w.units.filter((u) => !u.dead || u === p)

  w.drops = w.drops.filter((d) => (d.ttl -= dt) > 0)

  for (const s of w.respawn ? w.spawners : []) {
    if (s.unit && !s.unit.dead) continue
    if (s.unit) [s.unit, s.timer] = [null, RESPAWN_TIME]
    s.timer -= dt
    if (s.timer <= 0 && Math.hypot(p.m.x - s.x, p.m.y - s.y) > RESPAWN_MIN_DIST)
      s.unit = spawnUnit(w, s.kind, 'enemy', s.x, s.y, s.level, s.elite)
  }
}

/** Applies new player stats (gear/level change), keeping the same health fraction. */
export function setPlayerStats(w: SimWorld, stats: CombatStats) {
  const p = w.player
  const frac = p.hp / p.stats.maxHp
  p.stats = stats
  p.m.speed = stats.speed
  if (!p.dead) p.hp = Math.max(1, Math.round(frac * stats.maxHp))
}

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
  for (const loot of rollLoot(w.rng, CHESTS[c.tier], ps.level, ps.magicFind, ps.goldFind, w.luck)) {
    const a = w.rng.range(0, Math.PI * 2)
    const r = w.rng.range(14, 26)
    const drop: Drop = {
      id: w.nextId++,
      x: c.x + Math.cos(a) * r,
      y: c.y + 4 + Math.sin(a) * r * 0.6,
      loot,
      ttl: DROP_TTL,
    }
    w.drops.push(drop)
    w.events.push({ type: 'drop', drop })
  }
}
