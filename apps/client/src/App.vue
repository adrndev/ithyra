<script setup lang="ts">
import GameCanvas from './ui/GameCanvas.vue'
import { useHudStore } from './stores/hud'

const hud = useHudStore()
</script>

<template>
  <GameCanvas />
  <div v-if="hud.snap" class="hud">
    <div>Ithyra · {{ hud.snap.fps }} FPS · {{ hud.snap.clock }} · {{ hud.snap.quality }}</div>
    <div class="hint">
      WASD/arrows move · Space roll · P pause · T fast time · F4 quality · F3 debug
    </div>
    <div v-if="hud.snap.debug" class="debug">
      <div>
        entities {{ hud.snap.entities }} · chunks {{ hud.snap.chunks }} · lights
        {{ hud.snap.lights }}
      </div>
      <div>pos {{ hud.snap.player.x }},{{ hud.snap.player.y }}</div>
      <div>tile {{ hud.snap.player.tx }},{{ hud.snap.player.ty }}</div>
      <div>{{ hud.snap.player.state }} {{ hud.snap.player.facing }}</div>
    </div>
  </div>
  <div v-if="hud.snap?.paused" class="paused">Paused</div>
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
  text-shadow: 1px 1px 0 #000;
  pointer-events: none;
}
.hud .hint {
  opacity: 0.7;
  font-size: 12px;
}
.hud .debug {
  margin-top: 6px;
}
.paused {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  color: #e8e0c8;
  font: 32px monospace;
  background: rgba(0, 0, 0, 0.4);
  pointer-events: none;
}
</style>
