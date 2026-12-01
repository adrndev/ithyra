// One-off generator for the placeholder tileset + test map. Re-running overwrites test-field.tmj,
// so once maps are edited in Tiled, only regenerate the tileset (pass --tileset-only).
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { createRng } from '../packages/shared/src/rng/rng'

const OUT = 'apps/client/public/maps'
const T = 16
const COLS = 8
const tiles = [
  'grass',
  'grass2',
  'dirt',
  'stone',
  'wall',
  'water',
  'rock',
  'flowers',
  'torch',
  'cfloor',
  'cfloor2',
  'cwall',
  'ctop',
  'stairs',
  // Phase 10: Whisperwood, Saltglass Coast, cave + sunken temple biomes (appended: gids stay stable)
  'sand',
  'moss',
  'tree',
  'mushroom',
  'plank',
  'vfloor',
  'vfloor2',
  'vwall',
  'vtop',
  'tfloor',
  'tfloor2',
  'twall',
  'ttop',
  'brazier',
  // Dripstone Grotto (cavern biome)
  'gfloor',
  'gfloor2',
  'gwall',
  'gtop',
  'crystal',
  'stalagmite',
  'stalactite',
  'stalactite2',
] as const
const collides = new Set(['wall', 'water', 'rock', 'cwall', 'ctop', 'tree', 'vwall', 'vtop', 'twall', 'ttop', 'gwall', 'gtop', 'stalagmite'])
const rng = createRng('placeholder')
// Blended terrains (docs/MAPS.md): group, edge roughness, rim shade where it meets another terrain.
const terrain: Partial<Record<(typeof tiles)[number], [string, number, number?]>> = {
  grass: ['grass', 0.18],
  grass2: ['grass', 0.18],
  flowers: ['grass', 0.18],
  dirt: ['dirt', 0.22, 0.78],
  stone: ['stone', 0.1, 0.8],
  water: ['water', 0.05],
  cfloor: ['crypt', 0.1],
  cfloor2: ['crypt', 0.1],
  sand: ['sand', 0.25, 0.85],
  moss: ['grass', 0.2],
  plank: ['plank', 0.02, 0.7],
  vfloor: ['cave', 0.3],
  vfloor2: ['cave', 0.3],
  tfloor: ['temple', 0.08],
  tfloor2: ['temple', 0.08],
  gfloor: ['grotto', 0.3],
  gfloor2: ['grotto', 0.3],
  gtop: ['rock', 0.4], // cavern rock sits in the ground layer, so cave edges come out rounded
}

// --- tileset image ---
const W = COLS * T
const H = Math.ceil(tiles.length / COLS) * T
const px = new Uint8Array(W * H * 4)
const set = (x: number, y: number, [r, g, b]: number[], a = 255) =>
  px.set([r!, g!, b!, a], (y * W + x) * 4)
const shade = (c: number[], f: number) =>
  c.map((v) => Math.max(0, Math.min(255, Math.round(v * f))))
const base: Record<(typeof tiles)[number], number[]> = {
  grass: [63, 122, 58],
  grass2: [58, 114, 54],
  dirt: [128, 96, 60],
  stone: [110, 110, 120],
  wall: [78, 72, 88],
  water: [40, 90, 150],
  rock: [63, 122, 58],
  flowers: [63, 122, 58],
  torch: [0, 0, 0],
  cfloor: [104, 96, 106],
  cfloor2: [96, 88, 98],
  cwall: [124, 108, 128],
  ctop: [30, 24, 34],
  stairs: [104, 96, 106],
  sand: [196, 176, 124],
  moss: [44, 96, 52],
  tree: [44, 96, 52],
  mushroom: [0, 0, 0],
  plank: [120, 84, 52],
  vfloor: [84, 74, 66],
  vfloor2: [76, 68, 62],
  vwall: [106, 90, 76],
  vtop: [32, 26, 24],
  tfloor: [74, 110, 112],
  tfloor2: [68, 102, 106],
  twall: [92, 132, 128],
  ttop: [20, 34, 38],
  brazier: [0, 0, 0],
  gfloor: [86, 94, 104],
  gfloor2: [80, 88, 98],
  gwall: [142, 138, 128],
  gtop: [20, 22, 28],
  crystal: [0, 0, 0],
  stalagmite: [0, 0, 0],
  stalactite: [0, 0, 0],
  stalactite2: [0, 0, 0],
}
/** Limestone cone (stalactite: hanging from y0 down to the tip; stalagmite: tip up). */
const LIME = [196, 190, 174]
function cone(ox: number, oy: number, cx: number, y0: number, tip: number, hw: number) {
  const up = tip < y0
  for (let y = Math.min(y0, tip); y <= Math.max(y0, tip); y++) {
    const t = Math.abs(y - y0) / (Math.abs(tip - y0) + 1) // 0 at the base, →1 at the tip
    const half = hw * (1 - t)
    for (let x = 0; x < T; x++) {
      const d = x + 0.5 - cx
      if (Math.abs(d) > half + 0.3) continue
      const edge = Math.abs(d) > half - 0.9
      let c = shade(LIME, d < -half * 0.3 ? 1.12 : d > half * 0.35 ? 0.62 : 0.86)
      if (edge) c = shade(LIME, 0.5)
      if ((Math.abs(y - y0) % 4 === 2) && !edge) c = shade(c, 0.9) // growth rings
      if (y === tip) c = up ? shade(LIME, 1.15) : [200, 228, 250] // wet tip catches the light
      set(ox + x, oy + y, c)
    }
  }
}
tiles.forEach((name, i) => {
  const ox = (i % COLS) * T
  const oy = Math.floor(i / COLS) * T
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      let c = shade(base[name], 0.92 + rng.next() * 0.16)
      if (name === 'wall')
        c =
          y < 4
            ? shade(base.wall, 1.35)
            : y % 6 === 5 || (x + (y > 9 ? 4 : 0)) % 8 === 0
              ? shade(base.wall, 0.7)
              : c
      if (name === 'stone' && (x === 0 || y === 0)) c = shade(base.stone, 0.75)
      if (name === 'water' && (y + x) % 7 === 0) c = shade(base.water, 1.25)
      if (name === 'rock' && Math.hypot(x - 7.5, y - 9) < 6)
        c = shade([120, 116, 110], y < 7 ? 1.2 : 0.95)
      if (name === 'flowers' && rng.chance(0.06))
        c = rng.pick([
          [230, 220, 90],
          [220, 110, 150],
          [240, 240, 240],
        ])
      // Phase 10 tiles
      if (name === 'tree') {
        // round canopy over a trunk, on forest moss
        const d = Math.hypot(x - 7.5, y - 7)
        if (d < 7) c = shade([40, 110, 50], y < 6 ? 1.25 : d > 5 ? 0.75 : 0.95)
        else if (x >= 6 && x <= 9 && y >= 12) c = [86, 60, 38]
      }
      if (name === 'sand' && rng.chance(0.05)) c = shade(base.sand, 1.15)
      if (name === 'plank') c = y % 4 === 3 || (x + (Math.floor(y / 4) % 2) * 8) % 16 === 0 ? shade(base.plank, 0.65) : c
      if (name === 'vfloor' || name === 'vfloor2') c = rng.chance(0.08) ? shade(base.vfloor, 0.8) : c
      if (name === 'vwall') c = y < 3 ? shade(base.vwall, 1.3) : (x * 3 + y * 5) % 11 === 0 ? shade(base.vwall, 0.7) : c
      if (name === 'vtop') c = x === 0 || y === 0 ? shade(base.vtop, 1.5) : base.vtop
      if (name === 'tfloor' || name === 'tfloor2')
        c = x % 8 === 0 || y % 8 === (name === 'tfloor' ? 0 : 4) ? shade(base.tfloor, 0.7) : (x + y) % 9 === 0 ? shade(base.tfloor, 1.15) : c
      if (name === 'twall') c = y < 3 ? shade(base.twall, 1.3) : y % 5 === 4 || x % 8 === 0 ? shade(base.twall, 0.65) : y === 8 ? shade([200, 170, 90], 1) : c
      if (name === 'ttop') c = x === 0 || y === 0 ? shade(base.ttop, 1.6) : base.ttop
      // Dripstone Grotto: wet limestone floor, flowstone wall face, crystals and dripstones
      if (name === 'gfloor' || name === 'gfloor2') {
        c = rng.chance(0.06) ? shade(base[name], 1.25) : rng.chance(0.05) ? shade(base[name], 0.75) : c
        if (name === 'gfloor2' && (x === y + 3 || x === 15 - y) && y > 4 && y < 12) c = shade(base[name], 0.7)
      }
      if (name === 'gwall') {
        // Flowstone: soft vertical runnels of varying length, darker and wetter toward the foot.
        const tone = [1.1, 1, 0.84, 0.95, 1.14, 0.9, 0.8, 1.04, 1, 0.86, 1.12, 0.94, 0.82, 1.06, 0.98, 0.9][x]!
        const runEnd = [9, 13, 6, 11, 14, 8, 12, 10, 7, 13, 9, 12, 6, 14, 10, 8][x]!
        c = shade(c, y < runEnd ? tone : 0.92 - (y - runEnd) * 0.03)
        if (y < 3) c = shade(base.gwall, 1.15)
        else if (y > 13) c = shade(base.gwall, 0.5)
        else if (y === runEnd) c = shade(base.gwall, 0.72)
        // Ragged top: the rock above shows through, so a run of faces doesn't read as a box.
        const lip = [1, 1, 0, 0, 0, 0, 1, 1, 2, 2, 2, 2, 1, 1, 1, 1][x]!
        if (y < lip) continue
        if (y === lip) c = shade(base.gwall, 1.25)
      }
      if (name === 'gtop') c = shade(base.gtop, 0.95 + (((x * 5 + y * 3) % 7) / 7) * 0.12) // no seams: it's blended
      if (['crystal', 'stalagmite', 'stalactite', 'stalactite2'].includes(name)) {
        if (x !== 0 || y !== 0) continue // transparent tiles: drawn once per tile below
        if (name === 'crystal') {
          // three cyan crystal prisms growing out of the wall's foot
          const prism = (cx: number, top: number, w: number) => {
            for (let yy = top; yy <= 14; yy++)
              for (let xx = cx - w; xx <= cx + w; xx++) {
                if (yy - top < Math.abs(xx - cx)) continue // pointed top
                set(ox + xx, oy + yy, xx < cx ? [150, 240, 255] : xx === cx ? [90, 200, 240] : [40, 120, 180])
              }
          }
          prism(5, 7, 1)
          prism(9, 4, 2)
          prism(12, 9, 1)
        } else if (name === 'stalagmite') {
          for (let xx = 3; xx <= 12; xx++) set(ox + xx, oy + 15, [20, 22, 28], 110) // contact shadow
          cone(ox, oy, 7.5, 14, 2, 5)
        } else if (name === 'stalactite') {
          cone(ox, oy, 3.5, 0, 6, 2.2)
          cone(ox, oy, 8.5, 0, 14, 3.6)
          cone(ox, oy, 13.5, 0, 8, 2.4)
        } else {
          cone(ox, oy, 4.5, 0, 11, 3.2)
          cone(ox, oy, 10.5, 0, 7, 2.4)
          cone(ox, oy, 14.5, 0, 4, 1.6)
        }
        continue
      }
      if (name === 'mushroom' || name === 'brazier') {
        // transparent tiles: glowing mushroom cluster / a blue-flame brazier
        if (name === 'mushroom') {
          if ((x === 6 || x === 10) && y >= 10 && y <= 14) set(ox + x, oy + y, [220, 210, 200])
          else if (Math.hypot(x - 6, y - 9) < 2.6 || Math.hypot(x - 10, y - 10) < 2) set(ox + x, oy + y, [150, 110, 255])
        } else {
          if (x >= 5 && x <= 10 && y >= 10 && y <= 14) set(ox + x, oy + y, x === 5 || x === 10 ? [70, 70, 84] : [110, 110, 126])
          else if (Math.hypot(x - 7.5, y - 7) < 2.8) set(ox + x, oy + y, y < 6 ? [200, 240, 255] : [80, 160, 255])
        }
        continue
      }
      if (name === 'torch') {
        // transparent tile: wooden post with a flame on top
        if (x >= 7 && x <= 8 && y >= 7 && y <= 14) set(ox + x, oy + y, [90, 60, 35])
        else if (Math.hypot(x - 7.5, y - 5) < 2.6)
          set(ox + x, oy + y, y < 4 ? [255, 240, 160] : [255, 150, 50])
        continue
      }
      // crypt: flagstones with mortar seams, brick-coursed wall face, dark wall tops, stairs going down
      if (name === 'cfloor' || name === 'cfloor2')
        c = x % 8 === 0 || y % 8 === (name === 'cfloor' ? 0 : 4) ? shade(base.cfloor, 0.72) : c
      if (name === 'cwall')
        c =
          y < 3
            ? shade(base.cwall, 1.3)
            : y % 5 === 4 || (x + (Math.floor(y / 5) % 2) * 4) % 8 === 0
              ? shade(base.cwall, 0.65)
              : c
      if (name === 'ctop') c = x === 0 || y === 0 ? shade(base.ctop, 1.4) : base.ctop
      if (name === 'stairs')
        c =
          y < 2
            ? shade(base.stairs, 0.7)
            : shade([30, 26, 34], 1 + (Math.floor(y / 3) % 2) * 0.6 - y * 0.03)
      set(ox + x, oy + y, c)
    }
})

function png(width: number, height: number, rgba: Uint8Array): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr.set([8, 6, 0, 0, 0], 8) // 8-bit RGBA
  const raw = Buffer.alloc(height * (width * 4 + 1))
  for (let y = 0; y < height; y++)
    raw.set(rgba.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

writeFileSync(`${OUT}/tilesets/placeholder.png`, png(W, H, px))
const json = (v: unknown) => JSON.stringify(v, null, 1)
writeFileSync(
  `${OUT}/tilesets/placeholder.tsj`,
  json({
    type: 'tileset',
    version: '1.10',
    tiledversion: '1.11.0',
    name: 'placeholder',
    image: 'placeholder.png',
    imagewidth: W,
    imageheight: H,
    tilewidth: T,
    tileheight: T,
    columns: COLS,
    tilecount: tiles.length,
    margin: 0,
    spacing: 0,
    tiles: tiles.map((n, id) => ({
      id,
      type: n,
      properties: [
        ...(collides.has(n) ? [{ name: 'collides', type: 'bool', value: true }] : []),
        ...(n === 'water' ? [{ name: 'water', type: 'bool', value: true }] : []),
        ...(n === 'rock' ? [{ name: 'shape', type: 'string', value: 'round' }] : []),
        ...(terrain[n]
          ? [
              { name: 'terrain', type: 'string', value: terrain[n][0] },
              { name: 'terrain_rough', type: 'float', value: terrain[n][1] },
              ...(terrain[n][2]
                ? [{ name: 'terrain_edge', type: 'float', value: terrain[n][2] }]
                : []),
            ]
          : []),
        ...(n === 'tree' ? [{ name: 'shape', type: 'string', value: 'round' }] : []),
        ...(n === 'mushroom'
          ? [
              { name: 'light', type: 'color', value: '#ff9a70ff' },
              { name: 'light_radius', type: 'int', value: 60 },
              { name: 'light_intensity', type: 'float', value: 0.6 },
            ]
          : []),
        ...(n === 'stalagmite' ? [{ name: 'shape', type: 'string', value: 'round' }] : []),
        ...(n === 'crystal'
          ? [
              { name: 'light', type: 'color', value: '#ff60d0ff' },
              { name: 'light_radius', type: 'int', value: 80 },
              { name: 'light_intensity', type: 'float', value: 0.7 },
            ]
          : []),
        ...(n === 'brazier'
          ? [
              { name: 'light', type: 'color', value: '#ff50a0ff' },
              { name: 'light_radius', type: 'int', value: 100 },
              { name: 'light_intensity', type: 'float', value: 0.8 },
            ]
          : []),
        ...(n === 'torch'
          ? [
              { name: 'light', type: 'color', value: '#ffffa050' },
              { name: 'light_radius', type: 'int', value: 110 },
              { name: 'light_intensity', type: 'float', value: 0.8 },
            ]
          : []),
      ],
    })),
  }),
)
if (process.argv.includes('--tileset-only')) process.exit(0)

// --- test map ---
const MW = 64
const MH = 40
const gid = (n: (typeof tiles)[number]) => tiles.indexOf(n) + 1
const ground = Array.from({ length: MW * MH }, () =>
  gid(rng.chance(0.25) ? 'grass2' : rng.chance(0.04) ? 'flowers' : 'grass'),
)
const walls = new Array<number>(MW * MH).fill(0)
const put = (layer: number[], x: number, y: number, g: number) => (layer[y * MW + x] = g)
for (let x = 0; x < MW; x++)
  for (let y = 0; y < MH; y++) {
    if (x === 0 || y === 0 || x === MW - 1 || y === MH - 1) put(walls, x, y, gid('wall'))
    if (y === 20 || y === 21 || x === 32) put(ground, x, y, gid('dirt'))
    if (((x - 46) / 9) ** 2 + ((y - 10) / 5) ** 2 < 1) put(ground, x, y, gid('water'))
  }
const [rx, ry, rw, rh] = [10, 26, 12, 9] // ruin with a door at the top
for (let x = rx; x < rx + rw; x++)
  for (let y = ry; y < ry + rh; y++) {
    const edge = x === rx || y === ry || x === rx + rw - 1 || y === ry + rh - 1
    put(ground, x, y, gid('stone'))
    if (edge && !(y === ry && (x === rx + 5 || x === rx + 6))) put(walls, x, y, gid('wall'))
  }
for (let i = 0; i < 40; i++) {
  const x = rng.int(2, MW - 3)
  const y = rng.int(2, MH - 3)
  if (ground[y * MW + x] === gid('grass') && Math.abs(x - 32) > 3 && !walls[y * MW + x])
    put(walls, x, y, gid('rock'))
}
const torches = [
  [11, 27],
  [20, 27],
  [11, 33],
  [20, 33],
  [28, 19],
  [36, 22],
  [20, 19],
  [44, 22],
  [42, 4],
  [50, 16],
  [38, 14],
]
for (const [x, y] of torches) put(walls, x!, y!, gid('torch'))

const layer = (id: number, name: string, data: number[]) => ({
  id,
  name,
  type: 'tilelayer',
  x: 0,
  y: 0,
  width: MW,
  height: MH,
  opacity: 1,
  visible: true,
  data,
})
const obj = (
  id: number,
  name: string,
  type: string,
  tx: number,
  ty: number,
  properties: unknown[] = [],
) => ({
  id,
  name,
  type,
  properties,
  x: tx * T + T / 2,
  y: ty * T + T,
  width: 0,
  height: 0,
  rotation: 0,
  visible: true,
  point: true,
})
writeFileSync(
  `${OUT}/test-field.tmj`,
  json({
    type: 'map',
    version: '1.10',
    tiledversion: '1.11.0',
    orientation: 'orthogonal',
    renderorder: 'right-down',
    infinite: false,
    width: MW,
    height: MH,
    tilewidth: T,
    tileheight: T,
    compressionlevel: -1,
    nextlayerid: 4,
    nextobjectid: 77,
    tilesets: [{ firstgid: 1, source: 'tilesets/placeholder.tsj' }],
    layers: [
      layer(1, 'ground', ground),
      layer(2, 'walls', walls),
      {
        id: 3,
        name: 'objects',
        type: 'objectgroup',
        x: 0,
        y: 0,
        opacity: 1,
        visible: true,
        draworder: 'topdown',
        objects: [
          obj(1, 'player', 'spawn', 32, 22),
          obj(2, 'elder', 'npc', 15, 30),
          obj(3, 'guard', 'npc', 16, 25),
          obj(4, 'trader', 'npc', 36, 18),
          obj(5, 'fisher', 'npc', 46, 4),
          obj(40, 'crypt', 'dungeon', 24, 30),
          obj(41, 'smith', 'npc', 27, 18),
          obj(42, 'anvil', 'prop', 29, 18),
          obj(43, 'bounty_board', 'board', 30, 17),
          obj(44, 'stash', 'stash', 35, 23),
          obj(45, 'innkeeper', 'npc', 39, 25),
          obj(46, 'brann', 'npc', 27, 23),
          obj(47, 'lys', 'npc', 42, 7),
          // Phase 9: night-only shades and world event spots
          obj(48, 'shade', 'enemy', 8, 36, [{ name: 'when', type: 'string', value: 'night' }]),
          obj(49, 'shade', 'enemy', 36, 12, [{ name: 'when', type: 'string', value: 'night' }]),
          obj(50, 'shade', 'enemy', 58, 26, [{ name: 'when', type: 'string', value: 'night' }]),
          obj(51, 'shade', 'enemy', 20, 4, [{ name: 'when', type: 'string', value: 'night' }]),
          obj(52, 'rift', 'event', 11, 16),
          obj(53, 'rift', 'event', 50, 34),
          obj(54, 'rift', 'event', 58, 8),
          obj(55, 'thief', 'event', 40, 30),
          obj(56, 'thief', 'event', 22, 8),
          obj(57, 'thief', 'event', 6, 24),
          obj(58, 'caravan_start', 'event', 1, 20),
          obj(59, 'caravan_end', 'event', 62, 20),
          // Phase 11: gathering nodes and crafting stations
          obj(60, 'copper_vein', 'node', 6, 5),
          obj(61, 'copper_vein', 'node', 57, 13),
          obj(62, 'copper_vein', 'node', 35, 33),
          obj(63, 'iron_vein', 'node', 60, 36),
          obj(64, 'iron_vein', 'node', 4, 38),
          obj(65, 'sunroot', 'node', 24, 13),
          obj(66, 'sunroot', 'node', 42, 35),
          obj(67, 'sunroot', 'node', 13, 22),
          obj(68, 'moonpetal', 'node', 9, 18),
          obj(69, 'moonpetal', 'node', 52, 22),
          obj(70, 'moonpetal', 'node', 54, 6),
          obj(71, 'oak_tree', 'node', 3, 30),
          obj(72, 'oak_tree', 'node', 61, 4),
          obj(73, 'oak_tree', 'node', 27, 37),
          obj(74, 'oak_tree', 'node', 47, 26),
          obj(75, 'alchemy', 'station', 18, 28),
          obj(76, 'cooking', 'station', 41, 17),
          obj(6, 'crystal', 'light', 54, 17, [
            { name: 'color', type: 'color', value: '#ff70b0ff' },
            { name: 'radius', type: 'int', value: 90 },
            { name: 'flicker', type: 'bool', value: false },
          ]),
          obj(7, 'slime', 'enemy', 50, 28),
          obj(8, 'slime', 'enemy', 52, 29),
          obj(9, 'slime', 'enemy', 51, 31),
          obj(10, 'boar', 'enemy', 54, 30),
          obj(11, 'pyromancer', 'enemy', 12, 8),
          obj(12, 'pyromancer', 'enemy', 16, 7),
          obj(13, 'slime', 'enemy', 14, 10),
          obj(14, 'slime', 'enemy', 11, 11),
          obj(15, 'boar', 'enemy', 52, 35),
          obj(16, 'pyromancer', 'enemy', 56, 36),
        ],
      },
    ],
  }),
)
console.log('wrote', OUT)
