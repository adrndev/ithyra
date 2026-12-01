<script setup lang="ts">
import { CLASSES, SKILL_NAMES, type ClassId } from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'

/** Character creation: pick one of the four classes. */
const store = useGameStore()
const IDS = Object.keys(CLASSES) as ClassId[]
async function pick(cls: ClassId) {
  try {
    localStorage.setItem('ithyra.class', cls) // per-viewer convenience until accounts exist
  } catch {
    // storage blocked: the choice just isn't remembered
  }
  store.classSelect = false
  await gameApi().newCharacter(cls)
}
</script>

<template>
  <div class="veil">
    <section class="pick px-panel" aria-label="Choose your class">
      <header>
        <div class="px-title"><span>Choose your class</span></div>
        <button
          v-if="store.classSelect !== 'first'"
          class="px-btn close"
          aria-label="Close"
          @click="store.classSelect = false"
        />
      </header>
      <div class="cards">
        <button v-for="id in IDS" :key="id" class="card px-tooltip" @click="pick(id)">
          <img class="portrait" :src="iconUrl(`class_${id}`)" alt="" />
          <b>{{ CLASSES[id].name }}</b>
          <small class="role">{{ CLASSES[id].role }}</small>
          <span class="desc">{{ CLASSES[id].desc }}</span>
          <span class="skills">
            <img
              v-for="s in CLASSES[id].skills"
              :key="s"
              :src="iconUrl(`skill_${s}`)"
              :title="SKILL_NAMES[s]"
              :alt="SKILL_NAMES[s]"
            />
          </span>
          <small class="passive">{{ CLASSES[id].passive }}</small>
        </button>
      </div>
      <p v-if="store.classSelect !== 'first'" class="hint">
        Starting a new character replaces the current one.
      </p>
    </section>
  </div>
</template>

<style scoped>
.veil {
  position: fixed;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  background: rgba(8, 5, 12, 0.7);
}
.pick {
  width: min(760px, calc(var(--vw, 100vw) - 16px));
  max-height: calc(var(--vh, 100vh) - 24px);
  overflow-y: auto;
  box-sizing: border-box;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 8px;
  margin-top: 8px;
}
.card {
  display: grid;
  justify-items: center;
  gap: 4px;
  padding: 10px 8px;
  color: inherit;
  font: inherit;
  text-align: center;
  cursor: pointer;
}
.card:hover {
  filter: brightness(1.15);
}
.portrait {
  width: 64px;
  height: 64px;
  image-rendering: pixelated;
}
.card b {
  font: 16px var(--font-title);
  color: var(--ink-gold);
}
.role {
  color: var(--ink-dim);
}
.desc {
  font-size: 13px;
  line-height: 1.3;
}
.skills {
  display: flex;
  gap: 3px;
}
.skills img {
  width: 28px;
  height: 28px;
  image-rendering: pixelated;
}
.passive {
  color: #9fe8b0;
  font-size: 12px;
}
.hint {
  color: var(--ink-dim);
  font-size: 12px;
  margin: 8px 0 0;
}
</style>
