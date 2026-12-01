import { describe, expect, it } from 'vitest'
import { createCharacter, turnInQuest } from '../character/character'
import { QUESTS } from '../data/quests'
import { acceptQuest, canAccept, dailyBounties, progressText, questEvent } from './quests'

const q = (id: string) => QUESTS.find((x) => x.id === id)!

describe('quests', () => {
  it('chains main quests, tracks sequential objectives, and pays out on turn-in', () => {
    const c = createCharacter()
    expect(canAccept(c, q('m2'))).toBe(false) // needs m1 done
    expect(acceptQuest(c, q('m1'))).toBe(true)
    for (let i = 0; i < 4; i++) questEvent(c, QUESTS, { type: 'kill', kind: 'slime', elite: false })
    expect(progressText(q('m1'), c.quests.m1!)).toBe('Slay 5 Slimes 4/5')
    questEvent(c, QUESTS, { type: 'kill', kind: 'boar', elite: false }) // wrong kind: ignored
    questEvent(c, QUESTS, { type: 'kill', kind: 'slime', elite: false })
    expect(c.quests.m1!.status).toBe('complete')
    const gold = c.gold
    expect(turnInQuest(c, q('m1'), 'x')).toMatchObject({ levels: 0 })
    expect(c.gold).toBe(gold + 30)
    expect(turnInQuest(c, q('m1'), 'x')).toBeNull() // only once
    expect(canAccept(c, q('m2'))).toBe(true)

    // two-step quest: kills, then talk
    acceptQuest(c, q('s5'))
    for (let i = 0; i < 4; i++)
      questEvent(c, QUESTS, { type: 'kill', kind: 'pyromancer', elite: false })
    expect(c.quests.s5).toMatchObject({ step: 1, status: 'active' })
    questEvent(c, QUESTS, { type: 'talk', npc: 'elder' })
    expect(c.quests.s5!.status).toBe('complete')
    const res = turnInQuest(c, q('s5'), 'x')!
    expect(res.item?.rarity).toBe('uncommon')
    expect(c.bag).toContain(res.item)
  })

  it('daily bounties are stable per day and differ across days', () => {
    expect(dailyBounties('2026-11-30', 5)).toEqual(dailyBounties('2026-11-30', 5))
    expect(dailyBounties('2026-11-30', 5).map((b) => b.name)).not.toEqual(
      dailyBounties('2026-12-01', 5).map((b) => b.name),
    )
    expect(dailyBounties('2026-11-30', 5)).toHaveLength(3)
  })

  it('Act 2 objectives: visiting a region, a biome floor and a named boss', () => {
    const c = createCharacter()
    for (const id of ['m1', 'm2', 'm3', 'm4', 'm5'])
      c.quests[id] = { step: 0, progress: 0, status: 'done' }
    c.level = 12
    expect(acceptQuest(c, q('a1'))).toBe(true)
    questEvent(c, QUESTS, { type: 'visit', region: 'saltglass' })
    expect(c.quests.a1!.step).toBe(0) // wrong region
    questEvent(c, QUESTS, { type: 'visit', region: 'whisperwood' })
    questEvent(c, QUESTS, { type: 'talk', npc: 'maera' })
    expect(c.quests.a1!.status).toBe('complete')
    c.quests.a1!.status = 'done'
    for (const id of ['a2', 'a3', 'a4']) c.quests[id] = { step: 0, progress: 0, status: 'done' }
    acceptQuest(c, q('a5'))
    questEvent(c, QUESTS, { type: 'depth', depth: 3, biome: 'crypt' })
    expect(c.quests.a5!.step).toBe(0) // the crypt doesn't count
    questEvent(c, QUESTS, { type: 'depth', depth: 3, biome: 'cave' })
    questEvent(c, QUESTS, { type: 'boss', unit: 'boss' })
    expect(c.quests.a5!.status).toBe('active') // the Bone Warden isn't the Weaver
    questEvent(c, QUESTS, { type: 'boss', unit: 'weaver' })
    expect(c.quests.a5!.status).toBe('complete')
    expect(progressText(q('a5'), c.quests.a5!)).toBe('Return to Warden Maera')
  })
})
