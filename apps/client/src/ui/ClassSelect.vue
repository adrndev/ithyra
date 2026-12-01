<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CLASSES,
  DEFAULT_RACE,
  RACES,
  SKILL_NAMES,
  type ClassId,
  type RaceId,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { previewUrl } from '../game/assets/paperdoll'
import { loadRaceSprites } from '../game/assets/raceSprites'
import { iconUrl } from './icons'

/** Character creation: pick a race (the body you see in game), then a class to start. */
const store = useGameStore()
const IDS = Object.keys(CLASSES) as ClassId[]
const RACE_IDS = Object.keys(RACES) as RaceId[]
const race = ref<RaceId>(store.char?.race ?? DEFAULT_RACE)
const hover = ref<ClassId>(store.char?.cls ?? 'warden')
// sprite races draw a placeholder until their sheets load; redraw then
const ready = ref(false)
void loadRaceSprites().then(() => (ready.value = true))
// The in-game sprite: race body holding the hovered class's starting weapon, in 4 directions.
const look = (r: RaceId) => {
  void ready.value // re-render once the sheets are in
  return { race: r, gear: { mainHand: CLASSES[hover.value].starter } }
}
const previews = computed(() =>
  (['down', 'left', 'right', 'up'] as const).map((d) => previewUrl(look(race.value), d)),
)
const raceSprite = (r: RaceId) => previewUrl(look(r))
async function pick(cls: ClassId) {
  try {
    // per-viewer convenience until accounts exist
    localStorage.setItem('ithyra.class', cls)
    localStorage.setItem('ithyra.race', race.value)
  } catch {
    // storage blocked: the choice just isn't remembered
  }
  store.classSelect = false
  await gameApi().newCharacter(cls, race.value)
}
</script>

<template>
  <div class="veil">
    <section class="pick px-panel" aria-label="Choose your class">
      <header>
        <div class="px-title"><span>Create your character</span></div>
        <button
          v-if="store.classSelect !== 'first'"
          class="px-btn close"
          aria-label="Close"
          @click="store.classSelect = false"
        />
      </header>
      <h3>Race</h3>
      <div class="races">
        <button
          v-for="r in RACE_IDS"
          :key="r"
          class="race px-tooltip"
          :class="{ on: race === r }"
          :aria-pressed="race === r"
          @click="race = r"
        >
          <img class="sprite" :src="raceSprite(r)" alt="" />
          <span>
            <b>{{ RACES[r].name }}</b>
            <small>{{ RACES[r].bonus }}</small>
          </span>
        </button>
      </div>
      <div class="look">
        <div class="turn" aria-hidden="true">
          <img v-for="(u, i) in previews" :key="i" :src="u" alt="" />
        </div>
        <p class="rdesc">{{ RACES[race].desc }}</p>
      </div>
      <h3>Class</h3>
      <div class="cards">
        <button
          v-for="id in IDS"
          :key="id"
          class="card px-tooltip"
          @mouseenter="hover = id"
          @focus="hover = id"
          @click="pick(id)"
        >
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
h3 {
  margin: 8px 0 4px;
  font: 13px var(--font-title);
  color: var(--ink-gold);
}
.races {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
}
.race {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: 4px;
  color: inherit;
  font: inherit;
  text-align: center;
  cursor: pointer;
  opacity: 0.75;
}
.race.on {
  opacity: 1;
  outline: 2px solid var(--ink-gold);
}
.race span {
  display: grid;
  justify-items: center;
}
.look {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
}
.race small {
  color: #9fe8b0;
  font-size: 11px;
}
.sprite {
  width: 64px;
  height: 64px;
  margin: -6px 0 -10px;
  image-rendering: pixelated;
}
.turn {
  display: flex;
  align-items: center;
}
.turn img {
  width: 64px;
  height: 64px;
  image-rendering: pixelated;
}
.rdesc {
  margin: 0;
  font-size: 13px;
  color: var(--ink-dim);
}
@media (max-width: 760px) {
  .races {
    grid-template-columns: 1fr 1fr;
  }
  .look {
    flex-direction: column;
  }
  .cards {
    grid-template-columns: 1fr 1fr;
  }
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
