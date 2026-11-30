<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  BOND_PERKS,
  bondToNext,
  canRankTalent,
  COMP_SLOTS,
  COMPANION_CLASSES,
  companionStats,
  companionXpToNext,
  GIFT_BOND,
  MAX_BOND,
  PARTY_SIZE,
  PETS,
  TACTIC_INFO,
  TACTICS,
  TALENT_MAX,
  TRAITS,
  type CompSlot,
  type Item,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'
import ItemGrid from './ItemGrid.vue'
import ItemTooltip from './ItemTooltip.vue'

/** Company: roster on the left; the picked companion's sheet, gear, tactics and talents. */
const store = useGameStore()
const c = computed(() => store.char!)
const pickedId = ref<string | null>(c.value.party[0] ?? c.value.companions[0]?.id ?? null)
const comp = computed(() => c.value.companions.find((x) => x.id === pickedId.value) ?? null)
const cls = computed(() => (comp.value ? COMPANION_CLASSES[comp.value.cls] : null))
const stats = computed(() => (comp.value ? companionStats(comp.value) : null))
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
const talents = computed(() =>
  cls.value ? [0, 1].map((b) => cls.value!.talents.filter((t) => t.branch === b)) : [],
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
      <span class="hint">Party {{ c.party.length }} / {{ PARTY_SIZE }}</span>
      <button class="px-btn close" aria-label="Close" @click="store.party = false" />
    </header>
    <div class="cols">
      <!-- roster -->
      <div class="roster">
        <button
          v-for="m in c.companions"
          :key="m.id"
          class="member"
          :class="{ picked: m.id === pickedId }"
          @click="pickedId = m.id"
        >
          <img class="face" :src="iconUrl(COMPANION_CLASSES[m.cls].portrait)" alt="" />
          <span class="who">
            <b>{{ m.name }}</b>
            <small>Lv {{ m.level }} {{ COMPANION_CLASSES[m.cls].name }}</small>
          </span>
          <img v-if="inParty(m.id)" class="tag" :src="iconUrl('bond_heart')" alt="In party" />
        </button>
        <p v-if="!c.companions.length" class="hint">
          No companions yet. Hire one at the Sleepy Lantern, or help Brann and Lys in Mossvale.
        </p>
        <div class="px-divider" />
        <h3><img :src="iconUrl('paw')" alt="" /> Pet</h3>
        <template v-if="c.pet">
          <div class="pet">
            <b>{{ c.pet.name }}</b>
            <small>{{ PETS[c.pet.kind].desc }}</small>
          </div>
          <button class="px-button" @click="gameApi().releasePet()">Release</button>
        </template>
        <p v-else class="hint">
          Weaken a slime or boar, then press G with a Taming Charm ({{ c.charms }} owned).
        </p>
      </div>

      <!-- sheet -->
      <div v-if="comp && cls && stats" class="sheet">
        <div class="head">
          <img class="portrait" :src="iconUrl(cls.portrait)" alt="" />
          <div class="id">
            <div class="name">{{ comp.name }}</div>
            <div class="hint">{{ cls.name }} · {{ cls.role }}</div>
            <div class="traits">
              <span
                v-for="t in comp.traits"
                :key="t"
                class="trait"
                :class="{ bad: t === 'frail' || t === 'clumsy' }"
                :title="TRAITS[t].desc"
                >{{ TRAITS[t].name }}</span
              >
            </div>
          </div>
        </div>
        <div class="level">
          <div class="px-badge">{{ comp.level }}</div>
          <div class="px-bar xp small" :title="`${comp.xp} / ${companionXpToNext(comp.level)} XP`">
            <div class="fill" :style="{ width: pct(comp.xp, companionXpToNext(comp.level)) }" />
            <span class="label">{{ comp.xp }} / {{ companionXpToNext(comp.level) }}</span>
          </div>
        </div>
        <div class="level">
          <div class="bond-badge" :title="`Bond ${comp.bond} / ${MAX_BOND}`">
            <img :src="iconUrl('bond_heart')" alt="" /><b>{{ comp.bond }}</b>
          </div>
          <div class="px-bar bond small" :title="`Bond ${comp.bondXp} / ${bondToNext(comp.bond)}`">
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
        <div class="stats">
          <span
            >Health <b>{{ stats.maxHp }}</b></span
          >
          <span
            >Damage <b>{{ stats.damage[0] }}–{{ stats.damage[1] }}</b></span
          >
          <span
            >Armor <b>{{ stats.armor }}</b></span
          >
          <span
            >Crit <b>{{ Math.round(stats.critChance * 100) }}%</b></span
          >
        </div>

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

        <h3>Tactics</h3>
        <div class="tactics">
          <button
            v-for="t in TACTICS"
            :key="t"
            class="px-button"
            :class="{ on: comp.tactic === t }"
            :title="TACTIC_INFO[t]"
            @click="gameApi().setTactic(comp.id, t)"
          >
            {{ t }}
          </button>
        </div>
        <p class="hint">{{ TACTIC_INFO[comp.tactic] }}</p>
        <label class="toggle">
          <input
            type="checkbox"
            :checked="comp.focusElites"
            @change="gameApi().setFocusElites(comp.id, ($event.target as HTMLInputElement).checked)"
          />
          Focus elites first
        </label>
        <div class="actions">
          <button
            class="px-button"
            :class="{ on: inParty(comp.id) }"
            :disabled="!inParty(comp.id) && c.party.length >= PARTY_SIZE"
            @click="gameApi().toggleParty(comp.id)"
          >
            {{ inParty(comp.id) ? 'In party' : 'Join party' }}
          </button>
          <button v-if="!comp.story" class="px-button" @click="gameApi().dismiss(comp.id)">
            Dismiss
          </button>
        </div>
      </div>

      <!-- talents + bag -->
      <div v-if="comp && cls" class="side">
        <h3>
          Talents <span v-if="comp.points" class="pts">+{{ comp.points }}</span>
        </h3>
        <div class="tree">
          <div v-for="(branch, b) in talents" :key="b" class="branch">
            <div class="bname">{{ cls.branches[b] }}</div>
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
.party {
  position: fixed;
  left: 50%;
  top: 36px;
  transform: translateX(-50%);
  max-height: calc(100vh - 130px);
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
.stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px 10px;
  font-size: 13px;
}
.stats b {
  color: var(--ink-gold);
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
.tactics,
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
.tactics .px-button {
  text-transform: capitalize;
}
.bagbar h3 {
  margin-right: auto;
}
.toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  cursor: pointer;
}
.toggle input {
  accent-color: #c89020;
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
