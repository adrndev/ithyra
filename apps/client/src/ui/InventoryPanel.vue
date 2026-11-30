<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  MATERIALS,
  RARITIES,
  type EquipSlot,
  type Item,
  type ItemLoc,
  type Rarity,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'
import { rarityColor, statDiff, type Line } from './itemText'
import ItemTooltip from './ItemTooltip.vue'

const store = useGameStore()
const char = computed(() => store.char!)
const hover = ref<{ item: Item; x: number; y: number; compare?: Line[] } | null>(null)
const filter = ref<Rarity>('common')

// Paper doll: [slot, grid column, grid row, ghost icon shown while empty].
const DOLL: [EquipSlot, number, number, string][] = [
  ['head', 2, 1, 'leather_cap'],
  ['amulet', 3, 1, 'bone_amulet'],
  ['lantern', 1, 1, 'tin_lantern'],
  ['mainHand', 1, 2, 'iron_sword'],
  ['chest', 2, 2, 'leather_vest'],
  ['offHand', 3, 2, 'wooden_shield'],
  ['gloves', 1, 3, 'leather_gloves'],
  ['belt', 2, 3, 'cord_belt'],
  ['ring1', 3, 3, 'copper_ring'],
  ['ring2', 3, 4, 'copper_ring'],
  ['legs', 2, 4, 'leather_pants'],
  ['boots', 1, 4, 'leather_boots'],
]

const equippedSets = computed(() => {
  const n: Record<string, number> = {}
  for (const it of Object.values(char.value.equipment))
    if (it?.set) n[it.set.id] = (n[it.set.id] ?? 0) + 1
  return n
})
const used = computed(() => char.value.bag.filter(Boolean).length)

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
/** Material pouch: everything with a count, in catalog order. */
const mats = computed(() =>
  Object.keys(MATERIALS).filter((id) => (char.value.materials[id] ?? 0) > 0),
)
// Touch: first tap shows the tooltip, a second tap on the same item equips it.
let lastTap = { i: -1, t: 0 }
function tapBag(e: PointerEvent, it: Item | null, i: number) {
  if (e.pointerType !== 'touch') return
  const again = lastTap.i === i && performance.now() - lastTap.t < 1500
  lastTap = { i, t: performance.now() }
  if (again && it) useBag(i)
  else show(e, it, i)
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
  <aside class="panel px-panel" aria-label="Inventory" @mousemove="move">
    <header>
      <div class="px-title"><span>Inventory</span></div>
      <button class="px-btn close" aria-label="Close inventory" @click="store.inventory = false" />
    </header>
    <div class="doll">
      <div
        v-for="[s, col, row, ghost] in DOLL"
        :key="s"
        class="px-slot equip"
        :style="{ gridColumn: col, gridRow: row }"
        :draggable="!!char.equipment[s]"
        @dragstart="drag($event, { equip: s })"
        @dragover.prevent
        @drop="drop($event, { equip: s })"
        @mouseenter="show($event, char.equipment[s])"
        @mouseleave="hover = null"
        @dblclick="useSlot(s)"
        @contextmenu.prevent="useSlot(s)"
      >
        <template v-if="char.equipment[s]">
          <img :src="iconUrl(char.equipment[s]!.base)" :alt="char.equipment[s]!.name" />
          <div class="rarity" :style="{ '--c': rarityColor(char.equipment[s]!) }" />
        </template>
        <img v-else :src="iconUrl(`ghost_${ghost}`)" :alt="`Empty ${s} slot`" class="ghost" />
      </div>
    </div>
    <div class="px-divider" />
    <div class="bagbar">
      <span>Bag {{ used }}/{{ char.bag.length }}</span>
      <label>
        Labels
        <select v-model="filter" class="px-select" @change="setFilter">
          <option v-for="r in RARITIES" :key="r" :value="r">{{ r }}+</option>
        </select>
      </label>
    </div>
    <div class="bag">
      <div
        v-for="(it, i) in char.bag"
        :key="i"
        class="px-slot"
        :draggable="!!it"
        @dragstart="drag($event, { bag: i })"
        @dragover.prevent
        @drop="drop($event, { bag: i })"
        @mouseenter="show($event, it, i)"
        @mouseleave="hover = null"
        @dblclick="useBag(i)"
        @contextmenu.prevent="useBag(i)"
        @pointerup="tapBag($event, it, i)"
      >
        <template v-if="it">
          <img :src="iconUrl(it.base)" :alt="it.name" />
          <div class="rarity" :style="{ '--c': rarityColor(it) }" />
        </template>
      </div>
    </div>
    <template v-if="mats.length">
      <div class="px-divider" />
      <div class="mats">
        <div v-for="id in mats" :key="id" class="px-slot mat" :title="MATERIALS[id]!.name">
          <img :src="iconUrl(MATERIALS[id]!.icon)" :alt="MATERIALS[id]!.name" />
          <span class="n">{{ char.materials[id] }}</span>
        </div>
      </div>
    </template>
    <footer>
      <span class="gold"><img :src="iconUrl('gold')" alt="" />{{ char.gold }}</span>
      <div class="discard" @dragover.prevent @drop="drop($event, 'discard')">
        Drop here to discard
      </div>
    </footer>
    <ItemTooltip v-if="hover" v-bind="hover" :sets="equippedSets" />
  </aside>
</template>

<style scoped>
.mats {
  display: grid;
  grid-template-columns: repeat(8, 44px);
  gap: 2px;
}
.mat {
  width: 44px;
  height: 44px;
}
.mat .n {
  position: absolute;
  right: -6px;
  bottom: -8px;
  font: 600 13px var(--font-body);
  color: #fff4dc;
  text-shadow: 2px 2px 0 #1b1420;
}
.panel {
  position: fixed;
  right: 10px;
  top: 40px;
  max-height: calc(var(--vh, 100vh) - 150px);
  overflow-y: auto;
  font-size: 14px;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.doll {
  display: grid;
  grid-template-columns: repeat(3, 52px);
  grid-template-rows: repeat(4, 52px);
  gap: 4px;
  justify-content: center;
}
.ghost {
  opacity: 0.9;
}
.bagbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
  color: var(--ink-dim);
}
.bag {
  display: grid;
  grid-template-columns: repeat(8, 52px);
  gap: 0;
}
footer {
  display: flex;
  gap: 10px;
  align-items: center;
  margin-top: 8px;
}
.gold {
  display: flex;
  align-items: center;
  gap: 4px;
  font-weight: 600;
  color: var(--ink-gold);
}
.gold img {
  width: 24px;
  height: 24px;
  image-rendering: pixelated;
}
.discard {
  flex: 1;
  padding: 6px;
  text-align: center;
  border: 2px dashed #6a2a2a;
  color: #b06a6a;
  font-size: 13px;
}
</style>
