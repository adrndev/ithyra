// Terrain blending: bakes a tile layer per pixel so edges between terrains (grass, dirt, water, ...)
// become rounded, organic shapes instead of tile squares. Tiles opt in with a `terrain` property;
// tiles sharing a terrain name are one group (variants keep their own art). Others stay hard-edged.
// Also builds the per-pixel water field the lighting shader uses for depth, foam and reflections.

export interface TerrainInfo {
  /** Group index; tiles without a `terrain` property are absent. */
  group: number
  /** Edge noise amplitude (field units, ~0.15 organic, ~0.04 smooth shores). */
  rough: number
  /** Brightness multiplier on this terrain's 1px rim where it meets another terrain (1 = none). */
  edge: number
}

export interface BakeInput {
  width: number
  height: number
  tileSize: number
  gids: ArrayLike<number>
  terrain: (gid: number) => TerrainInfo | undefined
  /** Where a tile's art is: RGBA `data` of an image `w` px wide, tile at (x, y). Undefined = empty. */
  tile: (gid: number) => { data: ArrayLike<number>; w: number; x: number; y: number } | undefined
}

// Cubic B-spline over a 5×5 tile neighborhood: a smooth kernel that keeps straight edges on the
// tile seam (where collision is) but rounds corners over ~1.5 tiles.
const bspline = (d: number) => {
  const a = Math.abs(d)
  return a < 1 ? 2 / 3 - a * a + (a * a * a) / 2 : a < 2 ? (2 - a) ** 3 / 6 : 0
}
const R = 2 // neighborhood radius in tiles
const N = 2 * R + 1
const VARIANT = 0.25 // noise amplitude between variants of one terrain
const OWN = 0.14 // a tile's own variant bonus, so lone variants (flower patches) survive as blobs

const hash = (x: number, y: number, s: number) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Value noise in [0, 1), lattice every `cell` px. */
function noise(x: number, y: number, s: number, cell: number) {
  const fx = x / cell
  const fy = y / cell
  const ix = Math.floor(fx)
  const iy = Math.floor(fy)
  const u = (fx - ix) ** 2 * (3 - 2 * (fx - ix))
  const v = (fy - iy) ** 2 * (3 - 2 * (fy - iy))
  const a = hash(ix, iy, s) + (hash(ix + 1, iy, s) - hash(ix, iy, s)) * u
  const b = hash(ix, iy + 1, s) + (hash(ix + 1, iy + 1, s) - hash(ix, iy + 1, s)) * u
  return a + (b - a) * v
}

/** Returns the layer's pixels plus which gid each pixel ended up showing. */
export function bakeTerrain({ width, height, tileSize: T, gids, terrain, tile }: BakeInput) {
  const W = width * T
  const H = height * T
  const rgba = new Uint8ClampedArray(W * H * 4)
  const shown = new Uint32Array(W * H)
  const groupAt = new Int16Array(W * H).fill(-1)
  const edgeOf: number[] = [] // rim shade per terrain group
  const gidAt = (x: number, y: number) =>
    gids[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))]!
  // Kernel weight of neighbor offset d (−R..R) for pixel l within the tile.
  const wTab = new Float64Array(T * N)
  for (let l = 0; l < T; l++)
    for (let d = 0; d < N; d++) wTab[l * N + d] = bspline((l + 0.5) / T - 0.5 - (d - R))

  // Distinct terrain gids around a tile; per gid the kernel is separable:
  // rows[c][dy * T + lx] = Σ_dx [gid(dx, dy) = c] · wx(lx, dx), weight = Σ_dy rows · wy(ly, dy).
  type Cand = { gid: number; t: TerrainInfo; rows: Float64Array; w: number; gw: number; head: Cand }
  const cand: Cand[] = []
  const pool: Float64Array[] = []
  for (let ty = 0; ty < height; ty++)
    for (let tx = 0; tx < width; tx++) {
      const own = gids[ty * width + tx]!
      const ownT = terrain(own)
      for (const c of cand) pool.push(c.rows)
      cand.length = 0
      if (ownT)
        for (let dy = 0; dy < N; dy++)
          for (let dx = 0; dx < N; dx++) {
            const g = gidAt(tx + dx - R, ty + dy - R)
            const t = terrain(g)
            if (!t) continue
            let c = cand.find((c) => c.gid === g)
            if (!c) {
              const rows = pool.pop()?.fill(0) ?? new Float64Array(N * T)
              c = { gid: g, t, rows, w: 0, gw: 0 } as Cand
              c.head = cand.find((o) => o.t.group === t.group) ?? c // first gid of its terrain
              cand.push(c)
            }
            for (let lx = 0; lx < T; lx++) c.rows[dy * T + lx]! += wTab[lx * N + dx]!
          }
      const mixed = cand.length > 1
      for (let ly = 0; ly < T; ly++)
        for (let lx = 0; lx < T; lx++) {
          const px = tx * T + lx
          const py = ty * T + ly
          let src = own
          if (mixed) {
            for (const c of cand) {
              c.w = 0
              for (let dy = 0; dy < N; dy++) c.w += c.rows[dy * T + lx]! * wTab[ly * N + dy]!
            }
            // Pick the terrain (organic wobble from low-frequency noise), then the variant
            // within it (variants blend as soft blobs instead of a tile checkerboard).
            // Noise only matters near a boundary, so it is skipped when one side clearly wins.
            for (const c of cand) c.gw = 0
            for (const c of cand) c.head.gw += c.w
            let best: Cand | undefined
            let second: Cand | undefined
            for (const c of cand)
              if (c.head === c && c.gw > 0) {
                if (!best || c.gw > best.gw) {
                  second = best
                  best = c
                } else if (!second || c.gw > second.gw) second = c
              }
            if (second && best!.gw - second.gw < best!.t.rough + second.t.rough) {
              let bestW = -Infinity
              for (const c of cand) {
                if (c.head !== c || c.gw === 0) continue
                const w = c.gw + c.t.rough * (noise(px, py, c.t.group + 1, 7) - 0.5) * 2
                if (w > bestW) {
                  bestW = w
                  best = c
                }
              }
            }
            const group = best!.t.group
            let v1 = -Infinity
            let v2 = -Infinity
            for (const c of cand)
              if (c.t.group === group) {
                const w = c.w + (c.gid === own ? OWN : 0)
                if (w > v1) {
                  v2 = v1
                  v1 = w
                  src = c.gid
                } else if (w > v2) v2 = w
              }
            if (v1 - v2 < VARIANT) {
              let vw = -Infinity
              for (const c of cand) {
                if (c.t.group !== group) continue
                const w =
                  c.w + (c.gid === own ? OWN : 0) + VARIANT * (noise(px, py, c.gid + 101, 4) - 0.5)
                if (w > vw) {
                  vw = w
                  src = c.gid
                }
              }
            }
          }
          const i = py * W + px
          shown[i] = src
          const st = terrain(src)
          groupAt[i] = st?.group ?? -1
          if (st) edgeOf[st.group] = st.edge
          const t = tile(src)
          if (!t) continue
          const o = ((t.y + ly) * t.w + t.x + lx) * 4
          rgba[i * 4] = t.data[o]!
          rgba[i * 4 + 1] = t.data[o + 1]!
          rgba[i * 4 + 2] = t.data[o + 2]!
          rgba[i * 4 + 3] = t.data[o + 3]!
        }
    }

  // 1px rim where a terrain with an `edge` shade meets a different one.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      const g = groupAt[i]!
      if (g < 0 || edgeOf[g] === 1) continue
      // Neighbors outside the map or on non-terrain tiles (-1) don't count.
      const l = x > 0 ? groupAt[i - 1]! : g
      const r = x < W - 1 ? groupAt[i + 1]! : g
      const u = y > 0 ? groupAt[i - W]! : g
      const d = y < H - 1 ? groupAt[i + W]! : g
      if ((l >= 0 && l !== g) || (r >= 0 && r !== g) || (u >= 0 && u !== g) || (d >= 0 && d !== g))
        for (let c = 0; c < 3; c++) rgba[i * 4 + c] = rgba[i * 4 + c]! * edgeOf[g]!
    }
  return { rgba, shown, width: W, height: H }
}

/** 1D squared distance transform (Felzenszwalb & Huttenlocher), in place on `f` (length n). */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0
  v[0] = 0
  z[0] = -Infinity
  z[1] = Infinity
  for (let q = 1; q < n; q++) {
    let s = (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!)
    while (s <= z[k]!) {
      k--
      s = (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!)
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = Infinity
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1]! < q) k++
    d[q] = (q - v[k]!) ** 2 + f[v[k]!]!
  }
  f.set(d.subarray(0, n))
}

/**
 * Water field for the lighting shader, one texel per world pixel:
 * R = distance to the nearest shore pixel (0 = not water), G = water pixels straight up to the
 * north shore incl. this one (255 = none / too far). Outside the map counts as shore.
 */
export function waterField(mask: Uint8Array, W: number, H: number): Uint8Array {
  const INF = 1e12
  const n = Math.max(W, H) + 2
  const f = new Float64Array(n)
  const d = new Float64Array(n)
  const v = new Int32Array(n)
  const z = new Float64Array(n + 1)
  const dist = new Float64Array(W * H)
  // Columns with a land border row above and below, then rows with land border columns.
  for (let x = 0; x < W; x++) {
    f[0] = 0
    for (let y = 0; y < H; y++) f[y + 1] = mask[y * W + x] ? INF : 0
    f[H + 1] = 0
    edt1d(f, H + 2, d, v, z)
    for (let y = 0; y < H; y++) dist[y * W + x] = f[y + 1]!
  }
  for (let y = 0; y < H; y++) {
    f[0] = 0
    for (let x = 0; x < W; x++) f[x + 1] = dist[y * W + x]!
    f[W + 1] = 0
    edt1d(f, W + 2, d, v, z)
    for (let x = 0; x < W; x++) dist[y * W + x] = f[x + 1]!
  }
  const out = new Uint8Array(W * H * 4)
  for (let x = 0; x < W; x++) {
    let run = 0
    for (let y = 0; y < H; y++) {
      const i = y * W + x
      run = mask[i] ? run + 1 : 0
      out[i * 4] = mask[i] ? Math.min(254, Math.max(1, Math.round(Math.sqrt(dist[i]!)))) : 0
      out[i * 4 + 1] = mask[i] && run < 255 ? run : 255
      out[i * 4 + 3] = 255
    }
  }
  return out
}
