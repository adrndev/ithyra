<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import GameCanvas from './ui/GameCanvas.vue'
import GameHud from './ui/GameHud.vue'
import InventoryPanel from './ui/InventoryPanel.vue'
import CharacterPanel from './ui/CharacterPanel.vue'
import { useGameStore } from './stores/game'

const store = useGameStore()
function onKey(e: KeyboardEvent) {
  if (e.code === 'KeyI' || e.code === 'KeyB') store.inventory = !store.inventory
  else if (e.code === 'KeyC') store.character = !store.character
  else if (e.code === 'Escape') store.inventory = store.character = false
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <GameCanvas />
  <GameHud />
  <InventoryPanel v-if="store.inventory && store.char" />
  <CharacterPanel v-if="store.character && store.char" />
</template>

<style>
html,
body,
#app {
  margin: 0;
  height: 100%;
  background: #0b0b12;
  overflow: hidden;
}
/* Ground loot labels are created by the game (DOM), styled here. */
.loot-label {
  position: absolute;
  left: 0;
  top: 0;
  padding: 0 5px;
  background: rgba(18, 12, 24, 0.82);
  border: 1px solid #3a2e44;
  font: 600 13px var(--font-body);
  white-space: nowrap;
  text-shadow: 1px 1px 0 #000;
}
.px-minimap {
  border: 12px solid transparent;
  border-image: var(--px-panel) 10 fill / 12px stretch;
}
</style>
