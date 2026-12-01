/** Town NPCs: map objects of class `npc` are matched by name. */
export interface NpcDef {
  name: string
  title: string
  /** pxl portrait key (art/town.px.js). */
  portrait: string
  role: 'quests' | 'vendor' | 'smith' | 'bounty' | 'chatter' | 'tavern'
  greeting: string
  /** Flavor lines picked at random after the greeting. */
  lines: string[]
  /** Time-of-day window when they're out (wraps past midnight); always out if absent. */
  hours?: readonly [number, number]
}

export const NPCS = {
  elder: {
    name: 'Elder Maren',
    title: 'Keeper of the Hearth',
    portrait: 'portrait_elder',
    role: 'quests',
    greeting: 'The Veil is thin tonight, Wayfarer. Mossvale needs steady hands.',
    lines: [
      'Light keeps them back. Mostly.',
      'My grandmother sealed that crypt. We should have left it sealed.',
    ],
  },
  guard: {
    name: 'Captain Hale',
    title: 'Town Watch',
    portrait: 'portrait_guard',
    role: 'quests',
    greeting: 'Keep your blade sharp and your lantern lit.',
    lines: [
      'Boars have been charging the fences again.',
      'If you see red eyes in the dark, run. Then come tell me.',
    ],
  },
  trader: {
    name: 'Tobin',
    title: 'Traveling Merchant',
    portrait: 'portrait_trader',
    role: 'vendor',
    hours: [0.25, 0.85],
    greeting: 'Coin for goods, goods for coin. Fair as the scales.',
    lines: ['Fresh stock every dawn.', 'I buy anything that does not bite.'],
  },
  smith: {
    name: 'Brunhild',
    title: 'Blacksmith',
    portrait: 'portrait_smith',
    role: 'smith',
    hours: [0.27, 0.8],
    greeting: 'Bring me scrap and I will make that gear sing.',
    lines: [
      'Salvage the junk, upgrade the keepers.',
      'Five hammer marks is all good steel can take.',
    ],
  },
  fisher: {
    name: 'Old Pell',
    title: 'Fisherman',
    portrait: 'portrait_fisher',
    role: 'chatter',
    hours: [0.62, 0.4],
    greeting: 'Fish bite better when it rains. So do the slimes.',
    lines: [
      'Saw something glowing under the lake last night.',
      'Patience, Wayfarer. The lake gives to those who wait.',
    ],
  },
  innkeeper: {
    name: 'Mags',
    title: 'The Sleepy Lantern',
    portrait: 'portrait_innkeeper',
    role: 'tavern',
    greeting: 'Swords for hire, ale for the rest. Pick your company, Wayfarer.',
    lines: ['New faces drift in every dawn.', 'Treat them well and they stick around.'],
  },
  // Story companions wait in town until recruited (quests c1, c2).
  brann: {
    name: 'Brann',
    title: 'Dwarven Shieldbearer',
    portrait: 'portrait_brann',
    role: 'quests',
    greeting: 'Stone does not move. Neither do I.',
    lines: ['My shield has outlived three kings.', 'Boars. Hate boars.'],
  },
  lys: {
    name: 'Lys',
    title: 'Elven Ranger',
    portrait: 'portrait_lys',
    role: 'quests',
    greeting: 'Quietly, Wayfarer. Something listens beneath this town.',
    lines: ['Arrows do not miss. Archers do.', 'The crypt air smells of old magic.'],
  },
  // Act 2 (Phase 10): Whisperwood and Saltglass Coast.
  maera: {
    name: 'Warden Maera',
    title: 'Keeper of Whisperwood',
    portrait: 'portrait_maera',
    role: 'quests',
    greeting: 'Walk softly. The wood remembers every footstep.',
    lines: [
      'The fae used to dance here. Now they bite.',
      'Something nests under the roots. Something with too many legs.',
    ],
  },
  harbormaster: {
    name: 'Harbormaster Ione',
    title: 'Brinewick Harbor',
    portrait: 'portrait_harbormaster',
    role: 'quests',
    greeting: 'Tide is turning, Wayfarer. Wrong way, lately.',
    lines: [
      'Three ships lost this month. Their crews came back. Walking.',
      'Bells ring under the water at night. There is no bell tower down there.',
    ],
  },
  mirelle: {
    name: 'Mirelle',
    title: 'Fae-touched Lightbearer',
    portrait: 'portrait_mirelle',
    role: 'quests',
    greeting: 'You carry a light. Good. The wood is hungry for it.',
    lines: [
      'My lantern was a gift. The price was my shadow.',
      'Pixies are only cruel when they are frightened.',
    ],
  },
  kett: {
    name: 'Kett',
    title: 'Salt-scarred Corsair',
    portrait: 'portrait_kett',
    role: 'quests',
    greeting: 'Buy me a drink or show me a fight. Either works.',
    lines: ['Lost my ship to the Tidecaller. Want it back. Or want it dead.', 'Crabs. Hate crabs.'],
  },
} as const satisfies Record<string, NpcDef>
export type NpcId = keyof typeof NPCS
