import { defineStore } from 'pinia'
import type { Character, CombatStats, Station } from '@ithyra/shared'
import type { Game, Gate, Interactable } from '../game/Game'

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
    /** Open conversation (NPC or bounty board). */
    talk: null as Interactable | null,
    /** Open town screen. */
    screen: null as null | 'shop' | 'smith' | 'stash' | 'companions' | 'craft',
    /** Open crafting station. */
    station: 'alchemy' as Station,
    /** NPC whose companion shop is open. */
    vendor: null as string | null,
    journal: false,
    party: false,
    codex: false,
    talents: false,
    /** Dungeon entrance panel (difficulty, sigil, rift leaderboard). */
    gate: null as Gate | null,
    /** Character creation (class picker). */
    classSelect: false as boolean | 'first',
    toastKind: 'info' as 'info' | 'reward',
  }),
  actions: {
    showToast(text: string, kind: 'info' | 'reward' = 'info') {
      this.toast = text
      this.toastKind = kind
      setTimeout(() => this.toast === text && (this.toast = ''), 2200)
    },
  },
})
