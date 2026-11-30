<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  BASES,
  CHARM_PRICE,
  hasMats,
  MATERIALS,
  MAX_TOOL,
  maxSockets,
  reforgeCost,
  socketCost,
  STAT_LABELS,
  TOOL_NAMES,
  toolCost,
  UNSOCKET_GOLD,
  type Tool,
  owns,
  shopCompanions,
  TRAITS,
  type CompanionDef,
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
  companions: 'Companions',
  craft: 'Crafting', // shown by CraftPanel, never here
}
const stock = computed(() => {
  void store.char // re-read when the character (gold, bag) changes
  return [...gameApi().stock]
})
// Companion shop: whatever the NPC we talked to sells, priced in its own currency.
const forSale = computed(() => shopCompanions(store.vendor ?? ''))
const CURRENCY_ICON = { gold: 'gold', scrap: 'scrap', shards: 'shard' } as const
const src = (d: CompanionDef) => d.source as Extract<CompanionDef['source'], { kind: 'shop' }>
const currency = (d: CompanionDef) => src(d).currency
const price = (d: CompanionDef) => src(d).price
const wallet = (d: CompanionDef) =>
  currency(d) === 'gold' ? c.value.gold : currency(d) === 'scrap' ? c.value.scrap : c.value.shards
/** Cut gems in the pouch, for empty sockets. */
const gems = computed(() =>
  Object.keys(MATERIALS).filter(
    (m) => MATERIALS[m]!.kind === 'gem' && (c.value.materials[m] ?? 0) > 0,
  ),
)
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
        <span v-if="screen === 'smith' || screen === 'companions'"
          ><img :src="iconUrl('scrap')" alt="" />{{ c.scrap }} scrap</span
        >
        <span v-if="screen === 'companions'"
          ><img :src="iconUrl('shard')" alt="" />{{ c.shards }} shards</span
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
              <h4>Sockets</h4>
              <div class="sockets">
                <button
                  v-for="(g, si) in pickedItem.sockets ?? []"
                  :key="si"
                  class="px-slot sock"
                  :title="
                    g ? `${MATERIALS[g]!.name}: take out (${UNSOCKET_GOLD} gold)` : 'Empty socket'
                  "
                  @click="g && gameApi().removeGem(picked!, si)"
                >
                  <img v-if="g" :src="iconUrl(MATERIALS[g]!.icon)" alt="" />
                </button>
                <button
                  v-if="(pickedItem.sockets?.length ?? 0) < maxSockets(BASES[pickedItem.base].slot)"
                  class="px-button"
                  :disabled="
                    c.gold < socketCost(pickedItem).gold || c.scrap < socketCost(pickedItem).scrap
                  "
                  @click="gameApi().addSocket(picked!)"
                >
                  Add socket · {{ socketCost(pickedItem).gold }}g
                  {{ socketCost(pickedItem).scrap }} scrap
                </button>
              </div>
              <div v-if="pickedItem.sockets?.includes(null) && gems.length" class="gems">
                <button
                  v-for="g in gems"
                  :key="g"
                  class="px-button"
                  :title="`Set ${MATERIALS[g]!.name}`"
                  @click="gameApi().insertGem(picked!, pickedItem.sockets!.indexOf(null), g)"
                >
                  <img :src="iconUrl(MATERIALS[g]!.icon)" alt="" />{{ c.materials[g] }}
                </button>
              </div>
              <template v-if="pickedItem.affixes.length && !pickedItem.legendary">
                <h4>
                  Reforge · {{ reforgeCost(pickedItem).gold }}g
                  {{ reforgeCost(pickedItem).scrap }} scrap
                </h4>
                <div class="affixes">
                  <button
                    v-for="(af, ai) in pickedItem.affixes"
                    :key="ai"
                    class="px-button"
                    :disabled="
                      c.gold < reforgeCost(pickedItem).gold ||
                      c.scrap < reforgeCost(pickedItem).scrap
                    "
                    @click="gameApi().reforge(picked!, ai)"
                  >
                    {{ STAT_LABELS[af.stat].replace('{v}', String(af.value)) }}
                  </button>
                </div>
              </template>
            </div>
          </div>
          <p v-else class="hint">
            Pick an item: upgrade, socket gems, reforge an affix, or salvage it into scrap.
          </p>
          <div class="px-divider" />
          <h3>Tools</h3>
          <div v-for="(tier, t) in c.tools" :key="t" class="tool">
            <span>{{ TOOL_NAMES[t as Tool] }} {{ tier }}</span>
            <template v-if="tier < MAX_TOOL">
              <small
                >{{ toolCost(tier).gold }}g ·
                {{
                  Object.entries(toolCost(tier).mats)
                    .map(([m, n]) => `${n} ${MATERIALS[m]!.name}`)
                    .join(', ')
                }}</small
              >
              <button
                class="px-button"
                :disabled="c.gold < toolCost(tier).gold || !hasMats(c, toolCost(tier).mats)"
                @click="gameApi().upgradeTool(t as Tool)"
              >
                Upgrade
              </button>
            </template>
            <small v-else>Masterwork</small>
          </div>
        </template>

        <template v-else-if="screen === 'companions'">
          <h3>Companions for sale</h3>
          <div v-for="[id, d] in forSale" :key="id" class="merc">
            <img class="face" :src="iconUrl(d.portrait)" alt="" />
            <div class="who">
              <b>{{ d.name }}</b>
              <small>{{ d.title }} · {{ d.move === 'fly' ? 'flies' : 'walks' }}</small>
              <div class="traits">
                <span v-for="t in d.traits" :key="t" class="trait" :title="TRAITS[t].desc">{{
                  TRAITS[t].name
                }}</span>
              </div>
              <small class="aura">Grows your {{ d.auraDesc }}</small>
            </div>
            <button
              class="px-button"
              :disabled="owns(c, id) || wallet(d) < price(d)"
              @click="gameApi().buyCompanion(id)"
            >
              <template v-if="owns(c, id)">Owned</template>
              <template v-else
                ><img :src="iconUrl(CURRENCY_ICON[currency(d)])" alt="" />{{ price(d) }}</template
              >
            </button>
          </div>
          <p class="hint">U opens your collection: bonuses, gear, talents, gifts.</p>
        </template>

        <template v-else>
          <h3>Stash</h3>
          <ItemGrid :items="c.stash" :cols="5" @use="useStash" />
        </template>
      </div>
      <div v-if="screen !== 'companions'" class="bag">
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
h4 {
  margin: 8px 0 2px;
  font: 11px var(--font-title);
  color: var(--ink-dim);
}
.sockets,
.gems,
.affixes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}
.sock {
  width: 40px;
  height: 40px;
  padding: 0;
  cursor: pointer;
}
.tool {
  display: grid;
  grid-template-columns: 110px 1fr auto;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}
.tool small {
  color: var(--ink-dim);
  font-size: 12px;
}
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
.aura {
  color: #9fe8b0;
}
.town {
  position: fixed;
  left: 50%;
  top: 40px;
  transform: translateX(-50%);
  max-height: calc(var(--vh, 100vh) - 140px);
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
