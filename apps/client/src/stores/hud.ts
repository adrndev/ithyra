import { defineStore } from 'pinia'
import type { HudSnapshot } from '../game/Game'

// UI reads small snapshots pushed from the game (4×/s); never put live game objects in here.
export const useHudStore = defineStore('hud', {
  state: () => ({ snap: null as HudSnapshot | null }),
})
