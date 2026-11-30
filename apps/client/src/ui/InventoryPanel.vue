<script setup lang="ts">
import { computed, ref } from 'vue'
import { RARITIES, type EquipSlot, type Item, type ItemLoc, type Rarity } from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'
import { rarityColor, statDiff, type Line } from './itemText'
import ItemTooltip from './ItemTooltip.vue'

const store = useGameStore()
const char = computed(() => store.char!)
const hover = ref<{ item: Item; x: number; y: number; compare?: Line[] } | null>(null)
const filter = ref<Rarity>('common')

const SLOT_LABEL: Record<EquipSlot, string> = {
  head: 'Helm',
  amulet: 'Amulet',
  lantern: 'Lantern',
  mainHand: 'Weapon',
  chest: 'Armor',
  offHand: 'Shield',
  gloves: 'Gloves',
  belt: 'Belt',
  ring1: 'Ring',
  legs: 'Legs',
  boots: 'Boots',
  ring2: 'Ring',
}
// Paper-doll order, 3 columns.
const LAYOUT: EquipSlot[] = [
  'amulet',
  'head',
  'lantern',
  'mainHand',
  'chest',
  'offHand',
  'gloves',
  'belt',
  'ring1',
  'ring2',
  'legs',
  'boots',
]

const equippedSets = computed(() => {
  const n: Record<string, number> = {}
  for (const it of Object.values(char.value.equipment))
    if (it?.set) n[it.set.id] = (n[it.set.id] ?? 0) + 1
  return n
})

function show(e: MouseEvent, item: Item | null | undefined, bagIndex?: number) {
  if (!item) return (hover.value = null)
  const compare =
    bagIndex !== undefined ? statDiff(store.stats!, gameApi().previewEquip(bagIndex)) : undefined
  hover.value = { item, x: e.clientX, y: e.clientY, compare }
}
const move = (e: MouseEvent) =>
  hover.value && Object.assign(hover.value, { x: e.clientX, y: e.clientY })

function drag(e: DragEvent, loc: ItemLoc) {
  e.dataTransfer!.setData('text/plain', JSON.stringify(loc))
  hover.value = null
}
function drop(e: DragEvent, to: ItemLoc | 'discard') {
  const from = JSON.parse(e.dataTransfer!.getData('text/plain') || 'null') as ItemLoc | null
  if (!from) return
  if (to === 'discard') gameApi().discard(from)
  else gameApi().moveItem(from, to)
}
const useBag = (i: number) => {
  gameApi().equipFromBag(i)
  hover.value = null
}
const useSlot = (s: EquipSlot) => {
  gameApi().unequip(s)
  hover.value = null
}
const setFilter = () => gameApi().setLootFilter(filter.value)
</script>

<template>
  <aside class="panel" aria-label="Inventory" @mousemove="move">
    <header>
      Inventory <button aria-label="Close inventory" @click="store.inventory = false">×</button>
    </header>
    <div class="doll">
      <div
        v-for="s in LAYOUT"
        :key="s"
        class="cell"
        :class="{ filled: char.equipment[s] }"
        :style="
          char.equipment[s] ? { outline: `2px solid ${rarityColor(char.equipment[s]!)}` } : {}
        "
        :draggable="!!char.equipment[s]"
        @dragstart="drag($event, { equip: s })"
        @dragover.prevent
        @drop="drop($event, { equip: s })"
        @mouseenter="show($event, char.equipment[s])"
        @mouseleave="hover = null"
        @dblclick="useSlot(s)"
        @contextmenu.prevent="useSlot(s)"
      >
        <img v-if="char.equipment[s]" :src="iconUrl(char.equipment[s]!.base)" alt="" />
        <span v-else class="slot-label">{{ SLOT_LABEL[s] }}</span>
      </div>
    </div>
    <div class="bag">
      <div
        v-for="(it, i) in char.bag"
        :key="i"
        class="cell"
        :style="it ? { outline: `2px solid ${rarityColor(it)}` } : {}"
        :draggable="!!it"
        @dragstart="drag($event, { bag: i })"
        @dragover.prevent
        @drop="drop($event, { bag: i })"
        @mouseenter="show($event, it, i)"
        @mouseleave="hover = null"
        @dblclick="useBag(i)"
        @contextmenu.prevent="useBag(i)"
      >
        <img v-if="it" :src="iconUrl(it.base)" :alt="it.name" />
      </div>
    </div>
    <footer>
      <span class="gold">● {{ char.gold }} gold</span>
      <label>
        Labels
        <select v-model="filter" @change="setFilter">
          <option v-for="r in RARITIES" :key="r" :value="r">{{ r }}+</option>
        </select>
      </label>
      <div class="discard" @dragover.prevent @drop="drop($event, 'discard')">
        Drop here to discard
      </div>
    </footer>
    <p class="hint">Double/right-click to equip or unequip · drag to move</p>
    <ItemTooltip v-if="hover" v-bind="hover" :sets="equippedSets" />
  </aside>
</template>

<style scoped>
.panel {
  position: fixed;
  right: 12px;
  top: 44px;
  max-height: calc(100vh - 120px);
  overflow-y: auto;
  padding: 4px;
  border: 16px solid transparent;
  border-image: var(--frame-panel) 8 fill / 16px stretch;
  image-rendering: pixelated;
  color: #e8e0c8;
  font: 12px monospace;
}
header {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
  margin-bottom: 8px;
  color: #e8c890;
}
header button {
  background: none;
  border: none;
  color: inherit;
  font-size: 16px;
  cursor: pointer;
}
.doll {
  display: grid;
  grid-template-columns: repeat(3, 48px);
  gap: 2px;
  justify-content: center;
  margin-bottom: 10px;
}
.bag {
  display: grid;
  grid-template-columns: repeat(8, 48px);
  gap: 2px;
}
.cell {
  position: relative;
  box-sizing: border-box;
  width: 48px;
  height: 48px;
  outline-offset: -2px;
  border: 8px solid transparent;
  border-image: var(--frame-slot) 4 fill / 8px stretch;
  image-rendering: pixelated;
  display: grid;
  place-items: center;
}
.cell img {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}
.slot-label {
  font-size: 9px;
  color: #5a4e64;
}
footer {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-top: 8px;
}
.gold {
  color: #ffd34a;
}
select {
  background: #1c1622;
  color: inherit;
  border: 1px solid #4a3a2a;
  font: inherit;
}
.discard {
  flex: 1;
  padding: 6px;
  text-align: center;
  border: 1px dashed #6a3a3a;
  color: #a06a6a;
}
.hint {
  margin: 6px 0 0;
  color: #6a6070;
  font-size: 10px;
}
</style>
