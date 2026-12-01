// Balance simulator (Phase 12): time-to-level, Paragon pace, drop rates and gold flow from the real
// shared formulas. Run: pnpm balance   (prints Markdown tables; numbers are estimates, not playtests)
import {
  BIOMES,
  CHESTS,
  createRng,
  difficulty,
  generateItem,
  MAX_LEVEL,
  paragonXpToNext,
  RARITIES,
  REGIONS,
  rollLoot,
  runMods,
  UNITS,
  xpToNext,
  type LootDef,
  type Rarity,
} from '../packages/shared/src/index'

/** Assumed pace: kills per minute while clearing dungeons (autoplay clears ~5–8). */
const KILLS_PER_MIN = 7
/** Elites per 100 kills (one per room at ~20% of rooms, 5 monsters per room). */
const ELITE_SHARE = 0.04

const biomeAt = (level: number) =>
  Object.values(REGIONS).find((r) => level >= r.levels[0] && level < r.levels[1])?.biome ?? 'temple'
/** Average xp and loot of a monster in the biome the player is levelling in. */
function monster(level: number) {
  const pool = BIOMES[biomeAt(level)].enemies.map((k) => UNITS[k])
  const xp = pool.reduce((a, u) => a + u.xp, 0) / pool.length
  return {
    xp: xp * (1 + 0.25 * (level - 1)) * (1 + 2 * ELITE_SHARE),
    loot: pool.map((u) => u.loot),
  }
}

console.log('## Time to level (Normal, %d kills/min)\n', KILLS_PER_MIN)
console.log('| Level | XP to next | Kills | Minutes | Total hours |')
console.log('|---|---|---|---|---|')
let total = 0
for (let l = 1; l < MAX_LEVEL; l++) {
  const kills = xpToNext(l) / monster(l).xp
  total += kills / KILLS_PER_MIN
  if (l % 5 === 0 || l < 5 || l === MAX_LEVEL - 1)
    console.log(
      `| ${l} | ${xpToNext(l)} | ${Math.round(kills)} | ${(kills / KILLS_PER_MIN).toFixed(1)} | ${(total / 60).toFixed(1)} |`,
    )
}

console.log('\n## Paragon pace at level 60 (rift floor 1, no sigil)\n')
console.log('| Difficulty | XP/kill | Minutes per Paragon (P0) | (P100) | Paragons in 10 h |')
console.log('|---|---|---|---|---|')
const capXp = xpToNext(MAX_LEVEL)
for (const t of [0, 2, 3, 7, 11, 18]) {
  const perKill = monster(MAX_LEVEL).xp * (1 + runMods({ difficulty: t }).xp / 100)
  const perMin = perKill * KILLS_PER_MIN
  let p = 0
  for (let min = 0; min < 600; p++) min += paragonXpToNext(p, capXp) / perMin
  console.log(
    `| ${difficulty(t).name} | ${Math.round(perKill)} | ${(paragonXpToNext(0, capXp) / perMin).toFixed(1)} | ${(paragonXpToNext(100, capXp) / perMin).toFixed(1)} | ${p} |`,
  )
}

console.log('\n## Item rarity per 10,000 dropped items\n')
const N = 100_000
console.log(`| Magic find | ${RARITIES.join(' | ')} |`)
console.log(`|---|${RARITIES.map(() => '---').join('|')}|`)
for (const [mf, mythic, label] of [
  [0, difficulty(0).mythic, '0 (Normal)'],
  [100, difficulty(5).mythic, '100 (Torment III)'],
  [370, difficulty(18).mythic, '370 (Torment XVI)'],
] as const) {
  const rng = createRng(`mf${mf}`)
  const luck = { legendaryPity: 0 }
  const counts = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<Rarity, number>
  for (let i = 0; i < N; i++)
    counts[generateItem(rng, { ilvl: 60, magicFind: mf, luck, mythic }).rarity]++
  console.log(
    `| ${label} | ${RARITIES.map((r) => ((counts[r] * 10_000) / N).toFixed(1)).join(' | ')} |`,
  )
}

console.log('\n## Gold per hour (monster drops only, no chests, no gold find)\n')
console.log('| Level | Difficulty | Gold/h | Items/h | Legendary+/h |')
console.log('|---|---|---|---|---|')
for (const [level, t] of [
  [10, 0],
  [30, 0],
  [30, 3],
  [60, 3],
  [60, 18],
] as const) {
  const rng = createRng(`gold${level}${t}`)
  const m = runMods({ difficulty: t })
  const luck = { legendaryPity: 0 }
  const kills = KILLS_PER_MIN * 60
  let gold = 0
  let items = 0
  let legs = 0
  const loots = monster(level).loot.filter((x): x is LootDef => !!x)
  for (let i = 0; i < kills * 20; i++) {
    for (const d of rollLoot(
      rng,
      rng.pick(loots),
      level + m.ilvl,
      m.mf,
      m.gold,
      luck,
      undefined,
      m.mythic,
    )) {
      if (d.kind === 'gold') gold += d.amount
      if (d.kind === 'item') {
        items++
        if (RARITIES.indexOf(d.item.rarity) >= RARITIES.indexOf('legendary')) legs++
      }
    }
  }
  console.log(
    `| ${level} | ${difficulty(t).name} | ${Math.round(gold / 20)} | ${Math.round(items / 20)} | ${(legs / 20).toFixed(1)} |`,
  )
}
console.log(
  `\nChests not included (a Rift Cache alone: ${CHESTS.cache.items} items, legendary guaranteed).`,
)
