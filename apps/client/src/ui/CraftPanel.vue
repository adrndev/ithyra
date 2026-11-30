<script setup lang="ts">
import { computed } from 'vue'
import {
  BUFFS,
  canCraft,
  MATERIALS,
  PROF_NAMES,
  profXpToNext,
  RECIPES,
  STATION_NAMES,
  type RecipeDef,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'

/** A crafting station: its recipes with inputs (have / need) and what they make. */
const store = useGameStore()
const c = computed(() => store.char!)
const recipes = computed(() =>
  Object.entries(RECIPES).filter(([, r]) => r.station === store.station),
)
const prof = computed(() => recipes.value[0]?.[1].prof)
function outputIcon(r: RecipeDef) {
  const o = r.output
  return 'potion' in o ? 'potion' : 'buff' in o ? BUFFS[o.buff]!.icon : MATERIALS[o.material]!.icon
}
function outputText(r: RecipeDef) {
  const o = r.output
  if ('potion' in o) return 'Restores half your health (1)'
  if ('buff' in o) {
    const b = BUFFS[o.buff]!
    return `${b.desc} for ${b.duration / 60} min (${b.slot})`
  }
  return `${MATERIALS[o.material]!.name} ×${o.count}`
}
// Craft reads the store snapshot, which changes after every craft, so this stays live.
const why = (id: string) => canCraft(c.value, id)
</script>

<template>
  <section class="craft px-panel" :aria-label="STATION_NAMES[store.station]">
    <header>
      <div class="px-title">
        <span>{{ STATION_NAMES[store.station] }}</span>
      </div>
      <div v-if="prof" class="prof">
        {{ PROF_NAMES[prof] }} {{ c.professions[prof].level }}
        <div class="px-bar xp small">
          <div
            class="fill"
            :style="{
              width: `${(100 * c.professions[prof].xp) / profXpToNext(c.professions[prof].level)}%`,
            }"
          />
        </div>
      </div>
      <button class="px-btn close" aria-label="Close" @click="store.screen = null" />
    </header>
    <div class="list">
      <div v-for="[id, r] in recipes" :key="id" class="recipe" :class="{ off: !!why(id) }">
        <div class="px-slot"><img :src="iconUrl(outputIcon(r))" alt="" /></div>
        <div class="info">
          <b>{{ r.name }}</b>
          <small>{{ outputText(r) }}</small>
          <div class="inputs">
            <span
              v-for="(n, mat) in r.inputs"
              :key="mat"
              class="in"
              :class="{ short: (c.materials[mat] ?? 0) < n }"
              :title="MATERIALS[mat]!.name"
            >
              <img :src="iconUrl(MATERIALS[mat]!.icon)" alt="" />{{ c.materials[mat] ?? 0 }}/{{ n }}
            </span>
            <span v-if="r.gold" class="in"><img :src="iconUrl('gold')" alt="" />{{ r.gold }}</span>
            <span v-if="r.prof && r.level > 1" class="lvl"
              >{{ PROF_NAMES[r.prof] }} {{ r.level }}</span
            >
          </div>
        </div>
        <button class="px-button" :disabled="!!why(id)" @click="gameApi().craft(id)">Make</button>
      </div>
    </div>
    <p class="hint">
      Gather herbs, ore and wood around Mossvale; fish at the lake (F facing the water).
    </p>
  </section>
</template>

<style scoped>
.craft {
  position: fixed;
  left: 50%;
  top: 40px;
  transform: translateX(-50%);
  width: 520px;
  max-height: calc(var(--vh, 100vh) - 140px);
  overflow-y: auto;
  font-size: 14px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.prof {
  display: grid;
  gap: 2px;
  font-size: 13px;
  color: var(--ink-gold);
  min-width: 140px;
}
.prof .px-bar {
  height: 14px;
}
.list {
  display: grid;
  gap: 6px;
  margin-top: 8px;
}
.recipe {
  display: flex;
  align-items: center;
  gap: 10px;
}
.recipe.off .info {
  opacity: 0.7;
}
.info {
  display: grid;
  flex: 1;
  min-width: 0;
}
.info small {
  color: #9fe8b0;
  font-size: 12px;
}
.inputs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
}
.in {
  display: flex;
  align-items: center;
  gap: 2px;
}
.in img {
  width: 18px;
  height: 18px;
  image-rendering: pixelated;
}
.in.short {
  color: #ff9a9a;
}
.lvl {
  color: var(--ink-dim);
}
.hint {
  color: var(--ink-dim);
  font-size: 12px;
}
</style>
