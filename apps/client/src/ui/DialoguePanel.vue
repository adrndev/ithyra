<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  canAccept,
  NPCS,
  progressText,
  shopCompanions,
  type NpcDef,
  type QuestDef,
} from '@ithyra/shared'
import { gameApi, useGameStore } from '../stores/game'
import { iconUrl } from './icons'

const store = useGameStore()
const talk = computed(() => store.talk!)
const isBoard = computed(() => talk.value.kind === 'board')
const npc = computed<NpcDef | null>(() =>
  talk.value.kind === 'npc' ? (NPCS[talk.value.id as keyof typeof NPCS] ?? null) : null,
)
const giver = computed(() => (talk.value.kind === 'npc' ? talk.value.id : 'board'))

/** What the speaker is saying right now; options change with it. */
type View =
  | { kind: 'menu' }
  | { kind: 'offer'; q: QuestDef }
  | { kind: 'turnin'; q: QuestDef }
  | { kind: 'progress'; q: QuestDef }
const view = ref<View>({ kind: 'menu' })
const greeting = computed(() => {
  if (isBoard.value)
    return 'Notices from the Town Watch: fresh bounties every dawn, Rift Warden contracts every week.'
  const n = npc.value!
  return `${n.greeting} ${n.lines[Math.floor(Math.random() * n.lines.length)]}`
})
const speech = computed(() => {
  const v = view.value
  if (v.kind === 'offer') return v.q.text
  if (v.kind === 'turnin') return v.q.done
  if (v.kind === 'progress')
    return `${v.q.name}: ${progressText(v.q, store.char!.quests[v.q.id]!)}.`
  return greeting.value
})

// Typewriter by elapsed time (~55 chars/s), so it keeps pace even when frames drop. Click skips.
const shown = ref(0)
let start = 0
let raf = 0
const tick = () => {
  shown.value = Math.min(speech.value.length, Math.floor((performance.now() - start) * 0.055))
  if (shown.value < speech.value.length) raf = requestAnimationFrame(tick)
}
watch(
  speech,
  () => {
    cancelAnimationFrame(raf)
    start = performance.now()
    tick()
  },
  { immediate: true },
)
onBeforeUnmount(() => cancelAnimationFrame(raf))
const skip = () => (shown.value = speech.value.length)

const quests = computed(() => gameApi().questDefs.filter((q) => q.giver === giver.value))
const log = computed(() => store.char!.quests)
const options = computed(() => {
  const v = view.value
  if (v.kind === 'offer')
    return [
      {
        label: 'Accept',
        icon: 'marker_quest',
        act: () => (gameApi().acceptQuest(v.q.id), (view.value = { kind: 'menu' })),
      },
      { label: 'Not now', act: () => (view.value = { kind: 'menu' }) },
    ]
  if (v.kind === 'turnin')
    return [
      {
        label: `Claim: ${v.q.rewards.xp} xp · ${v.q.rewards.gold} gold${v.q.rewards.item ? ` · ${v.q.rewards.item} item` : ''}${v.q.rewards.companion ? ` · ${NPCS[v.q.rewards.companion as keyof typeof NPCS].name} joins you` : ''}${v.q.rewards.cache ? ' · Rift Cache' : ''}`,
        icon: 'gold',
        act: () => (gameApi().turnIn(v.q.id), (view.value = { kind: 'menu' })),
      },
    ]
  if (v.kind === 'progress') return [{ label: 'Back', act: () => (view.value = { kind: 'menu' }) }]
  const out: { label: string; icon?: string; act: () => void }[] = []
  for (const q of quests.value) {
    const st = log.value[q.id]
    if (st?.status === 'complete')
      out.push({
        label: q.name,
        icon: 'marker_turnin',
        act: () => (view.value = { kind: 'turnin', q }),
      })
    else if (st?.status === 'active')
      out.push({
        label: `${q.name} (in progress)`,
        act: () => (view.value = { kind: 'progress', q }),
      })
    else if (!st && canAccept(store.char!, q))
      out.push({
        label: q.name,
        icon: isBoard.value ? 'marker_bounty' : 'marker_quest',
        act: () => (view.value = { kind: 'offer', q }),
      })
  }
  if (npc.value?.role === 'vendor')
    out.push({ label: 'Show me your wares', icon: 'gold', act: () => openScreen('shop') })
  if (talk.value.kind === 'npc' && shopCompanions(talk.value.id).length)
    out.push({
      label: 'Companions for sale',
      icon: 'bond_heart',
      act: () => {
        store.vendor = talk.value.kind === 'npc' ? talk.value.id : null
        openScreen('companions')
      },
    })
  if (npc.value?.role === 'smith') {
    out.push({ label: 'I need the forge', icon: 'scrap', act: () => openScreen('smith') })
    out.push({
      label: 'Cut some gems',
      icon: 'gem_ruby',
      act: () => {
        store.station = 'jeweler'
        openScreen('craft')
      },
    })
  }
  out.push({ label: 'Farewell', act: close })
  return out
})

function openScreen(s: 'shop' | 'smith' | 'companions' | 'craft') {
  store.screen = s
  store.talk = null
}
function close() {
  store.talk = null
}
// Talking counts for "speak with" objectives.
if (talk.value.kind === 'npc') gameApi().talk(talk.value.id)
</script>

<template>
  <section
    class="dialogue px-panel"
    role="dialog"
    :aria-label="npc?.name ?? 'Bounty board'"
    @click="skip"
  >
    <div class="portrait px-slot equip">
      <img :src="iconUrl(npc?.portrait ?? 'bounty_board')" alt="" />
    </div>
    <div class="body">
      <div class="who">
        <div class="px-title">
          <span>{{ npc?.name ?? 'Bounty Board' }}</span>
        </div>
        <span class="role">{{ npc?.title ?? 'Town Watch notices' }}</span>
      </div>
      <p class="text">
        {{ speech.slice(0, shown)
        }}<span class="caret" :class="{ done: shown >= speech.length }">▌</span>
      </p>
      <ul class="options">
        <li v-for="(o, i) in options" :key="i">
          <button @click.stop="o.act()">
            <img v-if="o.icon" :src="iconUrl(o.icon)" alt="" />
            <span v-else class="bullet" />
            {{ o.label }}
          </button>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.dialogue {
  position: fixed;
  left: 50%;
  bottom: 120px;
  transform: translateX(-50%);
  width: 680px;
  display: flex;
  gap: 14px;
  font-size: 15px;
}
.portrait {
  width: 84px;
  height: 84px;
  flex: none;
}
.portrait img {
  width: 64px;
  height: 64px;
}
.body {
  flex: 1;
}
.who {
  display: flex;
  align-items: center;
  gap: 10px;
}
.role {
  color: var(--ink-dim);
  font-size: 13px;
}
.text {
  min-height: 44px;
  margin: 8px 0;
  line-height: 1.45;
}
.caret {
  color: var(--ink-gold);
  animation: blink 0.8s steps(1) infinite;
}
.caret.done {
  opacity: 0.6;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
.options {
  list-style: none;
  margin: 0;
  padding: 0;
}
.options button {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 3px 6px;
  background: none;
  border: none;
  color: var(--ink);
  font: 15px var(--font-body);
  text-align: left;
  cursor: pointer;
}
.options button:hover,
.options button:focus-visible {
  background: rgba(255, 224, 138, 0.1);
  color: var(--ink-gold);
  outline: none;
}
.options img {
  width: 16px;
  height: 16px;
  object-fit: contain;
  image-rendering: pixelated;
}
.bullet {
  width: 8px;
  height: 8px;
  margin: 0 4px;
  background: var(--px-gem) center / 8px 8px;
  image-rendering: pixelated;
}
</style>
