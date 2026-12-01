// Overworld world events (GDD 9.3): Rift Breach, Gilded Thief, Caravan escort.
// The client picks when and where; this runs them inside the sim and reports the outcome.
import type { UnitKind } from '../data/units'
import { dropLoot, spawnChest, spawnUnit, vanish, type SimWorld, type Unit } from '../sim/world'

export type WorldEventKind = 'rift' | 'thief' | 'caravan'

export const WORLD_EVENTS: Record<WorldEventKind, { name: string; goal: string; time: number }> = {
  rift: { name: 'Rift Breach', goal: 'Seal the rift: survive its waves', time: 120 },
  thief: { name: 'Gilded Thief', goal: 'Catch the thief before it escapes', time: 30 },
  caravan: { name: 'Caravan Escort', goal: 'Keep the cart alive to the far road', time: 240 },
}
/** Real seconds between overworld events (GDD says ~20 min; shorter while the world is small). */
export const EVENT_INTERVAL = 300
const RIFT_WAVES = 3
const AMBUSH_EVERY = 16
/** Leaving the event area for this long fails it. */
const ABANDON_DIST = 520
const ABANDON_TIME = 10

export interface WorldEvent {
  kind: WorldEventKind
  x: number
  y: number
  level: number
  /** Monsters the rift waves and ambushes draw from. */
  mix: readonly UnitKind[]
  t: number
  status: 'active' | 'won' | 'failed'
  /** Rift: waves spawned so far. Caravan: ambushes so far. */
  wave: number
  units: Unit[]
  /** Thief or cart. */
  main?: Unit
  away: number
  nextWave: number
}

const RIFT_MIX: UnitKind[] = ['slime', 'pyromancer', 'shade', 'boar']

export function startWorldEvent(
  w: SimWorld,
  kind: WorldEventKind,
  x: number,
  y: number,
  level: number,
  route?: [number, number][],
  /** Rift waves draw from the local monsters (default: Mossvale's). */
  mix: readonly UnitKind[] = RIFT_MIX,
): WorldEvent {
  const ev: WorldEvent = {
    kind,
    x,
    y,
    level,
    mix,
    t: 0,
    status: 'active',
    wave: 0,
    units: [],
    away: 0,
    nextWave: 2,
  }
  if (kind === 'thief') ev.main = spawnUnit(w, 'thief', 'enemy', x, y, level)
  if (kind === 'caravan') {
    const path = route ?? [[x, y]]
    const cart = spawnUnit(w, 'cart', 'player', path[0]![0], path[0]![1], level)
    cart.escort = { path, i: 1 }
    ev.main = cart
    ev.nextWave = 8
  }
  return ev
}

function spawnPack(w: SimWorld, ev: WorldEvent, n: number, cx: number, cy: number, target?: Unit) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + w.rng.range(0, 1)
    const kind = w.rng.pick(ev.mix)
    const u = spawnUnit(w, kind, 'enemy', cx + Math.cos(a) * 18, cy + Math.sin(a) * 12, ev.level)
    Object.assign(u, { aggro: true, target: target?.id, homeX: cx, homeY: cy })
    // Event packs don't walk home: they fight until the event ends.
    u.def = { ...u.def, ai: { ...u.def.ai!, leash: 9999 } }
    ev.units.push(u)
  }
}

/** Advances an active event; returns true on the step its status changes. */
export function stepWorldEvent(w: SimWorld, ev: WorldEvent, dt: number): boolean {
  if (ev.status !== 'active') return false
  ev.t += dt
  ev.units = ev.units.filter((u) => !u.dead)
  const p = w.player
  const anchor = ev.main && !ev.main.dead ? ev.main : ev
  const ax = 'm' in anchor ? anchor.m.x : anchor.x
  const ay = 'm' in anchor ? anchor.m.y : anchor.y
  ev.away = Math.hypot(p.m.x - ax, p.m.y - ay) > ABANDON_DIST ? ev.away + dt : 0
  const end = (status: 'won' | 'failed') => {
    ev.status = status
    for (const u of ev.units) if (!u.dead && status === 'failed') vanish(w, u)
    if (status === 'won') {
      // Every event pays Rift Shards; sealed rifts sometimes leave an Ember Sprite behind.
      dropLoot(w, ax, ay, { kind: 'shards', amount: w.rng.int(5, 10) }, 6, 16)
      if (ev.kind === 'rift' && w.rng.chance(0.15))
        dropLoot(w, ax, ay, { kind: 'companion', id: 'ember' }, 6, 16)
    }
    return true
  }
  const timeUp = ev.t >= WORLD_EVENTS[ev.kind].time
  if (ev.kind === 'thief') {
    if (ev.main!.dead) return end('won')
    if (timeUp || ev.away > ABANDON_TIME) {
      vanish(w, ev.main!)
      return end('failed')
    }
    return false
  }
  if (ev.away > ABANDON_TIME || (timeUp && ev.kind === 'rift')) return end('failed')

  if (ev.kind === 'rift') {
    // Next wave when the last one is down (or after 20 s); sealed when every wave is dead.
    if (ev.wave < RIFT_WAVES && (ev.units.length === 0 || ev.t >= ev.nextWave)) {
      ev.wave++
      ev.nextWave = ev.t + 20
      spawnPack(w, ev, 2 + ev.wave, ev.x, ev.y)
    }
    if (ev.wave === RIFT_WAVES && ev.units.length === 0) {
      spawnChest(w, ev.x, ev.y + 10, 'gilded')
      return end('won')
    }
    return false
  }

  // Caravan
  const cart = ev.main!
  if (cart.dead || timeUp) {
    if (!cart.dead) vanish(w, cart)
    return end('failed')
  }
  if (cart.returning) {
    // Arrived (escortIntent marks it): reward at the destination, cart leaves.
    spawnChest(w, cart.m.x, cart.m.y + 14, 'iron')
    vanish(w, cart)
    return end('won')
  }
  if (ev.t >= ev.nextWave) {
    ev.wave++
    ev.nextWave = ev.t + AMBUSH_EVERY
    // Ambush from ahead on the route, aimed at the cart.
    const [tx, ty] = cart.escort!.path[Math.min(cart.escort!.i, cart.escort!.path.length - 1)]!
    const d = Math.hypot(tx - cart.m.x, ty - cart.m.y) || 1
    const k = Math.min(1, 110 / d)
    spawnPack(
      w,
      ev,
      2 + Math.min(2, ev.wave),
      cart.m.x + (tx - cart.m.x) * k,
      cart.m.y + (ty - cart.m.y) * k + 30,
      cart,
    )
  }
  return false
}
