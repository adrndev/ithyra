<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CHARM_PRICE,
  COMPANION_CLASSES,
  PARTY_SIZE,
  TRAITS,
  EQUIP_SLOTS,
  itemTitle,
  itemValue,
  MAX_UPGRADE,
  POTION_PRICE,
  scrapFor,
  sellPrice,
  upgradeCost,
  type Item,
  type ItemLoc,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'
import ItemGrid from './ItemGrid.vue'

/** Shop, forge and stash share one panel: the town service on the left, your bag on the right. */
const store = useGameStore()
const c = computed(() => store.char!)
const screen = computed(() => store.screen!)
const TITLES = {
  shop: "Tobin's Wares",
  smith: "Brunhild's Forge",
  stash: 'Stash',
  tavern: 'The Sleepy Lantern',
}
const stock = computed(() => {
  void store.char // re-read when the character (gold, bag) changes
  return [...gameApi().stock]
})
const equipped = computed(() => EQUIP_SLOTS.map((s) => c.value.equipment[s] ?? null))

// Forge: pick an item (bag or equipped) to upgrade or salvage.
const picked = ref<ItemLoc | null>(null)
const pickedItem = computed<Item | null>(() => {
  const p = picked.value
  if (!p) return null
  return ('bag' in p ? c.value.bag[p.bag] : c.value.equipment[p.equip]) ?? null
})
const cost = computed(() => (pickedItem.value ? upgradeCost(pickedItem.value) : null))
const canUpgrade = computed(
  () =>
    !!pickedItem.value &&
    (pickedItem.value.upgrade ?? 0) < MAX_UPGRADE &&
    c.value.scrap >= cost.value!.scrap &&
    c.value.gold >= cost.value!.gold,
)

function useBag(i: number) {
  if (screen.value === 'shop') gameApi().sell(i)
  else if (screen.value === 'stash') {
    const free = c.value.stash.indexOf(null)
    if (free >= 0) gameApi().stashMove({ bag: i }, { stash: free })
  } else picked.value = { bag: i }
}
function useStash(i: number) {
  const free = c.value.bag.indexOf(null)
  if (free >= 0) gameApi().stashMove({ stash: i }, { bag: free })
}
function salvage() {
  const p = picked.value
  if (p && 'bag' in p) gameApi().salvage(p.bag)
  picked.value = null
}
const close = () => (store.screen = null)
</script>

<template>
  <section class="town px-panel" :aria-label="TITLES[screen]">
    <header>
      <div class="px-title">
        <span>{{ TITLES[screen] }}</span>
      </div>
      <div class="purse">
        <span><img :src="iconUrl('gold')" alt="" />{{ c.gold }}</span>
        <span v-if="screen === 'smith'"
          ><img :src="iconUrl('scrap')" alt="" />{{ c.scrap }} scrap</span
        >
      </div>
      <button class="px-btn close" aria-label="Close" @click="close" />
    </header>
    <div class="cols">
      <div class="service">
        <template v-if="screen === 'shop'">
          <h3>For sale</h3>
          <ItemGrid
            :items="stock"
            :cols="4"
            :note="(it) => `Buy: ${itemValue(it)} gold`"
            @use="gameApi().buy($event)"
          />
          <button
            class="buy-potion"
            :disabled="c.gold < POTION_PRICE"
            @click="gameApi().buyPotion()"
          >
            <img :src="iconUrl('potion')" alt="" /> Health potion · {{ POTION_PRICE }} gold
          </button>
          <button
            class="buy-potion"
            :disabled="c.gold < CHARM_PRICE"
            title="Tames a weakened slime or boar (press G next to it)"
            @click="gameApi().buyCharm()"
          >
            <img :src="iconUrl('charm')" alt="" /> Taming Charm · {{ CHARM_PRICE }} gold ({{
              c.charms
            }}
            owned)
          </button>
          <h3>Buy back</h3>
          <ItemGrid
            v-if="c.buyback.length"
            :items="c.buyback"
            :cols="4"
            :note="(it) => `Buy back: ${sellPrice(it)} gold`"
            @use="gameApi().buyBack($event)"
          />
          <p v-else class="hint">Items you sell show up here.</p>
        </template>

        <template v-else-if="screen === 'smith'">
          <h3>Equipped</h3>
          <ItemGrid
            :items="equipped"
            :cols="4"
            :selected="picked && 'equip' in picked ? EQUIP_SLOTS.indexOf(picked.equip) : null"
            @pick="picked = { equip: EQUIP_SLOTS[$event]! }"
            @use="picked = { equip: EQUIP_SLOTS[$event]! }"
          />
          <div class="px-divider" />
          <div v-if="pickedItem" class="work">
            <div class="px-slot"><img :src="iconUrl(pickedItem.base)" alt="" /></div>
            <div>
              <div class="name">{{ itemTitle(pickedItem) }}</div>
              <div v-if="(pickedItem.upgrade ?? 0) < MAX_UPGRADE" class="hint">
                Upgrade to +{{ (pickedItem.upgrade ?? 0) + 1 }}: {{ cost!.scrap }} scrap ·
                {{ cost!.gold }} gold (+10% stats)
              </div>
              <div v-else class="hint">Fully upgraded.</div>
              <div class="actions">
                <button class="act" :disabled="!canUpgrade" @click="gameApi().upgrade(picked!)">
                  <img :src="iconUrl('anvil')" alt="" /> Upgrade
                </button>
                <button v-if="picked && 'bag' in picked" class="act danger" @click="salvage">
                  <img :src="iconUrl('scrap')" alt="" /> Salvage (+{{ scrapFor(pickedItem) }})
                </button>
              </div>
            </div>
          </div>
          <p v-else class="hint">
            Pick an item: upgrade gear with scrap, or salvage bag items into scrap.
          </p>
        </template>

        <template v-else-if="screen === 'tavern'">
          <h3>Looking for work</h3>
          <div v-for="(m, i) in c.tavern.list" :key="m.id" class="merc">
            <img class="face" :src="iconUrl(COMPANION_CLASSES[m.cls].portrait)" alt="" />
            <div class="who">
              <b>{{ m.name }}</b>
              <small>Lv {{ m.level }} {{ COMPANION_CLASSES[m.cls].name }}</small>
              <div class="traits">
                <span
                  v-for="t in m.traits"
                  :key="t"
                  class="trait"
                  :class="{ bad: t === 'frail' || t === 'clumsy' }"
                  :title="TRAITS[t].desc"
                  >{{ TRAITS[t].name }}</span
                >
              </div>
            </div>
            <button class="px-button" :disabled="c.gold < (m.cost ?? 0)" @click="gameApi().hire(i)">
              <img :src="iconUrl('gold')" alt="" />{{ m.cost }}
            </button>
          </div>
          <p v-if="!c.tavern.list.length" class="hint">
            Everyone signed on. New faces come at dawn.
          </p>
        </template>

        <template v-else>
          <h3>Stash</h3>
          <ItemGrid :items="c.stash" :cols="5" @use="useStash" />
        </template>
      </div>
      <div v-if="screen === 'tavern'" class="bag">
        <h3>Your company · party {{ c.party.length }} / {{ PARTY_SIZE }}</h3>
        <div v-for="m in c.companions" :key="m.id" class="merc">
          <img class="face" :src="iconUrl(COMPANION_CLASSES[m.cls].portrait)" alt="" />
          <div class="who">
            <b>{{ m.name }}</b>
            <small>Lv {{ m.level }} {{ COMPANION_CLASSES[m.cls].name }}</small>
          </div>
          <button
            class="px-button"
            :class="{ on: c.party.includes(m.id) }"
            :disabled="!c.party.includes(m.id) && c.party.length >= PARTY_SIZE"
            @click="gameApi().toggleParty(m.id)"
          >
            {{ c.party.includes(m.id) ? 'In party' : 'Rest' }}
          </button>
          <button v-if="!m.story" class="px-button" @click="gameApi().dismiss(m.id)">
            Dismiss
          </button>
        </div>
        <p v-if="!c.companions.length" class="hint">Hire someone to start your company.</p>
        <p class="hint">U opens the company sheet: gear, tactics, talents, gifts.</p>
      </div>
      <div v-else class="bag">
        <h3>Your bag</h3>
        <ItemGrid
          :items="c.bag"
          :cols="5"
          :selected="picked && 'bag' in picked ? picked.bag : null"
          :note="
            screen === 'shop'
              ? (it) => `Sell: ${sellPrice(it)} gold`
              : screen === 'smith'
                ? (it) => `Salvage: ${scrapFor(it)} scrap`
                : undefined
          "
          @pick="screen === 'smith' && (picked = { bag: $event })"
          @use="useBag"
        />
        <p class="hint">
          {{
            screen === 'shop'
              ? 'Right-click to buy or sell'
              : screen === 'stash'
                ? 'Right-click to move'
                : 'Click to pick'
          }}
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.merc {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  min-width: 300px;
}
.face {
  width: 48px;
  height: 48px;
  image-rendering: pixelated;
  border: 2px solid #7a4e10;
}
.who {
  display: grid;
  flex: 1;
}
.who small {
  color: var(--ink-dim);
  font-size: 12px;
}
.traits {
  display: flex;
  gap: 4px;
}
.trait {
  padding: 0 4px;
  background: #1e3a28;
  color: #9fe8b0;
  font-size: 12px;
}
.trait.bad {
  background: #3a1e24;
  color: #ff9a9a;
}
.town {
  position: fixed;
  left: 50%;
  top: 40px;
  transform: translateX(-50%);
  max-height: calc(100vh - 140px);
  overflow-y: auto;
  font-size: 14px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.purse {
  display: flex;
  gap: 14px;
  font-weight: 600;
  color: var(--ink-gold);
}
.purse span,
.buy-potion,
.act {
  display: flex;
  align-items: center;
  gap: 6px;
}
.purse img,
.buy-potion img,
.act img {
  width: 24px;
  height: 24px;
  object-fit: contain;
  image-rendering: pixelated;
}
.cols {
  display: flex;
  gap: 20px;
}
h3 {
  margin: 10px 0 4px;
  font: 13px var(--font-title);
  color: var(--ink-gold);
}
.hint {
  color: var(--ink-dim);
  font-size: 13px;
  max-width: 260px;
}
.buy-potion,
.act {
  margin-top: 8px;
  padding: 4px 10px;
  background: #2e2440;
  border: 2px solid #7a4e10;
  color: var(--ink);
  font: 14px var(--font-body);
  cursor: pointer;
}
.buy-potion:hover:not(:disabled),
.act:hover:not(:disabled) {
  border-color: #ffe08a;
  color: var(--ink-gold);
}
button:disabled {
  opacity: 0.45;
  cursor: default;
}
.act.danger {
  border-color: #8a2030;
}
.work {
  display: flex;
  gap: 10px;
  max-width: 300px;
}
.name {
  font-weight: 600;
}
.actions {
  display: flex;
  gap: 8px;
}
</style>
