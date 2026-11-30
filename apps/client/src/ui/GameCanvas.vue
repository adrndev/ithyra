<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { Game } from '../game/Game'
import { useHudStore } from '../stores/hud'

const host = useTemplateRef<HTMLDivElement>('host')
const hud = useHudStore()
const game = new Game()
// Dev-only handle for automated visual tests (teleport, set time, trigger fx).
if (import.meta.env.DEV) Object.assign(window, { __game: game })
let ready: Promise<void> | undefined
const fit = () => game.fit(window.innerWidth, window.innerHeight)

onMounted(() => {
  ready = game
    .init(host.value!, '/maps/test-field.tmj', (s) => (hud.snap = s))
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
