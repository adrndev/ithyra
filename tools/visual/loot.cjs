// Visual test: node tools/visual/loot.cjs <outdir> <prefix> (with `pnpm dev` running). Uses window.__game/__shared (dev only).
// Fights a pack for natural drops, spawns one drop per rarity, picks up, inventory + tooltip, level-up, character sheet.
const { chromium } = require('playwright')
const [SP, pre] = process.argv.slice(2)
;(async () => {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  p.on(
    'console',
    (m) => m.type() === 'error' && !/ReadPixels/.test(m.text()) && errs.push(m.text()),
  )
  await p.goto('http://localhost:5173')
  await p.waitForTimeout(3000)
  // 1. natural drops from a fight (magic find boost so the test reliably sees loot)
  await p.evaluate(() => {
    const g = window.__game
    g.sim.player.stats.magicFind = 300
    const m = g.sim.player.m
    m.x = 47.5 * 16
    m.y = 29 * 16
  })
  await p.mouse.move(700, 380)
  await p.mouse.down()
  await p.waitForTimeout(6000)
  await p.mouse.up()
  console.log(
    'drops after fight',
    await p.evaluate(() =>
      window.__game.sim.drops
        .map((d) => d.loot.kind + (d.loot.item ? ':' + d.loot.item.rarity : ''))
        .join(','),
    ),
  )
  // 2. one showcase drop per rarity in a row south of the player
  await p.evaluate(() => {
    const g = window.__game,
      S = window.__shared,
      rng = S.createRng('showcase'),
      pl = g.sim.player.m
    S.RARITIES.forEach((r, i) =>
      g.sim.drops.push({
        id: 90000 + i,
        x: pl.x - 60 + i * 24,
        y: pl.y + 40,
        ttl: 999,
        loot: { kind: 'item', item: S.generateItem(rng, { ilvl: 8, rarity: r }) },
      }),
    )
  })
  await p.waitForTimeout(800)
  await p.screenshot({ path: `${SP}/${pre}-1-drops.png` })
  // 3. step onto each drop (teleport; walking paths are blocked by enemies at random)
  for (let i = 0; i < 8; i++) {
    const left = await p.evaluate(() => {
      const g = window.__game,
        d = g.sim.drops.find((d) => d.loot.kind === 'item')
      if (!d) return 0
      g.sim.player.m.x = d.x
      g.sim.player.m.y = d.y
      return g.sim.drops.length
    })
    if (!left) break
    await p.waitForTimeout(250)
  }
  const bag = await p.evaluate(() =>
    window.__game.char.bag.filter(Boolean).map((i) => i.rarity + ':' + i.name),
  )
  console.log('bag', bag.length, bag.join(' | '))
  // 4. inventory with tooltip + compare on the best item
  await p.keyboard.press('KeyI')
  await p.waitForTimeout(300)
  const idx = await p.evaluate(() => {
    const b = window.__game.char.bag
    const order = ['legendary', 'set', 'epic', 'rare']
    for (const r of order) {
      const i = b.findIndex((x) => x && x.rarity === r)
      if (i >= 0) return i
    }
    return 0
  })
  const cell = p.locator('.bag .cell').nth(idx)
  await cell.hover()
  await p.waitForTimeout(300)
  await p.screenshot({ path: `${SP}/${pre}-2-inventory.png` })
  const before = await p.evaluate(
    () => JSON.stringify(window.__game.stats.damage) + ' hp ' + window.__game.stats.maxHp,
  )
  await cell.dblclick()
  await p.waitForTimeout(300)
  const after = await p.evaluate(
    () => JSON.stringify(window.__game.stats.damage) + ' hp ' + window.__game.stats.maxHp,
  )
  console.log('stats before/after equip', before, '->', after)
  await p.keyboard.press('KeyI')
  // 5. level-up
  await p.evaluate(() => window.__game.grantXp(800))
  await p.waitForTimeout(250)
  await p.screenshot({ path: `${SP}/${pre}-3-levelup.png` })
  await p.keyboard.press('KeyC')
  await p.waitForTimeout(300)
  await p.locator('button[aria-label="Add Strength"]').click()
  await p.locator('button[aria-label="Rank up Slash"]').click()
  await p.waitForTimeout(200)
  await p.screenshot({ path: `${SP}/${pre}-4-character.png` })
  console.log(
    'char',
    await p.evaluate(() =>
      JSON.stringify({
        lvl: window.__game.char.level,
        str: window.__game.char.attrs.str,
        slash: window.__game.char.skillRanks.slash,
        pts: window.__game.char.attrPoints,
      }),
    ),
  )
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
