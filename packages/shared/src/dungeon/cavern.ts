import type { Rng } from '../rng/rng'
import type { Room } from './generate'

/** Cell values shared with generate.ts. */
export const WALL = 0
export const FLOOR = 1
export const WATER = 2
/** Floor-standing rock column (solid, round). */
export const STALAGMITE = 3

/** Coarse value noise in 0..1 (bilinear over a random lattice every `cell` tiles). */
function valueNoise(rng: Rng, W: number, H: number, cell: number) {
  const gw = Math.ceil(W / cell) + 2
  const lattice = Array.from({ length: gw * (Math.ceil(H / cell) + 2) }, () => rng.next())
  return (x: number, y: number) => {
    const fx = x / cell
    const fy = y / cell
    const ix = Math.floor(fx)
    const iy = Math.floor(fy)
    const tx = fx - ix
    const ty = fy - iy
    const at = (a: number, b: number) => lattice[b * gw + a]!
    const top = at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx
    const bot = at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx
    return top * (1 - ty) + bot * ty
  }
}

/** 4-connected floor components, largest first. */
function regions(g: Uint8Array, W: number, H: number, value = FLOOR): number[][] {
  const seen = new Uint8Array(W * H)
  const out: number[][] = []
  for (let s = 0; s < W * H; s++) {
    if (seen[s] || g[s] !== value) continue
    const cells: number[] = []
    const stack = [s]
    seen[s] = 1
    while (stack.length) {
      const i = stack.pop()!
      cells.push(i)
      const x = i % W
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
        if (j >= 0 && j < W * H && !seen[j] && g[j] === value) {
          seen[j] = 1
          stack.push(j)
        }
    }
    out.push(cells)
  }
  return out.sort((a, b) => b.length - a.length)
}

const neighbours8 = (g: Uint8Array, W: number, H: number, x: number, y: number, v: number) => {
  let n = 0
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= W || ny >= H ? v === WALL : g[ny * W + nx] === v) n++
    }
  return n
}

/**
 * Whole-floor cave (grotto biome): cellular automata over noise, widened so passages stay ≥ 3
 * tiles (the 3/4 wall face eats a row), stray pockets joined by tunnels, then underground lakes
 * (only where they don't cut the cave apart) and stalagmites. Returns the grid plus "rooms":
 * spread-out open spots that population, start and exit use like real rooms.
 */
export function carveCavern(
  rng: Rng,
  W: number,
  H: number,
  boss: boolean,
): { g: Uint8Array; rooms: Room[] } {
  let g = new Uint8Array(W * H)
  const big = valueNoise(rng, W, H, 18) // big chambers vs. rock masses
  const inner = (x: number, y: number) => x >= 3 && y >= 3 && x < W - 3 && y < H - 3
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (inner(x, y)) g[y * W + x] = rng.chance(0.4 + big(x, y) * 0.22) ? FLOOR : WALL

  let arena: Room | null = null
  if (boss) {
    const w = 30
    const h = 20
    const x = rng.int(4, W - w - 4)
    const y = rng.int(4, H - h - 4)
    arena = { x, y, w, h, shape: 'cave', cx: x + (w >> 1), cy: y + (h >> 1) }
  }
  const inArena = (x: number, y: number) =>
    !!arena &&
    ((x + 0.5 - arena.cx) / (arena.w / 2)) ** 2 + ((y + 0.5 - arena.cy) / (arena.h / 2)) ** 2 <= 1

  // 4-5 rule smoothing, then a widening pass (walls with mostly open neighbours open up).
  for (let it = 0; it < 5; it++) {
    const next = new Uint8Array(W * H)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (inner(x, y))
          next[y * W + x] =
            inArena(x, y) || neighbours8(g, W, H, x, y, WALL) + +(g[y * W + x] === WALL) < 5
              ? FLOOR
              : WALL
    g = next
  }
  for (let pass = 0; pass < 2; pass++) {
    const next = g.slice()
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (inner(x, y) && g[y * W + x] === WALL) {
          const open = neighbours8(g, W, H, x, y, FLOOR)
          const walls = 8 - open
          // Widen narrow gaps, shave lone spikes and 1-tile pillars.
          if (open >= 5 || walls <= 2) next[y * W + x] = FLOOR
        }
    g = next
  }

  // Join every sizable pocket to the main cave with a 3-wide tunnel; fill the crumbs.
  const regs = regions(g, W, H)
  const main = new Set(regs[0])
  for (const r of regs.slice(1)) {
    if (r.length < 40) {
      for (const i of r) g[i] = WALL
      continue
    }
    // Nearest main cell to this pocket's first cell (sampled: fast enough at 128×96).
    const a = r[Math.floor(r.length / 2)]!
    let best = -1
    let bestD = Infinity
    for (const i of main) {
      const d = Math.abs((i % W) - (a % W)) + Math.abs(Math.floor(i / W) - Math.floor(a / W))
      if (d < bestD) [best, bestD] = [i, d]
    }
    let x = a % W
    let y = Math.floor(a / W)
    const tx = best % W
    const ty = Math.floor(best / W)
    // A wandering walk toward the target (biased, so it always arrives).
    for (let step = 0; step < 600 && (x !== tx || y !== ty); step++) {
      if (rng.chance(0.75)) {
        if (Math.abs(tx - x) > Math.abs(ty - y)) x += Math.sign(tx - x)
        else y += Math.sign(ty - y)
      } else if (rng.chance(0.5)) x = Math.max(4, Math.min(W - 5, x + rng.pick([-1, 1])))
      else y = Math.max(4, Math.min(H - 5, y + rng.pick([-1, 1])))
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if (inner(x + dx, y + dy)) g[(y + dy) * W + x + dx] = FLOOR
    }
    for (const i of r) main.add(i)
  }
  for (const r of regions(g, W, H).slice(1)) for (const i of r) g[i] = WALL

  // Underground lakes in low noise, each kept only if the cave stays in one piece.
  const low = valueNoise(rng, W, H, 11)
  const floorCount = () => regions(g, W, H)[0]?.length ?? 0
  const cand = new Uint8Array(W * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (g[y * W + x] === FLOOR && !inArena(x, y) && low(x, y) < 0.3) cand[y * W + x] = 1
  for (const lake of regions(cand, W, H, 1)) {
    if (lake.length < 6) continue
    const before = floorCount()
    for (const i of lake) g[i] = WATER
    if (floorCount() !== before - lake.length) for (const i of lake) g[i] = FLOOR
  }

  // Stalagmites: lone columns in open floor (all 8 neighbours open, so they can't block a path).
  for (let y = 4; y < H - 4; y++)
    for (let x = 4; x < W - 4; x++)
      if (
        g[y * W + x] === FLOOR &&
        neighbours8(g, W, H, x, y, FLOOR) === 8 &&
        !inArena(x, y) &&
        rng.chance(0.035)
      )
        g[y * W + x] = STALAGMITE

  // Rooms = farthest-point samples over open floor (≥ 2 tiles from anything solid).
  const clearance = (x: number, y: number) => {
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) if (g[(y + dy) * W + x + dx] !== FLOOR) return false
    return true
  }
  const open: [number, number][] = []
  for (let y = 4; y < H - 4; y++)
    for (let x = 4; x < W - 4; x++) if (clearance(x, y) && !inArena(x, y)) open.push([x, y])
  const rooms: Room[] = arena ? [arena] : []
  const room = (cx: number, cy: number): Room => ({
    x: cx - 7,
    y: cy - 6,
    w: 15,
    h: 13,
    shape: 'cave',
    cx,
    cy,
  })
  if (!arena && open.length) rooms.push(room(...rng.pick(open)))
  while (rooms.length < 12 && open.length) {
    let best: [number, number] | null = null
    let bestD = -1
    for (const [x, y] of open) {
      const d = Math.min(...rooms.map((r) => Math.hypot(r.cx - x, r.cy - y)))
      if (d > bestD) [best, bestD] = [[x, y], d]
    }
    if (bestD < 16) break
    rooms.push(room(...best!))
  }
  return { g, rooms }
}
