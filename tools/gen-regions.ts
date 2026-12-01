// Placeholder overworlds for Phase 10: Whisperwood (forest, river, fae) and Saltglass Coast
// (beach, sea, wreck, harbor). Writes whisperwood.tmj + saltglass.tmj and opens Mossvale's east
// road. Re-running overwrites both maps; once they're edited in Tiled, stop running this.
// Run: pnpm exec tsx tools/gen-regions.ts
import { readFileSync, writeFileSync } from 'node:fs'
import { createRng, type Rng } from '../packages/shared/src/rng/rng'

const OUT = 'apps/client/public/maps'
const T = 16
// gids in tilesets/placeholder.tsj (see tools/gen-placeholder-map.ts)
const G = {
  grass: 1,
  grass2: 2,
  dirt: 3,
  stone: 4,
  wall: 5,
  water: 6,
  rock: 7,
  flowers: 8,
  torch: 9,
  sand: 15,
  moss: 16,
  tree: 17,
  mushroom: 18,
  plank: 19,
} as const

interface Obj {
  name: string
  type: string
  x: number
  y: number
  props?: Record<string, string | number | boolean>
}

class MapBuilder {
  ground: number[]
  walls: number[]
  objects: Obj[] = []
  constructor(
    readonly w: number,
    readonly h: number,
    readonly rng: Rng,
    fill: () => number,
  ) {
    this.ground = Array.from({ length: w * h }, fill)
    this.walls = new Array<number>(w * h).fill(0)
  }
  in = (x: number, y: number) => x >= 0 && y >= 0 && x < this.w && y < this.h
  g = (x: number, y: number, v: number) => this.in(x, y) && (this.ground[y * this.w + x] = v)
  wl = (x: number, y: number, v: number) => this.in(x, y) && (this.walls[y * this.w + x] = v)
  groundAt = (x: number, y: number) => this.ground[y * this.w + x]!
  wallAt = (x: number, y: number) => this.walls[y * this.w + x]!
  /** Point object on a tile (feet at the tile's bottom). */
  obj(type: string, name: string, tx: number, ty: number, props?: Obj['props']) {
    this.objects.push({ type, name, x: tx * T + T / 2, y: ty * T + T, props })
  }
  disc(cx: number, cy: number, rx: number, ry: number, f: (x: number, y: number) => void) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++)
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && this.in(x, y)) f(x, y)
  }
  /** Walkable open tile (no wall/tree/rock and not water). */
  open = (x: number, y: number) =>
    this.in(x, y) && !this.wallAt(x, y) && this.groundAt(x, y) !== G.water
  /** A random open tile inside a box, or null. */
  spot(x0: number, y0: number, x1: number, y1: number): [number, number] | null {
    for (let i = 0; i < 200; i++) {
      const x = this.rng.int(x0, x1)
      const y = this.rng.int(y0, y1)
      if (this.open(x, y) && !this.objects.some((o) => Math.hypot(o.x / T - x, o.y / T - y) < 2))
        return [x, y]
    }
    return null
  }
  toJson() {
    const layer = (id: number, name: string, data: number[]) => ({
      id,
      name,
      type: 'tilelayer',
      x: 0,
      y: 0,
      width: this.w,
      height: this.h,
      opacity: 1,
      visible: true,
      data,
    })
    const prop = (name: string, value: string | number | boolean) => ({
      name,
      type:
        typeof value === 'number'
          ? Number.isInteger(value)
            ? 'int'
            : 'float'
          : typeof value === 'boolean'
            ? 'bool'
            : 'string',
      value,
    })
    return JSON.stringify(
      {
        type: 'map',
        version: '1.10',
        tiledversion: '1.11.0',
        orientation: 'orthogonal',
        renderorder: 'right-down',
        infinite: false,
        width: this.w,
        height: this.h,
        tilewidth: T,
        tileheight: T,
        compressionlevel: -1,
        nextlayerid: 4,
        nextobjectid: this.objects.length + 1,
        tilesets: [{ firstgid: 1, source: 'tilesets/placeholder.tsj' }],
        layers: [
          layer(1, 'ground', this.ground),
          layer(2, 'walls', this.walls),
          {
            id: 3,
            name: 'objects',
            type: 'objectgroup',
            x: 0,
            y: 0,
            opacity: 1,
            visible: true,
            draworder: 'topdown',
            objects: this.objects.map((o, i) => ({
              id: i + 1,
              name: o.name,
              type: o.type,
              x: o.x,
              y: o.y,
              width: 0,
              height: 0,
              rotation: 0,
              visible: true,
              point: true,
              ...(o.props
                ? { properties: Object.entries(o.props).map(([k, v]) => prop(k, v)) }
                : {}),
            })),
          },
        ],
      },
      null,
      1,
    )
  }
}

/** Monsters around a center, leveled by band. */
function pack(
  m: MapBuilder,
  kinds: string[],
  cx: number,
  cy: number,
  n: number,
  level: number,
  when?: string,
) {
  for (let i = 0; i < n; i++) {
    const s = m.spot(cx - 4, cy - 4, cx + 4, cy + 4)
    if (s) m.obj('enemy', m.rng.pick(kinds), s[0], s[1], { level, ...(when ? { when } : {}) })
  }
}

// --- Whisperwood -------------------------------------------------------------------------------
function whisperwood() {
  const W = 80
  const H = 56
  const rng = createRng('whisperwood')
  const m = new MapBuilder(W, H, rng, () =>
    rng.chance(0.65) ? G.moss : rng.chance(0.85) ? G.grass2 : G.flowers,
  )
  // Road: in from the west (y≈28), through the hamlet, bending south to the coast exit (x≈56).
  const road = new Set<number>()
  const roadAt = (x: number, y: number) => {
    for (let d = 0; d < 2; d++) {
      m.g(x, y + d, G.dirt)
      road.add((y + d) * W + x)
    }
  }
  let ry = 28
  for (let x = 0; x <= 56; x++) {
    if (x > 6 && x % 7 === 0) ry += rng.int(-1, 1)
    roadAt(x, ry)
  }
  for (let y = ry; y < H; y++) roadAt(56 + Math.round(Math.sin(y / 5) * 1.5), y)
  // River: top to bottom, west of the bend; planks where the road crosses.
  for (let y = 0; y < H; y++) {
    const cx = 40 + Math.round(Math.sin(y / 7) * 4 + Math.sin(y / 3) * 1)
    for (let dx = -1; dx <= 1; dx++) {
      const x = cx + dx
      m.g(x, y, road.has(y * W + x) ? G.plank : G.water)
    }
  }
  // Fernhollow: a stone clearing west of the river.
  const [hx, hy] = [18, 22]
  m.disc(
    hx,
    hy + 4,
    9,
    6,
    (x, y) => !road.has(y * W + x) && m.g(x, y, rng.chance(0.15) ? G.grass : G.stone),
  )
  // Forest: dense trees everywhere except road, river banks, the clearing and a few glades.
  const glades = [
    [30, 12, 5],
    [64, 14, 6],
    [26, 44, 6],
    [68, 40, 6],
    [48, 30, 4],
  ]
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const g = m.groundAt(x, y)
      if (g === G.dirt || g === G.water || g === G.plank || g === G.stone) continue
      const nearRoad = [...road].some(
        (i) => Math.abs((i % W) - x) <= 2 && Math.abs(Math.floor(i / W) - y) <= 2,
      )
      const inGlade = glades.some(([gx, gy, r]) => Math.hypot(x - gx!, y - gy!) < r!)
      const nearWater = [-2, -1, 1, 2].some(
        (d) => m.in(x + d, y) && m.groundAt(x + d, y) === G.water,
      )
      const edge = x < 2 || y < 2 || x >= W - 2 || y >= H - 2
      if (edge || (!nearRoad && !inGlade && !nearWater && rng.chance(0.42))) m.wl(x, y, G.tree)
      else if (!nearRoad && rng.chance(0.012)) m.wl(x, y, G.mushroom)
    }
  // Exits: open the road at the west and south edges.
  for (const [x, y] of [
    [0, 28],
    [1, 28],
    [0, 29],
    [1, 29],
  ])
    m.wl(x!, y!, 0)
  for (let y = H - 2; y < H; y++) for (let x = 54; x <= 58; x++) m.wl(x, y, 0)
  m.obj('spawn', 'player', 3, 28)
  m.obj('spawn', 'from_mossvale', 3, 28)
  m.obj('travel', 'mossvale', 0, 28)
  const sx = 56 + Math.round(Math.sin((H - 1) / 5) * 1.5)
  m.obj('spawn', 'from_saltglass', sx, H - 4)
  m.obj('travel', 'saltglass', sx, H - 1)
  // Fernhollow: Warden Maera, Mirelle, the board, a stash and a campfire.
  m.obj('npc', 'maera', hx - 2, hy + 2)
  m.obj('npc', 'mirelle', hx + 4, hy + 5)
  m.obj('board', 'bounty_board', hx + 1, hy + 1)
  m.obj('stash', 'stash', hx - 5, hy + 4)
  m.obj('station', 'cooking', hx + 2, hy + 7)
  for (const [x, y] of [
    [hx - 7, hy + 2],
    [hx + 7, hy + 2],
    [hx - 4, hy + 9],
    [hx + 5, hy + 9],
  ])
    m.wl(x!, y!, G.torch)
  // Hollowroot: the cave mouth under a great oak in the north-east glade.
  m.obj('dungeon', 'cave', 64, 12)
  m.wl(63, 10, G.tree)
  m.wl(65, 10, G.tree)
  // Monsters: wolves near the road, pixies in glades, brambles deep in, shades at night.
  pack(m, ['wolf'], 30, 12, 4, 11)
  pack(m, ['wolf', 'wolf', 'pixie'], 48, 30, 4, 13)
  pack(m, ['pixie'], 26, 44, 3, 12)
  pack(m, ['bramble', 'wolf'], 68, 40, 4, 16)
  pack(m, ['pixie', 'bramble'], 64, 18, 4, 17)
  pack(m, ['shade'], 30, 34, 3, 14, 'night')
  pack(m, ['shade'], 60, 28, 3, 16, 'night')
  // Gathering: oaks, moonpetal by the river, iron in the north-east.
  for (const [n, x0, y0, x1, y1, k] of [
    ['oak_tree', 22, 36, 34, 50, 4],
    ['moonpetal', 34, 4, 46, 52, 4],
    ['sunroot', 60, 34, 74, 46, 3],
    ['iron_vein', 58, 8, 72, 20, 3],
  ] as const)
    for (let i = 0; i < k; i++) {
      const s = m.spot(x0, y0, x1, y1)
      if (s) m.obj('node', n, s[0], s[1])
    }
  // World events
  for (const [n, x, y] of [
    ['rift', 30, 12],
    ['rift', 68, 40],
    ['thief', 26, 44],
    ['thief', 48, 31],
  ] as const)
    m.obj('event', n, x, y)
  m.obj('event', 'caravan_start', 6, 28)
  m.obj('event', 'caravan_end', 56, 50)
  return m
}

// --- Saltglass Coast ---------------------------------------------------------------------------
function saltglass() {
  const W = 80
  const H = 56
  const rng = createRng('saltglass')
  const m = new MapBuilder(W, H, rng, () => G.sand)
  // Dunes with grass up north, then beach, then the sea along a wavy shoreline.
  const shore = (x: number) => 30 + Math.round(Math.sin(x / 9) * 3 + Math.sin(x / 4) * 1)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (y < 12 - Math.round(Math.sin(x / 6) * 2)) m.g(x, y, rng.chance(0.7) ? G.grass : G.grass2)
      if (y >= shore(x)) m.g(x, y, G.water)
    }
  // Road from the north exit down to Brinewick.
  const nx = 56
  for (let y = 0; y < 22; y++)
    for (let d = 0; d < 2; d++) m.g(nx + d + Math.round(Math.sin(y / 4)), y, G.dirt)
  // Brinewick: a plank plaza on the beach with two docks out over the water.
  const [bx, by] = [52, 22]
  for (let y = by; y < by + 7; y++) for (let x = bx - 6; x < bx + 8; x++) m.g(x, y, G.plank)
  for (const dx of [-3, 5])
    for (let y = by + 7; y < shore(bx + dx) + 7; y++) {
      m.g(bx + dx, y, G.plank)
      m.g(bx + dx + 1, y, G.plank)
    }
  // The wreck: a hull outline of walls on the west beach with a plank deck.
  const [wx, wy] = [16, 21]
  for (let y = wy; y < wy + 6; y++)
    for (let x = wx; x < wx + 14; x++) {
      const edge = y === wy || y === wy + 5 || x === wx || x === wx + 13
      m.g(x, y, G.plank)
      if (edge && !(y === wy + 5 && (x === wx + 6 || x === wx + 7))) m.wl(x, y, G.wall)
    }
  // Tidal pools and rocks along the beach; a few palms (trees) in the dunes.
  for (const [cx, cy, rx, ry] of [
    [34, 24, 2.5, 1.6],
    [8, 26, 2, 1.4],
    [70, 25, 2.6, 1.5],
    [44, 18, 1.8, 1.2],
  ] as const)
    m.disc(cx, cy, rx, ry, (x, y) => m.g(x, y, G.water))
  for (let i = 0; i < 26; i++) {
    const s = m.spot(2, 13, W - 3, 28)
    const inWreck = s && s[0] >= wx - 1 && s[0] <= wx + 14 && s[1] >= wy - 1 && s[1] <= wy + 6
    if (s && Math.abs(s[0] - bx) > 9 && !inWreck) m.wl(s[0], s[1], G.rock)
  }
  for (let i = 0; i < 30; i++) {
    const s = m.spot(2, 2, W - 3, 13)
    if (s && Math.abs(s[0] - nx) > 3) m.wl(s[0], s[1], G.tree)
  }
  // The Sunken Temple: reached along a sand spit into the bay, at its tip.
  const [tx, ty] = [26, 44]
  for (let t = 0; t <= 1; t += 0.02) {
    const x = Math.round(30 + (tx - 30) * t)
    const y = Math.round(shore(30) - 1 + (ty - shore(30) + 1) * t)
    for (let d = -1; d <= 1; d++) m.g(x + d, y, G.sand)
  }
  m.disc(tx, ty, 3, 2, (x, y) => m.g(x, y, G.sand))
  m.obj('dungeon', 'temple', tx, ty)
  // Border: rocks along the land edges (the sea is its own wall).
  for (let x = 0; x < W; x++) if (m.groundAt(x, 0) !== G.dirt) m.wl(x, 0, G.rock)
  for (let y = 0; y < H; y++)
    for (const x of [0, W - 1]) if (m.groundAt(x, y) !== G.water) m.wl(x, y, G.rock)
  m.obj('spawn', 'player', nx, 3)
  m.obj('spawn', 'from_whisperwood', nx, 3)
  m.obj('travel', 'whisperwood', nx, 0)
  // Harbor folk
  m.obj('npc', 'harbormaster', bx - 1, by + 2)
  m.obj('npc', 'kett', bx + 5, by + 4)
  m.obj('board', 'bounty_board', bx + 2, by + 1)
  m.obj('stash', 'stash', bx - 5, by + 1)
  m.obj('station', 'cooking', bx + 6, by + 1)
  for (const [x, y] of [
    [bx - 6, by],
    [bx + 7, by],
    [bx - 6, by + 6],
    [bx + 7, by + 6],
  ])
    m.wl(x!, y!, G.torch)
  // Monsters: crabs on the beach, drowned by the wreck, sirens at the water's edge.
  pack(m, ['crab'], 34, 22, 4, 21)
  pack(m, ['crab', 'crab', 'siren'], 70, 22, 4, 23)
  pack(m, ['drowned'], 22, 19, 4, 24)
  pack(m, ['drowned', 'siren'], 10, 24, 4, 26)
  pack(m, ['siren', 'crab'], 30, 38, 3, 27)
  pack(m, ['drowned'], 40, 14, 3, 25, 'night')
  pack(m, ['drowned'], 66, 15, 3, 27, 'night')
  for (const [n, x0, y0, x1, y1, k] of [
    ['copper_vein', 4, 14, 30, 27, 3],
    ['iron_vein', 60, 14, 76, 27, 3],
    ['sunroot', 4, 3, 40, 11, 3],
  ] as const)
    for (let i = 0; i < k; i++) {
      const s = m.spot(x0, y0, x1, y1)
      if (s) m.obj('node', n, s[0], s[1])
    }
  for (const [n, x, y] of [
    ['rift', 34, 16],
    ['rift', 70, 17],
    ['thief', 20, 15],
    ['thief', 64, 20],
  ] as const)
    m.obj('event', n, x, y)
  m.obj('event', 'caravan_start', nx, 4)
  m.obj('event', 'caravan_end', bx, by + 3)
  return m
}

writeFileSync(`${OUT}/whisperwood.tmj`, whisperwood().toJson())
writeFileSync(`${OUT}/saltglass.tmj`, saltglass().toJson())

// Mossvale: open the east wall where the road ends and add the exit + arrival point.
const mossPath = `${OUT}/test-field.tmj`
const moss = JSON.parse(readFileSync(mossPath, 'utf8'))
const mw = moss.width as number
const walls = moss.layers.find((l: { name: string }) => l.name === 'walls')
for (const y of [20, 21]) walls.data[y * mw + (mw - 1)] = 0
const objs = moss.layers.find((l: { type: string }) => l.type === 'objectgroup').objects as {
  name: string
  type: string
}[]
if (!objs.some((o) => o.type === 'travel')) {
  let id = moss.nextobjectid as number
  const point = (type: string, name: string, tx: number, ty: number) => ({
    id: id++,
    name,
    type,
    x: tx * T + T / 2,
    y: ty * T + T,
    width: 0,
    height: 0,
    rotation: 0,
    visible: true,
    point: true,
  })
  objs.push(
    point('travel', 'whisperwood', mw - 1, 20),
    point('spawn', 'from_whisperwood', mw - 3, 20),
  )
  moss.nextobjectid = id
}
writeFileSync(mossPath, JSON.stringify(moss, null, 1))
console.log('wrote whisperwood.tmj, saltglass.tmj; opened Mossvale east road')
