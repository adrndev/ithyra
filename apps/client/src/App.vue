<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import GameCanvas from './ui/GameCanvas.vue'
import InventoryPanel from './ui/InventoryPanel.vue'
import CharacterPanel from './ui/CharacterPanel.vue'
import { useHudStore } from './stores/hud'
import { useGameStore } from './stores/game'
import { iconUrl } from './ui/icons'

const hud = useHudStore()
const store = useGameStore()
function onKey(e: KeyboardEvent) {
  if (e.code === 'KeyI' || e.code === 'KeyB') store.inventory = !store.inventory
  else if (e.code === 'KeyC') store.character = !store.character
  else if (e.code === 'Escape') store.inventory = store.character = false
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
const keys: Record<string, string> = { slash: 'LMB', bash: 'RMB', whirlwind: 'Q', slam: 'E' }
const short: Record<string, string> = {
  slash: 'slash',
  bash: 'bash',
  whirlwind: 'whirl',
  slam: 'slam',
}
</script>

<template>
  <GameCanvas />
  <div v-if="hud.snap" class="hud">
    <div>
      {{ hud.snap.place }} · {{ hud.snap.fps }} FPS · {{ hud.snap.clock }} · {{ hud.snap.quality }}
    </div>
    <div class="hint">
      WASD move · mouse aim · LMB/RMB/Q/E skills · Space roll · 1 potion · I bag · C character · P
      pause · T time · F4 quality · F3 debug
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
        <img class="icon" :src="iconUrl(`skill_${id}`)" :alt="short[id]" />
      </div>
    </div>
    <div class="skill potion" :class="{ ready: hud.snap.potions > 0 && hud.snap.potionCd === 0 }">
      <div class="cd" :style="{ height: `${hud.snap.potionCd * 100}%` }" />
      <span class="key">1</span>
      <span class="count">{{ hud.snap.potions }}</span>
      <img class="icon" :src="iconUrl('potion')" alt="potion" />
    </div>
    <div class="info">
      <div>Lv {{ hud.snap.level }}</div>
      <div class="gold">● {{ hud.snap.gold }}</div>
    </div>
  </div>
  <div
    v-if="hud.snap"
    class="xpbar"
    :aria-label="`Experience ${Math.round(hud.snap.xpFrac * 100)}%`"
  >
    <div :style="{ width: `${hud.snap.xpFrac * 100}%` }" />
  </div>
  <div v-if="hud.snap?.boss" class="bossbar" role="status">
    <span>{{ hud.snap.boss.name }}</span>
    <div><div :style="{ width: `${(100 * hud.snap.boss.hp) / hud.snap.boss.maxHp}%` }" /></div>
  </div>
  <div v-if="store.toast" class="toast" role="status">{{ store.toast }}</div>
  <InventoryPanel v-if="store.inventory && store.char" />
  <CharacterPanel v-if="store.character && store.char" />
  <div v-if="hud.snap?.dead" class="overlay dead">You died</div>
  <div v-else-if="hud.snap?.paused" class="overlay">Paused</div>
</template>

<style>
.loot-label {
  position: absolute;
  left: 0;
  top: 0;
  padding: 1px 4px;
  background: rgba(10, 6, 12, 0.75);
  font: bold 11px monospace;
  white-space: nowrap;
}
.bossbar {
  position: fixed;
  top: 40px;
  left: 50%;
  transform: translateX(-50%);
  width: 420px;
  text-align: center;
  font: bold 13px monospace;
  color: #f0e0c0;
  text-shadow: 1px 1px 0 #000;
  pointer-events: none;
}
.bossbar > div {
  height: 10px;
  margin-top: 3px;
  background: #1a0f0a;
  border: 2px solid #5a2a20;
}
.bossbar > div > div {
  height: 100%;
  background: linear-gradient(#e04838, #8a1a14);
  transition: width 0.2s;
}
.xpbar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  height: 4px;
  background: #1a1420;
}
.xpbar div {
  height: 100%;
  background: linear-gradient(#f0c860, #b08020);
  transition: width 0.3s;
}
.toast {
  position: fixed;
  top: 22%;
  left: 50%;
  transform: translateX(-50%);
  padding: 8px 16px;
  font: bold 18px monospace;
  color: #ffd870;
  text-shadow: 2px 2px 0 #000;
  background: rgba(20, 12, 4, 0.7);
  border: 2px solid #8a6020;
  pointer-events: none;
}
.skill .count {
  position: absolute;
  top: 2px;
  right: 3px;
  color: #ff8080;
}
.info {
  font-size: 13px;
}
.info .gold {
  color: #ffd34a;
}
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
  border: 2px solid #1b1420;
  background: #1e1828;
  overflow: hidden;
}
.skill .icon {
  position: absolute;
  inset: 0;
  width: 40px;
  height: 40px;
  image-rendering: pixelated;
}
.skill.ready {
  border-color: #c89020;
}
.skill.potion .icon {
  inset: 4px;
  width: 32px;
  height: 32px;
}
.skill .cd,
.skill .key,
.skill .count {
  z-index: 1;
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
