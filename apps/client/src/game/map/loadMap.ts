import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import { parseTiledMap, type GameMap, type TiledMap, type TiledTilesetData } from '@ithyra/shared'

const CHUNK = 16 // tiles per chunk side

export interface Chunk {
  container: Container
  x: number
  y: number
  size: number
}

export interface LoadedMap {
  map: GameMap
  below: Container
  above: Container
  chunks: Chunk[]
}

const fetchJson = async <T>(url: string): Promise<T> => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`)
  return res.json() as Promise<T>
}

/** Loads a Tiled .tmj (plus external .tsj tilesets and images) and builds cached tile chunks. */
/** `raw` = an in-memory map (generated dungeon); `url` then only anchors relative tileset paths. */
export async function loadMap(url: string, raw?: TiledMap): Promise<LoadedMap> {
  const mapUrl = new URL(url, location.href)
  raw ??= await fetchJson<TiledMap>(mapUrl.href)

  // Image paths in Tiled are relative to the file that declares them; make them absolute.
  const external: Record<string, TiledTilesetData> = {}
  for (const ref of raw.tilesets) {
    if ('source' in ref) {
      const tsUrl = new URL(ref.source, mapUrl)
      const ts = await fetchJson<TiledTilesetData>(tsUrl.href)
      external[ref.source] = { ...ts, image: new URL(ts.image, tsUrl).href }
    } else ref.image = new URL(ref.image, mapUrl).href
  }
  const map = parseTiledMap(raw, external)

  const tileTex = new Map<number, Texture>()
  for (const ts of map.tilesets) {
    const img = await Assets.load<Texture>(ts.image)
    const m = ts.margin ?? 0
    const s = ts.spacing ?? 0
    for (let id = 0; id < ts.tilecount; id++) {
      const frame = new Rectangle(
        m + (id % ts.columns) * (ts.tilewidth + s),
        m + Math.floor(id / ts.columns) * (ts.tileheight + s),
        ts.tilewidth,
        ts.tileheight,
      )
      tileTex.set(ts.firstgid + id, new Texture({ source: img.source, frame }))
    }
  }

  const below = new Container()
  const above = new Container()
  const chunks: Chunk[] = []
  const T = map.tileSize
  for (const layer of map.tileLayers) {
    for (let cy = 0; cy < map.height; cy += CHUNK)
      for (let cx = 0; cx < map.width; cx += CHUNK) {
        const container = new Container()
        for (let y = cy; y < Math.min(cy + CHUNK, map.height); y++)
          for (let x = cx; x < Math.min(cx + CHUNK, map.width); x++) {
            const tex = tileTex.get(layer.gids[y * map.width + x]!)
            if (tex) container.addChild(Object.assign(new Sprite(tex), { x: x * T, y: y * T }))
          }
        if (!container.children.length) continue
        container.cacheAsTexture(true) // one texture per chunk instead of 256 sprites
        ;(layer.above ? above : below).addChild(container)
        chunks.push({ container, x: cx * T, y: cy * T, size: CHUNK * T })
      }
  }
  return { map, below, above, chunks }
}
