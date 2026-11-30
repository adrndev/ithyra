import { defineStore } from 'pinia'
import type { Character, CombatStats } from '@ithyra/shared'
import type { Game } from '../game/Game'

let game: Game | null = null
/** The running game, for UI actions. Kept outside Pinia so it is never made reactive. */
export const gameApi = () => game!
export const setGame = (g: Game) => (game = g)

export const useGameStore = defineStore('game', {
  state: () => ({
    /** Snapshot of the character sheet (cloned on every change). */
    char: null as Character | null,
    stats: null as CombatStats | null,
    inventory: false,
    character: false,
    toast: '',
  }),
  actions: {
    showToast(text: string) {
      this.toast = text
      setTimeout(() => this.toast === text && (this.toast = ''), 2200)
    },
  },
})
