<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CLASSES } from '@ithyra/shared'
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
/** The class's skills: slot 0 is the big attack button, 1-3 sit around it. */
const skills = computed(() => CLASSES[store.char?.cls ?? 'warden'].skills)
const SLOTS = ['s1', 's2', 's3'] as const
/** Keep receiving this finger's moves/up even when it slides off the control. */
function capture(el: Element, id: number) {
  try {
    el.setPointerCapture(id)
  } catch {
    // synthetic events (tests) have no active pointer
  }
}
type Btn = 's0' | 's1' | 's2' | 's3' | 'dodge' | 'interact' | 'potion' | 'tame' | 'auto'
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

/**
 * Control scale from the space we get: a phone in landscape is ~400 px tall, but an embedded
 * preview (claude.ai's artifact viewer) can be under 300; everything shrinks together.
 */
const tc = ref(1)
const resize = () => {
  const [short, long] = [Math.min(innerWidth, innerHeight), Math.max(innerWidth, innerHeight)]
  tc.value = Math.min(1.2, Math.max(0.55, Math.min(short / 430, long / 820)))
}
onMounted(() => {
  resize()
  window.addEventListener('resize', resize)
})
onBeforeUnmount(() => window.removeEventListener('resize', resize))
// Floating joystick: appears where the thumb lands, knob clamps to the base radius.
const R0 = 48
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
  const R = R0 * tc.value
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

/** Cycles high → medium → low graphics (fewer lights, no bloom/shadows) for slow phones. */
function quality() {
  gameApi().touchButton('quality', true)
  gameApi().touchButton('quality', false)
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
    store.talents ||
    store.gate ||
    store.classSelect ||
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
  <div v-if="hud.snap" class="touch" :style="{ '--tc': tc }">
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
      <button class="mbtn" aria-label="Graphics quality" @click="quality">
        <img :src="iconUrl('icon_gear')" alt="" />
      </button>
      <button class="mbtn" aria-label="Fullscreen" @click="fullscreen">
        <img :src="iconUrl('icon_full')" alt="" />
      </button>
    </div>

    <div v-if="!panelOpen" class="pad">
      <button
        class="tb big"
        :class="{ on: held.has('s0') }"
        aria-label="Attack"
        @pointerdown="press('s0', true, $event)"
        @pointerup="press('s0', false, $event)"
        @pointercancel="press('s0', false, $event)"
      >
        <img :src="iconUrl(`skill_${skills[0]}`)" alt="" />
      </button>
      <button
        v-for="(slot, i) in SLOTS"
        :key="slot"
        class="tb skill"
        :class="[`s${i}`, { on: held.has(slot), ready: cd(skills[i + 1]!) === 0 }]"
        :aria-label="skills[i + 1]"
        @pointerdown="press(slot, true, $event)"
        @pointerup="press(slot, false, $event)"
        @pointercancel="press(slot, false, $event)"
      >
        <img :src="iconUrl(`skill_${skills[i + 1]}`)" alt="" />
        <span class="cd" :style="{ height: `${cd(skills[i + 1]!) * 100}%` }" />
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
      <button
        class="tb small"
        :class="{ on: !!hud.snap?.auto }"
        aria-label="Autoplay"
        @pointerdown="press('auto', true, $event)"
        @pointerup="press('auto', false, $event)"
        @pointercancel="press('auto', false, $event)"
      >
        <img :src="iconUrl('icon_auto')" alt="" />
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
  width: calc(120px * var(--tc));
  height: calc(120px * var(--tc));
  margin: calc(-60px * var(--tc)) 0 0 calc(-60px * var(--tc));
  display: grid;
  place-items: center;
  background: var(--px-stick_base) center / 100% 100% no-repeat;
  image-rendering: pixelated;
  opacity: 0.85;
}
.knob {
  width: calc(56px * var(--tc));
  height: calc(56px * var(--tc));
  background: var(--px-stick_knob) center / 100% 100% no-repeat;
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
  right: max(10px, env(safe-area-inset-right));
  bottom: 10px;
  width: 190px;
  height: 190px;
  transform: scale(var(--tc));
  transform-origin: bottom right;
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
/* Beside the pad (not above it): short screens have no room for a second row. */
.context {
  position: absolute;
  right: calc(max(10px, env(safe-area-inset-right)) + 196px * var(--tc));
  bottom: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transform: scale(var(--tc));
  transform-origin: bottom right;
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
  transform: scale(var(--tc));
  transform-origin: top right;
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
