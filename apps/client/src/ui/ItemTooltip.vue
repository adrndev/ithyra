<script setup lang="ts">
import { computed } from 'vue'
import type { Item } from '@ithyra/shared'
import { itemLines, rarityColor, type Line } from './itemText'

const props = defineProps<{
  item: Item
  x: number
  y: number
  sets: Record<string, number>
  compare?: Line[]
}>()
const lines = computed(() => itemLines(props.item, props.sets))
// Keep the tooltip on screen: flip left/up near the right/bottom edges.
const style = computed(() => ({
  left: `${props.x > window.innerWidth - 300 ? props.x - 290 : props.x + 16}px`,
  top: `${Math.min(props.y, window.innerHeight - 320)}px`,
  borderColor: rarityColor(props.item),
}))
</script>

<template>
  <div class="tooltip" :style="style" role="tooltip">
    <div
      v-for="(l, i) in lines"
      :key="i"
      :class="l.cls"
      :style="l.cls === 'name' ? { color: rarityColor(item) } : {}"
    >
      {{ l.text }}
    </div>
    <template v-if="compare">
      <div class="sep">If equipped:</div>
      <div v-if="!compare.length" class="off">No stat change</div>
      <div v-for="(l, i) in compare" :key="'c' + i" :class="l.cls">{{ l.text }}</div>
    </template>
  </div>
</template>

<style scoped>
.tooltip {
  position: fixed;
  z-index: 50;
  width: 270px;
  padding: 8px 10px;
  background: rgba(14, 10, 18, 0.96);
  border: 2px solid;
  font: 12px/1.45 monospace;
  color: #d8d0c0;
  pointer-events: none;
}
.name {
  font-size: 14px;
  font-weight: bold;
}
.sub {
  color: #8a8090;
  margin-bottom: 4px;
}
.big {
  font-size: 13px;
  color: #fff;
}
.implicit {
  color: #b0a8b8;
}
.affix {
  color: #8ab4ff;
}
.power {
  color: #ff9a2e;
  font-style: italic;
  margin-top: 4px;
}
.set {
  color: #3fdc9e;
}
.off {
  color: #605868;
}
.sep {
  margin-top: 6px;
  border-top: 1px solid #3a3040;
  padding-top: 4px;
  color: #8a8090;
}
.up {
  color: #6fe06a;
}
.down {
  color: #ff6a5a;
}
</style>
