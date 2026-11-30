import type { Dir, MoveState } from '@ithyra/shared'

// Game code references characters only by these keys. When the real spritesheets arrive,
// entries gain a sheet + row/frame layout; until then frames are drawn as placeholders.
// Frames are 32×32 with the feet at bottom-center.
export const characters = {
  player: { color: '#4fa3ff' },
  npc: { color: '#d9a441' },
} as const

export type CharKey = keyof typeof characters

export const anims: Record<MoveState, { frames: number; fps: number }> = {
  idle: { frames: 2, fps: 2 },
  walk: { frames: 4, fps: 8 },
  roll: { frames: 4, fps: 16 },
}

export const FRAME = 32
export type { Dir, MoveState }
