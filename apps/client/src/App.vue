<script setup lang="ts">
import GameCanvas from './ui/GameCanvas.vue'
import { useHudStore } from './stores/hud'

const hud = useHudStore()
const keys: Record<string, string> = { slash: 'LMB', bash: 'RMB', whirlwind: 'Q', slam: 'E' }
</script>

<template>
  <GameCanvas />
  <div v-if="hud.snap" class="hud">
    <div>Ithyra · {{ hud.snap.fps }} FPS · {{ hud.snap.clock }} · {{ hud.snap.quality }}</div>
    <div class="hint">
      WASD move · mouse aim · LMB/RMB/Q/E skills · Space roll · P pause · T time · F4 quality · F3
      debug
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
  <div v-if="hud.snap" class="bottom">
    <div class="bar hp" :aria-label="`Health ${hud.snap.hp} of ${hud.snap.maxHp}`">
      <div class="fill" :style="{ width: `${(100 * hud.snap.hp) / hud.snap.maxHp}%` }" />
      <span>{{ hud.snap.hp }} / {{ hud.snap.maxHp }}</span>
    </div>
    <div class="skills">
      <div
        v-for="(cd, id) in hud.snap.cooldowns"
        :key="id"
        class="skill"
        :class="{ ready: cd === 0 }"
      >
        <div class="cd" :style="{ height: `${cd * 100}%` }" />
        <span class="key">{{ keys[id] }}</span>
        <span class="name">{{ id }}</span>
      </div>
    </div>
    <div class="xp">XP {{ hud.snap.xp }}</div>
  </div>
  <div v-if="hud.snap?.dead" class="overlay dead">You died</div>
  <div v-else-if="hud.snap?.paused" class="overlay">Paused</div>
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
.bottom {
  position: fixed;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: flex-end;
  gap: 12px;
  font: 12px monospace;
  color: #e8e0c8;
  text-shadow: 1px 1px 0 #000;
  pointer-events: none;
}
.bar {
  position: relative;
  width: 180px;
  height: 14px;
  background: #1a0f0a;
  border: 2px solid #3a2a20;
}
.bar .fill {
  height: 100%;
  background: linear-gradient(#e85a4a, #a02a20);
  transition: width 0.15s;
}
.bar span {
  position: absolute;
  inset: 0;
  text-align: center;
  line-height: 14px;
}
.skills {
  display: flex;
  gap: 4px;
}
.skill {
  position: relative;
  width: 44px;
  height: 44px;
  background: #1a1420;
  border: 2px solid #3a2a40;
  overflow: hidden;
}
.skill.ready {
  border-color: #c8a060;
}
.skill .cd {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: rgba(0, 0, 0, 0.65);
}
.skill .key {
  position: absolute;
  top: 2px;
  left: 3px;
}
.skill .name {
  position: absolute;
  bottom: 2px;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 9px;
}
.overlay {
  position: fixed;
  inset: 0;
  display: grid;
  place-items: center;
  color: #e8e0c8;
  font: 32px monospace;
  background: rgba(0, 0, 0, 0.4);
  pointer-events: none;
}
.overlay.dead {
  color: #ff6a5a;
  background: rgba(60, 0, 0, 0.35);
}
</style>
