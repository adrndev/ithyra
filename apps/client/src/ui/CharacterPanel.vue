<script setup lang="ts">
import { computed } from 'vue'
import { attrInfo, ATTRS, CLASSES, RACES, mitigation, SKILL_NAMES, xpToNext } from '@ithyra/shared'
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
const cls = computed(() => CLASSES[c.value.cls])
const KEYS = ['LMB', 'RMB', 'Q', 'E']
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
        <span>{{ RACES[c.race].name }} {{ cls.name }}{{ c.title ? ` ${c.title}` : '' }}</span>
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
      <small>{{ attrInfo(c.cls, a) }}</small>
    </div>

    <div class="px-divider" />
    <h3>
      Skills <span v-if="c.skillPoints" class="pts">+{{ c.skillPoints }}</span>
    </h3>
    <div class="skills">
      <div v-for="(k, i) in cls.skills" :key="k" class="skill" :title="SKILL_NAMES[k]">
        <img :src="iconUrl(`skill_${k}`)" :alt="SKILL_NAMES[k]" />
        <small>{{ KEYS[i] }}</small>
      </div>
    </div>
    <div class="actions">
      <button class="px-button" @click="store.talents = true">Talents (T)</button>
      <button class="px-button" @click="store.classSelect = true">New character</button>
      <button
        class="px-button"
        :aria-pressed="!c.hideHelmet"
        title="Show or hide your helmet (it still protects you)"
        @click="gameApi().toggleHelmet()"
      >
        Helmet: {{ c.hideHelmet ? 'hidden' : 'shown' }}
      </button>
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
.row small {
  color: var(--ink-dim);
  font-size: 12px;
}
.skills {
  display: flex;
  gap: 8px;
}
.skill {
  display: grid;
  justify-items: center;
  font-size: 11px;
  color: var(--ink-dim);
}
.skill img {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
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
