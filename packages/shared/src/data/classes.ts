import type { Attr } from '../character/character'
import type { Mods, WeaponKind } from './items'
import type { SkillDef, SkillId } from './skills'
import type { UnitKind } from './units'

export type ClassId = 'warden' | 'ranger' | 'arcanist' | 'shade'

export interface ClassDef {
  name: string
  role: string
  desc: string
  /** Player unit (base stats, hitbox) in data/units. */
  unit: UnitKind
  /** +1% damage per point (dexterity also adds crit, intelligence cooldowns). */
  primary: Attr
  /** Hotbar order: basic attack (LMB), then RMB, Q, E. */
  skills: readonly [SkillId, SkillId, SkillId, SkillId]
  weapons: readonly WeaponKind[]
  /** Two-handed weapon: no off-hand. */
  twoHanded?: boolean
  starter: 'rusty_sword' | 'short_bow' | 'apprentice_wand' | 'rusty_dagger'
  branches: readonly [string, string, string]
  passive: string
}

export const CLASSES: Record<ClassId, ClassDef> = {
  warden: {
    name: 'Warden',
    role: 'Melee bruiser',
    desc: 'Sword and shield. Wades into packs and holds the line.',
    unit: 'warden',
    primary: 'str',
    skills: ['slash', 'bash', 'whirlwind', 'slam'],
    weapons: ['sword', 'axe'],
    starter: 'rusty_sword',
    branches: ['Bulwark', 'Fury', 'Lantern'],
    passive: '+10% armor',
  },
  ranger: {
    name: 'Ranger',
    role: 'Ranged hunter',
    desc: 'Bows, volleys and flares that light up the dark.',
    unit: 'ranger',
    primary: 'dex',
    skills: ['shot', 'multishot', 'tumble', 'flare'],
    weapons: ['bow'],
    twoHanded: true,
    starter: 'short_bow',
    branches: ['Marksman', 'Survival', 'Flares'],
    passive: '+5% crit chance',
  },
  arcanist: {
    name: 'Arcanist',
    role: 'Elemental caster',
    desc: 'Fire, frost and lightning. Every spell is a light in the dark.',
    unit: 'arcanist',
    primary: 'int',
    skills: ['spark', 'fireball', 'frost_nova', 'arc_burst'],
    weapons: ['wand'],
    starter: 'apprentice_wand',
    branches: ['Pyromancy', 'Cryomancy', 'Storm'],
    passive: '+10% cooldown reduction',
  },
  shade: {
    name: 'Shade',
    role: 'Melee assassin',
    desc: 'Daggers and shadow. Strongest at night and underground.',
    unit: 'assassin',
    primary: 'dex',
    skills: ['stab', 'shadowstep', 'fan_of_knives', 'eviscerate'],
    weapons: ['dagger'],
    starter: 'rusty_dagger',
    branches: ['Shadows', 'Blades', 'Venom'],
    passive: '+20% damage in darkness (night, dungeons)',
  },
}

/** Class passives as stat mods; `dark` = night outdoors or underground. */
export function classMods(cls: ClassId, dark: boolean): Mods {
  if (cls === 'warden') return { armorPct: 10 }
  if (cls === 'ranger') return { critChance: 5 }
  if (cls === 'arcanist') return { cdr: 10 }
  return dark ? { damagePct: 20 } : {}
}

/**
 * Talent tree: per class 3 branches × 4 tiers. Tier t opens after 2t points in that branch.
 * `mods` apply once per rank; a `rune` (always max 1) rewrites one of the class's skills.
 */
export interface ClassTalentDef {
  id: string
  cls: ClassId
  name: string
  desc: string
  branch: 0 | 1 | 2
  tier: 0 | 1 | 2 | 3
  max: number
  mods?: Mods
  rune?: { skill: SkillId; patch: Partial<SkillDef> }
}
export const TIER_POINTS = 2

type Row = [string, string, string, Mods | ClassTalentDef['rune'], number?]
const tree = (cls: ClassId, branches: [Row[], Row[], Row[]]): ClassTalentDef[] =>
  branches.flatMap((rows, b) =>
    rows.map(([id, name, desc, eff, max], t) => {
      const rune = eff && 'patch' in eff ? (eff as ClassTalentDef['rune']) : undefined
      return {
        id,
        cls,
        name,
        desc,
        branch: b as 0 | 1 | 2,
        tier: t as 0 | 1 | 2 | 3,
        max: rune ? 1 : (max ?? 3),
        ...(rune ? { rune } : { mods: eff as Mods }),
      }
    }),
  )

const skillMod = (id: SkillId, m: { cd?: number; dmg?: number }): Mods => ({ skill: { [id]: m } })

export const TALENTS: ClassTalentDef[] = [
  ...tree('warden', [
    [
      ['iron_skin', 'Iron Skin', '+6% armor', { armorPct: 6 }],
      [
        'shield_wall',
        'Shield Wall',
        'Shield Bash: −15% cooldown, +15% damage',
        skillMod('bash', { cd: 0.85, dmg: 1.15 }),
      ],
      ['stalwart', 'Stalwart', '+5% health', { hpPct: 5 }],
      [
        'quake',
        'Rune: Quake',
        'Ground Slam reaches further and stuns',
        { skill: 'slam', patch: { range: 72, status: { kind: 'stun', time: 1, power: 0 } } },
      ],
    ],
    [
      ['edge', 'Keen Edge', '+4% damage', { damagePct: 4 }],
      ['cleave', 'Cleave', 'Slash: +12% damage', skillMod('slash', { dmg: 1.12 })],
      ['bloodlust', 'Bloodlust', '+1% life steal', { lifeSteal: 1 }],
      [
        'tempest',
        'Rune: Tempest',
        'Whirlwind grows wider and hits harder',
        { skill: 'whirlwind', patch: { range: 50, coef: 2.1 } },
      ],
    ],
    [
      ['lamplight', 'Lamplight', '+10 light radius', { lightRadius: 10 }],
      ['warmth', 'Hearth Warmth', '+0.5 health/s regen', { hpRegen: 0.5 }],
      ['resolve', 'Resolve', '+3% cooldown reduction', { cdr: 3 }],
      [
        'searing_slam',
        'Rune: Searing Slam',
        'Ground Slam sets foes ablaze (fire)',
        {
          skill: 'slam',
          patch: {
            element: 'fire',
            light: [1, 0.5, 0.2],
            status: { kind: 'burn', time: 3, power: 6 },
          },
        },
      ],
    ],
  ]),
  ...tree('ranger', [
    [
      ['keen_eye', 'Keen Eye', '+2% crit chance', { critChance: 2 }],
      ['steady_aim', 'Steady Aim', 'Shot: +12% damage', skillMod('shot', { dmg: 1.12 })],
      ['deadeye', 'Deadeye', '+15% crit damage', { critMult: 15 }],
      [
        'hail',
        'Rune: Hail of Arrows',
        'Multishot fires 7 arrows in a wider fan',
        { skill: 'multishot', patch: { count: 7, spread: 60 } },
      ],
    ],
    [
      ['hide_armor', 'Hide Armor', '+6 armor', { armor: 6 }],
      ['fleet', 'Fleet-footed', '+4% move speed', { moveSpeedPct: 4 }],
      ['second_wind', 'Second Wind', '+0.6 health/s regen', { hpRegen: 0.6 }],
      [
        'smoke_tumble',
        'Rune: Smoke Tumble',
        'Tumble hits harder and slows',
        { skill: 'tumble', patch: { coef: 1.3, status: { kind: 'slow', time: 2, power: 0.5 } } },
      ],
    ],
    [
      ['kindling', 'Kindling', '+1 burn damage on hit', { burnOnHit: 1 }],
      ['quick_draw', 'Quick Draw', '+3% cooldown reduction', { cdr: 3 }],
      [
        'bright_flare',
        'Bright Flare',
        'Flare: +15% damage, −10% cooldown',
        skillMod('flare', { dmg: 1.15, cd: 0.9 }),
      ],
      [
        'starfall',
        'Rune: Starfall',
        'Flare splits into three',
        { skill: 'flare', patch: { count: 3, spread: 24 } },
      ],
    ],
  ]),
  ...tree('arcanist', [
    [
      ['ember', 'Ember Heart', '+4% damage', { damagePct: 4 }],
      ['fuel', 'Fuel the Fire', 'Fireball: +12% damage', skillMod('fireball', { dmg: 1.12 })],
      ['cinders', 'Cinders', '+2 burn damage on hit', { burnOnHit: 2 }],
      [
        'twin_flame',
        'Rune: Twin Flame',
        'Fireball casts two',
        { skill: 'fireball', patch: { count: 2, spread: 14 } },
      ],
    ],
    [
      ['chill', 'Rime Ward', '+6% armor', { armorPct: 6 }],
      [
        'deep_freeze',
        'Deep Freeze',
        'Frost Nova: −12% cooldown',
        skillMod('frost_nova', { cd: 0.88 }),
      ],
      ['ice_ward', 'Ice Ward', '+5% health', { hpPct: 5 }],
      [
        'glacier',
        'Rune: Glacier',
        'Frost Nova reaches further and freezes',
        {
          skill: 'frost_nova',
          patch: { range: 76, status: { kind: 'stun', time: 0.8, power: 0 } },
        },
      ],
    ],
    [
      ['static', 'Static', '+2% crit chance', { critChance: 2 }],
      ['conduit', 'Conduit', 'Spark: +12% damage', skillMod('spark', { dmg: 1.12 })],
      ['focus', 'Focus', '+3% cooldown reduction', { cdr: 3 }],
      [
        'storm_web',
        'Rune: Storm Web',
        'Arc Burst fires 6 bolts in a wide fan',
        { skill: 'arc_burst', patch: { count: 6, spread: 70 } },
      ],
    ],
  ]),
  ...tree('shade', [
    [
      ['nightborn', 'Nightborn', '+4% damage', { damagePct: 4 }],
      ['veil_step', 'Veil Step', 'Shadowstep: −15% cooldown', skillMod('shadowstep', { cd: 0.85 })],
      ['umbral', 'Umbral Hunger', '+1% life steal', { lifeSteal: 1 }],
      [
        'phantom',
        'Rune: Phantom',
        'Shadowstep travels further and hits harder',
        { skill: 'shadowstep', patch: { dashTime: 0.26, coef: 2.2 } },
      ],
    ],
    [
      ['precision', 'Precision', '+2.5% crit chance', { critChance: 2.5 }],
      ['twin_blades', 'Twin Blades', 'Stab: +12% damage', skillMod('stab', { dmg: 1.12 })],
      ['lethality', 'Lethality', '+20% crit damage', { critMult: 20 }],
      [
        'execution',
        'Rune: Execution',
        'Eviscerate hits much harder and further',
        { skill: 'eviscerate', patch: { coef: 4.2, range: 30 } },
      ],
    ],
    [
      ['toxins', 'Toxins', '+1 burn damage on hit', { burnOnHit: 1 }],
      ['agility', 'Agility', '+4% move speed', { moveSpeedPct: 4 }],
      [
        'knife_rain',
        'Knife Rain',
        'Fan of Knives: +15% damage, −10% cooldown',
        skillMod('fan_of_knives', { dmg: 1.15, cd: 0.9 }),
      ],
      [
        'steel_storm',
        'Rune: Storm of Steel',
        'Fan of Knives throws 14 blades',
        { skill: 'fan_of_knives', patch: { count: 14, spread: 335 } },
      ],
    ],
  ]),
]

export const talentDef = (id: string) => TALENTS.find((t) => t.id === id)

export const SKILL_NAMES: Partial<Record<SkillId, string>> = {
  slash: 'Slash',
  bash: 'Shield Bash',
  whirlwind: 'Whirlwind',
  slam: 'Ground Slam',
  shot: 'Shot',
  multishot: 'Multishot',
  tumble: 'Tumble',
  flare: 'Flare Arrow',
  spark: 'Spark',
  fireball: 'Fireball',
  frost_nova: 'Frost Nova',
  arc_burst: 'Arc Burst',
  stab: 'Stab',
  shadowstep: 'Shadowstep',
  fan_of_knives: 'Fan of Knives',
  eviscerate: 'Eviscerate',
}
