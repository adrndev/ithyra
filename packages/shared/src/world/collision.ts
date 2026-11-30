export interface Grid {
  width: number
  height: number
  tileSize: number
  solid: Uint8Array
}

/** Axis-aligned box anchored at its bottom-center (the "feet"), which is also the y-sort key. */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

const EPS = 1e-4

export function isSolid(g: Grid, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= g.width || ty >= g.height) return true // map edge is a wall
  return g.solid[ty * g.width + tx] === 1
}

function overlapsSolid(g: Grid, l: number, t: number, r: number, b: number): boolean {
  const s = g.tileSize
  for (let ty = Math.floor(t / s); ty <= Math.floor((b - EPS) / s); ty++)
    for (let tx = Math.floor(l / s); tx <= Math.floor((r - EPS) / s); tx++)
      if (isSolid(g, tx, ty)) return true
  return false
}

function moveAxis(g: Grid, b: Box, dx: number, dy: number) {
  const nx = b.x + dx
  const ny = b.y + dy
  const l = nx - b.w / 2
  const r = nx + b.w / 2
  const t = ny - b.h
  if (!overlapsSolid(g, l, t, r, ny)) {
    b.x = nx
    b.y = ny
    return
  }
  // Steps are < half a tile, so the blocker is the tile the leading edge entered: snap flush to it.
  const s = g.tileSize
  if (dx > 0) b.x = Math.floor((r - EPS) / s) * s - b.w / 2
  else if (dx < 0) b.x = (Math.floor(l / s) + 1) * s + b.w / 2
  if (dy > 0) b.y = Math.floor((ny - EPS) / s) * s
  else if (dy < 0) b.y = (Math.floor(t / s) + 1) * s + b.h
}

/** Moves the box by (dx, dy), sliding along walls. Mutates `b`. */
export function moveBox(g: Grid, b: Box, dx: number, dy: number) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (g.tileSize / 2)))
  for (let i = 0; i < steps; i++) {
    moveAxis(g, b, dx / steps, 0)
    moveAxis(g, b, 0, dy / steps)
  }
}

/** True if no tile flagged in `blocks` lies strictly between the tiles of a and b (grid DDA). */
export function lineClear(
  g: Grid,
  blocks: Uint8Array,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): boolean {
  const s = g.tileSize
  let cx = Math.floor(ax / s)
  let cy = Math.floor(ay / s)
  const ex = Math.floor(bx / s)
  const ey = Math.floor(by / s)
  const dx = (bx - ax) / s
  const dy = (by - ay) / s
  const stx = Math.sign(dx)
  const sty = Math.sign(dy)
  const tdx = stx ? 1 / Math.abs(dx) : Infinity
  const tdy = sty ? 1 / Math.abs(dy) : Infinity
  let tmx = stx ? (stx > 0 ? cx + 1 - ax / s : ax / s - cx) * tdx : Infinity
  let tmy = sty ? (sty > 0 ? cy + 1 - ay / s : ay / s - cy) * tdy : Infinity
  while (cx !== ex || cy !== ey) {
    if (tmx < tmy) [tmx, cx] = [tmx + tdx, cx + stx]
    else [tmy, cy] = [tmy + tdy, cy + sty]
    if (cx === ex && cy === ey) return true
    if (cx < 0 || cy < 0 || cx >= g.width || cy >= g.height || blocks[cy * g.width + cx])
      return false
  }
  return true
}
