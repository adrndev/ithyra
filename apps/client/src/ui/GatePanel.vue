<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  BIOMES,
  difficulty,
  DIFFICULTY_COUNT,
  maxDifficulty,
  REGIONS,
  RIFT,
  runMods,
  SIGIL_MODS,
  sigilName,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'
import { fetchRiftBoard, type RiftEntry } from './leaderboard'

/** Dungeon entrance: pick a difficulty, optionally burn a sigil; the rift adds its leaderboard. */
const store = useGameStore()
const c = computed(() => store.char!)
const gate = computed(() => store.gate!)
const rift = computed(() => gate.value.kind === 'rift')
const title = computed(() =>
  rift.value ? RIFT.name : BIOMES[REGIONS[gate.value.region].biome].name,
)
const top = computed(() => maxDifficulty(c.value.level))
const tier = ref(Math.min(c.value.difficulty, top.value))
const sigil = ref<string | null>(null)
const mods = computed(() =>
  runMods({
    difficulty: tier.value,
    sigil: c.value.sigils.find((s) => s.id === sigil.value)?.mods,
  }),
)
const next = computed(() => (tier.value < DIFFICULTY_COUNT - 1 ? difficulty(tier.value + 1) : null))
const locked = computed(() => rift.value && c.value.level < RIFT.minLevel)
const x = (n: number) => `×${n.toFixed(n < 10 ? 1 : 0)}`
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

const board = ref<RiftEntry[] | null | 'loading'>('loading')
onMounted(async () => {
  if (rift.value) board.value = await fetchRiftBoard()
})
const enter = () => gameApi().enterDungeon(tier.value, sigil.value, rift.value)
</script>

<template>
  <section class="gate px-panel" :aria-label="title">
    <header>
      <div class="px-title">
        <span>{{ title }}</span>
      </div>
      <button class="px-btn close" aria-label="Close" @click="store.gate = null" />
    </header>
    <p v-if="rift" class="lore">
      Endless floors that grow deadlier as you descend. A guardian waits every
      {{ RIFT.guardianEvery }} floors with a Rift Cache. Death ends the run.
    </p>

    <h3>Difficulty</h3>
    <div class="tier">
      <button class="px-button" :disabled="tier <= 0" aria-label="Easier" @click="tier--">◀</button>
      <b>{{ difficulty(tier).name }}</b>
      <button class="px-button" :disabled="tier >= top" aria-label="Harder" @click="tier++">
        ▶
      </button>
    </div>
    <p class="mods">
      Monsters {{ x(mods.hp) }} health, {{ x(mods.dmg) }} damage · +{{ Math.round(mods.xp) }}% XP ·
      +{{ Math.round(mods.mf) }}% magic find · +{{ Math.round(mods.gold) }}% gold
      <template v-if="mods.ilvl"> · +{{ mods.ilvl }} item level</template>
      <template v-if="mods.mythic >= 0.002">
        · mythic {{ (mods.mythic * 100).toFixed(1) }}% of legendaries</template
      >
    </p>
    <p v-if="next && tier === top" class="dim">
      {{ next.name }} unlocks at level {{ next.minLevel }}.
    </p>

    <h3>Rift Sigil <small>(used up on entering)</small></h3>
    <div class="sigils">
      <button class="sigil px-button" :class="{ on: !sigil }" @click="sigil = null">None</button>
      <button
        v-for="s in c.sigils"
        :key="s.id"
        class="sigil px-button"
        :class="{ on: sigil === s.id }"
        :title="s.mods.map((m) => `${SIGIL_MODS[m].name}: ${SIGIL_MODS[m].text}`).join('\n')"
        @click="sigil = s.id"
      >
        <img :src="iconUrl('sigil')" alt="" />
        <span>{{ s.mods.map((m) => SIGIL_MODS[m].name).join(' · ') }}</span>
      </button>
    </div>
    <p v-if="!c.sigils.length" class="dim">
      No sigils yet: elites and bosses drop them from level 20.
    </p>
    <ul v-else-if="sigil" class="dim sigil-text">
      <li v-for="m in c.sigils.find((s) => s.id === sigil)!.mods" :key="m">
        {{ SIGIL_MODS[m].name }}: {{ SIGIL_MODS[m].text }}
      </li>
    </ul>

    <template v-if="rift">
      <h3>Records</h3>
      <p class="dim">
        Your best:
        <b v-if="c.riftBest">floor {{ c.riftBest.floor }} in {{ fmt(c.riftBest.time) }}</b>
        <span v-else>none yet</span>
      </p>
      <ol v-if="Array.isArray(board) && board.length" class="board">
        <li v-for="(e, i) in board" :key="i">
          <span>{{ e.name }}</span><b>floor {{ e.floor }}</b
          ><small>{{ fmt(e.time) }}</small>
        </li>
      </ol>
      <p v-else class="dim">
        {{
          board === 'loading'
            ? 'Loading leaderboard…'
            : board
              ? 'No runs on the board yet.'
              : 'Leaderboard offline.'
        }}
      </p>
    </template>

    <footer>
      <button class="px-button go" :disabled="locked" @click="enter">
        {{
          locked
            ? `Opens at level ${RIFT.minLevel}`
            : sigil
              ? `Enter with ${sigilName(c.sigils.find((s) => s.id === sigil)!)}`
              : 'Enter'
        }}
      </button>
    </footer>
  </section>
</template>

<style scoped>
.gate {
  position: fixed;
  left: 50%;
  top: 50px;
  transform: translateX(-50%);
  width: 440px;
  max-width: var(--vw, 100vw);
  max-height: calc(var(--vh, 100vh) - 120px);
  overflow-y: auto;
  font-size: 13px;
}
header {
  display: flex;
  align-items: center;
  gap: 10px;
}
header .px-title {
  flex: 1;
}
h3 {
  margin: 10px 0 4px;
  font: 13px var(--font-title);
  color: var(--ink-gold);
}
h3 small {
  font: 11px var(--font-body);
  color: var(--ink-dim);
}
.lore,
.dim {
  color: var(--ink-dim);
  margin: 4px 0;
}
.tier {
  display: flex;
  align-items: center;
  gap: 10px;
}
.tier b {
  flex: 1;
  text-align: center;
  font: 14px var(--font-title);
  color: var(--ink);
}
.mods {
  margin: 6px 0 0;
  line-height: 1.35;
}
.sigils {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.sigil {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}
.sigil img {
  width: 13px;
  height: 13px;
}
.sigil-text {
  margin: 4px 0;
  padding-left: 18px;
}
.board {
  margin: 4px 0;
  padding-left: 22px;
}
.board li span {
  display: inline-block;
  width: 150px;
}
.board li b {
  display: inline-block;
  width: 70px;
  color: var(--ink-gold);
  font-weight: normal;
}
.board li small {
  color: var(--ink-dim);
}
footer {
  margin-top: 12px;
  display: flex;
  justify-content: flex-end;
}
.go {
  min-width: 120px;
}
</style>
