import type { RaceId, VisibleSlot } from '@ithyra/shared'
import { FRAME, type Dir } from './manifest'

/**
 * Races drawn from real sprite sheets (PixelLab) instead of the procedural placeholder body.
 * Files live in `races/<race>/`: `<south|east|north|west>.png` (32×32 rotation) and
 * `attack_<dir>.png` (a strip of 40×40 frames). Directions without an attack strip fall back to
 * the mirrored opposite side, then to the rotation.
 *
 * Each frame gets a slot mask: which pixels a worn chest / legs / boots / helmet / gloves recolor.
 * shortcut: the mask is guessed from the pixels (bands around the loincloth line, a width limit that
 * leaves the tail out); swap in hand-painted mask sheets (same layout) when the masks need to be exact.
 */

const FILES = import.meta.glob<string>('./races/*/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
})
const SRC_DIR: Record<Dir, string> = { down: 'south', right: 'east', up: 'north', left: 'west' }
const MIRROR: Record<Dir, Dir> = { left: 'right', right: 'left', up: 'up', down: 'down' }

export type MaskSlot = Exclude<VisibleSlot, 'mainHand' | 'offHand'>
export interface SpriteFrame {
  img: HTMLCanvasElement
  /** Per pixel: index into MASK_SLOTS + 1, 0 = not covered by any armor (tail, horns-free air…). */
  mask: Uint8Array
  /** Weapon hand, off hand and torso top, for the procedural weapon / shield layers. */
  main: [number, number]
  off: [number, number]
  cx: number
  chestY: number
  /** Last row of each band (trim lines). */
  bands: Record<MaskSlot, [number, number]>
}
export const MASK_SLOTS: MaskSlot[] = ['head', 'chest', 'gloves', 'legs', 'boots']

interface RaceFrames {
  idle: Record<Dir, SpriteFrame>
  attack: Record<Dir, SpriteFrame[]>
}
const loaded = new Map<RaceId, RaceFrames>()
export const spriteFrames = (race: RaceId) => loaded.get(race)

const loadImg = (url: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = fail
    i.src = url
  })

/** Copies `w×h` at (sx, sy) of an image into a FRAME×FRAME canvas at (dx, dy), optionally mirrored. */
function cut(
  img: CanvasImageSource,
  sx: number,
  sy: number,
  w: number,
  h: number,
  dx: number,
  dy: number,
  flip = false,
) {
  const c = document.createElement('canvas')
  c.width = c.height = FRAME
  const g = c.getContext('2d')!
  if (flip) {
    g.translate(FRAME, 0)
    g.scale(-1, 1)
  }
  g.drawImage(img, sx, sy, w, h, flip ? FRAME - dx - w : dx, dy, w, h)
  return c
}

const bottomRow = (d: Uint8ClampedArray, w: number, h: number) => {
  for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3]) return y
  return h - 1
}

/** Guesses the armor mask and hand points of one frame (see the file comment). */
function analyze(img: HTMLCanvasElement, dir: Dir): SpriteFrame {
  const N = FRAME
  const d = img.getContext('2d')!.getImageData(0, 0, N, N).data
  const at = (x: number, y: number) => (y * N + x) * 4
  const solid = (x: number, y: number) => d[at(x, y) + 3]! > 0
  let top = N
  let bot = 0
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) if (solid(x, y)) [top, bot] = [Math.min(top, y), Math.max(bot, y)]
  let clothX = 0
  let clothN = 0
  let hip = N
  // only the lower body: the face has a few pixels of the same muted color
  for (let y = top + Math.round((bot - top) * 0.45); y <= bot; y++)
    for (let x = 0; x < N; x++) {
      if (!solid(x, y)) continue
      const [r, g, b] = [d[at(x, y)]!, d[at(x, y) + 1]!, d[at(x, y) + 2]!]
      // the loincloth: muted grey-violet, the one non-red, non-skin color on the body
      if (r + g + b > 60 && r < 130 && Math.abs(r - b) < 40 && g > 30 && r - g < 40) {
        clothX += x
        clothN++
        hip = Math.min(hip, y)
      }
    }
  const cx = clothN ? Math.round(clothX / clothN) : 16
  const h = bot - top + 1
  if (hip === N) hip = top + Math.round(h * 0.55)
  const headEnd = top + Math.round(h * 0.3)
  const bootTop = bot - 2
  const bands: Record<MaskSlot, [number, number]> = {
    head: [top, headEnd],
    chest: [headEnd + 1, hip - 1],
    gloves: [hip - 3, hip + 1],
    legs: [hip, bootTop - 1],
    boots: [bootTop, bot],
  }
  const side = dir === 'left' || dir === 'right'
  // half-widths around cx: wide enough for arms on the chest, narrow below so the tail stays bare
  const width: Record<MaskSlot, number> = {
    head: 5,
    chest: side ? 6 : 10,
    gloves: 10,
    legs: 5,
    boots: 5,
  }
  const mask = new Uint8Array(N * N)
  for (const s of ['head', 'chest', 'legs', 'boots'] as const) {
    const [y0, y1] = bands[s]
    for (let y = Math.max(0, y0); y <= Math.min(N - 1, y1); y++)
      for (let x = cx - width[s]; x <= cx + width[s]; x++)
        if (x >= 0 && x < N && solid(x, y)) mask[y * N + x] = MASK_SLOTS.indexOf(s) + 1
  }
  // Hands: the solid pixel farthest from the body on each side, between the horns and the hips.
  const far = (sgn: number) => {
    let best: [number, number] = [cx + sgn * 4, hip - 1]
    let bd = -1
    for (let y = headEnd + 1; y <= hip + 1; y++)
      for (let x = 0; x < N; x++) {
        const dist = (x - cx) * sgn
        if (dist > bd && dist <= 12 && solid(x, y)) [bd, best] = [dist, [x, y]]
      }
    return best
  }
  // PixelLab swings the character's right arm: screen-left facing us, screen-right from behind.
  const mainSgn = dir === 'down' ? -1 : dir === 'up' ? 1 : dir === 'right' ? 1 : -1
  const main = far(mainSgn)
  const off = side ? ([cx, hip - 2] as [number, number]) : far(-mainSgn)
  const glove = MASK_SLOTS.indexOf('gloves') + 1
  // front / back: the forearms hang beside the legs, past the leg width
  if (!side)
    for (let y = hip; y <= hip + 3; y++)
      for (let x = 0; x < N; x++)
        if (solid(x, y) && Math.abs(x - cx) > width.legs && Math.abs(x - cx) <= width.gloves)
          mask[y * N + x] = glove
  for (const [hx, hy] of side ? [main] : [main, off])
    for (let y = hy - 1; y <= hy + 1; y++)
      for (let x = hx - 1; x <= hx + 1; x++)
        if (x >= 0 && y >= 0 && x < N && y < N && solid(x, y)) mask[y * N + x] = glove
  return { img, mask, main, off, cx, chestY: bands.chest[0], bands }
}

let loading: Promise<void> | null = null
/** Loads every race that has sprite files (once; later calls share the promise). Await before drawing players. */
export const loadRaceSprites = () => (loading ??= load())
async function load() {
  const byRace = new Map<string, Record<string, string>>()
  for (const [path, url] of Object.entries(FILES)) {
    const [, race, file] = path.match(/races\/([^/]+)\/([^/]+)\.png$/)!
    if (!byRace.has(race!)) byRace.set(race!, {})
    byRace.get(race!)![file!] = url
  }
  await Promise.all(
    [...byRace].map(async ([race, files]) => {
      const img: Record<string, HTMLImageElement> = {}
      await Promise.all(Object.entries(files).map(async ([k, u]) => (img[k] = await loadImg(u))))
      const idle = {} as RaceFrames['idle']
      const attack = {} as RaceFrames['attack']
      const dirs: Dir[] = ['down', 'left', 'right', 'up']
      for (const dir of dirs) {
        const rot = img[SRC_DIR[dir]]!
        idle[dir] = analyze(cut(rot, 0, 0, rot.width, rot.height, 0, 0), dir)
      }
      for (const dir of dirs) {
        const own = img[`attack_${SRC_DIR[dir]}`]
        const strip = own ?? img[`attack_${SRC_DIR[MIRROR[dir]]}`]
        if (!strip) {
          attack[dir] = [idle[dir]]
          continue
        }
        const cell = strip.height
        const n = Math.round(strip.width / cell)
        // align the strip's feet with the rotation's feet, centered
        const probe = document.createElement('canvas')
        probe.width = probe.height = cell
        probe.getContext('2d')!.drawImage(strip, 0, 0)
        const feet = bottomRow(
          probe.getContext('2d')!.getImageData(0, 0, cell, cell).data,
          cell,
          cell,
        )
        const rotC = idle[dir].img
        const rotFeet = bottomRow(
          rotC.getContext('2d')!.getImageData(0, 0, FRAME, FRAME).data,
          FRAME,
          FRAME,
        )
        const pad = (cell - FRAME) / 2
        attack[dir] = Array.from({ length: n }, (_, i) =>
          analyze(cut(strip, i * cell, 0, cell, cell, -pad, rotFeet - feet, !own), dir),
        )
      }
      loaded.set(race as RaceId, { idle, attack })
    }),
  )
}
