<script setup lang="ts">
import { computed } from 'vue'
import { progressText, type QuestDef } from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'

const store = useGameStore()
const groups = computed(() => {
  const log = store.char!.quests
  const mine = gameApi().questDefs.filter((q) => log[q.id] && log[q.id]!.status !== 'done')
  const done = gameApi().questDefs.filter((q) => log[q.id]?.status === 'done').length
  return {
    sections: [
      ['Main story', mine.filter((q) => q.kind === 'main')],
      ['Side quests', mine.filter((q) => q.kind === 'side')],
      ['Bounties', mine.filter((q) => q.kind === 'bounty')],
    ] as [string, QuestDef[]][],
    done,
  }
})
</script>

<template>
  <aside class="journal px-panel" aria-label="Quest journal">
    <header>
      <div class="px-title"><span>Journal</span></div>
      <button class="px-btn close" aria-label="Close journal" @click="store.journal = false" />
    </header>
    <template v-for="[title, list] in groups.sections" :key="title">
      <h3>{{ title }}</h3>
      <p v-if="!list.length" class="hint">
        Nothing here. Look for <img :src="iconUrl('marker_quest')" alt="!" /> in town.
      </p>
      <div v-for="q in list" :key="q.id" class="quest">
        <img
          :src="
            iconUrl(
              store.char!.quests[q.id]!.status === 'complete' ? 'marker_turnin' : 'marker_quest',
            )
          "
          alt=""
        />
        <div>
          <div class="name">{{ q.name }}</div>
          <div class="obj" :class="{ ready: store.char!.quests[q.id]!.status === 'complete' }">
            {{ progressText(q, store.char!.quests[q.id]!) }}
          </div>
        </div>
      </div>
    </template>
    <div class="px-divider" />
    <p class="hint">{{ groups.done }} {{ groups.done === 1 ? 'quest' : 'quests' }} completed</p>
  </aside>
</template>

<style scoped>
.journal {
  position: fixed;
  left: 10px;
  top: 40px;
  width: 360px;
  max-height: calc(var(--vh, 100vh) - 140px);
  overflow-y: auto;
  font-size: 14px;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
h3 {
  margin: 10px 0 4px;
  font: 13px var(--font-title);
  color: var(--ink-gold);
}
.quest {
  display: flex;
  gap: 8px;
  margin: 4px 0;
}
.quest img,
.hint img {
  width: 10px;
  height: 18px;
  object-fit: contain;
  image-rendering: pixelated;
}
.name {
  font-weight: 600;
}
.obj {
  color: var(--ink-dim);
}
.obj.ready {
  color: #7fe07a;
}
.hint {
  color: var(--ink-dim);
  font-size: 13px;
}
</style>
