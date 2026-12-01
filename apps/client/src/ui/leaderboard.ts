import { CLASSES, RACES, type Character, type RiftResult } from '@ithyra/shared'

/** Endless Rift leaderboard on the game server (absent in the static phone build). */
export interface RiftEntry extends RiftResult {
  name: string
  cls: string
}

const URL = `${import.meta.env.BASE_URL}api/rift`

export async function postRiftRun(c: Character, r: RiftResult) {
  // shortcut: no accounts yet, so a run is named after race + class; Phase 5 uses character names.
  const name = `${RACES[c.race].name} ${CLASSES[c.cls].name}`
  await fetch(URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name, cls: c.cls, floor: r.floor, time: r.time }),
  }).catch(() => {})
}

/** Top runs, or null when the server can't be reached. */
export async function fetchRiftBoard(): Promise<RiftEntry[] | null> {
  try {
    const res = await fetch(URL)
    return res.ok ? ((await res.json()) as RiftEntry[]) : null
  } catch {
    return null
  }
}
