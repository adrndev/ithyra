import { Router } from 'express'
import { z } from 'zod'
import { betterRun, CLASSES, type RiftResult } from '@ithyra/shared'

/** Endless Rift leaderboard: best run per name, deepest floor first, then fastest. */
const Run = z.object({
  name: z.string().trim().min(1).max(32),
  cls: z.enum(Object.keys(CLASSES) as [string, ...string[]]),
  floor: z.number().int().min(1).max(10_000),
  time: z
    .number()
    .int()
    .min(1)
    .max(60 * 60 * 24),
})
type RiftEntry = z.infer<typeof Run> & { at: number }

const TOP = 20

export function riftRouter() {
  // shortcut: in-memory and trusts the client's run; Phase 5 persists via the Store and validates
  // runs server-side (the rift sim runs on the server, so floors can't be faked).
  const best = new Map<string, RiftEntry>()
  const r = Router()
  r.get('/', (_req, res) => {
    const list = [...best.values()].sort((a, b) =>
      betterRun(a as RiftResult, b as RiftResult) ? -1 : 1,
    )
    res.json(list.slice(0, TOP).map(({ name, cls, floor, time }) => ({ name, cls, floor, time })))
  })
  r.post('/', (req, res) => {
    const run = Run.safeParse(req.body)
    if (!run.success) return void res.status(400).json({ error: 'Invalid run' })
    const prev = best.get(run.data.name)
    if (betterRun(run.data, prev)) best.set(run.data.name, { ...run.data, at: Date.now() })
    res.status(201).json({ ok: true })
  })
  return r
}
