// Tiled JSON (.tmj/.tsj) → game map. Map authoring conventions: docs/MAPS.md.

export interface TiledProperty {
  name: string
  type: string
  value: unknown
}

export interface TiledTilesetData {
  name: string
  image: string
  imagewidth: number
  imageheight: number
  tilewidth: number
  tileheight: number
  columns: number
  tilecount: number
  margin?: number
  spacing?: number
  tiles?: { id: number; properties?: TiledProperty[] }[]
}

export type TiledTilesetRef =
  { firstgid: number; source: string } | ({ firstgid: number } & TiledTilesetData)

export interface TiledObject {
  id: number
  name: string
  type?: string
  class?: string
  x: number
  y: number
  width: number
  height: number
  properties?: TiledProperty[]
}

export interface TiledLayer {
  type: 'tilelayer' | 'objectgroup' | 'group' | 'imagelayer'
  name: string
  visible?: boolean
  data?: number[] | string
  encoding?: string
  objects?: TiledObject[]
  layers?: TiledLayer[]
  properties?: TiledProperty[]
}

export interface TiledMap {
  orientation: string
  infinite: boolean
  width: number
  height: number
  tilewidth: number
  tileheight: number
  layers: TiledLayer[]
  tilesets: TiledTilesetRef[]
}

export interface Tileset extends TiledTilesetData {
  firstgid: number
}

export interface MapObject {
  name: string
  type: string
  x: number
  y: number
  width: number
  height: number
  props: Record<string, unknown>
}

export interface MapLight {
  x: number
  y: number
  radius: number
  /** Linear RGB, 0..1. */
  color: [number, number, number]
  intensity: number
  flicker: boolean
}

export interface GameMap {
  width: number
  height: number
  tileSize: number
  tilesets: Tileset[]
  /** Render order; `above` layers draw over entities. gid 0 = empty. */
  tileLayers: { name: string; gids: number[]; above: boolean }[]
  objects: MapObject[]
  /** Per-tile flags, indexed y * width + x. */
  solid: Uint8Array
  water: Uint8Array
  /** Blocks light: solid and not water. */
  occluder: Uint8Array
  /** Occluders with tile property `shape: round` (rocks, stumps): round sun shadows. */
  round: Uint8Array
  lights: MapLight[]
}

// shortcut: flip/rotate flags are stripped, so flipped tiles render unflipped; honor them when the art needs it.
const GID_MASK = 0x1fffffff

const props = (list?: TiledProperty[]) =>
  Object.fromEntries((list ?? []).map((p) => [p.name, p.value]))

function flatten(layers: TiledLayer[]): TiledLayer[] {
  return layers.flatMap((l) => (l.type === 'group' ? flatten(l.layers ?? []) : [l]))
}

/** Tiled colors are "#rrggbb" or "#aarrggbb" (alpha ignored). */
export function parseColor(hex: string): [number, number, number] {
  const m = /^#(?:[0-9a-f]{2})?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!m) throw new Error(`Bad color "${hex}", expected #rrggbb`)
  return [m[1], m[2], m[3]].map((h) => parseInt(h!, 16) / 255) as [number, number, number]
}

/** Light from `light*` properties (tiles: light, light_radius, ...; objects: color, radius, ...). */
function readLight(
  x: number,
  y: number,
  color: unknown,
  radius: unknown,
  intensity: unknown,
  flicker: unknown,
): MapLight {
  return {
    x,
    y,
    color: parseColor(String(color ?? '#ffffff')),
    radius: Number(radius ?? 96),
    intensity: Number(intensity ?? 1),
    flicker: flicker !== false,
  }
}

/** `external` maps each tileset `source` path (as written in the map) to its loaded .tsj JSON. */
export function parseTiledMap(
  map: TiledMap,
  external: Record<string, TiledTilesetData> = {},
): GameMap {
  if (map.orientation !== 'orthogonal')
    throw new Error(`Map orientation must be orthogonal, got ${map.orientation}`)
  if (map.infinite)
    throw new Error('Infinite maps are not supported: uncheck Map > Map Properties > Infinite')
  if (map.tilewidth !== map.tileheight) throw new Error('Tiles must be square')

  const tilesets: Tileset[] = map.tilesets.map((ref) => {
    if (!('source' in ref)) return ref
    const data = external[ref.source]
    if (!data) throw new Error(`External tileset not loaded: ${ref.source}`)
    return { ...data, firstgid: ref.firstgid }
  })

  // gid → tile properties, only for tiles that have any.
  const tileProps = new Map<number, Record<string, unknown>>()
  for (const ts of tilesets)
    for (const t of ts.tiles ?? []) tileProps.set(ts.firstgid + t.id, props(t.properties))

  const size = map.width * map.height
  const solid = new Uint8Array(size)
  const water = new Uint8Array(size)
  const round = new Uint8Array(size)
  const lights: MapLight[] = []
  const T = map.tilewidth
  const tileLayers: GameMap['tileLayers'] = []
  const objects: MapObject[] = []

  for (const layer of flatten(map.layers)) {
    const lp = props(layer.properties)
    if (layer.type === 'tilelayer') {
      if (!Array.isArray(layer.data) || layer.data.length !== size)
        throw new Error(
          `Layer "${layer.name}": set Tile Layer Format to CSV (compressed data is not supported)`,
        )
      const gids = layer.data.map((g) => g & GID_MASK)
      // Collision-only layers are never drawn; hidden layers are skipped too. Neither emits light.
      const drawn = lp.collision !== true && layer.visible !== false
      gids.forEach((gid, i) => {
        if (!gid) return
        const tp = tileProps.get(gid)
        if (lp.collision === true || tp?.collides === true) solid[i] = 1
        if (tp?.water === true) water[i] = 1
        if (tp?.shape === 'round') round[i] = 1
        if (drawn && tp?.light !== undefined) {
          const cx = ((i % map.width) + 0.5) * T
          const cy = (Math.floor(i / map.width) + 0.5) * T
          lights.push(
            readLight(cx, cy, tp.light, tp.light_radius, tp.light_intensity, tp.light_flicker),
          )
        }
      })
      if (drawn) tileLayers.push({ name: layer.name, gids, above: lp.above === true })
    } else if (layer.type === 'objectgroup') {
      for (const o of layer.objects ?? []) {
        const p = props(o.properties)
        const type = o.type || o.class || ''
        if (type === 'light')
          lights.push(readLight(o.x, o.y, p.color, p.radius, p.intensity, p.flicker))
        else
          objects.push({
            name: o.name,
            type,
            x: o.x,
            y: o.y,
            width: o.width,
            height: o.height,
            props: p,
          })
      }
    }
  }

  const occluder = solid.map((v, i) => (v && !water[i] ? 1 : 0))
  // A light on a wall tile with open floor below (wall torch) shines from just in front of the wall.
  for (const l of lights) {
    const tx = Math.floor(l.x / T)
    const ty = Math.floor(l.y / T)
    if (
      ty + 1 < map.height &&
      occluder[ty * map.width + tx] &&
      !occluder[(ty + 1) * map.width + tx]
    )
      l.y += T * 0.7
  }
  return {
    width: map.width,
    height: map.height,
    tileSize: T,
    tilesets,
    tileLayers,
    objects,
    solid,
    water,
    occluder,
    round,
    lights,
  }
}
