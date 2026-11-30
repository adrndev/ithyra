<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  achievementProgress,
  ACHIEVEMENTS,
  BASES,
  BESTIARY_TIERS,
  bestiaryBonus,
  FISH,
  LEGENDARIES,
  LORE,
  MATERIALS,
  PROF_NAMES,
  PROFESSIONS,
  profXpToNext,
  TOOL_NAMES,
  UNITS,
  type Tool,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'

/** Long-term logs: monsters hunted, fish caught, professions, achievements (titles), items found. */
const store = useGameStore()
const c = computed(() => store.char!)
const TABS = ['Bestiary', 'Fishing', 'Crafts', 'Feats', 'Items'] as const
const tab = ref<(typeof TABS)[number]>('Bestiary')
const MONSTERS = Object.keys(LORE).filter((k) => k in UNITS)
const NAMES: Record<string, string> = {
  slime: 'Slime',
  pyromancer: 'Pyromancer',
  boar: 'Boar',
  shade: 'Shade',
  mimic: 'Mimic',
  boss: 'The Bone Warden',
  thief: 'Gilded Thief',
}
const nextTier = (kills: number) => BESTIARY_TIERS.find(([n]) => kills < n)
const conds = (id: string) => {
  const f = FISH[id]!
  return (
    [f.night && 'night', f.rain && 'rain', f.storm && 'storms'].filter(Boolean).join(', ') ||
    'any time'
  )
}
const found = computed(() => new Set(c.value.codex.items))
const BASE_IDS = Object.keys(BASES)
const LEG_IDS = Object.keys(LEGENDARIES)
</script>

<template>
  <section class="codex px-panel" aria-label="Codex">
    <header>
      <div class="px-title"><span>Codex</span></div>
      <div class="tabs">
        <button
          v-for="t in TABS"
          :key="t"
          class="px-button"
          :class="{ on: tab === t }"
          @click="tab = t"
        >
          {{ t }}
        </button>
      </div>
      <button class="px-btn close" aria-label="Close" @click="store.codex = false" />
    </header>

    <div v-if="tab === 'Bestiary'" class="rows">
      <div v-for="k in MONSTERS" :key="k" class="row" :class="{ unknown: !c.bestiary[k] }">
        <b>{{ c.bestiary[k] ? NAMES[k] : '???' }}</b>
        <small>{{ c.bestiary[k] ? LORE[k] : 'Defeat one to learn about it.' }}</small>
        <span class="stat">
          {{ c.bestiary[k] ?? 0 }} defeated · +{{ bestiaryBonus(c.bestiary[k] ?? 0) }}% damage
          <template v-if="nextTier(c.bestiary[k] ?? 0)">
            · next +{{ nextTier(c.bestiary[k] ?? 0)![1] }}% at
            {{ nextTier(c.bestiary[k] ?? 0)![0] }}
          </template>
        </span>
      </div>
    </div>

    <div v-else-if="tab === 'Fishing'" class="grid">
      <div v-for="(f, id) in FISH" :key="id" class="fish" :class="{ unknown: !c.codex.fish[id] }">
        <img :src="iconUrl(MATERIALS[id]!.icon)" alt="" />
        <div>
          <b>{{ c.codex.fish[id] ? MATERIALS[id]!.name : '???' }}</b>
          <small>Bites: {{ conds(id) }} · fishing {{ f.level }}+</small>
          <small v-if="c.codex.fish[id]"
            >Caught {{ c.codex.fish[id]!.count }} · best {{ c.codex.fish[id]!.best }} kg</small
          >
        </div>
      </div>
    </div>

    <div v-else-if="tab === 'Crafts'" class="rows">
      <div v-for="p in PROFESSIONS" :key="p" class="prof">
        <b>{{ PROF_NAMES[p] }} {{ c.professions[p].level }}</b>
        <div class="px-bar xp small">
          <div
            class="fill"
            :style="{
              width: `${(100 * c.professions[p].xp) / profXpToNext(c.professions[p].level)}%`,
            }"
          />
          <span class="label"
            >{{ c.professions[p].xp }} / {{ profXpToNext(c.professions[p].level) }}</span
          >
        </div>
      </div>
      <h3>Tools</h3>
      <p class="tools">
        <span v-for="(tier, t) in c.tools" :key="t">{{ TOOL_NAMES[t as Tool] }} {{ tier }}</span>
      </p>
      <p class="hint">Brunhild upgrades tools at her forge.</p>
    </div>

    <div v-else-if="tab === 'Feats'" class="rows">
      <div
        v-for="(a, id) in ACHIEVEMENTS"
        :key="id"
        class="feat"
        :class="{ got: c.achievements.includes(id) }"
      >
        <img :src="iconUrl('trophy')" alt="" />
        <div class="finfo">
          <b>{{ a.name }}</b>
          <small
            >{{ a.desc }} · {{ Math.min(a.goal, achievementProgress(c, a)) }}/{{ a.goal }}</small
          >
        </div>
        <button
          v-if="a.title && c.achievements.includes(id)"
          class="px-button"
          :class="{ on: c.title === a.title }"
          @click="gameApi().setTitle(c.title === a.title ? null : id)"
        >
          “{{ a.title }}”
        </button>
      </div>
    </div>

    <div v-else class="items">
      <p class="hint">
        Found {{ BASE_IDS.filter((b) => found.has(b)).length }}/{{ BASE_IDS.length }} item types ·
        {{ LEG_IDS.filter((l) => found.has(l)).length }}/{{ LEG_IDS.length }} legendaries
      </p>
      <div class="igrid">
        <div
          v-for="b in BASE_IDS"
          :key="b"
          class="px-slot"
          :class="{ unknown: !found.has(b) }"
          :title="found.has(b) ? BASES[b as keyof typeof BASES].name : '???'"
        >
          <img :src="iconUrl(b)" alt="" />
        </div>
      </div>
      <h3>Legendaries</h3>
      <ul>
        <li v-for="l in LEG_IDS" :key="l" :class="{ unknown: !found.has(l) }">
          {{ found.has(l) ? LEGENDARIES[l as keyof typeof LEGENDARIES].name : '???' }}
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.codex {
  position: fixed;
  left: 50%;
  top: 40px;
  transform: translateX(-50%);
  width: 620px;
  max-height: calc(var(--vh, 100vh) - 140px);
  overflow-y: auto;
  font-size: 14px;
}
header {
  display: flex;
  align-items: center;
  gap: 10px;
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  flex: 1;
}
.rows {
  display: grid;
  gap: 8px;
  margin-top: 8px;
}
.row {
  display: grid;
}
.row small,
.fish small,
.finfo small {
  color: var(--ink-dim);
  font-size: 12px;
}
.stat {
  color: #9fe8b0;
  font-size: 12px;
}
.unknown {
  opacity: 0.5;
}
.unknown img {
  filter: grayscale(1) brightness(0.4);
}
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 8px;
}
.fish {
  display: flex;
  gap: 8px;
  align-items: center;
}
.fish div {
  display: grid;
}
.fish img,
.feat img {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}
.prof {
  display: grid;
  grid-template-columns: 140px 1fr;
  align-items: center;
  gap: 8px;
}
.prof .px-bar {
  height: 18px;
}
.feat {
  display: flex;
  align-items: center;
  gap: 8px;
  opacity: 0.55;
}
.feat.got {
  opacity: 1;
}
.feat:not(.got) img {
  filter: grayscale(1);
}
.finfo {
  display: grid;
  flex: 1;
}
h3 {
  margin: 10px 0 4px;
  font: 13px var(--font-title);
  color: var(--ink-gold);
}
.tools {
  display: flex;
  gap: 14px;
  margin: 0;
}
.hint {
  color: var(--ink-dim);
  font-size: 12px;
}
.igrid {
  display: grid;
  grid-template-columns: repeat(auto-fill, 52px);
  gap: 2px;
}
.items ul {
  margin: 0;
  padding-left: 18px;
}
</style>
