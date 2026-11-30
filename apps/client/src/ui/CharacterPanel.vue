<script setup lang="ts">
import { computed } from 'vue'
import {
  ATTR_INFO,
  ATTRS,
  MAX_SKILL_RANK,
  PLAYER_SKILLS,
  SKILL_RANK_DMG,
  mitigation,
  xpToNext,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'

const store = useGameStore()
const c = computed(() => store.char!)
const s = computed(() => store.stats!)
const NAMES = {
  str: 'Strength',
  dex: 'Dexterity',
  vit: 'Vitality',
  int: 'Intelligence',
  spi: 'Spirit',
}
const SKILL_NAMES = {
  slash: 'Slash',
  bash: 'Shield Bash',
  whirlwind: 'Whirlwind',
  slam: 'Ground Slam',
}
const pct = (v: number) => `${Math.round(v * 1000) / 10}%`
const rows = computed(() => [
  ['Damage', `${s.value.damage[0]}–${s.value.damage[1]}`],
  ['Health', String(s.value.maxHp)],
  ['Armor', `${s.value.armor} (−${pct(mitigation(s.value.armor, c.value.level))})`],
  ['Crit chance', pct(s.value.critChance)],
  ['Crit damage', `×${s.value.critMult.toFixed(2)}`],
  ['Move speed', String(Math.round(s.value.speed))],
  ['Cooldown red.', pct(s.value.cdr)],
  ['Life steal', pct(s.value.lifeSteal)],
  ['Regen', `${s.value.hpRegen.toFixed(1)}/s`],
  ['Magic find', `${s.value.magicFind}%`],
  ['Gold find', `${s.value.goldFind}%`],
])
</script>

<template>
  <aside class="panel px-panel" aria-label="Character">
    <header>
      <div class="px-title">
        <span>Warden{{ c.title ? ` ${c.title}` : '' }}</span>
      </div>
      <button
        class="px-btn close"
        aria-label="Close character sheet"
        @click="store.character = false"
      />
    </header>
    <div class="level">
      <div class="px-badge">{{ c.level }}</div>
      <div class="px-bar xp" :title="`${c.xp} / ${xpToNext(c.level)} XP`">
        <div class="fill" :style="{ width: `${(100 * c.xp) / xpToNext(c.level)}%` }" />
        <span class="label">{{ c.xp }} / {{ xpToNext(c.level) }}</span>
      </div>
    </div>

    <h3>
      Attributes <span v-if="c.attrPoints" class="pts">+{{ c.attrPoints }}</span>
    </h3>
    <div v-for="a in ATTRS" :key="a" class="row">
      <span>{{ NAMES[a] }}</span>
      <b>{{ c.attrs[a] }}</b>
      <button
        v-if="c.attrPoints"
        class="px-btn plus"
        :aria-label="`Add ${NAMES[a]}`"
        @click="gameApi().spendAttr(a)"
      />
      <span v-else />
      <small>{{ ATTR_INFO[a] }}</small>
    </div>

    <div class="px-divider" />
    <h3>
      Skills <span v-if="c.skillPoints" class="pts">+{{ c.skillPoints }}</span>
    </h3>
    <div v-for="k in PLAYER_SKILLS" :key="k" class="skill">
      <img :src="iconUrl(`skill_${k}`)" alt="" />
      <div>
        <div>{{ SKILL_NAMES[k] }}</div>
        <div class="pips" :aria-label="`Rank ${c.skillRanks[k] ?? 0} of ${MAX_SKILL_RANK}`">
          <i v-for="n in MAX_SKILL_RANK" :key="n" :class="{ on: n <= (c.skillRanks[k] ?? 0) }" />
          <small>+{{ Math.round(SKILL_RANK_DMG * 100) }}% dmg/rank</small>
        </div>
      </div>
      <button
        v-if="c.skillPoints && (c.skillRanks[k] ?? 0) < MAX_SKILL_RANK"
        class="px-btn plus"
        :aria-label="`Rank up ${SKILL_NAMES[k]}`"
        @click="gameApi().rankSkill(k)"
      />
    </div>

    <div class="px-divider" />
    <div class="stats">
      <div v-for="[k, v] in rows" :key="k" class="stat">
        <span>{{ k }}</span><b>{{ v }}</b>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.panel {
  position: fixed;
  left: 10px;
  top: 40px;
  width: 340px;
  max-height: calc(var(--vh, 100vh) - 120px);
  overflow-y: auto;
  font-size: 14px;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.level {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 0 4px;
}
.level .px-bar {
  flex: 1;
}
h3 {
  margin: 4px 0 2px;
  font: 13px var(--font-title);
  color: var(--ink-gold);
}
.pts {
  color: #7fe07a;
}
.row {
  display: grid;
  grid-template-columns: 96px 30px 26px 1fr;
  align-items: center;
  min-height: 24px;
}
.row small,
.pips small {
  color: var(--ink-dim);
  font-size: 12px;
}
.skill {
  display: grid;
  grid-template-columns: 32px 1fr 26px;
  gap: 8px;
  align-items: center;
  margin: 2px 0;
}
.skill img {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}
.pips {
  display: flex;
  align-items: center;
  gap: 3px;
}
.pips i {
  width: 8px;
  height: 8px;
  background: #120c18;
  border: 2px solid #7a4e10;
}
.pips i.on {
  background: #ffe08a;
}
.pips small {
  margin-left: 6px;
}
.stats {
  columns: 2;
  column-gap: 16px;
}
.stat {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  break-inside: avoid;
}
.stat span {
  color: var(--ink-dim);
}
</style>
