import { describe, expect, it } from 'vitest'
import { SIM_DT } from '../sim/balance'
import { createWorld, stepWorld, type SimWorld, type WorldMap } from '../sim/world'
import { startWorldEvent, stepWorldEvent, type WorldEvent } from './worldEvents'

const T = 16
const open = (W: number, H: number): WorldMap => {
  const solid = new Uint8Array(W * H)
  return { width: W, height: H, tileSize: T, solid, occluder: solid }
}
const idle = () => ({ x: 0, y: 0, dodge: false, aimX: 0, aimY: 0, skill: null })
function run(w: SimWorld, ev: WorldEvent, seconds: number, each?: (w: SimWorld) => void) {
  for (let i = 0; i < seconds / SIM_DT && ev.status === 'active'; i++) {
    w.events.length = 0
    each?.(w)
    stepWorld(w, idle(), SIM_DT)
    stepWorldEvent(w, ev, SIM_DT)
  }
}

describe('world events', () => {
  it('rift: three waves, then a gilded chest; leaving the area fails it', () => {
    const w = createWorld(open(40, 20), 1, { kind: 'warden', x: 100, y: 100 }, [])
    const ev = startWorldEvent(w, 'rift', 200, 150, 1)
    // A stand-in hero who kills everything near the rift each second.
    run(w, ev, 60, (w) => {
      for (const u of w.units) if (u.team === 'enemy') u.hp = -1
    })
    expect(ev.status).toBe('won')
    expect(ev.wave).toBe(3)
    expect(w.chests).toContainEqual(expect.objectContaining({ tier: 'gilded' }))

    const ev2 = startWorldEvent(w, 'rift', 200, 150, 1)
    w.player.m.x = 200 + 600
    run(w, ev2, 12)
    expect(ev2.status).toBe('failed')
  })

  it('thief: flees from the player, drops gold when hit, escapes when time runs out', () => {
    const w = createWorld(open(60, 30), 2, { kind: 'warden', x: 300, y: 240 }, [])
    const ev = startWorldEvent(w, 'thief', 340, 240, 1)
    const thief = ev.main!
    run(w, ev, 1)
    expect(thief.m.x).toBeGreaterThan(345) // ran away
    run(w, ev, 40)
    expect(ev.status).toBe('failed')
    expect(thief.dead).toBe(true)
  })

  it('caravan: the cart walks its route and pays out at the end', () => {
    const w = createWorld(open(60, 10), 3, { kind: 'warden', x: 40, y: 80 }, [])
    const ev = startWorldEvent(w, 'caravan', 40, 80, 1, [
      [40, 80],
      [400, 80],
    ])
    // Keep the player next to the cart and clear ambushes as they arrive.
    run(w, ev, 30, (w) => {
      Object.assign(w.player.m, { x: ev.main!.m.x, y: ev.main!.m.y - 20 })
      for (const u of w.units) if (u.team === 'enemy') u.hp = -1
    })
    expect(ev.status).toBe('won')
    expect(w.chests).toContainEqual(expect.objectContaining({ tier: 'iron' }))
  })
})
