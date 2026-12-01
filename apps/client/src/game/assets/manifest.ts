import type { Dir, MoveState } from '@ithyra/shared'

// Game code references characters only by these keys. When the real spritesheets arrive,
// entries gain a sheet + row/frame layout; until then frames are drawn as placeholders.
// Frames are 32×32 with the feet at bottom-center.
// body: placeholder silhouette size inside the frame.
export const characters = {
  warden: { color: '#4fa3ff', body: [12, 20] },
  ranger: { color: '#5fbf6a', body: [11, 20] },
  arcanist: { color: '#a070e8', body: [11, 21] },
  assassin: { color: '#4a4068', body: [10, 19] },
  npc: { color: '#d9a441', body: [12, 20] },
  // companions
  brann: { color: '#b06a3a', body: [14, 17] },
  lys: { color: '#62c08a', body: [10, 21] },
  fighter: { color: '#9aa4b8', body: [12, 20] },
  archer: { color: '#7fae5a', body: [11, 20] },
  cleric: { color: '#e8e0b8', body: [11, 20] },
  // flying / creature companions
  wisp: { color: '#bfe8ff', body: [10, 10] },
  owl: { color: '#d0a040', body: [11, 12] },
  bat: { color: '#8a5ad0', body: [12, 6] },
  boneling: { color: '#e6dcc4', body: [9, 13] },
  ember: { color: '#ff8a3a', body: [9, 11] },
  slime: { color: '#5fd35a', body: [14, 10] },
  pyromancer: { color: '#d8d0c0', body: [10, 20] },
  boar: { color: '#8a5a3c', body: [20, 12] },
  mimic: { color: '#b07a3a', body: [16, 12] },
  shade: { color: '#8a7ad8', body: [10, 18] },
  thief: { color: '#ffd34a', body: [10, 16] },
  cart: { color: '#8a6a3a', body: [20, 12] },
  boss: { color: '#e6dcc4', body: [24, 30] },
  // Phase 10
  mirelle: { color: '#f0d890', body: [10, 20] },
  kett: { color: '#3a7ab0', body: [12, 20] },
  wolf: { color: '#8a8a94', body: [16, 10] },
  pixie: { color: '#ffe080', body: [8, 9] },
  bramble: { color: '#5a7a3a', body: [18, 18] },
  crab: { color: '#d0603a', body: [16, 9] },
  drowned: { color: '#5a8a80', body: [11, 19] },
  siren: { color: '#7ab8e8', body: [10, 19] },
  spider: { color: '#4a3a4a', body: [16, 9] },
  spinner: { color: '#8a7a6a', body: [14, 10] },
  golem: { color: '#7a7470', body: [18, 20] },
  weaver: { color: '#6a5a7a', body: [30, 20] },
  tidecaller: { color: '#3a6a9a', body: [22, 30] },
  stalagmaw: { color: '#9aa8b4', body: [26, 26] },
} as const satisfies Record<string, { color: string; body: readonly [number, number] }>

export type CharKey = keyof typeof characters

export type AnimState = MoveState | 'attack'

export const anims: Record<AnimState, { frames: number; fps: number }> = {
  attack: { frames: 2, fps: 10 },
  idle: { frames: 2, fps: 2 },
  walk: { frames: 4, fps: 8 },
  roll: { frames: 4, fps: 16 },
}

export const FRAME = 32
export type { Dir }
