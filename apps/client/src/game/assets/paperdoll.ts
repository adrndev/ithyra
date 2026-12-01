import { Texture } from 'pixi.js'
import { BASES, type Appearance, type RaceId, type VisibleSlot } from '@ithyra/shared'
import { anims, FRAME, type AnimState, type Dir } from './manifest'
import { MASK_SLOTS, spriteFrames, type SpriteFrame } from './raceSprites'

/**
 * Player sprites as layers: race body, then each worn item, composited into one canvas per
 * (look, state, dir, frame). shortcut: the layers are drawn procedurally as placeholders; when the
 * real sheets arrive (`player.<race>.<anim>.<dir>` bodies + per-base gear overlays on the same
 * 32×32 frames), `drawBody` / `drawGear` become drawImage calls and nothing else changes.
 */

interface RaceLook {
  skin: string
  hair: string
  /** Body height in px (feet to crown), torso and head width. */
  h: number
  torsoW: number
  headW: number
  ears?: boolean
  beard?: boolean
  tusks?: boolean
}
const RACE_LOOK: Record<RaceId, RaceLook> = {
  // sprite race (raceSprites.ts); these numbers only shape its roll and its look until the sheet loads
  drakon: { skin: '#ad2341', hair: '#610f37', h: 24, torsoW: 10, headW: 8 },
  human: { skin: '#e0ac84', hair: '#5a3a22', h: 22, torsoW: 8, headW: 7 },
  elf: { skin: '#f0d2b4', hair: '#efe0a0', h: 24, torsoW: 7, headW: 6, ears: true },
  dwarf: { skin: '#d89a74', hair: '#a0522d', h: 18, torsoW: 10, headW: 8, beard: true },
  orc: { skin: '#7aa860', hair: '#2a2a2a', h: 23, torsoW: 10, headW: 8, tusks: true },
}
// Plain clothes under the armor, so an unarmored body still reads as dressed.
const SHIRT = '#6c6478'
const TROUSERS = '#4a4038'
const SHOES = '#33261c'

/** Armor colors by material, read from the base id (leather/chain/scale/plate…): [main, trim]. */
function material(base: string): [string, string] {
  if (/plate|tideborn|aegis/.test(base)) return ['#c4ccda', '#c89020']
  if (/scale|wildheart/.test(base)) return ['#9aa89a', '#3e6a46']
  if (/chain|iron/.test(base)) return ['#9aa4b8', '#5b6478']
  if (/tower/.test(base)) return ['#4f86d8', '#24427a']
  if (/wooden/.test(base)) return ['#a06a38', '#6e4426']
  return ['#8a5a34', '#5a3a20'] // leather and anything else
}
/** Blade / bow / wand colors by base. */
const WEAPON_COLOR: Record<string, string> = {
  rusty_sword: '#c07a48',
  rusty_dagger: '#c07a48',
  mithril_sword: '#8ab8ff',
  runeblade: '#c890ff',
  war_axe: '#e04858',
  short_bow: '#a06a38',
  hunting_bow: '#c08a50',
  longbow: '#6e4426',
  recurve_bow: '#4c8a44',
  warbow: '#2a2030',
  apprentice_wand: '#4f86d8',
  oak_wand: '#62b85a',
  crystal_wand: '#c890ff',
  runic_wand: '#e04858',
  starwand: '#fff2a8',
  kris: '#4f86d8',
  moon_dagger: '#c890ff',
  wolf_fang: '#ece2c8',
}

/** Where the body parts are this frame (all integers, frame coordinates). */
interface Geo {
  cx: number
  headX: number
  headY: number
  headW: number
  torsoX: number
  torsoY: number
  torsoW: number
  torsoH: number
  legY: number
  legH: number
  /** Hand positions (near side first for side views). */
  hands: [number, number][]
  side: boolean
  dir: Dir
  /** Walk phase: which leg is lifted (-1 none). */
  step: number
}

function geometry(r: RaceLook, state: AnimState, dir: Dir, i: number): Geo {
  const side = dir === 'left' || dir === 'right'
  const bob = state === 'walk' ? i % 2 : state === 'idle' ? i : 0
  const sx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0
  const sy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0
  const lunge = state === 'attack' ? (i === 0 ? -1 : 2) : 0
  const cx = 16 + sx * lunge
  const feet = 31 - bob + Math.min(0, sy * lunge)
  const legH = Math.round(r.h * 0.36)
  const torsoH = Math.round(r.h * 0.33)
  const headH = r.h - legH - torsoH
  const torsoW = side ? r.torsoW - 2 : r.torsoW
  const torsoX = cx - Math.floor(torsoW / 2)
  const legY = feet - legH + 1
  const torsoY = legY - torsoH
  const headW = side ? r.headW - 1 : r.headW
  const handY = torsoY + torsoH - 1
  const hands: [number, number][] = side
    ? [[cx + sx * 2, handY]]
    : [
        [torsoX + torsoW + 1, handY],
        [torsoX - 2, handY],
      ]
  return {
    cx,
    headX: cx - Math.floor(headW / 2),
    headY: torsoY - headH,
    headW,
    torsoX,
    torsoY,
    torsoW,
    torsoH,
    legY,
    legH,
    hands,
    side,
    dir,
    step: state === 'walk' ? i % 2 : -1,
  }
}

type Ctx = CanvasRenderingContext2D
/** Darker shade of a #rrggbb color (the side away from the light). */
const dark = (hex: string, k = 0.72) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(hex.slice(i, i + 2), 16) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
/** A filled block with its right column in shade: cheap volume for placeholder layers. */
const block = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => {
  rect(g, c, x, y, w, h)
  if (w > 2) rect(g, dark(c), x + w - 1, y, 1, h)
}
const rect = (g: Ctx, c: string, x: number, y: number, w: number, h: number) => {
  g.fillStyle = c
  g.fillRect(x, y, w, h)
}

function legsRects(G: Geo): [number, number, number, number][] {
  if (G.side) {
    // two legs one behind the other, striding while walking
    const s = G.step === 0 ? 1 : G.step === 1 ? -1 : 0
    return [
      [G.cx - 2 + s, G.legY, 3, G.legH],
      [G.cx - 1 - s, G.legY, 3, G.legH],
    ]
  }
  const w = Math.max(2, Math.floor(G.torsoW / 2) - 1)
  return [
    [G.torsoX + 1, G.legY, w, G.legH - (G.step === 0 ? 1 : 0)],
    [G.torsoX + G.torsoW - 1 - w, G.legY, w, G.legH - (G.step === 1 ? 1 : 0)],
  ]
}

function drawBody(g: Ctx, r: RaceLook, G: Geo) {
  for (const [x, y, w, h] of legsRects(G)) {
    block(g, TROUSERS, x, y, w, h)
    rect(g, SHOES, x, y + h - 2, w, 2)
  }
  block(g, SHIRT, G.torsoX, G.torsoY, G.torsoW, G.torsoH)
  // arms (sleeve + hand)
  for (const [hx, hy] of G.hands) {
    rect(g, SHIRT, hx, G.torsoY + 1, 2, hy - G.torsoY - 1)
    rect(g, r.skin, hx, hy, 2, 2)
  }
  // head
  const hh = G.torsoY - G.headY
  rect(g, r.skin, G.headX, G.headY, G.headW, hh)
  if (G.dir === 'up') rect(g, r.hair, G.headX, G.headY, G.headW, hh - 1)
  else {
    rect(g, r.hair, G.headX, G.headY, G.headW, 2)
    if (G.side) {
      const back = G.dir === 'left' ? G.headX + G.headW - 2 : G.headX
      rect(g, r.hair, back, G.headY, 2, hh - 2)
    } else {
      rect(g, r.hair, G.headX, G.headY, 1, 4)
      rect(g, r.hair, G.headX + G.headW - 1, G.headY, 1, 4)
    }
  }
  const eyeY = G.headY + 3
  if (G.dir === 'down') {
    rect(g, '#1b1420', G.headX + 1 + (G.headW > 6 ? 1 : 0), eyeY, 1, 1)
    rect(g, '#1b1420', G.headX + G.headW - 2 - (G.headW > 6 ? 1 : 0), eyeY, 1, 1)
  } else if (G.side) {
    rect(g, '#1b1420', G.dir === 'left' ? G.headX + 1 : G.headX + G.headW - 2, eyeY, 1, 1)
  }
  if (r.ears && G.dir !== 'up') {
    rect(g, r.skin, G.headX - 1, G.headY + 2, 1, 2)
    rect(g, r.skin, G.headX + G.headW, G.headY + 2, 1, 2)
  }
  if (r.beard && G.dir !== 'up') {
    const bx = G.side ? (G.dir === 'left' ? G.headX : G.headX + 2) : G.headX + 1
    rect(g, r.hair, bx, eyeY + 2, G.side ? G.headW - 2 : G.headW - 2, hh - 3)
  }
  if (r.tusks && G.dir === 'down') {
    rect(g, '#ece2c8', G.headX + 2, eyeY + 3, 1, 1)
    rect(g, '#ece2c8', G.headX + G.headW - 3, eyeY + 3, 1, 1)
  }
}

function drawGear(g: Ctx, slot: VisibleSlot, base: string, G: Geo, ang: number, r: RaceLook) {
  const [main, trim] = material(base)
  const hh = G.torsoY - G.headY
  switch (slot) {
    case 'legs':
      for (const [x, y, w, h] of legsRects(G)) block(g, main, x, y, w, h - 2)
      return
    case 'boots':
      for (const [x, y, w, h] of legsRects(G)) {
        rect(g, main, x, y + h - 3, w, 3)
        rect(g, trim, x, y + h - 3, w, 1)
      }
      return
    case 'chest':
      block(g, main, G.torsoX, G.torsoY, G.torsoW, G.torsoH)
      rect(g, trim, G.torsoX, G.torsoY + G.torsoH - 1, G.torsoW, 1) // belt line
      for (const [hx] of G.hands) rect(g, main, hx, G.torsoY + 1, 2, 3) // sleeves / pauldrons
      if (/plate|scale|tideborn|wildheart/.test(base) && !G.side) {
        rect(g, trim, G.torsoX - 1, G.torsoY, 2, 2)
        rect(g, trim, G.torsoX + G.torsoW - 1, G.torsoY, 2, 2)
      }
      return
    case 'gloves':
      for (const [hx, hy] of G.hands) rect(g, main, hx, hy, 2, 2)
      return
    case 'head': {
      if (/leather/.test(base)) {
        rect(g, main, G.headX, G.headY - 1, G.headW, 3) // cap
        rect(g, trim, G.headX, G.headY + 1, G.headW, 1)
        return
      }
      // coif / helm: covers the head; front views keep the face open (plate: a visor slit)
      rect(g, main, G.headX - 1, G.headY - 1, G.headW + 2, hh)
      if (G.dir === 'up') return
      const plate = /plate|tideborn/.test(base)
      const fx = G.side ? (G.dir === 'left' ? G.headX : G.headX + 2) : G.headX + 1
      const fw = G.side ? G.headW - 2 : G.headW - 2
      if (plate) rect(g, '#1b1420', fx, G.headY + 3, fw, 1)
      else rect(g, r.skin, fx, G.headY + 2, fw, Math.min(3, hh - 3)) // the eyes show through
      rect(g, '#1b1420', fx + (G.side ? (G.dir === 'left' ? 0 : fw - 1) : 1), G.headY + 3, 1, 1)
      if (!G.side) rect(g, '#1b1420', fx + fw - 2, G.headY + 3, 1, 1)
      rect(g, trim, G.headX - 1, G.headY - 1, G.headW + 2, 1)
      return
    }
    case 'offHand': {
      const [x, y] = G.side ? [G.cx - 1, G.torsoY + 1] : [G.hands[1]![0] - 2, G.torsoY + 1]
      rect(g, trim, x, y, 4, 7)
      rect(g, main, x + 1, y + 1, 2, 5)
      return
    }
    case 'mainHand': {
      const weapon = (BASES[base as keyof typeof BASES] as { weapon?: string }).weapon
      const col = WEAPON_COLOR[base] ?? '#d8dee8'
      const [hx, hy] = G.hands[0]!
      const [cos, sin] = [Math.cos(ang), Math.sin(ang)]
      const px = (k: number, side = 0) =>
        [hx + Math.round(cos * k - sin * side), hy + Math.round(sin * k + cos * side)] as const
      const line = (from: number, to: number, c: string) => {
        for (let k = from; k <= to; k++) rect(g, c, ...px(k), 1, 1)
      }
      if (weapon === 'bow') {
        // a D-shaped bow held upright in front of the hand
        rect(g, col, hx + 1, hy - 6, 1, 1)
        rect(g, col, hx + 2, hy - 5, 1, 9)
        rect(g, col, hx + 1, hy + 4, 1, 1)
        rect(g, '#ece2c8', hx + 1, hy - 5, 1, 9)
        return
      }
      if (weapon === 'wand') {
        line(0, 5, '#6e4426')
        rect(g, col, ...px(6), 1, 1)
        return
      }
      const len = weapon === 'dagger' ? 4 : 8
      rect(g, '#7a4e10', hx, hy, 1, 1) // grip
      line(1, len, col)
      if (weapon === 'axe') for (const k of [len - 1, len]) rect(g, col, ...px(k, 1), 1, 1)
      else for (const sd of [-1, 1]) rect(g, '#c89020', ...px(1, sd), 1, 1) // guard
      return
    }
  }
}

/** Facing as a screen angle (radians, y down). */
const FACE: Record<Dir, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }
/**
 * Where the blade points on attack frame i of n: raised back during the windup (first half), then
 * sweeping 120° across the facing during the strike (second half). One strike frame = straight ahead.
 */
function swingAngle(G: Geo, i: number, n: number) {
  const half = Math.ceil(n / 2)
  const deg = Math.PI / 180
  // swing from the weapon-hand side across the body: which way round depends on the hand's side
  const k = G.side
    ? G.dir === 'left'
      ? -1
      : 1
    : (G.dir === 'down' ? 1 : -1) * Math.sign(G.hands[0]![0] - G.cx || 1)
  if (i < half) return FACE[G.dir] - k * 110 * deg
  const m = n - half
  return FACE[G.dir] + k * (m > 1 ? -60 + (120 * (i - half)) / (m - 1) : 0) * deg
}

/** Back-to-front order of gear per facing (weapon behind the body when facing away, etc.). */
function order(G: Geo): ('body' | VisibleSlot)[] {
  const armor: VisibleSlot[] = ['legs', 'boots', 'chest', 'gloves', 'head']
  switch (G.dir) {
    case 'up':
      return ['offHand', 'mainHand', 'body', ...armor]
    case 'down':
      return ['body', ...armor, 'offHand', 'mainHand']
    case 'right': // weapon hand is the far side
      return ['mainHand', 'body', ...armor, 'offHand']
    case 'left':
      return ['offHand', 'body', ...armor, 'mainHand']
  }
}

function drawFrame(look: Appearance, state: AnimState, dir: Dir, i: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = FRAME
  const g = c.getContext('2d')!
  const r = RACE_LOOK[look.race]
  g.fillStyle = 'rgba(0,0,0,0.35)'
  g.fillRect(16 - Math.ceil(r.torsoW / 2) - 1, FRAME - 2, r.torsoW + 2, 2) // contact shadow
  if (state === 'roll') {
    // tucked into a ball: torso color with the head on top, rotating highlight
    const [main] = look.gear.chest ? material(look.gear.chest) : [SHIRT]
    const s = r.torsoW + 2
    g.fillStyle = main
    g.fillRect(16 - s / 2, FRAME - s - 1, s, s)
    g.fillStyle = r.hair
    g.fillRect(16 - s / 2 + (i % 2) * 3, FRAME - s - 1 + (i >> 1) * 3, 4, 3)
    return c
  }
  const sprite = spriteFrames(look.race)
  if (sprite) {
    drawSprite(g, look, state, dir, i, sprite)
    return c
  }
  const G = geometry(r, state, dir, i)
  for (const layer of order(G)) {
    if (layer === 'body') drawBody(g, r, G)
    // the weapon only comes out to swing; idle and walking it is stowed
    else if (look.gear[layer] && (layer !== 'mainHand' || state === 'attack'))
      drawGear(g, layer, look.gear[layer]!, G, swingAngle(G, i, anims.attack.frames), r)
  }
  addOutline(g)
  return c
}

/** 1px dark outline around everything drawn so far, so the figure reads on any ground. */
function addOutline(g: Ctx) {
  const img = g.getImageData(0, 0, FRAME, FRAME)
  const a = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < FRAME && y < FRAME - 2 ? img.data[(y * FRAME + x) * 4 + 3]! : 0
  const out = g.createImageData(FRAME, FRAME)
  for (let y = 0; y < FRAME - 2; y++)
    for (let x = 0; x < FRAME; x++)
      if (
        !a(x, y) &&
        (a(x - 1, y) > 200 || a(x + 1, y) > 200 || a(x, y - 1) > 200 || a(x, y + 1) > 200)
      )
        out.data.set([27, 20, 32, 255], (y * FRAME + x) * 4)
  const o = document.createElement('canvas')
  o.width = o.height = FRAME
  o.getContext('2d')!.putImageData(out, 0, 0)
  g.drawImage(o, 0, 0)
}

const lighten = (hex: string) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16)
      return Math.round(v + (255 - v) * 0.35)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** A sprite race: the sheet frame with worn armor painted over its masked pixels (shading kept). */
function drawSprite(
  g: Ctx,
  look: Appearance,
  state: AnimState,
  dir: Dir,
  i: number,
  sprite: NonNullable<ReturnType<typeof spriteFrames>>,
) {
  const attack = state === 'attack'
  const f: SpriteFrame = attack ? sprite.attack[dir][i]! : sprite.idle[dir]
  const bob = state === 'walk' ? i % 2 : state === 'idle' ? i : 0
  const body = document.createElement('canvas')
  body.width = body.height = FRAME
  const bg = body.getContext('2d')!
  bg.drawImage(f.img, 0, 0)
  const img = bg.getImageData(0, 0, FRAME, FRAME)
  const d = img.data
  const tones = MASK_SLOTS.map((s) => {
    const base = look.gear[s]
    if (!base) return null
    const [main, trim] = material(base)
    return { lo: rgb(dark(main, 0.6)), mid: rgb(main), hi: rgb(lighten(main)), trim: rgb(trim), s }
  })
  for (let p = 0; p < f.mask.length; p++) {
    const t = f.mask[p] && tones[f.mask[p]! - 1]
    if (!t) continue
    const [r, gg, b] = [d[p * 4]!, d[p * 4 + 1]!, d[p * 4 + 2]!]
    const lum = (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255
    if (lum < 0.06 || gg > r + 20) continue // outline and the green eyes show through
    const y = Math.floor(p / FRAME)
    const [y0, y1] = f.bands[t.s]
    const edge = t.s === 'boots' ? y === y0 : t.s === 'chest' || t.s === 'head' ? y === y1 : false
    d.set(edge ? t.trim : lum < 0.15 ? t.lo : lum < 0.45 ? t.mid : t.hi, p * 4)
  }
  bg.putImageData(img, 0, 0)

  const r = RACE_LOOK[look.race]
  const G: Geo = {
    cx: f.cx,
    headX: f.cx - 4,
    headY: f.bands.head[0],
    headW: 8,
    torsoX: f.cx - 4,
    torsoY: f.chestY,
    torsoW: 8,
    torsoH: f.bands.chest[1] - f.chestY + 1,
    legY: f.bands.legs[0],
    legH: f.bands.boots[1] - f.bands.legs[0] + 1,
    hands: [f.main, f.off],
    side: dir === 'left' || dir === 'right',
    dir,
    step: -1,
  }
  const ang = swingAngle(G, i, sprite.attack[dir].length)
  for (const layer of order(G)) {
    if (layer === 'body') g.drawImage(body, 0, -bob)
    else if (
      look.gear[layer] &&
      (layer === 'offHand' || (layer === 'mainHand' && attack)) // weapon only while swinging
    ) {
      const c = document.createElement('canvas')
      c.width = c.height = FRAME
      const lg = c.getContext('2d')!
      drawGear(lg, layer, look.gear[layer]!, G, ang, r)
      addOutline(lg)
      g.drawImage(c, 0, -bob)
    }
  }
}

const cache = new Map<string, Texture[]>()
export const lookKey = (l: Appearance) =>
  `${l.race}|${Object.entries(l.gear)
    .map(([k, v]) => `${k}:${v}`)
    .join(',')}`

export function getPlayerFrames(look: Appearance, state: AnimState, dir: Dir): Texture[] {
  const key = `${lookKey(look)}|${state}.${dir}`
  let frames = cache.get(key)
  if (!frames) {
    const sprite = state === 'attack' && spriteFrames(look.race)
    const n = sprite ? sprite.attack[dir].length : anims[state].frames
    frames = Array.from({ length: n }, (_, i) => Texture.from(drawFrame(look, state, dir, i)))
    cache.set(key, frames)
  }
  return frames
}

/** A still preview (character creation): idle, facing the viewer, as a data URL. */
export const previewUrl = (look: Appearance, dir: Dir = 'down') =>
  drawFrame(look, 'idle', dir, 0).toDataURL()
