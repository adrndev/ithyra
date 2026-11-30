import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js'
import { bakeTerrain, waterField, type TerrainInfo } from './terrain'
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
  /** Per world pixel water field for the lighting shader (see terrain.ts `waterField`). */
  water: Uint8Array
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
  const tilePx = new Map<number, { data: Uint8ClampedArray; w: number; x: number; y: number }>()
  const terrainOf = new Map<number, TerrainInfo>()
  const isWater = new Set<number>()
  const groups: string[] = []
  for (const ts of map.tilesets) {
    const img = await Assets.load<Texture>(ts.image)
    const cv = document.createElement('canvas')
    cv.width = img.source.width
    cv.height = img.source.height
    const ctx = cv.getContext('2d')!
    ctx.drawImage(img.source.resource as CanvasImageSource, 0, 0)
    const data = ctx.getImageData(0, 0, cv.width, cv.height).data
    for (const t of ts.tiles ?? []) {
      const p = Object.fromEntries((t.properties ?? []).map((q) => [q.name, q.value]))
      const gid = ts.firstgid + t.id
      if (p.water === true) isWater.add(gid)
      if (typeof p.terrain !== 'string') continue
      if (!groups.includes(p.terrain)) groups.push(p.terrain)
      terrainOf.set(gid, {
        group: groups.indexOf(p.terrain),
        rough: typeof p.terrain_rough === 'number' ? p.terrain_rough : 0.15,
        edge: typeof p.terrain_edge === 'number' ? p.terrain_edge : 1,
      })
    }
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
      tilePx.set(ts.firstgid + id, { data, w: cv.width, x: frame.x, y: frame.y })
    }
  }

  const below = new Container()
  const above = new Container()
  const chunks: Chunk[] = []
  const T = map.tileSize
  const PW = map.width * T
  const PH = map.height * T
  // Water mask per pixel: whole water tiles, reshaped below where a blended layer rounds them.
  const mask = new Uint8Array(PW * PH)
  for (let i = 0; i < PW * PH; i++)
    mask[i] = map.water[Math.floor(i / PW / T) * map.width + Math.floor((i % PW) / T)]!
  for (const layer of map.tileLayers) {
    if (!layer.above && layer.gids.some((g) => terrainOf.has(g))) {
      const baked = bakeTerrain({
        width: map.width,
        height: map.height,
        tileSize: T,
        gids: layer.gids,
        terrain: (g) => terrainOf.get(g),
        tile: (g) => tilePx.get(g),
      })
      for (let i = 0; i < PW * PH; i++) {
        const own = layer.gids[Math.floor(i / PW / T) * map.width + Math.floor((i % PW) / T)]!
        if (isWater.has(own) || isWater.has(baked.shown[i]!))
          mask[i] = +isWater.has(baked.shown[i]!)
      }
      const cv = document.createElement('canvas')
      cv.width = PW
      cv.height = PH
      cv.getContext('2d')!.putImageData(new ImageData(baked.rgba, PW, PH), 0, 0)
      const source = Texture.from(cv).source
      source.scaleMode = 'nearest'
      for (let cy = 0; cy < map.height; cy += CHUNK)
        for (let cx = 0; cx < map.width; cx += CHUNK) {
          const frame = new Rectangle(
            cx * T,
            cy * T,
            Math.min(CHUNK, map.width - cx) * T,
            Math.min(CHUNK, map.height - cy) * T,
          )
          const container = new Container()
          container.addChild(
            Object.assign(new Sprite(new Texture({ source, frame })), { x: cx * T, y: cy * T }),
          )
          below.addChild(container)
          chunks.push({ container, x: cx * T, y: cy * T, size: CHUNK * T })
        }
      continue
    }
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
  return { map, below, above, chunks, water: waterField(mask, PW, PH) }
}
