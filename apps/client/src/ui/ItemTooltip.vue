<script setup lang="ts">
import { computed } from 'vue'
import type { Item } from '@ithyra/shared'
import { itemLines, rarityColor, type Line } from './itemText'
import { iconUrl } from './icons'

const props = defineProps<{
  item: Item
  x: number
  y: number
  sets: Record<string, number>
  compare?: Line[]
  /** Extra line at the bottom (price, salvage yield...). */
  note?: string
}>()
const lines = computed(() => itemLines(props.item, props.sets))
const head = computed(() => lines.value.slice(0, 2))
const body = computed(() => lines.value.slice(2))
// Keep the tooltip on screen: flip left/up near the right/bottom edges.
const style = computed(() => ({
  left: `${props.x > window.innerWidth - 320 ? props.x - 310 : props.x + 18}px`,
  top: `${Math.min(props.y, window.innerHeight - 360)}px`,
}))
</script>

<template>
  <!-- Teleported: panels use transforms, which would clip and offset a fixed-position tooltip. -->
  <Teleport to="body">
    <div class="tooltip px-tooltip" :style="style" role="tooltip">
      <div class="head">
        <div class="px-slot">
          <img :src="iconUrl(item.base)" alt="" />
          <div class="rarity" :style="{ '--c': rarityColor(item) }" />
        </div>
        <div>
          <div class="name" :style="{ color: rarityColor(item) }">{{ head[0]!.text }}</div>
          <div class="sub">{{ head[1]!.text }}</div>
        </div>
      </div>
      <div class="px-divider" />
      <div v-for="(l, i) in body" :key="i" :class="l.cls">{{ l.text }}</div>
      <template v-if="compare">
        <div class="px-divider" />
        <div class="sub">If equipped</div>
        <div v-if="!compare.length" class="off">No stat change</div>
        <div v-for="(l, i) in compare" :key="'c' + i" :class="l.cls">{{ l.text }}</div>
      </template>
      <template v-if="note">
        <div class="px-divider" />
        <div class="note">{{ note }}</div>
      </template>
    </div>
  </Teleport>
</template>

<style scoped>
.tooltip {
  position: fixed;
  z-index: 50;
  width: 300px;
  font: 14px/1.4 var(--font-body);
  pointer-events: none;
}
.head {
  display: flex;
  gap: 8px;
  align-items: center;
}
.name {
  font: 600 16px var(--font-body);
}
.sub {
  color: var(--ink-dim);
  font-size: 13px;
}
.gem {
  color: #8ff0ff;
}
.big {
  font-size: 16px;
  color: #fff;
}
.implicit {
  color: #c8bcd8;
}
.affix {
  color: #8ab4ff;
}
.power {
  color: #ff9a2e;
  margin-top: 4px;
}
.set {
  color: #3fdc9e;
}
.off {
  color: #6a5e78;
}
.note {
  color: var(--ink-gold);
}
.up {
  color: #7fe07a;
}
.down {
  color: #ff6a5a;
}
</style>
