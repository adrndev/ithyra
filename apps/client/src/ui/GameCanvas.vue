<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { Game } from '../game/Game'
import { useHudStore } from '../stores/hud'
import { setGame, useGameStore } from '../stores/game'
import { loadIcons } from './icons'

const host = useTemplateRef<HTMLDivElement>('host')
const hud = useHudStore()
const store = useGameStore()
const game = new Game()
setGame(game)
game.onCharacter = (c, s) => {
  store.char = structuredClone(c)
  store.stats = structuredClone(s)
}
game.onToast = (text) => store.showToast(text)
game.onLevelUp = (level) =>
  store.showToast(
    level > 0 ? `Level ${level}!  New attribute & skill points (C)` : 'Your bag is full',
  )
// Dev-only handle for automated visual tests (teleport, set time, trigger fx).
if (import.meta.env.DEV)
  void import('@ithyra/shared').then((shared) =>
    Object.assign(window, { __game: game, __shared: shared }),
  )
let ready: Promise<void> | undefined
const fit = () => game.fit(window.innerWidth, window.innerHeight)

onMounted(() => {
  ready = loadIcons()
    .then(() => game.init(host.value!, '/maps/test-field.tmj', (s) => (hud.snap = s)))
    .then(fit)
    .catch((err: Error) => console.error('[game] failed to start:', err))
  window.addEventListener('resize', fit)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', fit)
  // Pixi init is async; destroying mid-init throws, so wait for it.
  void ready?.then(() => game.destroy())
})
</script>

<template>
  <div ref="host" class="game-host" />
</template>

<style scoped>
.game-host {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
}
</style>
