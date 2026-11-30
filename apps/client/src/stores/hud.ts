import { defineStore } from 'pinia'

// UI reads small snapshots pushed from the game; never put live game objects in here.
export const useHudStore = defineStore('hud', { state: () => ({ fps: 0 }) })
