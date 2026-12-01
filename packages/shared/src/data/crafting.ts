// Phase 11 content: materials, professions, gathering nodes, fish, gems, buffs, recipes,
// bestiary lore and achievements. Systems live in crafting/ and progression/.
import type { Mods } from './items'

export const PROFESSIONS = [
  'mining',
  'herbalism',
  'woodcutting',
  'fishing',
  'alchemy',
  'cooking',
] as const
export type Profession = (typeof PROFESSIONS)[number]
export const PROF_NAMES: Record<Profession, string> = {
  mining: 'Mining',
  herbalism: 'Herbalism',
  woodcutting: 'Woodcutting',
  fishing: 'Fishing',
  alchemy: 'Alchemy',
  cooking: 'Cooking',
}
export const MAX_PROF_LEVEL = 20

/** Tools upgrade at the smith: each tier adds yield (gathering) or speeds bites (rod). */
export const TOOLS = {
  pickaxe: 'mining',
  sickle: 'herbalism',
  hatchet: 'woodcutting',
  rod: 'fishing',
} as const
export type Tool = keyof typeof TOOLS
export const TOOL_NAMES: Record<Tool, string> = {
  pickaxe: 'Pickaxe',
  sickle: 'Sickle',
  hatchet: 'Hatchet',
  rod: 'Fishing Rod',
}
export const MAX_TOOL = 4
/** Upgrading a tool from tier t costs gold and materials. */
export const toolCost = (t: number) => ({
  gold: 150 * t * t,
  mats: { copper_ore: 4 * t, oak_log: 3 * t, ...(t >= 2 ? { iron_ore: 3 * (t - 1) } : {}) },
})

export interface MaterialDef {
  name: string
  /** pxl icon key. */
  icon: string
  kind: 'ore' | 'herb' | 'wood' | 'fish' | 'gem'
  value: number
}

const M = (name: string, icon: string, kind: MaterialDef['kind'], value: number): MaterialDef => ({
  name,
  icon,
  kind,
  value,
})

// Gems: 4 kinds × 3 cuts; combine 3 of a cut into 1 of the next at the jeweler.
export const GEMS = {
  ruby: { name: 'Ruby', stat: 'damagePct', values: [2, 4, 7] },
  sapphire: { name: 'Sapphire', stat: 'armorPct', values: [4, 8, 14] },
  emerald: { name: 'Emerald', stat: 'critChance', values: [1, 2, 3.5] },
  topaz: { name: 'Topaz', stat: 'magicFind', values: [5, 10, 18] },
} as const
export type GemKind = keyof typeof GEMS
export const GEM_CUTS = ['Chipped', 'Flawed', 'Perfect'] as const
export const gemId = (kind: GemKind, cut: number) => `${kind}_${cut + 1}`
export function parseGem(id: string): { kind: GemKind; cut: number } | null {
  const [kind, n] = id.split('_')
  return kind && kind in GEMS && n ? { kind: kind as GemKind, cut: Number(n) - 1 } : null
}
export const gemMods = (id: string): Mods => {
  const g = parseGem(id)
  return g ? { [GEMS[g.kind].stat]: GEMS[g.kind].values[g.cut]! } : {}
}

export const MATERIALS: Record<string, MaterialDef> = {
  copper_ore: M('Copper Ore', 'mat_copper', 'ore', 4),
  iron_ore: M('Iron Ore', 'mat_iron', 'ore', 9),
  sunroot: M('Sunroot', 'mat_sunroot', 'herb', 4),
  moonpetal: M('Moonpetal', 'mat_moonpetal', 'herb', 8),
  oak_log: M('Oak Log', 'mat_log', 'wood', 3),
  // Fish (see FISH for where/when they bite)
  perch: M('Perch', 'fish_perch', 'fish', 3),
  carp: M('Carp', 'fish_carp', 'fish', 5),
  trout: M('Rain Trout', 'fish_trout', 'fish', 8),
  moonfish: M('Moonfish', 'fish_moon', 'fish', 14),
  storm_eel: M('Storm Eel', 'fish_eel', 'fish', 20),
  goldfin: M('Goldfin', 'fish_gold', 'fish', 40),
  lakelord: M('The Lakelord', 'fish_lord', 'fish', 250),
  // Gems
  ...Object.fromEntries(
    (Object.keys(GEMS) as GemKind[]).flatMap((k) =>
      GEM_CUTS.map((cut, i) => [
        gemId(k, i),
        M(`${cut} ${GEMS[k].name}`, `gem_${k}`, 'gem', 15 * 3 ** i),
      ]),
    ),
  ),
}

export interface NodeDef {
  name: string
  prof: Profession
  /** Profession level needed. */
  level: number
  /** [material, min, max] (+ tool tier − 1 to max). */
  yields: readonly [string, number, number][]
  /** Rare extras: [material, chance]. */
  extras?: readonly [string, number][]
  /** Yields double at night (moonpetal). */
  night?: boolean
  respawn: number
  xp: number
}

/** Map objects of class `node` are matched by name. */
export const NODES: Record<string, NodeDef> = {
  copper_vein: {
    name: 'Copper Vein',
    prof: 'mining',
    level: 1,
    yields: [['copper_ore', 1, 3]],
    extras: [
      ['ruby_1', 0.05],
      ['sapphire_1', 0.05],
    ],
    respawn: 60,
    xp: 8,
  },
  iron_vein: {
    name: 'Iron Vein',
    prof: 'mining',
    level: 5,
    yields: [['iron_ore', 1, 2]],
    extras: [
      ['emerald_1', 0.06],
      ['topaz_1', 0.06],
    ],
    respawn: 90,
    xp: 16,
  },
  sunroot: {
    name: 'Sunroot',
    prof: 'herbalism',
    level: 1,
    yields: [['sunroot', 1, 3]],
    respawn: 50,
    xp: 7,
  },
  moonpetal: {
    name: 'Moonpetal',
    prof: 'herbalism',
    level: 3,
    yields: [['moonpetal', 1, 2]],
    night: true,
    respawn: 70,
    xp: 12,
  },
  oak_tree: {
    name: 'Oak Tree',
    prof: 'woodcutting',
    level: 1,
    yields: [['oak_log', 2, 4]],
    respawn: 80,
    xp: 8,
  },
}
/** Hold-to-gather time, seconds (tools shave it). */
export const GATHER_TIME = 1.4

export interface FishDef {
  /** Base bite weight; conditions multiply it. */
  weight: number
  /** [min, max] kg. */
  size: readonly [number, number]
  /** Fishing level needed. */
  level: number
  night?: boolean
  rain?: boolean
  storm?: boolean
  /** Reel difficulty 0..1 (how much the fish darts). */
  fight: number
  xp: number
}

export const FISH: Record<string, FishDef> = {
  perch: { weight: 50, size: [0.2, 1], level: 1, fight: 0.2, xp: 6 },
  carp: { weight: 30, size: [1, 4], level: 2, fight: 0.35, xp: 9 },
  trout: { weight: 10, size: [0.5, 2.5], level: 3, rain: true, fight: 0.45, xp: 14 },
  moonfish: { weight: 8, size: [0.4, 1.6], level: 4, night: true, fight: 0.5, xp: 18 },
  storm_eel: { weight: 6, size: [1, 3], level: 6, storm: true, fight: 0.7, xp: 26 },
  goldfin: { weight: 2.5, size: [0.3, 1.2], level: 5, fight: 0.6, xp: 35 },
  lakelord: {
    weight: 0.25,
    size: [20, 45],
    level: 8,
    night: true,
    rain: true,
    fight: 0.95,
    xp: 200,
  },
}

/** Timed buffs: one elixir and one food at a time. Durations in real seconds. */
export const BUFFS: Record<string, { name: string; slot: 'elixir' | 'food'; desc: string; icon: string; mods: Mods; duration: number }> = {
  might: { name: 'Elixir of Might', slot: 'elixir', desc: '+12% damage', icon: 'elixir_might', mods: { damagePct: 12 }, duration: 600 },
  ironskin: { name: 'Ironskin Elixir', slot: 'elixir', desc: '+25% armor', icon: 'elixir_iron', mods: { armorPct: 25 }, duration: 600 },
  fortune: { name: 'Elixir of Fortune', slot: 'elixir', desc: '+30 magic find', icon: 'elixir_fortune', mods: { magicFind: 30 }, duration: 600 },
  grilled_perch: { name: 'Grilled Perch', slot: 'food', desc: '+1 health/s', icon: 'food_perch', mods: { hpRegen: 1 }, duration: 900 },
  trout_stew: { name: 'Trout Stew', slot: 'food', desc: '+10% health', icon: 'food_stew', mods: { hpPct: 10 }, duration: 900 },
  moon_pie: { name: 'Moonfish Pie', slot: 'food', desc: '+15 magic find, +5% gold', icon: 'food_pie', mods: { magicFind: 15, goldFind: 5 }, duration: 900 },
  eel_skewer: { name: 'Storm Eel Skewer', slot: 'food', desc: '+6% damage, +4% speed', icon: 'food_skewer', mods: { damagePct: 6, moveSpeedPct: 4 }, duration: 900 },
} // prettier-ignore

export type Station = 'alchemy' | 'cooking' | 'jeweler'
export const STATION_NAMES: Record<Station, string> = {
  alchemy: 'Alchemy Table',
  cooking: 'Campfire',
  jeweler: "Brunhild's Gem Bench",
}

export interface RecipeDef {
  name: string
  station: Station
  /** Profession that levels from it (jeweling uses none). */
  prof?: Profession
  level: number
  inputs: Record<string, number>
  gold?: number
  output: { potion: number } | { buff: string } | { material: string; count: number }
  xp: number
}

export const RECIPES: Record<string, RecipeDef> = {
  health_potion: { name: 'Health Potion', station: 'alchemy', prof: 'alchemy', level: 1, inputs: { sunroot: 2 }, output: { potion: 1 }, xp: 10 },
  might: { name: 'Elixir of Might', station: 'alchemy', prof: 'alchemy', level: 2, inputs: { sunroot: 2, moonpetal: 1, perch: 1 }, output: { buff: 'might' }, xp: 20 },
  ironskin: { name: 'Ironskin Elixir', station: 'alchemy', prof: 'alchemy', level: 3, inputs: { iron_ore: 2, sunroot: 2 }, output: { buff: 'ironskin' }, xp: 24 },
  fortune: { name: 'Elixir of Fortune', station: 'alchemy', prof: 'alchemy', level: 5, inputs: { moonpetal: 2, goldfin: 1 }, output: { buff: 'fortune' }, xp: 40 },
  grilled_perch: { name: 'Grilled Perch', station: 'cooking', prof: 'cooking', level: 1, inputs: { perch: 1, oak_log: 1 }, output: { buff: 'grilled_perch' }, xp: 8 },
  trout_stew: { name: 'Trout Stew', station: 'cooking', prof: 'cooking', level: 2, inputs: { trout: 1, carp: 1, sunroot: 1 }, output: { buff: 'trout_stew' }, xp: 16 },
  moon_pie: { name: 'Moonfish Pie', station: 'cooking', prof: 'cooking', level: 3, inputs: { moonfish: 1, sunroot: 2, oak_log: 1 }, output: { buff: 'moon_pie' }, xp: 22 },
  eel_skewer: { name: 'Storm Eel Skewer', station: 'cooking', prof: 'cooking', level: 5, inputs: { storm_eel: 1, oak_log: 1 }, output: { buff: 'eel_skewer' }, xp: 30 },
  ...Object.fromEntries(
    (Object.keys(GEMS) as GemKind[]).flatMap((k) =>
      [0, 1].map((i) => [
        `cut_${gemId(k, i + 1)}`,
        {
          name: `${GEM_CUTS[i + 1]} ${GEMS[k].name}`,
          station: 'jeweler' as const,
          level: 1,
          inputs: { [gemId(k, i)]: 3 },
          gold: 60 * (i + 1),
          output: { material: gemId(k, i + 1), count: 1 },
          xp: 0,
        },
      ]),
    ),
  ),
} // prettier-ignore

/** Kills of one monster kind unlock bonus damage against it (bestiary). */
export const BESTIARY_TIERS: readonly [number, number][] = [
  [10, 2],
  [50, 4],
  [200, 7],
  [1000, 10],
]
export const LORE: Record<string, string> = {
  slime: 'Ooze from the Veil cracks. Mindless, hungry, oddly loyal once tamed.',
  pyromancer: 'Cultists who traded their warmth for fire. Their robes never stop smoldering.',
  boar: 'Mossvale boars grew mean when the Veil thinned. They still love truffles.',
  shade: 'What walks in the dark between torches. Gone by dawn, back by dusk.',
  mimic: 'A chest that wants to be opened, so it can open you.',
  boss: 'The Bone Warden kept the crypt shut for a century. Something woke it.',
  thief: 'A gold-drunk sprite that steals from the Veil itself. Catch it if you can.',
  wolf: 'Whisperwood wolves hunt in silence now. The fog carries their scent, not their howl.',
  pixie: 'Fae lights that once led lost children home. Now they lead them elsewhere.',
  bramble: 'Thorns that learned to walk. Slow, stubborn, and very hard to cut down.',
  spider: 'Hollowroot spiders. Fast, venomous, and never alone.',
  spinner: 'It spins webs from Veil-thread. Stuck prey stays stuck.',
  golem: 'Root-stone given a heartbeat by something far older than the wood.',
  weaver: 'Mother of every thread under the wood. She was spinning the Veil, one strand at a time.',
  crab: 'Saltshell crabs: armor first, appetite second, manners never.',
  drowned: 'Sailors the sea would not keep. They still remember their ships, if nothing else.',
  siren: 'Her song carries for miles over water. It is never a happy one.',
  stalagmaw:
    'Ten thousand years of dripping water, stacked into a jaw. The Veil taught it to bite.',
  tidecaller:
    'The bell-ringer of the Sunken Temple. Every toll pulls the tide, and the Veil, closer.',
}

/** Achievements: `stat` counters on the character, `goal` to reach; titles are cosmetic. */
export interface AchievementDef {
  name: string
  desc: string
  stat:
    | 'kills'
    | 'fish'
    | 'gathered'
    | 'crafted'
    | 'level'
    | 'companions'
    | 'boss'
    | 'lakelord'
    | 'events'
  goal: number
  title?: string
}
export const ACHIEVEMENTS: Record<string, AchievementDef> = {
  first_blood: { name: 'First Blood', desc: 'Defeat a monster', stat: 'kills', goal: 1 },
  slayer: { name: 'Slayer', desc: 'Defeat 250 monsters', stat: 'kills', goal: 250, title: 'the Slayer' },
  hook: { name: 'Hooked', desc: 'Catch a fish', stat: 'fish', goal: 1 },
  angler: { name: 'Angler', desc: 'Catch 50 fish', stat: 'fish', goal: 50, title: 'the Angler' },
  lakelord: { name: 'Lord of the Lake', desc: 'Land the Lakelord', stat: 'lakelord', goal: 1, title: 'Lakelord' },
  gatherer: { name: 'Gatherer', desc: 'Gather 100 times', stat: 'gathered', goal: 100, title: 'the Forager' },
  crafter: { name: 'Artisan', desc: 'Craft 25 things', stat: 'crafted', goal: 25, title: 'the Artisan' },
  veteran: { name: 'Veteran', desc: 'Reach level 10', stat: 'level', goal: 10, title: 'the Veteran' },
  beastfriend: { name: 'Beastfriend', desc: 'Collect 5 companions', stat: 'companions', goal: 5, title: 'Beastfriend' },
  wardenbane: { name: 'Wardenbane', desc: 'Defeat the Bone Warden', stat: 'boss', goal: 1, title: 'Wardenbane' },
  eventful: { name: 'Riftwalker', desc: 'Win 10 world events', stat: 'events', goal: 10, title: 'Riftwalker' },
} // prettier-ignore
