<script setup lang="ts">
import { useHudStore } from '../stores/hud'
import { useGameStore } from '../stores/game'
import { iconUrl } from './icons'

const hud = useHudStore()
const store = useGameStore()
const KEYS: Record<string, string> = { slam: 'E', whirlwind: 'Q', bash: 'RMB', slash: 'LMB' }
const NAMES: Record<string, string> = {
  slash: 'Slash',
  bash: 'Shield Bash',
  whirlwind: 'Whirlwind',
  slam: 'Ground Slam',
}
const EVENT_ICON: Record<string, string> = {
  'Rift Breach': 'event_rift',
  'Gilded Thief': 'event_thief',
  'Caravan Escort': 'event_caravan',
}
// Bar order left → right as players expect (basic attack first).
const ORDER = ['slash', 'bash', 'whirlwind', 'slam']
</script>

<template>
  <template v-if="hud.snap">
    <div class="topleft">
      <div>
        {{ hud.snap.place }} · {{ hud.snap.clock
        }}{{ hud.snap.weather ? ` · ${hud.snap.weather}` : '' }} · {{ hud.snap.fps }} fps ·
        {{ hud.snap.quality }}
      </div>
      <div class="hint">
        WASD move · mouse aim · Space roll · 1 potion · I bag · C character · U company · G tame ·
        F4 quality
      </div>
      <div v-if="hud.snap.debug" class="debug">
        entities {{ hud.snap.entities }} · chunks {{ hud.snap.chunks }} · lights
        {{ hud.snap.lights }} · tile {{ hud.snap.player.tx }},{{ hud.snap.player.ty }} ·
        {{ hud.snap.player.state }}
      </div>
    </div>

    <div v-if="hud.snap.party.length" class="partyframes">
      <div
        v-for="m in hud.snap.party"
        :key="m.id"
        class="pframe px-tooltip"
        :class="{ downed: m.downed }"
      >
        <img class="face" :src="iconUrl(m.portrait)" alt="" />
        <div class="pinfo">
          <div class="pname">
            {{ m.name }} <small>Lv {{ m.level }}</small>
          </div>
          <div class="px-bar ally small" :aria-label="`${m.name} health`">
            <div
              class="fill"
              :style="{ width: m.downed ? `${m.revive * 100}%` : `${(100 * m.hp) / m.maxHp}%` }"
            />
            <span class="label">{{ m.downed ? 'DOWNED · hold F' : `${m.hp}` }}</span>
          </div>
        </div>
      </div>
      <div v-if="hud.snap.pet" class="petline">
        <img :src="iconUrl('paw')" alt="" />{{ hud.snap.pet }}
      </div>
    </div>

    <div v-if="hud.snap.event" class="event px-tooltip" role="status">
      <img :src="iconUrl(EVENT_ICON[hud.snap.event.name] ?? 'event_rift')" alt="" />
      <div>
        <div class="ename">{{ hud.snap.event.name }}</div>
        <div class="egoal">{{ hud.snap.event.goal }}</div>
      </div>
      <div class="etime">
        <span v-if="hud.snap.event.wave">Wave {{ hud.snap.event.wave }}/3</span>
        {{ Math.floor(hud.snap.event.left / 60) }}:{{
          String(hud.snap.event.left % 60).padStart(2, '0')
        }}
      </div>
    </div>
    <img
      v-if="hud.snap.event && hud.snap.event.dir !== null"
      class="pointer"
      :src="iconUrl('event_arrow')"
      alt="Event direction"
      :style="{
        transform: `translate(${Math.cos(hud.snap.event.dir) * 38}vmin, ${Math.sin(hud.snap.event.dir) * 30}vmin) rotate(${hud.snap.event.dir}rad)`,
      }"
    />

    <div v-if="hud.snap.boss" class="boss" role="status">
      <img class="skull" :src="iconUrl('skull')" alt="" />
      <div class="px-title">
        <span>{{ hud.snap.boss.name }}</span>
      </div>
      <div class="px-bar boss" :aria-label="`${hud.snap.boss.name} health`">
        <div
          class="fill"
          :style="{ width: `${(100 * hud.snap.boss.hp) / hud.snap.boss.maxHp}%` }"
        />
      </div>
    </div>

    <div class="actionbar px-panel">
      <div class="left">
        <div class="px-badge" :title="`Level ${hud.snap.level}`">{{ hud.snap.level }}</div>
        <div class="bars">
          <div class="px-bar hp" :aria-label="`Health ${hud.snap.hp} of ${hud.snap.maxHp}`">
            <div class="fill" :style="{ width: `${(100 * hud.snap.hp) / hud.snap.maxHp}%` }" />
            <span class="label">{{ hud.snap.hp }} / {{ hud.snap.maxHp }}</span>
          </div>
          <div
            class="px-bar xp small"
            :aria-label="`Experience ${Math.round(hud.snap.xpFrac * 100)}%`"
          >
            <div class="fill" :style="{ width: `${hud.snap.xpFrac * 100}%` }" />
          </div>
        </div>
      </div>
      <div class="slots">
        <div
          v-for="id in ORDER"
          :key="id"
          class="px-slot"
          :class="{ ready: hud.snap.cooldowns[id] === 0 }"
          :title="NAMES[id]"
        >
          <img :src="iconUrl(`skill_${id}`)" :alt="NAMES[id]" class="skill" />
          <div class="cd" :style="{ height: `${hud.snap.cooldowns[id]! * 100}%` }" />
          <span class="px-key">{{ KEYS[id] }}</span>
        </div>
        <div class="px-slot potion" title="Health potion">
          <img :src="iconUrl('potion')" alt="Health potion" />
          <div class="cd" :style="{ height: `${hud.snap.potionCd * 100}%` }" />
          <span class="px-key">1</span>
          <span class="count">{{ hud.snap.potions }}</span>
        </div>
      </div>
      <div class="gold"><img :src="iconUrl('gold')" alt="" class="coin" />{{ hud.snap.gold }}</div>
    </div>

    <div v-if="hud.snap.dead" class="center">
      <div class="px-banner big">You died</div>
    </div>
    <div v-else-if="hud.snap.paused" class="center">
      <div class="px-banner info">Paused</div>
    </div>
  </template>
  <div v-if="store.toast" class="toast" role="status">
    <div class="px-banner" :class="{ info: store.toastKind === 'info' }">{{ store.toast }}</div>
  </div>
</template>

<style scoped>
.event {
  position: fixed;
  top: 44px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}
.event img {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}
.ename {
  font: 13px var(--font-title);
  color: var(--ink-gold);
}
.egoal {
  font-size: 12px;
  color: var(--ink-dim);
}
.etime {
  display: grid;
  justify-items: end;
  margin-left: 10px;
  font: 600 14px var(--font-body);
}
.etime span {
  font-size: 12px;
  color: var(--ink-gold);
}
.pointer {
  position: fixed;
  left: calc(50% - 7px);
  top: calc(50% - 9px);
  width: 14px;
  height: 18px;
  image-rendering: pixelated;
  pointer-events: none;
  filter: drop-shadow(0 0 4px #ffcc44);
}
.partyframes {
  position: fixed;
  left: 10px;
  top: 64px;
  display: grid;
  gap: 4px;
  pointer-events: none;
}
.pframe {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 190px;
}
.pframe .face {
  width: 32px;
  height: 32px;
  image-rendering: pixelated;
}
.pframe.downed .face {
  filter: grayscale(1) brightness(0.6);
}
.pinfo {
  flex: 1;
  display: grid;
  gap: 1px;
}
.pname {
  font-size: 13px;
  text-shadow: 1px 1px 0 #000;
}
.pname small {
  color: var(--ink-gold);
}
.pframe .px-bar {
  height: 16px;
}
.pframe .label {
  font-size: 11px;
}
.pframe.downed .px-bar {
  --fill: var(--px-fill_xp);
}
.petline {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--ink-dim);
  text-shadow: 1px 1px 0 #000;
}
.petline img {
  width: 16px;
  image-rendering: pixelated;
}
.topleft {
  position: fixed;
  top: 8px;
  left: 10px;
  font-size: 14px;
  text-shadow: 2px 2px 0 #000;
  pointer-events: none;
}
.hint,
.debug {
  font-size: 12px;
  color: var(--ink-dim);
}
.actionbar {
  position: fixed;
  bottom: 6px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 4px;
  pointer-events: none;
}
.left {
  display: flex;
  align-items: center;
  gap: 6px;
}
.bars {
  display: grid;
  gap: 2px;
  width: 220px;
}
.px-bar.small {
  height: 20px;
}
.slots {
  display: flex;
  gap: 2px;
}
.slots .px-slot {
  overflow: hidden;
}
.slots .skill {
  width: 40px;
  height: 40px;
}
.cd {
  position: absolute;
  bottom: -10px;
  left: -10px;
  right: -10px;
  background: rgba(10, 4, 14, 0.72);
}
.slots .px-key {
  position: absolute;
  top: -10px;
  left: -10px;
}
.count {
  position: absolute;
  bottom: -10px;
  right: -6px;
  font: 600 18px var(--font-body);
  color: #fff4dc;
  text-shadow: 2px 2px 0 #1b1420;
}
.gold {
  display: flex;
  align-items: center;
  gap: 4px;
  font: 600 16px var(--font-body);
  color: var(--ink-gold);
  text-shadow: 2px 2px 0 #1b1420;
}
.coin {
  width: 24px;
  height: 24px;
  image-rendering: pixelated;
}
.boss {
  position: fixed;
  top: 34px;
  left: 50%;
  transform: translateX(-50%);
  width: 460px;
  display: grid;
  justify-items: center;
  gap: 4px;
  pointer-events: none;
}
.boss .px-title {
  position: relative;
  z-index: 1;
}
.boss .px-bar {
  width: 100%;
  height: 28px;
}
.skull {
  width: 36px;
  height: 24px;
  image-rendering: pixelated;
  margin-bottom: -6px;
  z-index: 1;
}
.center,
.toast {
  position: fixed;
  left: 0;
  right: 0;
  display: grid;
  place-items: center;
  pointer-events: none;
}
.center {
  inset: 0;
  background: rgba(20, 0, 8, 0.35);
}
.toast {
  top: 20%;
  animation: rise 0.25s ease-out;
}
.px-banner.big {
  height: 64px;
  font-size: 24px;
}
@keyframes rise {
  from {
    transform: translateY(12px);
    opacity: 0;
  }
}
</style>
