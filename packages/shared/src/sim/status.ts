export type StatusKind = 'stun' | 'slow' | 'burn'

/** power: slow = speed fraction removed (0..1), burn = damage per second, stun = unused. */
export interface Status {
  kind: StatusKind
  time: number
  power: number
}

/** Re-applying refreshes: keeps the longer duration and the stronger power. */
export function applyStatus(list: Status[], s: Status) {
  const cur = list.find((x) => x.kind === s.kind)
  if (!cur) list.push({ ...s })
  else {
    cur.time = Math.max(cur.time, s.time)
    cur.power = Math.max(cur.power, s.power)
  }
}

/** Advances timers, drops expired ones, returns damage-over-time dealt this tick. */
export function tickStatuses(list: Status[], dt: number): number {
  let dot = 0
  for (const s of list) {
    if (s.kind === 'burn') dot += s.power * Math.min(dt, s.time)
    s.time -= dt
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i]!.time <= 0) list.splice(i, 1)
  return dot
}

export const isStunned = (list: Status[]) => list.some((s) => s.kind === 'stun')
export const speedMult = (list: Status[]) => 1 - (list.find((s) => s.kind === 'slow')?.power ?? 0)
