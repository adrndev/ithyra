/** Town NPCs: map objects of class `npc` are matched by name. */
export interface NpcDef {
  name: string
  title: string
  /** pxl portrait key (art/town.px.js). */
  portrait: string
  role: 'quests' | 'vendor' | 'smith' | 'bounty' | 'chatter'
  greeting: string
  /** Flavor lines picked at random after the greeting. */
  lines: string[]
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
    greeting: 'Coin for goods, goods for coin. Fair as the scales.',
    lines: ['Fresh stock every dawn.', 'I buy anything that does not bite.'],
  },
  smith: {
    name: 'Brunhild',
    title: 'Blacksmith',
    portrait: 'portrait_smith',
    role: 'smith',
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
    greeting: 'Fish bite better when it rains. So do the slimes.',
    lines: [
      'Saw something glowing under the lake last night.',
      'Patience, Wayfarer. The lake gives to those who wait.',
    ],
  },
} as const satisfies Record<string, NpcDef>
export type NpcId = keyof typeof NPCS
