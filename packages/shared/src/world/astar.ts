import { isSolid, type Grid } from './collision'

const SQRT2 = Math.SQRT2
const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const

/**
 * A* over the tile grid, 8 directions without cutting wall corners. Returns the tiles to walk
 * through (excluding the start, ending on the target), [] when already there, or null when the
 * target is blocked/unreachable within `maxNodes` expansions (keeps a bad request cheap).
 */
export function findPath(
  grid: Grid,
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  maxNodes = 3000,
): [number, number][] | null {
  if (isSolid(grid, tx, ty)) return null
  if (sx === tx && sy === ty) return []
  const W = grid.width
  const key = (x: number, y: number) => y * W + x
  const g = new Map<number, number>([[key(sx, sy), 0]])
  const from = new Map<number, number>()
  const closed = new Set<number>()
  const h = (x: number, y: number) => {
    const dx = Math.abs(x - tx)
    const dy = Math.abs(y - ty)
    return Math.max(dx, dy) + (SQRT2 - 1) * Math.min(dx, dy) // octile
  }
  // Binary min-heap of [f, key].
  const heap: [number, number][] = [[h(sx, sy), key(sx, sy)]]
  const push = (f: number, k: number) => {
    heap.push([f, k])
    let i = heap.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (heap[p]![0] <= heap[i]![0]) break
      ;[heap[p], heap[i]] = [heap[i]!, heap[p]!]
      i = p
    }
  }
  const pop = () => {
    const top = heap[0]!
    const last = heap.pop()!
    if (heap.length) {
      heap[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l
        if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r
        if (m === i) break
        ;[heap[m], heap[i]] = [heap[i]!, heap[m]!]
        i = m
      }
    }
    return top
  }

  let expanded = 0
  while (heap.length && expanded < maxNodes) {
    const [, k] = pop()
    if (closed.has(k)) continue
    closed.add(k)
    expanded++
    const x = k % W
    const y = (k - x) / W
    if (x === tx && y === ty) {
      const path: [number, number][] = []
      for (let c = k; c !== key(sx, sy); c = from.get(c)!) path.push([c % W, Math.floor(c / W)])
      return path.reverse()
    }
    for (const [dx, dy] of DIRS) {
      const nx = x + dx
      const ny = y + dy
      if (isSolid(grid, nx, ny)) continue
      if (dx && dy && (isSolid(grid, x + dx, y) || isSolid(grid, x, y + dy))) continue
      const nk = key(nx, ny)
      if (closed.has(nk)) continue
      const ng = g.get(k)! + (dx && dy ? SQRT2 : 1)
      if (ng >= (g.get(nk) ?? Infinity)) continue
      g.set(nk, ng)
      from.set(nk, k)
      push(ng + h(nx, ny), nk)
    }
  }
  return null
}
