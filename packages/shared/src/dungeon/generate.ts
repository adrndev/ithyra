import { createRng, type Rng } from '../rng/rng'
import { BIOMES, type BiomeDef, type BiomeId } from '../data/biomes'
import type { TiledMap, TiledObject, TiledProperty, TiledTilesetRef } from '../world/tiled'
import { carveCavern, FLOOR, STALAGMITE, WALL, WATER } from './cavern'

/**
 * Procedural dungeon floor → Tiled JSON, so floors go through the same parser/renderer as authored maps.
 * Pipeline: rooms → shapes → corridors (MST + loops) → pools → validation → walls/torches → population.
 * Cavern biomes swap the first steps for one cellular-automata cave (cavern.ts).
 */

export interface DungeonTiles {
  floor: readonly number[]
  wallFace: number
  wallTop: number
  water: number
  torch: number
  stairs: number
  /** Cavern biomes: a solid floor column, and stalactites hanging over the floor below a wall face. */
  stalagmite?: number
  stalactites?: readonly number[]
}

export interface DungeonOptions {
  seed: string | number
  /** 1-based floor number; deeper = more and tougher enemies. */
  depth: number
  /** Monster level for this floor. */
  level: number
  boss: boolean
  tiles: DungeonTiles
  tileset: TiledTilesetRef
  /** Enemy pool, boss, room shapes and water (default: crypt). */
  biome?: BiomeId
  width?: number
  height?: number
}

export type RoomShape = 'rect' | 'round' | 'cross' | 'pillars' | 'cave'

export interface Room {
  x: number
  y: number
  w: number
  h: number
  shape: RoomShape
  cx: number
  cy: number
}

/** Tip (x, y px inside the tile) of the main cone of each stalactite tile, in DungeonTiles order. */
export const STALACTITE_TIPS: readonly [number, number][] = [
  [8, 14],
  [4, 11],
]

export const ELITE_AFFIXES = ['molten', 'swift', 'vampiric'] as const
export type EliteAffix = (typeof ELITE_AFFIXES)[number]

function placeRooms(rng: Rng, W: number, H: number, boss: boolean, biome: BiomeDef): Room[] {
  const rooms: Room[] = []
  const target = rng.int(9, 13)
  const fits = (x: number, y: number, w: number, h: number) =>
    rooms.every((r) => x + w + 2 < r.x || r.x + r.w + 2 < x || y + h + 2 < r.y || r.y + r.h + 2 < y)
  const shapes = biome.shapes
  if (boss) {
    // Arena first so it always gets space.
    const w = 30
    const h = 20
    const x = rng.int(2, W - w - 2)
    const y = rng.int(2, H - h - 2)
    rooms.push({ x, y, w, h, shape: 'pillars', cx: x + (w >> 1), cy: y + (h >> 1) })
  }
  for (let i = 0; i < 600 && rooms.length < target; i++) {
    // Roomy halls: room to dodge, kite and fight packs with two followers along.
    const w = rng.int(15, 24)
    const h = rng.int(12, 17)
    const x = rng.int(2, W - w - 2)
    const y = rng.int(2, H - h - 2)
    if (fits(x, y, w, h))
      rooms.push({ x, y, w, h, shape: rng.pick(shapes), cx: x + (w >> 1), cy: y + (h >> 1) })
  }
  return rooms
}

function carveRoom(rng: Rng, g: Uint8Array, W: number, r: Room) {
  const set = (x: number, y: number, v: number) => (g[y * W + x] = v)
  const inside = (x: number, y: number) => {
    const nx = (x - r.x + 0.5) / r.w - 0.5
    const ny = (y - r.y + 0.5) / r.h - 0.5
    switch (r.shape) {
      case 'round':
        return nx * nx + ny * ny <= 0.25
      case 'cross':
        return Math.abs(nx) < 0.27 || Math.abs(ny) < 0.27
      default:
        return true
    }
  }
  if (r.shape === 'cave') {
    // Cellular automata inside the room bounds, then keep only what the center can reach.
    let cells = Array.from({ length: r.w * r.h }, () => (rng.chance(0.64) ? FLOOR : WALL))
    for (let it = 0; it < 4; it++)
      cells = cells.map((_, i) => {
        const x = i % r.w
        const y = (i - x) / r.w
        let walls = 0
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx
            const ny = y + dy
            if (nx < 0 || ny < 0 || nx >= r.w || ny >= r.h || cells[ny * r.w + nx] === WALL) walls++
          }
        return walls >= 5 ? WALL : FLOOR
      })
    cells[(r.h >> 1) * r.w + (r.w >> 1)] = FLOOR
    const keep = new Set<number>()
    const stack = [(r.h >> 1) * r.w + (r.w >> 1)]
    while (stack.length) {
      const i = stack.pop()!
      if (keep.has(i) || cells[i] !== FLOOR) continue
      keep.add(i)
      const x = i % r.w
      if (x > 0) stack.push(i - 1)
      if (x < r.w - 1) stack.push(i + 1)
      if (i >= r.w) stack.push(i - r.w)
      if (i < r.w * (r.h - 1)) stack.push(i + r.w)
    }
    for (const i of keep) set(r.x + (i % r.w), r.y + Math.floor(i / r.w), FLOOR)
    return
  }
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) if (inside(x, y)) set(x, y, FLOOR)
  if (r.shape === 'pillars' && r.w >= 8 && r.h >= 7)
    for (let y = r.y + 3; y < r.y + r.h - 3; y += 4)
      for (let x = r.x + 3; x < r.x + r.w - 3; x += 5) set(x, y, WALL)
}

/** Minimum spanning tree over room centers plus ~20% extra edges, so layouts have loops. */
function connect(rng: Rng, rooms: Room[]): [number, number][] {
  const d = (a: Room, b: Room) => Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy)
  const inTree = new Set([0])
  const edges: [number, number][] = []
  while (inTree.size < rooms.length) {
    let best: [number, number] | null = null
    let bestD = Infinity
    for (const i of inTree)
      for (let j = 0; j < rooms.length; j++)
        if (!inTree.has(j) && d(rooms[i]!, rooms[j]!) < bestD)
          [best, bestD] = [[i, j], d(rooms[i]!, rooms[j]!)]
    edges.push(best!)
    inTree.add(best![1])
  }
  for (let i = 0; i < rooms.length; i++)
    for (let j = i + 1; j < rooms.length; j++)
      if (rng.chance(0.06) && !edges.some(([a, b]) => (a === i && b === j) || (a === j && b === i)))
        edges.push([i, j])
  return edges
}

/** 3 tiles wide (sometimes 4): in 3/4 view the wall face eats a row, and followers walk beside you. */
function carveCorridor(rng: Rng, g: Uint8Array, W: number, a: Room, b: Room) {
  const hi = rng.chance(0.3) ? 2 : 1
  const dig = (x: number, y: number) => {
    for (let dy = -1; dy <= hi; dy++)
      for (let dx = -1; dx <= hi; dx++) g[(y + dy) * W + x + dx] = FLOOR
  }
  const horizontalFirst = rng.chance(0.5)
  const [mx, my] = horizontalFirst ? [b.cx, a.cy] : [a.cx, b.cy]
  for (let x = Math.min(a.cx, mx); x <= Math.max(a.cx, mx); x++) dig(x, horizontalFirst ? a.cy : my)
  for (let y = Math.min(a.cy, my); y <= Math.max(a.cy, my); y++) dig(horizontalFirst ? mx : a.cx, y)
  for (let x = Math.min(mx, b.cx); x <= Math.max(mx, b.cx); x++) dig(x, horizontalFirst ? b.cy : my)
  for (let y = Math.min(my, b.cy); y <= Math.max(my, b.cy); y++) dig(horizontalFirst ? b.cx : mx, y)
}

/** BFS step distances over walkable floor from (sx, sy); -1 = unreachable. */
export function floodDistances(
  g: Uint8Array,
  W: number,
  H: number,
  sx: number,
  sy: number,
): Int32Array {
  const dist = new Int32Array(W * H).fill(-1)
  const q = [sy * W + sx]
  dist[q[0]!] = 0
  for (let h = 0; h < q.length; h++) {
    const i = q[h]!
    const x = i % W
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (j < 0 || j >= W * H || g[j] !== FLOOR || dist[j] !== -1) continue
      dist[j] = dist[i]! + 1
      q.push(j)
    }
  }
  return dist
}

export interface FloorInfo {
  map: TiledMap
  rooms: Room[]
  start: { x: number; y: number }
  exit: { x: number; y: number }
  /** Seed actually used (differs from the input when a layout failed validation and was rerolled). */
  seed: string
}

export function generateFloor(o: DungeonOptions, attempt = 0): FloorInfo {
  const W = o.width ?? 128
  const H = o.height ?? 96
  const seed = attempt ? `${o.seed}#${attempt}` : String(o.seed)
  const rng = createRng(seed)
  const g = new Uint8Array(W * H) // all WALL
  const biome = BIOMES[o.biome ?? 'crypt']
  const retry = (): FloorInfo => {
    if (attempt >= 20) throw new Error(`Dungeon generation failed for seed ${o.seed}`)
    return generateFloor(o, attempt + 1)
  }
  let rooms: Room[]
  let edges: [number, number][]
  if (biome.layout === 'cavern') {
    const cave = carveCavern(rng, W, H, o.boss)
    g.set(cave.g)
    rooms = cave.rooms
    if (rooms.length < 4) return retry()
    edges = connect(rng, rooms) // no corridors: only dead-end detection for chests
  } else {
    rooms = placeRooms(rng, W, H, o.boss, biome)
    for (const r of rooms) carveRoom(rng, g, W, r)
    edges = connect(rng, rooms)
    for (const [a, b] of edges) carveCorridor(rng, g, W, rooms[a]!, rooms[b]!)
  }
  for (const r of rooms) if (g[r.cy * W + r.cx] === WALL) g[r.cy * W + r.cx] = FLOOR // centers walkable

  // Start = the room farthest from the arena (boss) or a random room; exit = farthest walkable room from start.
  const startRoom = o.boss
    ? rooms.reduce((best, r) =>
        Math.hypot(r.cx - rooms[0]!.cx, r.cy - rooms[0]!.cy) >
        Math.hypot(best.cx - rooms[0]!.cx, best.cy - rooms[0]!.cy)
          ? r
          : best,
      )
    : rng.pick(rooms)
  let dist = floodDistances(g, W, H, startRoom.cx, startRoom.cy)
  const exitRoom = o.boss
    ? rooms[0]!
    : rooms.reduce((best, r) => (dist[r.cy * W + r.cx]! > dist[best.cy * W + best.cx]! ? r : best))

  // Pools in some side rooms; dropped again if they cut the level apart.
  for (const r of rooms) {
    if (
      r === startRoom ||
      r === exitRoom ||
      r.shape === 'cave' ||
      r.w < 8 ||
      r.h < 7 ||
      !rng.chance(biome.pools)
    )
      continue
    const changed: number[] = []
    // Off-center pool so the room center (spawns, corridors) stays dry.
    const px = r.x + r.w * (rng.chance(0.5) ? 0.28 : 0.72)
    const py = r.y + r.h * (rng.chance(0.5) ? 0.3 : 0.7)
    const rx = r.w * biome.poolSize
    const ry = r.h * biome.poolSize
    for (let y = r.y; y < r.y + r.h; y++)
      for (let x = r.x; x < r.x + r.w; x++)
        if (
          ((x + 0.5 - px) / rx) ** 2 + ((y + 0.5 - py) / ry) ** 2 <= 1 &&
          g[y * W + x] === FLOOR &&
          !(x === r.cx && y === r.cy)
        )
          changed.push(y * W + x)
    for (const i of changed) g[i] = WATER
    const d2 = floodDistances(g, W, H, startRoom.cx, startRoom.cy)
    const ok =
      d2[exitRoom.cy * W + exitRoom.cx]! >= 0 &&
      rooms.every((q) => q === r || d2[q.cy * W + q.cx]! >= 0)
    if (!ok) for (const i of changed) g[i] = FLOOR
  }
  dist = floodDistances(g, W, H, startRoom.cx, startRoom.cy)
  if (dist[exitRoom.cy * W + exitRoom.cx]! < 0) return retry()

  // --- tiles ---
  const t = o.tiles
  const ground = new Array<number>(W * H).fill(0)
  const walls = new Array<number>(W * H).fill(0)
  const deco = new Array<number>(W * H).fill(0)
  const collision = new Array<number>(W * H).fill(0)
  const ceiling = new Array<number>(W * H).fill(0)
  const drips: { x: number; y: number }[] = []
  const cavern = biome.layout === 'cavern'
  const floorAt = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < W && y < H && g[y * W + x] !== WALL
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      if (g[i] === FLOOR || g[i] === STALAGMITE) {
        ground[i] = rng.chance(0.15) ? rng.pick(t.floor) : t.floor[0]!
        if (g[i] === STALAGMITE) walls[i] = collision[i] = t.stalagmite ?? t.wallTop
      } else if (g[i] === WATER) ground[i] = t.water
      else {
        collision[i] = t.wallTop
        if (cavern) ground[i] = t.wallTop
        let near = false
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) near ||= floorAt(x + dx, y + dy)
        if (floorAt(x, y + 1)) {
          walls[i] = t.wallFace // wall with floor below shows its face (top-down 3/4 view)
          if (rng.chance(biome.lights)) deco[i] = t.torch
          // Stalactites hang off the ceiling edge into the row below (drawn over walkers).
          else if (t.stalactites && rng.chance(0.4)) {
            const k = rng.int(0, t.stalactites.length - 1)
            ceiling[i + W] = t.stalactites[k]!
            const tip = STALACTITE_TIPS[k % STALACTITE_TIPS.length]!
            drips.push({ x: x * 16 + tip[0], y: (y + 1) * 16 + tip[1] })
          }
        } else if (cavern)
          ground[i] = t.wallTop // blended rock: rounded cave edges
        else if (near) walls[i] = t.wallTop
      }
    }
  const cell = (x: number, y: number) => ({ x: (x + 0.5) * 16, y: (y + 1) * 16 - 1 })
  ground[exitRoom.cy * W + exitRoom.cx] = o.boss ? ground[exitRoom.cy * W + exitRoom.cx]! : t.stairs

  // --- population ---
  const objects: TiledObject[] = []
  const prop = (
    name: string,
    value: unknown,
    type = typeof value === 'number' ? 'int' : typeof value === 'boolean' ? 'bool' : 'string',
  ): TiledProperty => ({ name, type, value })
  const obj = (
    type: string,
    name: string,
    x: number,
    y: number,
    properties: TiledProperty[] = [],
  ) =>
    objects.push({
      id: objects.length + 1,
      name,
      type,
      ...cell(x, y),
      width: 0,
      height: 0,
      properties,
    })
  obj('spawn', 'player', startRoom.cx, startRoom.cy)
  // Drip sources at stalactite tips (client: falling drops, splashes, plinks).
  for (const d of drips)
    objects.push({
      id: objects.length + 1,
      name: '',
      type: 'drip',
      ...d,
      width: 0,
      height: 0,
      properties: [],
    })
  obj('exit', o.boss ? 'portal' : 'stairs', exitRoom.cx, exitRoom.cy)

  const floorCells = (r: Room) => {
    const out: [number, number][] = []
    for (let y = r.y + 1; y < r.y + r.h - 1; y++)
      for (let x = r.x + 1; x < r.x + r.w - 1; x++)
        if (g[y * W + x] === FLOOR && dist[y * W + x]! >= 0) out.push([x, y])
    return out
  }
  const degree = (i: number) => edges.filter(([a, b]) => a === i || b === i).length
  rooms.forEach((r, ri) => {
    if (r === startRoom) return
    const cells = floorCells(r)
    if (!cells.length) return
    if (o.boss && r === exitRoom) {
      obj('enemy', biome.boss, r.cx, r.cy + 2, [prop('level', o.level + 2)])
      return
    }
    const count = Math.min(cells.length, rng.int(4, 7) + Math.floor(o.depth / 2))
    const kinds = biome.enemies
    const eliteIndex = rng.chance(0.15 + o.depth * 0.05) ? 0 : -1
    for (let n = 0; n < count; n++) {
      const [x, y] = rng.pick(cells)
      const props = [prop('level', o.level)]
      if (n === eliteIndex) props.push(prop('elite', rng.pick(ELITE_AFFIXES)))
      obj('enemy', rng.pick(kinds), x, y, props)
    }
    // Dead ends hold the good chests; other rooms sometimes a wooden one.
    const leaf = degree(ri) === 1 && r !== exitRoom
    if (leaf || rng.chance(0.3)) {
      const [x, y] = rng.pick(cells)
      const tier = leaf ? (rng.chance(0.25) ? 'gilded' : 'iron') : 'wooden'
      obj('chest', tier, x, y, [prop('mimic', rng.chance(0.05))])
    }
  })

  const layer = (id: number, name: string, data: number[], properties: TiledProperty[] = []) => ({
    id,
    name,
    type: 'tilelayer' as const,
    x: 0,
    y: 0,
    width: W,
    height: H,
    opacity: 1,
    visible: true,
    data,
    properties,
  })
  const map: TiledMap = {
    orientation: 'orthogonal',
    infinite: false,
    width: W,
    height: H,
    tilewidth: 16,
    tileheight: 16,
    tilesets: [o.tileset],
    layers: [
      layer(1, 'ground', ground),
      layer(2, 'walls', walls),
      layer(3, 'deco', deco),
      layer(4, 'collision', collision, [prop('collision', true)]),
      ...(drips.length ? [layer(5, 'ceiling', ceiling, [prop('above', true)])] : []),
      { type: 'objectgroup', name: 'objects', objects },
    ],
  }
  return {
    map,
    rooms,
    start: { x: startRoom.cx, y: startRoom.cy },
    exit: { x: exitRoom.cx, y: exitRoom.cy },
    seed,
  }
}
