<script setup lang="ts">
import { computed } from 'vue'
import { progressText } from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'

/** Up to four quests in progress, under the minimap. */
const store = useGameStore()
const tracked = computed(() => {
  const log = store.char?.quests ?? {}
  return gameApi()
    .questDefs.filter((q) => log[q.id] && log[q.id]!.status !== 'done')
    .sort(
      (a, b) => Number(log[b.id]!.status === 'complete') - Number(log[a.id]!.status === 'complete'),
    )
    .slice(0, 4)
    .map((q) => ({ q, text: progressText(q, log[q.id]!), ready: log[q.id]!.status === 'complete' }))
})
</script>

<template>
  <div v-if="tracked.length" class="tracker" aria-label="Tracked quests">
    <div v-for="t in tracked" :key="t.q.id" class="row">
      <div class="name">{{ t.q.name }}</div>
      <div class="obj" :class="{ ready: t.ready }">{{ t.text }}</div>
    </div>
    <div class="hint">J journal</div>
  </div>
</template>

<style scoped>
.tracker {
  position: fixed;
  right: 14px;
  top: 290px;
  width: 240px;
  text-align: right;
  font-size: 14px;
  text-shadow: 2px 2px 0 #000;
  pointer-events: none;
}
.row {
  margin-bottom: 6px;
}
.name {
  font: 12px var(--font-title);
  color: var(--ink-gold);
}
.obj {
  color: var(--ink);
}
.obj.ready {
  color: #7fe07a;
}
.hint {
  font-size: 12px;
  color: var(--ink-dim);
}
</style>
