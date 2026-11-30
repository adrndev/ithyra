import {
  BASES,
  itemTitle,
  LEGENDARIES,
  RARITY,
  SETS,
  STAT_LABELS,
  type CombatStats,
  type Item,
  gemMods,
  MATERIALS,
} from '@ithyra/shared'

export interface Line {
  text: string
  cls?: string
}

const SLOT_NAMES: Record<string, string> = {
  mainHand: 'Weapon',
  offHand: 'Shield',
  head: 'Helm',
  chest: 'Armor',
  gloves: 'Gloves',
  legs: 'Legs',
  boots: 'Boots',
  belt: 'Belt',
  amulet: 'Amulet',
  ring: 'Ring',
  lantern: 'Lantern',
}

/** Tooltip lines for an item; `equippedSets` = equipped piece count per set id. */
export function itemLines(item: Item, equippedSets: Record<string, number> = {}): Line[] {
  const base = BASES[item.base]
  const lines: Line[] = [
    { text: itemTitle(item), cls: 'name' },
    {
      text: `${item.rarity[0]!.toUpperCase()}${item.rarity.slice(1)} ${SLOT_NAMES[base.slot]} · ilvl ${item.ilvl}`,
      cls: 'sub',
    },
  ]
  if ('damage' in base)
    lines.push({ text: `${base.damage[0]}–${base.damage[1]} Damage`, cls: 'big' })
  if ('implicit' in base)
    for (const [k, v] of Object.entries(base.implicit))
      lines.push({
        text: STAT_LABELS[k as keyof typeof STAT_LABELS].replace('{v}', String(v)),
        cls: 'implicit',
      })
  for (const a of item.affixes)
    lines.push({
      text: `${STAT_LABELS[a.stat].replace('{v}', String(a.value))}  ·T${a.tier}`,
      cls: 'affix',
    })
  if (item.legendary) lines.push({ text: LEGENDARIES[item.legendary].power, cls: 'power' })
  for (const g of item.sockets ?? [])
    lines.push(
      g
        ? {
            text: `◆ ${MATERIALS[g]!.name}: ${Object.entries(gemMods(g))
              .map(([k, v]) => STAT_LABELS[k as keyof typeof STAT_LABELS].replace('{v}', String(v)))
              .join(', ')}`,
            cls: 'gem',
          }
        : { text: '◇ Empty socket', cls: 'off' },
    )
  if (item.reforges) lines.push({ text: `Reforged ×${item.reforges}`, cls: 'off' })
  if (item.set) {
    const set = SETS[item.set.id]
    const n = equippedSets[item.set.id] ?? 0
    lines.push({ text: `${set.name} (${n}/${Object.keys(set.pieces).length})`, cls: 'set' })
    for (const b of set.bonuses)
      lines.push({ text: `(${b.count}) ${b.text}`, cls: n >= b.count ? 'set' : 'off' })
  }
  return lines
}

export const rarityColor = (item: Item) => RARITY[item.rarity].color

/** Readable stat diffs between two stat blocks (only the ones that changed). */
export function statDiff(now: CombatStats, next: CombatStats): Line[] {
  const avg = (s: CombatStats) => (s.damage[0] + s.damage[1]) / 2
  const rows: [string, number, number, number][] = [
    ['Damage', avg(now), avg(next), 1],
    ['Health', now.maxHp, next.maxHp, 1],
    ['Armor', now.armor, next.armor, 1],
    ['Crit %', now.critChance * 100, next.critChance * 100, 1],
    ['Move speed', now.speed, next.speed, 1],
    ['Life steal %', now.lifeSteal * 100, next.lifeSteal * 100, 1],
    ['Magic find', now.magicFind, next.magicFind, 1],
  ]
  return rows
    .filter(([, a, b]) => Math.abs(a - b) > 0.01)
    .map(([name, a, b]) => {
      const d = Math.round((b - a) * 10) / 10
      return { text: `${d > 0 ? '+' : ''}${d} ${name}`, cls: d > 0 ? 'up' : 'down' }
    })
}
