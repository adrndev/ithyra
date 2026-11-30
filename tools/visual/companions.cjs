// Visual test: node tools/visual/companions.cjs <outdir> <prefix> (with `pnpm dev` running).
// Companion collection: Mags' shop, a walker pathing (A*) around the ruin walls and the lake while
// a flier glides straight over, a companion drop with its label, and the collection grid.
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
  await p.addStyleTag({ content: '.center { display: none !important }' })
  const g = (fn, arg) => p.evaluate(fn, arg)
  const shot = (n) => p.screenshot({ path: `${SP}/${pre}-${n}.png` })
  const tp = (tx, ty) =>
    g(
      ([x, y]) => Object.assign(window.__game.sim.player.m, { x: x * 16 + 8, y: y * 16 + 15 }),
      [tx, ty],
    )
  const followers = () =>
    g(() =>
      window.__game.followers.map((f) => `${f.id}@${f.x | 0},${f.y | 0} path${f.path.length}`),
    )
  await g(() => {
    const G = window.__game
    Object.assign(G.char, { gold: 3000, scrap: 200, shards: 100 })
    G.forceWeather = 'clear'
    G.timeOfDay = 0.45
    G.emitCharacter()
  })

  // Shop: talk to Mags, open her companion list.
  await tp(39, 26)
  await p.waitForTimeout(400)
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(900)
  await p.getByText('Companions for sale').click()
  await p.waitForTimeout(400)
  await shot('shop')
  await p
    .getByRole('button', { name: /250|25$/ })
    .first()
    .click()
    .catch(() => {})
  await g(() => {
    window.__game.buyCompanion('wisp')
    window.__game.buyCompanion('edda')
  })
  await p.waitForTimeout(300)
  await shot('shop-bought')
  await p.keyboard.press('Escape')
  console.log('party', await g(() => window.__game.char.party), await followers())

  // A*: stand south of the ruin, then jump inside it; the walker must go around through the gap.
  await tp(15, 37)
  await p.waitForTimeout(1500)
  await tp(15, 30)
  for (const [i, ms] of [400, 1200, 2500].entries()) {
    await p.waitForTimeout(ms - (i ? [400, 1200][i - 1] : 0))
    console.log(ms, await followers())
    await shot(`astar-${i}`)
  }
  // Lake: south shore → north shore. Walker goes around, the wisp flies across.
  await tp(46, 16)
  await p.waitForTimeout(1500)
  await tp(46, 4)
  await p.waitForTimeout(900)
  console.log('lake', await followers())
  await shot('lake')

  // A companion dropped on the ground: label + beam, then picked up into the collection.
  await tp(30, 23)
  await p.waitForTimeout(600)
  await g(() => {
    const G = window.__game
    window.__shared.dropLoot(
      G.sim,
      G.sim.player.m.x + 30,
      G.sim.player.m.y,
      { kind: 'companion', id: 'bat' },
      0,
      1,
    )
  })
  await p.waitForTimeout(500)
  await shot('drop')
  await g(() => Object.assign(window.__game.sim.player.m, { x: window.__game.sim.player.m.x + 30 }))
  await p.waitForTimeout(1200)
  console.log('owned', await g(() => window.__game.char.companions.map((c) => c.id)))

  await p.keyboard.press('KeyU')
  await p.waitForTimeout(400)
  await shot('collection')
  await p.locator('.cell').nth(8).click() // boneling (locked)
  await p.waitForTimeout(300)
  await shot('collection-locked')
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
