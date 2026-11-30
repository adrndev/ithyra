// Visual test: node tools/visual/ui.cjs <outdir> <prefix> (with `pnpm dev` running). Uses window.__game/__shared (dev only).
// HUD, inventory + tooltip, character sheet, level-up banner, boss bar + minimap, death banner.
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
  const shot = (n) => p.screenshot({ path: `${SP}/${pre}-${n}.png` })
  // Stock the character: a bag of mixed rarities, some gear, points to spend.
  await p.evaluate(() => {
    const g = window.__game
    const S = window.__shared
    const rng = S.createRng('ui-test')
    for (const r of [
      'common',
      'uncommon',
      'rare',
      'epic',
      'legendary',
      'set',
      'rare',
      'uncommon',
      'epic',
      'common',
      'legendary',
    ])
      S.addToBag(g.char, S.generateItem(rng, { ilvl: 10, rarity: r }))
    g.char.equipment.chest = S.generateItem(rng, { ilvl: 6, rarity: 'rare' })
    g.char.gold = 1234
    g.grantXp(900)
  })
  await p.waitForTimeout(400)
  await shot('1-hud-levelup')
  await p.keyboard.press('KeyI')
  await p.waitForTimeout(300)
  const leg = await p.evaluate(() =>
    window.__game.char.bag.findIndex((i) => i && i.rarity === 'legendary'),
  )
  await p.locator('.bag .px-slot').nth(leg).hover()
  await p.waitForTimeout(300)
  await shot('2-inventory')
  await p.keyboard.press('KeyI')
  await p.keyboard.press('KeyC')
  await p.waitForTimeout(300)
  await shot('3-character')
  await p.keyboard.press('KeyC')
  // Boss floor for the boss bar and minimap.
  await p.evaluate(() => window.__game.enterLevel({ kind: 'dungeon', seed: 'uitest', depth: 3 }))
  await p.waitForTimeout(1500)
  await p.evaluate(() => {
    const g = window.__game
    const boss = g.sim.units.find((u) => u.kind === 'boss')
    boss.hp = boss.stats.maxHp * 0.62
  })
  await p.waitForTimeout(600)
  await shot('4-boss')
  await p.evaluate(() => {
    window.__game.sim.player.hp = 0
  })
  await p.waitForTimeout(600)
  await shot('5-dead')
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
