<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Item } from '@ithyra/shared'
import { useGameStore } from '../stores/game'
import { iconUrl } from './icons'
import { rarityColor } from './itemText'
import ItemTooltip from './ItemTooltip.vue'

/** A grid of item slots with tooltips; double/right-click "uses" an item (buy, sell, move...). */
const props = defineProps<{
  items: (Item | null)[]
  cols: number
  /** Tooltip footer per item, e.g. a price. */
  note?: (it: Item) => string
  selected?: number | null
}>()
const emit = defineEmits<{ use: [i: number]; pick: [i: number] }>()
const store = useGameStore()
const hover = ref<{ item: Item; x: number; y: number; note?: string } | null>(null)
const sets = computed(() => {
  const n: Record<string, number> = {}
  for (const it of Object.values(store.char?.equipment ?? {}))
    if (it?.set) n[it.set.id] = (n[it.set.id] ?? 0) + 1
  return n
})
function show(e: MouseEvent, it: Item | null) {
  hover.value = it ? { item: it, x: e.clientX, y: e.clientY, note: props.note?.(it) } : null
}
const move = (e: MouseEvent) =>
  hover.value && Object.assign(hover.value, { x: e.clientX, y: e.clientY })
function use(i: number) {
  emit('use', i)
  hover.value = null
}
// Touch has no right-click/double-click: first tap shows the tooltip, a second tap on it uses.
let lastTap = { i: -1, t: 0 }
function tap(e: PointerEvent, i: number, it: Item | null) {
  if (e.pointerType !== 'touch') return
  const again = lastTap.i === i && performance.now() - lastTap.t < 1500
  lastTap = { i, t: performance.now() }
  if (again && it) use(i)
  else show(e, it)
}
</script>

<template>
  <div class="grid" :style="{ gridTemplateColumns: `repeat(${cols}, 52px)` }" @mousemove="move">
    <div
      v-for="(it, i) in items"
      :key="i"
      class="px-slot"
      :class="{ sel: selected === i }"
      @mouseenter="show($event, it)"
      @mouseleave="hover = null"
      @click="it && emit('pick', i)"
      @pointerup="tap($event, i, it)"
      @dblclick="it && use(i)"
      @contextmenu.prevent="it && use(i)"
    >
      <template v-if="it">
        <img :src="iconUrl(it.base)" :alt="it.name" />
        <div class="rarity" :style="{ '--c': rarityColor(it) }" />
        <span v-if="it.upgrade" class="up">+{{ it.upgrade }}</span>
      </template>
    </div>
    <ItemTooltip v-if="hover" v-bind="hover" :sets="sets" />
  </div>
</template>

<style scoped>
.grid {
  display: grid;
}
.sel {
  filter: brightness(1.4) drop-shadow(0 0 4px #ffe08a);
}
.up {
  position: absolute;
  right: -8px;
  bottom: -9px;
  font: 600 13px var(--font-body);
  color: #7fe07a;
  text-shadow: 2px 2px 0 #1b1420;
}
</style>
