// Visual test: node tools/visual/town.cjs <outdir> <prefix> (with `pnpm dev` running). Uses window.__game (dev only).
// Quest markers + F prompt, elder dialogue (offer → accept → progress → turn in), shop, forge, stash, journal, bounties.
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
  const goTo = async (name) => {
    await p.evaluate((name) => {
      const g = window.__game
      const v = g.npcViews.get(name)
      const pr = g.props.find((x) => x.kind === name)
      const [x, y] = v ? [v.root.x, v.root.y] : [pr.x, pr.y]
      g.sim.player.m.x = x + 14
      g.sim.player.m.y = y + 4
      g.sim.player.hp = 9999
    }, name)
    await p.waitForTimeout(700)
  }
  const pick = async (text) => {
    await p.locator('.options button', { hasText: text }).first().click()
    await p.waitForTimeout(400)
  }
  await p.evaluate(() => (window.__game.char.gold = 2000))
  await goTo('elder')
  await shot('1-marker')
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(2500)
  await shot('2-dialogue')
  await pick('Into the Light')
  await p.waitForTimeout(2500)
  await shot('3-offer')
  await pick('Accept')
  await p.keyboard.press('Escape')
  for (let i = 0; i < 5; i++)
    await p.evaluate(() => window.__game.quest({ type: 'kill', kind: 'slime', elite: false }))
  await p.waitForTimeout(500)
  await shot('4-complete-tracker')
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(400)
  await pick('Into the Light')
  await p.waitForTimeout(1500)
  await pick('Claim')
  await p.waitForTimeout(300)
  await shot('5-turnin')
  await p.keyboard.press('Escape')
  await goTo('trader')
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(400)
  await pick('wares')
  await p.locator('.service .px-slot').first().hover()
  await p.waitForTimeout(300)
  await shot('6-shop')
  await p.locator('.service .px-slot').first().click({ button: 'right' })
  await p.keyboard.press('Escape')
  await goTo('smith')
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(400)
  await pick('forge')
  await p.locator('.service .px-slot').first().click()
  await p.waitForTimeout(300)
  await shot('7-forge')
  await p.keyboard.press('Escape')
  await goTo('stash')
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(400)
  await shot('8-stash')
  await p.keyboard.press('Escape')
  await goTo('board')
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(1500)
  await shot('9-board')
  await p.keyboard.press('Escape')
  await p.keyboard.press('KeyJ')
  await p.waitForTimeout(300)
  await shot('10-journal')
  console.log(
    'quests',
    JSON.stringify(await p.evaluate(() => window.__game.char.quests)),
    'gold',
    await p.evaluate(() => window.__game.char.gold),
  )
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
