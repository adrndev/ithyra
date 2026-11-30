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

export interface GameMap {
  width: number
  height: number
  tileSize: number
  tilesets: Tileset[]
  /** Render order; `above` layers draw over entities. gid 0 = empty. */
  tileLayers: { name: string; gids: number[]; above: boolean }[]
  objects: MapObject[]
  /** 1 = blocks movement, indexed y * width + x. */
  solid: Uint8Array
}

// shortcut: flip/rotate flags are stripped, so flipped tiles render unflipped; honor them when the art needs it.
const GID_MASK = 0x1fffffff

const props = (list?: TiledProperty[]) =>
  Object.fromEntries((list ?? []).map((p) => [p.name, p.value]))

function flatten(layers: TiledLayer[]): TiledLayer[] {
  return layers.flatMap((l) => (l.type === 'group' ? flatten(l.layers ?? []) : [l]))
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
      gids.forEach((gid, i) => {
        if (gid && (lp.collision === true || tileProps.get(gid)?.collides === true)) solid[i] = 1
      })
      // Collision-only layers are never drawn; hidden layers are skipped too.
      if (lp.collision !== true && layer.visible !== false)
        tileLayers.push({ name: layer.name, gids, above: lp.above === true })
    } else if (layer.type === 'objectgroup') {
      for (const o of layer.objects ?? [])
        objects.push({
          name: o.name,
          type: o.type || o.class || '',
          x: o.x,
          y: o.y,
          width: o.width,
          height: o.height,
          props: props(o.properties),
        })
    }
  }

  return {
    width: map.width,
    height: map.height,
    tileSize: map.tilewidth,
    tilesets,
    tileLayers,
    objects,
    solid,
  }
}
