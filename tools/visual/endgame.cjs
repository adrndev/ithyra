// Visual test: node tools/visual/endgame.cjs <outdir> <prefix> (with `pnpm dev` running).
// Phase 12: the Undercroft gate (difficulty, sigil, leaderboard), a rift floor at Torment, a guardian
// floor's Rift Cache, mythic + sigil drops, the Paragon board, weekly contracts on the bounty board.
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
  const g = (fn, arg) => p.evaluate(fn, arg)
  const shot = (n) => p.screenshot({ path: `${SP}/${pre}-${n}.png` })
  const tp = (tx, ty) =>
    g(
      ([x, y]) => Object.assign(window.__game.sim.player.m, { x: x * 16 + 8, y: y * 16 + 15 }),
      [tx, ty],
    )
  await g(() => {
    const G = window.__game
    const S = window.__shared
    const rng = S.createRng('vis')
    G.char.level = 60
    G.char.paragon.level = 12
    for (let i = 0; i < 4; i++) S.addSigil(G.char, S.rollSigil(rng, 60))
    G.forceWeather = 'clear'
    G.timeOfDay = 0.45
    G.applyStats()
  })

  // The Undercroft obelisk + gate panel.
  await tp(35, 26)
  await p.waitForTimeout(500)
  await tp(35, 29)
  await p.waitForTimeout(800)
  await shot('gate')
  for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Harder' }).click()
  await p.locator('.sigil').nth(1).click()
  await p.waitForTimeout(200)
  await shot('gate-sigil')
  await p.locator('.go').click()
  await p.waitForTimeout(3500)
  await shot('rift-floor1')
  console.log('place', await g(() => window.__game.place), await g(() => window.__game.mods))

  // Guardian floor: kill the guardian → Rift Cache + portal deeper.
  await g(() => window.__game.enterLevel({ ...window.__game.levelId, depth: 5 }))
  await p.waitForTimeout(3000)
  await g(() => {
    const G = window.__game
    const boss = G.sim.units.find((u) => u.def.ai?.type === 'boss')
    Object.assign(G.sim.player.m, { x: boss.m.x - 30, y: boss.m.y + 30 })
    boss.hp = 0
  })
  await p.waitForTimeout(1500)
  // Mythic + sigil on the ground beside the player.
  await g(() => {
    const G = window.__game
    const S = window.__shared
    const rng = S.createRng('drop')
    const pl = G.sim.player.m
    const item = S.generateItem(rng, { ilvl: 62, rarity: 'legendary', mythic: 1 })
    S.dropLoot(G.sim, pl.x + 20, pl.y - 20, { kind: 'item', item }, 0, 1)
    S.dropLoot(G.sim, pl.x - 20, pl.y - 20, { kind: 'sigil', sigil: S.rollSigil(rng, 60) }, 0, 1)
  })
  await p.waitForTimeout(800)
  console.log(
    'caches',
    await g(() => window.__game.sim.chests.filter((c) => c.tier === 'cache').length),
  )
  await shot('guardian-cache')
  console.log('place', await g(() => window.__game.place))

  // Paragon board.
  await p.keyboard.press('KeyT')
  await p.waitForTimeout(400)
  await p.getByRole('button', { name: 'Add a point to Damage' }).click()
  await p.getByRole('button', { name: 'Add a point to Main attribute' }).click()
  await p.waitForTimeout(300)
  await shot('paragon')
  await p.keyboard.press('Escape')

  // Dying ends the run → toast with floor/time, then contracts on the bounty board.
  await g(() => (window.__game.sim.player.hp = 0))
  await p.waitForTimeout(4200)
  await shot('rift-end')
  console.log('best', await g(() => window.__game.char.riftBest))
  await tp(30, 18)
  await p.waitForTimeout(400)
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(1500)
  await shot('contracts')
  console.log('board', await (await fetch('http://localhost:3000/api/rift')).json())
  console.log('errors', errs)
  await b.close()
})()
