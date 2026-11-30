<script setup lang="ts">
import GameCanvas from './ui/GameCanvas.vue'
import { useHudStore } from './stores/hud'

const hud = useHudStore()
</script>

<template>
  <GameCanvas />
  <div class="hud">Ithyra · {{ hud.fps }} FPS</div>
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
.hud {
  position: fixed;
  top: 8px;
  left: 8px;
  color: #e8e0c8;
  font: 14px monospace;
  pointer-events: none;
}
</style>
