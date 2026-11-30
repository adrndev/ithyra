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
})
