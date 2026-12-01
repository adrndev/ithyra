<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  MAX_LEVEL,
  PARAGON,
  PARAGON_GROUPS,
  paragonPoints,
  type ParagonGroup,
  type ParagonNode,
  branchPoints,
  canLearnTalent,
  CLASSES,
  TALENTS,
  TIER_POINTS,
  type ClassTalentDef,
  type Mods,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'

/** The class talent tree: 3 branches × 4 tiers; tier t opens after 2t points in its branch. */
const store = useGameStore()
const c = computed(() => store.char!)
const cls = computed(() => CLASSES[c.value.cls])
const nodes = computed(() => TALENTS.filter((t) => t.cls === c.value.cls))
const at = (branch: number, tier: number) =>
  nodes.value.find((t) => t.branch === branch && t.tier === tier)!

const STAT_ICON: [keyof Mods, string][] = [
  ['armor', 'talent_armor'],
  ['armorPct', 'talent_armor'],
  ['damagePct', 'talent_damage'],
  ['critChance', 'talent_crit'],
  ['critMult', 'talent_crit'],
  ['hpPct', 'talent_health'],
  ['hpRegen', 'talent_regen'],
  ['moveSpeedPct', 'talent_speed'],
  ['cdr', 'talent_cdr'],
  ['lifeSteal', 'talent_lifesteal'],
  ['burnOnHit', 'talent_burn'],
  ['lightRadius', 'talent_light'],
]
function icon(t: ClassTalentDef) {
  if (t.rune) return `skill_${t.rune.skill}`
  const skill = t.mods?.skill && Object.keys(t.mods.skill)[0]
  if (skill) return `skill_${skill}`
  return STAT_ICON.find(([k]) => t.mods?.[k] !== undefined)?.[1] ?? 'talent_damage'
}
const rank = (t: ClassTalentDef) => c.value.talents[t.id] ?? 0
const why = (t: ClassTalentDef) => canLearnTalent(c.value, t.id)
const locked = (t: ClassTalentDef) => branchPoints(c.value, t.branch) < t.tier * TIER_POINTS
const spent = computed(() => Object.values(c.value.talents).reduce((a, b) => a + b, 0))

// Paragon board (level 60): 1 point per Paragon level into small endless stat nodes.
const paragon = ref(c.value.level >= MAX_LEVEL)
const pPoints = computed(() => paragonPoints(c.value.paragon))
const pRank = (n: ParagonNode) => c.value.paragon.nodes[n.id] ?? 0
const GROUPS = Object.keys(PARAGON_GROUPS) as ParagonGroup[]
const PRIMARY_NAME = {
  str: 'Strength',
  dex: 'Dexterity',
  int: 'Intelligence',
  vit: 'Vitality',
  spi: 'Spirit',
}
function pText(n: ParagonNode) {
  if (n.primary) return `+${n.primary} ${PRIMARY_NAME[cls.value.primary]}`
  const [k, v] = Object.entries(n.mods)[0] as [string, number]
  const pct = ['vit', 'lightRadius', 'hpRegen'].includes(k) ? '' : '%'
  return `+${v}${pct} ${n.name.toLowerCase()}`
}
const pIcon = (n: ParagonNode) =>
  STAT_ICON.find(([k]) => n.mods[k] !== undefined)?.[1] ??
  (n.primary ? 'talent_damage' : n.id === 'p_vit' ? 'talent_health' : 'paragon')
</script>

<template>
  <section class="talents px-panel" aria-label="Talents">
    <header>
      <div class="px-title">
        <span>{{ paragon ? `Paragon ${c.paragon.level}` : `${cls.name} talents` }}</span>
      </div>
      <button
        v-if="c.level >= MAX_LEVEL"
        class="px-button"
        :class="{ on: paragon }"
        @click="paragon = !paragon"
      >
        <img :src="iconUrl('paragon')" alt="" /> Paragon
      </button>
      <span class="pts"
        >{{ paragon ? pPoints : c.skillPoints }} point{{
          (paragon ? pPoints : c.skillPoints) === 1 ? '' : 's'
        }}</span
      >
      <button
        class="px-button"
        :disabled="paragon ? pPoints === c.paragon.level : !spent"
        title="Refund every point"
        @click="paragon ? gameApi().resetParagon() : gameApi().resetTalents()"
      >
        Reset
      </button>
      <button class="px-btn close" aria-label="Close talents" @click="store.talents = false" />
    </header>
    <div v-if="paragon" class="board">
      <div v-for="g in GROUPS" :key="g" class="branch">
        <h3>{{ PARAGON_GROUPS[g] }}</h3>
        <div v-for="n in PARAGON.filter((x) => x.group === g)" :key="n.id" class="node">
          <button
            class="px-slot"
            :disabled="!pPoints || pRank(n) >= n.max"
            :aria-label="`Add a point to ${n.name}`"
            @click="gameApi().spendParagon(n.id)"
          >
            <img :src="iconUrl(pIcon(n))" alt="" />
          </button>
          <div class="info">
            <b>{{ n.name }}</b>
            <small>{{ pText(n) }} per point</small>
            <small class="rank">{{ pRank(n) }}{{ n.max === Infinity ? '' : ` / ${n.max}` }}</small>
          </div>
        </div>
      </div>
    </div>
    <div v-else class="tree">
      <div v-for="(name, b) in cls.branches" :key="name" class="branch">
        <h3>
          {{ name }} <small>{{ branchPoints(c, b) }}</small>
        </h3>
        <template v-for="tier in 4" :key="tier">
          <div
            class="node"
            :class="{
              locked: locked(at(b, tier - 1)),
              rune: !!at(b, tier - 1).rune,
              done: rank(at(b, tier - 1)) === at(b, tier - 1).max,
            }"
          >
            <button
              class="px-slot"
              :class="{ equip: !!at(b, tier - 1).rune }"
              :disabled="!!why(at(b, tier - 1))"
              :title="why(at(b, tier - 1)) ?? 'Learn'"
              :aria-label="`Learn ${at(b, tier - 1).name}`"
              @click="gameApi().learnTalent(at(b, tier - 1).id)"
            >
              <img :src="iconUrl(icon(at(b, tier - 1)))" alt="" />
            </button>
            <div class="info">
              <b>{{ at(b, tier - 1).name }}</b>
              <small
                >{{ at(b, tier - 1).desc }}{{ at(b, tier - 1).max > 1 ? ' per rank' : '' }}</small
              >
              <span class="pips">
                <i
                  v-for="n in at(b, tier - 1).max"
                  :key="n"
                  :class="{ on: n <= rank(at(b, tier - 1)) }"
                />
              </span>
            </div>
          </div>
          <div v-if="tier < 4" class="link" :class="{ lit: !locked(at(b, tier)) }" />
        </template>
      </div>
    </div>
    <p v-if="paragon" class="hint">
      Past level {{ MAX_LEVEL }} your XP fills Paragon levels instead, with no cap: 1 point each.
      Main attribute and Vitality never max out.
    </p>
    <p v-else class="hint">
      1 point per level. Each tier opens after {{ TIER_POINTS }} points per tier in its branch; gold
      runes change how a skill works. Passive: {{ cls.passive }}.
    </p>
  </section>
</template>

<style scoped>
.talents {
  position: fixed;
  left: 50%;
  top: 40px;
  transform: translateX(-50%);
  width: 720px;
  max-height: calc(var(--vh, 100vh) - 120px);
  overflow-y: auto;
  font-size: 13px;
}
header {
  display: flex;
  align-items: center;
  gap: 10px;
}
header .px-title {
  flex: 1;
}
.pts {
  color: var(--ink-gold);
}
.tree {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-top: 8px;
}
.branch h3 {
  margin: 0 0 6px;
  font: 13px var(--font-title);
  color: var(--ink-gold);
  text-align: center;
}
.branch h3 small {
  color: var(--ink-dim);
}
.node {
  display: flex;
  gap: 6px;
  align-items: center;
}
.node.locked {
  opacity: 0.45;
}
.node.locked img {
  filter: grayscale(1);
}
.node .px-slot {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  padding: 0;
  cursor: pointer;
}
.node .px-slot:disabled {
  cursor: default;
}
.node .px-slot img {
  width: 32px;
  height: 32px;
}
.info {
  display: grid;
  min-width: 0;
}
.info small {
  color: var(--ink-dim);
  font-size: 11px;
  line-height: 1.2;
}
.node.rune b {
  color: var(--ink-gold);
}
.node.done b {
  color: #9fe8b0;
}
.pips {
  display: flex;
  gap: 2px;
  margin-top: 2px;
}
.pips i {
  width: 8px;
  height: 4px;
  background: #3a2e44;
  border: 1px solid #1b1420;
}
.pips i.on {
  background: var(--ink-gold);
}
.link {
  width: 2px;
  height: 8px;
  margin: 2px 0 2px 21px;
  background: #3a2e44;
}
.link.lit {
  background: var(--ink-gold);
}
.hint {
  color: var(--ink-dim);
  font-size: 12px;
  margin: 8px 0 0;
}
.board {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-top: 8px;
}
.board .node {
  margin-bottom: 6px;
}
.rank {
  color: var(--ink-gold) !important;
}
header .px-button img {
  width: 14px;
  height: 12px;
  vertical-align: -1px;
}
/* Narrow (portrait) screens: branches stack. */
@media (max-width: 760px) {
  .tree {
    grid-template-columns: 1fr;
  }
  .board {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
