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
  ['Armor', `${s.value.armor} (−${pct(mitigation(s.value.armor, c.value.level))} dmg)`],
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
  <aside class="panel" aria-label="Character">
    <header>
      Warden · Level {{ c.level }}
      <button aria-label="Close character sheet" @click="store.character = false">×</button>
    </header>
    <div class="xp" :title="`${c.xp} / ${xpToNext(c.level)} XP`">
      <div :style="{ width: `${(100 * c.xp) / xpToNext(c.level)}%` }" />
    </div>
    <h3>
      Attributes <span v-if="c.attrPoints" class="pts">{{ c.attrPoints }} points</span>
    </h3>
    <div v-for="a in ATTRS" :key="a" class="row">
      <span>{{ NAMES[a] }}</span>
      <b>{{ c.attrs[a] }}</b>
      <button v-if="c.attrPoints" :aria-label="`Add ${NAMES[a]}`" @click="gameApi().spendAttr(a)">
        +
      </button>
      <small>{{ ATTR_INFO[a] }}</small>
    </div>
    <h3>
      Skills <span v-if="c.skillPoints" class="pts">{{ c.skillPoints }} points</span>
    </h3>
    <div v-for="k in PLAYER_SKILLS" :key="k" class="row">
      <span>{{ SKILL_NAMES[k] }}</span>
      <b>{{ c.skillRanks[k] ?? 0 }}/{{ MAX_SKILL_RANK }}</b>
      <button
        v-if="c.skillPoints && (c.skillRanks[k] ?? 0) < MAX_SKILL_RANK"
        :aria-label="`Rank up ${SKILL_NAMES[k]}`"
        @click="gameApi().rankSkill(k)"
      >
        +
      </button>
      <small>+{{ Math.round(SKILL_RANK_DMG * 100) }}% dmg per rank</small>
    </div>
    <h3>Stats</h3>
    <div v-for="[k, v] in rows" :key="k" class="stat">
      <span>{{ k }}</span><b>{{ v }}</b>
    </div>
  </aside>
</template>

<style scoped>
.panel {
  position: fixed;
  left: 12px;
  top: 60px;
  width: 300px;
  padding: 10px;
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
  color: #e8c890;
}
header button {
  background: none;
  border: none;
  color: inherit;
  font-size: 16px;
  cursor: pointer;
}
.xp {
  height: 6px;
  margin: 6px 0;
  background: #1c1622;
  border: 1px solid #3a2e44;
}
.xp div {
  height: 100%;
  background: #c8a040;
}
h3 {
  margin: 10px 0 4px;
  font-size: 12px;
  color: #b0a090;
}
.pts {
  color: #6fe06a;
}
.row {
  display: grid;
  grid-template-columns: 96px 36px 22px 1fr;
  align-items: center;
  gap: 4px;
  padding: 1px 0;
}
.row button {
  width: 20px;
  height: 18px;
  padding: 0;
  background: #2a4a2a;
  color: #b0ffb0;
  border: 1px solid #4a8a4a;
  cursor: pointer;
}
.row small {
  color: #6a6070;
  font-size: 10px;
}
.stat {
  display: flex;
  justify-content: space-between;
  padding: 1px 0;
}
</style>
