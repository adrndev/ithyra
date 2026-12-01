import type { AddressInfo } from 'node:net'
import { afterAll, describe, expect, it } from 'vitest'
import { createApp } from './app'

const server = createApp().listen(0)
const base = `http://localhost:${(server.address() as AddressInfo).port}`
afterAll(() => void server.close())

describe('api', () => {
  it('reports health with db status', async () => {
    const res = await fetch(`${base}/api/health`)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, db: 'down' })
  })

  it('returns JSON 404 for unknown routes and 400 for malformed JSON', async () => {
    expect((await fetch(`${base}/api/nope`)).status).toBe(404)
    const bad = await fetch(`${base}/api/health`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{oops',
    })
    expect(bad.status).toBe(400)
    expect(await bad.json()).toHaveProperty('error')
  })

  it("keeps each name's best rift run, deepest and fastest first, and rejects bad runs", async () => {
    const post = (body: unknown) =>
      fetch(`${base}/api/rift`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    expect((await post({ name: 'A', cls: 'warden', floor: 5, time: 300 })).status).toBe(201)
    await post({ name: 'A', cls: 'warden', floor: 3, time: 100 }) // worse: ignored
    await post({ name: 'B', cls: 'ranger', floor: 5, time: 200 })
    expect((await post({ name: 'C', cls: 'nobody', floor: 1, time: 1 })).status).toBe(400)
    expect((await post({ name: 'C', cls: 'warden', floor: -1, time: 1 })).status).toBe(400)
    const board = (await (await fetch(`${base}/api/rift`)).json()) as {
      name: string
      floor: number
    }[]
    expect(board.map((e) => [e.name, e.floor])).toEqual([
      ['B', 5],
      ['A', 5],
    ])
  })
})
