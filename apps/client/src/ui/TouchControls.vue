<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { gameApi, useGameStore } from '../stores/game'
import { useHudStore } from '../stores/hud'
import { iconUrl } from './icons'

/**
 * Phone controls: a floating joystick on the left half of the screen, attack + skills + dodge on
 * the right, context buttons (interact, potion, tame) and a menu row for the panels.
 * Aim is automatic on touch (Game.autoAim).
 */
const hud = useHudStore()
const store = useGameStore()
const SKILLS = [
  { id: 'bash', icon: 'skill_bash' },
  { id: 'whirlwind', icon: 'skill_whirlwind' },
  { id: 'slam', icon: 'skill_slam' },
] as const
/** Keep receiving this finger's moves/up even when it slides off the control. */
function capture(el: Element, id: number) {
  try {
    el.setPointerCapture(id)
  } catch {
    // synthetic events (tests) have no active pointer
  }
}
type Btn = 'slash' | 'bash' | 'whirlwind' | 'slam' | 'dodge' | 'interact' | 'potion' | 'tame'
const held = ref(new Set<Btn>())

function press(a: Btn, down: boolean, e: PointerEvent) {
  e.preventDefault()
  if (down) capture(e.target as Element, e.pointerId)
  gameApi().touchButton(a, down)
  const s = new Set(held.value)
  if (down) s.add(a)
  else s.delete(a)
  held.value = s
}

// Floating joystick: appears where the thumb lands, knob clamps to the base radius.
const R = 48
const stick = ref<{ x: number; y: number; kx: number; ky: number; id: number } | null>(null)
function stickDown(e: PointerEvent) {
  e.preventDefault()
  capture(e.currentTarget as Element, e.pointerId)
  stick.value = { x: e.clientX, y: e.clientY, kx: 0, ky: 0, id: e.pointerId }
  gameApi().setStick(0, 0)
}
function stickMove(e: PointerEvent) {
  const s = stick.value
  if (!s || e.pointerId !== s.id) return
  let dx = e.clientX - s.x
  let dy = e.clientY - s.y
  const d = Math.hypot(dx, dy)
  if (d > R) [dx, dy] = [(dx / d) * R, (dy / d) * R]
  s.kx = dx
  s.ky = dy
  // Small dead zone so a resting thumb doesn't drift.
  const k = d < 8 ? 0 : 1 / R
  gameApi().setStick(dx * k, dy * k)
}
function stickUp(e: PointerEvent) {
  if (stick.value?.id !== e.pointerId) return
  stick.value = null
  gameApi().setStick(0, 0)
}

function fullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen?.().catch(() => {})
}
const cd = (id: string) => hud.snap?.cooldowns[id] ?? 0
/** While a panel or conversation is open the controls hide; panels close with their own X. */
const panelOpen = computed(
  () =>
    store.inventory ||
    store.character ||
    store.party ||
    store.journal ||
    store.codex ||
    !!store.talk ||
    !!store.screen,
)
// Buttons vanish when a panel opens, so their finger-up never arrives: release everything.
watch(panelOpen, (open) => {
  if (!open) return
  for (const a of held.value) gameApi().touchButton(a, false)
  held.value = new Set()
  stick.value = null
  gameApi().setStick(0, 0)
})
</script>

<template>
  <div v-if="hud.snap" class="touch">
    <div
      v-if="!panelOpen"
      class="stick-zone"
      @pointerdown="stickDown"
      @pointermove="stickMove"
      @pointerup="stickUp"
      @pointercancel="stickUp"
    >
      <div v-if="stick" class="stick" :style="{ left: `${stick.x}px`, top: `${stick.y}px` }">
        <div class="knob" :style="{ transform: `translate(${stick.kx}px, ${stick.ky}px)` }" />
      </div>
    </div>

    <div v-if="!panelOpen" class="menu">
      <button class="mbtn" aria-label="Bag" @click="store.inventory = !store.inventory">
        <img :src="iconUrl('icon_bag')" alt="" />
      </button>
      <button class="mbtn" aria-label="Character" @click="store.character = !store.character">
        <img :src="iconUrl('leather_cap')" alt="" />
      </button>
      <button class="mbtn" aria-label="Companions" @click="store.party = !store.party">
        <img :src="iconUrl('bond_heart')" alt="" />
      </button>
      <button class="mbtn" aria-label="Journal" @click="store.journal = !store.journal">
        <img :src="iconUrl('icon_book')" alt="" />
      </button>
      <button class="mbtn" aria-label="Codex" @click="store.codex = !store.codex">
        <img :src="iconUrl('icon_codex')" alt="" />
      </button>
      <button class="mbtn" aria-label="Fullscreen" @click="fullscreen">
        <img :src="iconUrl('icon_full')" alt="" />
      </button>
    </div>

    <div v-if="!panelOpen" class="pad">
      <button
        class="tb big"
        :class="{ on: held.has('slash') }"
        aria-label="Attack"
        @pointerdown="press('slash', true, $event)"
        @pointerup="press('slash', false, $event)"
        @pointercancel="press('slash', false, $event)"
      >
        <img :src="iconUrl('skill_slash')" alt="" />
      </button>
      <button
        v-for="(s, i) in SKILLS"
        :key="s.id"
        class="tb skill"
        :class="[`s${i}`, { on: held.has(s.id), ready: cd(s.id) === 0 }]"
        :aria-label="s.id"
        @pointerdown="press(s.id, true, $event)"
        @pointerup="press(s.id, false, $event)"
        @pointercancel="press(s.id, false, $event)"
      >
        <img :src="iconUrl(s.icon)" alt="" />
        <span class="cd" :style="{ height: `${cd(s.id) * 100}%` }" />
      </button>
      <button
        class="tb dodge"
        :class="{ on: held.has('dodge') }"
        aria-label="Dodge"
        @pointerdown="press('dodge', true, $event)"
        @pointerup="press('dodge', false, $event)"
        @pointercancel="press('dodge', false, $event)"
      >
        <img :src="iconUrl('icon_roll')" alt="" />
      </button>
    </div>

    <div v-if="!panelOpen" class="context">
      <button
        class="tb small"
        :class="{ on: hud.snap?.canInteract }"
        aria-label="Interact"
        @pointerdown="press('interact', true, $event)"
        @pointerup="press('interact', false, $event)"
        @pointercancel="press('interact', false, $event)"
      >
        <img :src="iconUrl('icon_hand')" alt="" />
      </button>
      <button
        class="tb small"
        aria-label="Potion"
        @pointerdown="press('potion', true, $event)"
        @pointerup="press('potion', false, $event)"
        @pointercancel="press('potion', false, $event)"
      >
        <img :src="iconUrl('potion')" alt="" />
        <span class="count">{{ hud.snap?.potions }}</span>
      </button>
      <button
        class="tb small"
        aria-label="Tame"
        @pointerdown="press('tame', true, $event)"
        @pointerup="press('tame', false, $event)"
        @pointercancel="press('tame', false, $event)"
      >
        <img :src="iconUrl('charm')" alt="" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.touch {
  position: fixed;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.touch button,
.stick-zone {
  pointer-events: auto;
  touch-action: none;
}
.stick-zone {
  position: absolute;
  left: 0;
  top: 15%;
  width: 45%;
  bottom: 0;
}
.stick {
  position: fixed;
  width: 120px;
  height: 120px;
  margin: -60px 0 0 -60px;
  display: grid;
  place-items: center;
  background: var(--px-stick_base) center / 120px 120px no-repeat;
  image-rendering: pixelated;
  opacity: 0.85;
}
.knob {
  width: 56px;
  height: 56px;
  background: var(--px-stick_knob) center / 56px 56px no-repeat;
  image-rendering: pixelated;
}
.tb {
  position: absolute;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  padding: 0;
  border: none;
  background: var(--px-tbtn) center / 100% 100% no-repeat;
  image-rendering: pixelated;
  overflow: hidden;
  border-radius: 50%;
  opacity: 0.92;
}
.tb.on {
  background-image: var(--px-tbtn_on);
}
.tb img {
  width: 60%;
  height: 60%;
  object-fit: contain;
  image-rendering: pixelated;
  pointer-events: none;
}
.tb .cd {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(10, 6, 16, 0.7);
  pointer-events: none;
}
.tb .count {
  position: absolute;
  right: 6px;
  bottom: 4px;
  font: 600 13px var(--font-body);
  color: #fff4dc;
  text-shadow: 1px 1px 0 #1b1420;
}
.pad {
  position: absolute;
  right: max(12px, env(safe-area-inset-right));
  bottom: 14px;
  width: 190px;
  height: 190px;
}
.pad .big {
  right: 10px;
  bottom: 10px;
  width: 84px;
  height: 84px;
}
.pad .s0 {
  right: 104px;
  bottom: 6px;
}
.pad .s1 {
  right: 96px;
  bottom: 70px;
}
.pad .s2 {
  right: 40px;
  bottom: 110px;
}
.pad .dodge {
  right: 150px;
  bottom: 118px;
  width: 48px;
  height: 48px;
}
.context {
  position: absolute;
  right: max(12px, env(safe-area-inset-right));
  bottom: 214px;
  display: flex;
  gap: 6px;
}
.context .tb {
  position: relative;
  width: 46px;
  height: 46px;
}
.menu {
  position: absolute;
  top: max(6px, env(safe-area-inset-top));
  right: max(8px, env(safe-area-inset-right));
  display: flex;
  gap: 4px;
}
.mbtn {
  width: 40px;
  height: 40px;
  padding: 0;
  border: 8px solid transparent;
  border-image: var(--px-button) 4 fill / 8px stretch;
  background: none;
  image-rendering: pixelated;
}
.mbtn img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
}
</style>
