import { describe, expect, it } from 'vitest'
import type { Grid } from '../world/collision'
import { PLAYER, SIM_DT } from './balance'
import { createMover, stepMover } from './player'

const open: Grid = { width: 50, height: 50, tileSize: 16, solid: new Uint8Array(2500) }
const run = (
  steps: number,
  intent: { x: number; y: number; dodge?: boolean },
  m = createMover(400, 400),
) => {
  for (let i = 0; i < steps; i++) stepMover(m, { dodge: false, ...intent }, SIM_DT, open)
  return m
}

describe('stepMover', () => {
  it('moves diagonally at the same speed as straight, facing stays on a held direction', () => {
    const straight = run(60, { x: 1, y: 0 })
    const diag = run(
      60,
      { x: 1, y: 1 },
      Object.assign(createMover(400, 400), { facing: 'right' as const }),
    )
    expect(straight.x - 400).toBeCloseTo(PLAYER.speed, 5)
    expect(Math.hypot(diag.x - 400, diag.y - 400)).toBeCloseTo(PLAYER.speed, 5)
    expect(diag.facing).toBe('right')
    expect(run(1, { x: 0, y: -1 }).facing).toBe('up')
  })

  it('rolls in the facing direction when idle, then enforces the cooldown', () => {
    const m = createMover(400, 400)
    stepMover(m, { x: 0, y: 0, dodge: true }, SIM_DT, open)
    expect(m.state).toBe('roll')
    run(Math.ceil(PLAYER.rollDuration / SIM_DT) + 1, { x: 0, y: 0 }, m)
    expect(m.state).toBe('idle')
    expect(m.y - 400).toBeGreaterThan(PLAYER.rollSpeed * PLAYER.rollDuration * 0.9)
    stepMover(m, { x: 0, y: 0, dodge: true }, SIM_DT, open)
    expect(m.state).toBe('idle') // still cooling down
  })
})
