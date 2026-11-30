// Game code references assets only by these logical keys. When the real spritesheets arrive,
// entries gain a sheet/frame source; until then each is drawn as a placeholder.
export const manifest = {
  'tile.grass': { w: 16, h: 16, color: '#3f7a3a' },
  'player.idle': { w: 32, h: 32, color: '#4fa3ff' },
} as const

export type AssetKey = keyof typeof manifest
