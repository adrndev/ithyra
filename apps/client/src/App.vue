<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CLASSES, DEFAULT_RACE, RACES, type ClassId, type RaceId } from '@ithyra/shared'
import GameCanvas from './ui/GameCanvas.vue'
import GameHud from './ui/GameHud.vue'
import InventoryPanel from './ui/InventoryPanel.vue'
import CharacterPanel from './ui/CharacterPanel.vue'
import DialoguePanel from './ui/DialoguePanel.vue'
import TownPanel from './ui/TownPanel.vue'
import JournalPanel from './ui/JournalPanel.vue'
import QuestTracker from './ui/QuestTracker.vue'
import PartyPanel from './ui/PartyPanel.vue'
import TouchControls from './ui/TouchControls.vue'
import CraftPanel from './ui/CraftPanel.vue'
import CodexPanel from './ui/CodexPanel.vue'
import TalentPanel from './ui/TalentPanel.vue'
import ClassSelect from './ui/ClassSelect.vue'
import GatePanel from './ui/GatePanel.vue'
import { gameApi, useGameStore } from './stores/game'

const store = useGameStore()
function onKey(e: KeyboardEvent) {
  if (e.code === 'KeyI' || e.code === 'KeyB') store.inventory = !store.inventory
  else if (e.code === 'KeyC') store.character = !store.character
  else if (e.code === 'KeyJ') store.journal = !store.journal
  else if (e.code === 'KeyU') store.party = !store.party
  else if (e.code === 'KeyO') store.codex = !store.codex
  else if (e.code === 'KeyT') store.talents = !store.talents
  else if (e.code === 'Escape') {
    store.inventory = store.character = store.journal = store.party = store.codex = false
    store.talents = false
    store.talk = store.screen = store.gate = null
  }
}
// Phones: touch controls, and the UI panels scale down to fit small screens.
const touch = ref(
  matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch'),
)
const zoom = ref(1)
/** Viewport height in the zoomed UI's own px (100vh would shrink along with the zoom). */
const vh = ref(window.innerHeight)
const vw = ref(window.innerWidth)
function layout() {
  const w = window.innerWidth
  const h = window.innerHeight
  const portrait = h > w
  // Upright phones: panels fit the width (they wrap/scroll inside); landscape: fit both.
  zoom.value = portrait
    ? Math.max(0.6, Math.min(1, w / 560))
    : Math.max(0.55, Math.min(1, w / 1150, h / 640))
  vh.value = Math.round(h / zoom.value)
  vw.value = Math.round(w / zoom.value)
  document.body.classList.toggle('touch', touch.value)
  document.body.classList.toggle('portrait', portrait)
}
const onTouch = () => {
  touch.value = true
  layout()
}
// Character creation: first visit picks a class; later visits restart as the remembered one.
// shortcut: no saves yet (Phase 5), so only the class is remembered, per browser.
const unwatch = watch(
  () => !!store.char,
  (ready) => {
    if (!ready) return
    unwatch()
    let saved: string | null = null
    try {
      saved = localStorage.getItem('ithyra.class')
    } catch {
      // storage blocked
    }
    let race: string | null = null
    try {
      race = localStorage.getItem('ithyra.race')
    } catch {
      // storage blocked
    }
    if (saved && saved in CLASSES) {
      const r = (race && race in RACES ? race : DEFAULT_RACE) as RaceId
      if (saved !== store.char!.cls || r !== store.char!.race)
        void gameApi().newCharacter(saved as ClassId, r)
    } else if (!navigator.webdriver || new URLSearchParams(location.search).has('pick'))
      store.classSelect = 'first' // automated tests skip the picker unless ?pick
  },
)
onMounted(() => {
  window.addEventListener('keydown', onKey)
  window.addEventListener('resize', layout)
  window.addEventListener('touchstart', onTouch, { once: true })
  layout()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('resize', layout)
})
</script>

<template>
  <div class="root">
    <GameCanvas />
    <TouchControls v-show="touch" />
    <div class="ui" :style="{ zoom, '--vh': `${vh}px`, '--vw': `${vw}px` }">
      <GameHud />
      <InventoryPanel v-if="store.inventory && store.char" />
      <CharacterPanel v-if="store.character && store.char" />
      <JournalPanel v-if="store.journal && store.char" />
      <PartyPanel v-if="store.party && store.char" />
      <QuestTracker v-if="store.char" />
      <DialoguePanel v-if="store.talk && store.char" :key="JSON.stringify(store.talk)" />
      <TownPanel v-if="store.screen && store.screen !== 'craft' && store.char" />
      <CraftPanel v-if="store.screen === 'craft' && store.char" />
      <CodexPanel v-if="store.codex && store.char" />
      <TalentPanel v-if="store.talents && store.char" />
      <GatePanel v-if="store.gate && store.char" :key="store.gate.kind" />
      <ClassSelect v-if="store.classSelect" />
    </div>
  </div>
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
body.touch {
  overscroll-behavior: none;
  touch-action: none;
}
/* .ui zoom scales the pixel UI down on small screens (fixed panels included). The HUD's key
   hints and skill slots are desktop-only. */
.ui {
  position: relative;
  z-index: 2;
}
body.touch .hud-desktop {
  display: none !important;
}
/* Phones: bars and minimap go top-left; thumbs own the bottom. */
body.touch .actionbar {
  top: 26px !important;
  bottom: auto !important;
  left: 6px !important;
  transform: none !important;
}
body.touch .partyframes {
  top: 112px !important;
}
body.touch .px-minimap {
  top: 66px !important;
  right: auto !important;
  left: 6px !important;
  width: 15% !important;
  opacity: 0.8;
}
@media (max-height: 520px) {
  body.touch .tracker {
    display: none;
  }
}
/* Upright phones: the view sits on top, thumbs below; panels never wider than the screen. */
body.portrait .ui .px-panel {
  max-width: calc(var(--vw) - 12px);
  box-sizing: border-box;
  overflow-x: auto;
}
body.portrait .touch .menu {
  top: calc(var(--view-h, 60vh) + 6px);
  right: auto;
  left: 8px;
  transform-origin: top left;
}
body.portrait .px-minimap {
  top: 84px !important;
  width: 24% !important;
}
body.touch .autoplay {
  top: 80px;
  left: auto;
  right: 16px;
  transform: none;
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
