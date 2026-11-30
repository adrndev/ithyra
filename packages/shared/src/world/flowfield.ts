import type { Grid } from './collision'

/** BFS distance (in steps) from every tile to a target tile; -1 = unreachable or too far. */
export interface FlowField {
  dist: Int16Array
  tx: number
  ty: number
}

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

/** Diagonal steps only when both side tiles are open, so movers never cut wall corners. */
function canStep(g: Grid, x: number, y: number, dx: number, dy: number) {
  const nx = x + dx
  const ny = y + dy
  if (nx < 0 || ny < 0 || nx >= g.width || ny >= g.height || g.solid[ny * g.width + nx])
    return false
  return dx === 0 || dy === 0 || (!g.solid[y * g.width + nx] && !g.solid[ny * g.width + x])
}

export function buildFlowField(g: Grid, tx: number, ty: number, maxDist = 48): FlowField {
  const dist = new Int16Array(g.width * g.height).fill(-1)
  if (tx < 0 || ty < 0 || tx >= g.width || ty >= g.height) return { dist, tx, ty }
  const queue = [ty * g.width + tx]
  dist[queue[0]!] = 0
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head]!
    const d = dist[i]!
    if (d >= maxDist) continue
    const x = i % g.width
    const y = (i - x) / g.width
    for (const [dx, dy] of DIRS) {
      if (!canStep(g, x, y, dx, dy)) continue
      const j = (y + dy) * g.width + x + dx
      if (dist[j] === -1) {
        dist[j] = d + 1
        queue.push(j)
      }
    }
  }
  return { dist, tx, ty }
}

/** Unit direction toward the next tile on the way to the target, or null if unreachable. */
export function flowDir(f: FlowField, g: Grid, x: number, y: number): [number, number] | null {
  const s = g.tileSize
  const cx = Math.floor(x / s)
  const cy = Math.floor(y / s)
  if (cx === f.tx && cy === f.ty) return null
  let best = -1
  let bx = 0
  let by = 0
  for (const [dx, dy] of DIRS) {
    if (!canStep(g, cx, cy, dx, dy)) continue
    const d = f.dist[(cy + dy) * g.width + cx + dx]!
    if (d >= 0 && (best < 0 || d < best)) [best, bx, by] = [d, cx + dx, cy + dy]
  }
  if (best < 0) return null
  const vx = (bx + 0.5) * s - x
  const vy = (by + 0.5) * s - y
  const len = Math.hypot(vx, vy) || 1
  return [vx / len, vy / len]
}
