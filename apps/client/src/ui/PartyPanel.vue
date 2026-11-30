<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  BOND_PERKS,
  bondToNext,
  canRankTalent,
  COMP_SLOTS,
  COMPANIONS,
  companionDef,
  followerMods,
  NPCS,
  QUESTS,
  talentTree,
  companionXpToNext,
  GIFT_BOND,
  MAX_BOND,
  STAT_LABELS,
  TALENT_MAX,
  TRAITS,
  type CompanionDef,
  type CompanionId,
  type CompSlot,
  type StatKey,
  type Item,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'
import ItemGrid from './ItemGrid.vue'
import ItemTooltip from './ItemTooltip.vue'

/** Company: the collection grid on the left; the picked companion's bonuses, gear and talents. */
const store = useGameStore()
const c = computed(() => store.char!)
const ALL = Object.keys(COMPANIONS) as CompanionId[]
const pickedId = ref<CompanionId>((c.value.party[0] as CompanionId) ?? ALL[0]!)
const def = computed(() => companionDef(pickedId.value))
/** The owned companion, or null while it's still locked. */
const comp = computed(() => c.value.companions.find((x) => x.id === pickedId.value) ?? null)
const owned = (id: string) => c.value.companions.some((x) => x.id === id)
const CURRENCY: Record<string, string> = { gold: 'gold', scrap: 'scrap', shards: 'Rift Shards' }
/** Where a locked companion comes from. */
function howToGet(d: CompanionDef): string {
  const s = d.source
  if (s.kind === 'quest') return `Quest: ${QUESTS.find((q) => q.id === s.quest)?.name ?? s.quest}`
  if (s.kind === 'shop')
    return `${NPCS[s.npc as keyof typeof NPCS].name} sells it for ${s.price} ${CURRENCY[s.currency]}`
  if (s.kind === 'tame') return `Tame a weakened ${s.unit} (G with a Taming Charm)`
  return s.from
}
const auraText = (d: CompanionDef) =>
  Object.entries(d.aura)
    .map(([k, v]) => STAT_LABELS[k as StatKey].replace('{v}', String(v)))
    .join(', ')
/** Everything the picked follower would give you, summed per stat. */
const bonuses = computed(() => {
  if (!comp.value) return []
  const sum: Partial<Record<StatKey, number>> = {}
  for (const m of followerMods(comp.value))
    for (const [k, v] of Object.entries(m))
      if (k !== 'skill') sum[k as StatKey] = (sum[k as StatKey] ?? 0) + (v as number)
  return Object.entries(sum)
    .filter(([, v]) => v)
    .map(([k, v]) => STAT_LABELS[k as StatKey].replace('{v}', String(Math.round(v * 10) / 10)))
})
const inParty = (id: string) => c.value.party.includes(id)
const SLOT_NAMES: Record<CompSlot, string> = {
  weapon: 'Weapon',
  armor: 'Armor',
  trinket1: 'Trinket',
  trinket2: 'Trinket',
}
const GHOST: Record<CompSlot, string> = {
  weapon: 'ghost_iron_sword',
  armor: 'ghost_leather_vest',
  trinket1: 'ghost_bone_amulet',
  trinket2: 'ghost_copper_ring',
}
/** Bag clicks either equip on the companion or hand the item over as a gift. */
const mode = ref<'equip' | 'gift'>('equip')
const tree = computed(() => (comp.value ? talentTree(comp.value) : null))
const talents = computed(() =>
  tree.value ? [0, 1].map((b) => tree.value!.talents.filter((t) => t.branch === b)) : [],
)
const hover = ref<{ item: Item; x: number; y: number } | null>(null)
function useBag(i: number) {
  if (!comp.value) return
  if (mode.value === 'equip') gameApi().equipCompanion(comp.value.id, i)
  else gameApi().gift(comp.value.id, i)
}
const pct = (a: number, b: number) => `${Math.min(100, (100 * a) / Math.max(1, b))}%`
</script>

<template>
  <section class="party px-panel" aria-label="Company">
    <header>
      <div class="px-title"><span>Company</span></div>
      <span class="hint">Followers walk with you and make you stronger</span>
      <button class="px-btn close" aria-label="Close" @click="store.party = false" />
    </header>
    <div class="cols">
      <!-- collection -->
      <div class="roster">
        <h3>Collected {{ c.companions.length }} / {{ ALL.length }}</h3>
        <div class="collection">
          <button
            v-for="id in ALL"
            :key="id"
            class="px-slot cell"
            :class="{ picked: id === pickedId, locked: !owned(id) }"
            :title="companionDef(id).name"
            @click="pickedId = id"
          >
            <img :src="iconUrl(companionDef(id).portrait)" alt="" />
            <img v-if="inParty(id)" class="tag" :src="iconUrl('bond_heart')" alt="Following" />
          </button>
        </div>
        <p class="hint">
          Up to two follow you. Taming Charms: {{ c.charms }} · Rift Shards: {{ c.shards }}
        </p>
      </div>

      <!-- sheet -->
      <div class="sheet">
        <div class="head">
          <img class="portrait" :class="{ locked: !comp }" :src="iconUrl(def.portrait)" alt="" />
          <div class="id">
            <div class="name">{{ def.name }}</div>
            <div class="hint">{{ def.title }} · {{ def.move === 'fly' ? 'flies' : 'walks' }}</div>
            <div class="traits">
              <span v-for="t in def.traits" :key="t" class="trait" :title="TRAITS[t].desc">{{
                TRAITS[t].name
              }}</span>
            </div>
          </div>
        </div>
        <template v-if="!comp">
          <h3>Not collected yet</h3>
          <p class="how">{{ howToGet(def) }}</p>
          <h3>Would give you</h3>
          <ul class="bonuses">
            <li>{{ auraText(def) }} per level</li>
            <li v-for="t in def.traits" :key="t">{{ TRAITS[t].desc }}</li>
          </ul>
        </template>
        <template v-else>
          <div class="level">
            <div class="px-badge">{{ comp.level }}</div>
            <div
              class="px-bar xp small"
              :title="`${comp.xp} / ${companionXpToNext(comp.level)} XP`"
            >
              <div class="fill" :style="{ width: pct(comp.xp, companionXpToNext(comp.level)) }" />
              <span class="label">{{ comp.xp }} / {{ companionXpToNext(comp.level) }}</span>
            </div>
          </div>
          <div class="level">
            <div class="bond-badge" :title="`Bond ${comp.bond} / ${MAX_BOND}`">
              <img :src="iconUrl('bond_heart')" alt="" /><b>{{ comp.bond }}</b>
            </div>
            <div
              class="px-bar bond small"
              :title="`Bond ${comp.bondXp} / ${bondToNext(comp.bond)}`"
            >
              <div
                class="fill"
                :style="{
                  width: comp.bond >= MAX_BOND ? '100%' : pct(comp.bondXp, bondToNext(comp.bond)),
                }"
              />
              <span class="label">Bond {{ comp.bond }} / {{ MAX_BOND }}</span>
            </div>
          </div>
          <ul class="perks">
            <li v-for="p in BOND_PERKS" :key="p.level" :class="{ got: comp.bond >= p.level }">
              Bond {{ p.level }}: {{ p.desc }}
            </li>
          </ul>
          <h3>Gives you</h3>
          <ul class="bonuses">
            <li v-for="b in bonuses" :key="b">{{ b }}</li>
          </ul>
          <p class="hint">Aura: {{ def.auraDesc }}, grows each level.</p>

          <h3>Gear</h3>
          <div class="gear">
            <div v-for="s in COMP_SLOTS" :key="s" class="gslot">
              <div
                class="px-slot equip"
                @click="comp.equipment[s] && gameApi().unequipCompanion(comp.id, s)"
                @mouseenter="
                  (e) =>
                    comp!.equipment[s] &&
                    (hover = { item: comp!.equipment[s]!, x: e.clientX, y: e.clientY })
                "
                @mouseleave="hover = null"
              >
                <img v-if="comp.equipment[s]" :src="iconUrl(comp.equipment[s]!.base)" alt="" />
                <img v-else class="ghost" :src="iconUrl(GHOST[s])" alt="" />
              </div>
              <small>{{ SLOT_NAMES[s] }}</small>
            </div>
          </div>

          <p class="hint">Half of each item's stats pass to you.</p>
          <div class="actions">
            <button
              class="px-button"
              :class="{ on: inParty(comp.id) }"
              @click="gameApi().toggleParty(comp.id)"
            >
              {{ inParty(comp.id) ? 'Following you' : 'Follow me' }}
            </button>
          </div>
        </template>
      </div>

      <!-- talents + bag -->
      <div v-if="comp && tree" class="side">
        <h3>
          Talents <span v-if="comp.points" class="pts">+{{ comp.points }}</span>
        </h3>
        <div class="tree">
          <div v-for="(branch, b) in talents" :key="b" class="branch">
            <div class="bname">{{ tree.branches[b] }}</div>
            <button
              v-for="t in branch"
              :key="t.id"
              class="px-button talent"
              :class="{
                on: (comp.talents[t.id] ?? 0) >= TALENT_MAX,
                ready: canRankTalent(comp, t.id),
              }"
              :disabled="!canRankTalent(comp, t.id)"
              :title="t.desc"
              @click="gameApi().rankTalent(comp.id, t.id)"
            >
              <span>{{ t.name }}</span>
              <small>{{ comp.talents[t.id] ?? 0 }}/{{ TALENT_MAX }} · {{ t.desc }}</small>
            </button>
          </div>
        </div>
        <div class="px-divider" />
        <div class="bagbar">
          <h3>Your bag</h3>
          <button class="px-button" :class="{ on: mode === 'equip' }" @click="mode = 'equip'">
            Equip
          </button>
          <button class="px-button" :class="{ on: mode === 'gift' }" @click="mode = 'gift'">
            <img :src="iconUrl('bond_heart')" alt="" /> Gift
          </button>
        </div>
        <ItemGrid
          :items="c.bag"
          :cols="6"
          :note="
            (it) =>
              mode === 'gift' ? `Gift: +${GIFT_BOND[it.rarity]} bond` : 'Right-click to equip'
          "
          @use="useBag"
        />
        <p class="hint">
          {{
            mode === 'equip'
              ? 'Weapons, chest armor, amulets and rings fit companions.'
              : 'Gifts are consumed. Rarer items build more bond.'
          }}
        </p>
      </div>
    </div>
    <ItemTooltip v-if="hover" :item="hover.item" :x="hover.x" :y="hover.y" :sets="{}" />
  </section>
</template>

<style scoped>
.collection {
  display: grid;
  grid-template-columns: repeat(4, 44px);
  gap: 2px;
}
.cell {
  position: relative;
  width: 44px;
  height: 44px;
  padding: 0;
  cursor: pointer;
}
.cell img {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}
.cell.locked img,
.portrait.locked {
  filter: grayscale(1) brightness(0.45);
}
.cell.picked {
  outline: 2px solid var(--ink-gold);
}
.cell .tag {
  position: absolute;
  right: -2px;
  top: -2px;
  width: 14px;
  height: 14px;
}
.how {
  color: var(--ink-gold);
  font-size: 13px;
  margin: 2px 0 6px;
}
.party {
  position: fixed;
  left: 50%;
  top: 36px;
  transform: translateX(-50%);
  max-height: calc(var(--vh, 100vh) - 130px);
  overflow-y: auto;
  font-size: 14px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.cols {
  display: flex;
  gap: 18px;
  margin-top: 6px;
}
h3 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 10px 0 4px;
  font: 13px var(--font-title);
  color: var(--ink-gold);
}
h3 img {
  width: 16px;
  height: 16px;
  image-rendering: pixelated;
}
.pts {
  color: #7dff8a;
}
.hint {
  color: var(--ink-dim);
  font-size: 13px;
  margin: 4px 0;
}
.roster {
  width: 190px;
}
.member {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 2px 4px;
  margin-bottom: 2px;
  background: none;
  border: none;
  color: var(--ink);
  font: 14px var(--font-body);
  text-align: left;
  cursor: pointer;
}
.member:hover,
.member.picked {
  background: #2e2440;
}
.member.picked {
  box-shadow: inset 2px 0 0 var(--ink-gold);
}
.face {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}
.who {
  display: grid;
  flex: 1;
}
.who small,
.pet small {
  color: var(--ink-dim);
  font-size: 12px;
}
.tag {
  width: 16px;
  image-rendering: pixelated;
}
.pet {
  display: grid;
  margin-bottom: 6px;
}
.sheet {
  width: 270px;
}
.head {
  display: flex;
  gap: 10px;
}
.portrait {
  width: 64px;
  height: 64px;
  image-rendering: pixelated;
  border: 2px solid #7a4e10;
}
.name {
  font: 16px var(--font-title);
  color: var(--ink-gold);
}
.traits {
  display: flex;
  flex-wrap: wrap;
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
.level {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
}
.level .px-bar {
  flex: 1;
}
.px-bar.small {
  height: 20px;
}
.bond-badge {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  position: relative;
}
.bond-badge img {
  position: absolute;
  width: 28px;
  image-rendering: pixelated;
}
.bond-badge b {
  position: relative;
  font: 600 13px var(--font-body);
  color: #fff;
  text-shadow: 1px 1px 0 #1b1420;
}
.perks {
  margin: 4px 0;
  padding-left: 16px;
  font-size: 12px;
  color: var(--ink-dim);
}
.perks .got {
  color: #ffb0c0;
}
.bonuses {
  margin: 2px 0;
  padding-left: 16px;
  font-size: 13px;
  color: #9fe8b0;
}
.gear {
  display: flex;
  gap: 6px;
}
.gslot {
  display: grid;
  justify-items: center;
}
.gslot small {
  font-size: 11px;
  color: var(--ink-dim);
}
.gslot .px-slot {
  cursor: pointer;
}
.ghost {
  opacity: 0.5;
}
.actions,
.bagbar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}
.actions {
  margin-top: 8px;
}
.bagbar h3 {
  margin-right: auto;
}
.side {
  width: 330px;
}
.tree {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.bname {
  font: 11px var(--font-title);
  color: var(--ink-dim);
  text-align: center;
  margin-bottom: 2px;
}
.talent {
  display: grid;
  gap: 0;
  width: 100%;
  margin-bottom: 4px;
  font-size: 13px;
  line-height: 15px;
  text-align: left;
}
.talent:disabled {
  opacity: 0.6;
}
.talent small {
  font-size: 11px;
  color: var(--ink-dim);
}
.talent.on small {
  color: #3e2416;
}
.talent.ready span {
  color: #7dff8a;
}
</style>
