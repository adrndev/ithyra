// Visual test: node tools/visual/grotto.cjs <outdir> <prefix> (with `pnpm dev` running).
// Dripstone Grotto: the Mossvale entrance, a cave floor near stalactites + a lake, the boss arena.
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
  const shot = async (name, wait = 900) => {
    await p.waitForTimeout(wait)
    await g(() => (window.__game.paused = true))
    await p.waitForTimeout(150)
    await p.screenshot({ path: `${SP}/${pre}-${name}.png` })
    await g(() => (window.__game.paused = false))
  }
  // Entrance in Mossvale (tile 44, 36).
  await g(() => {
    const G = window.__game
    G.forceWeather = 'clear'
    G.timeOfDay = 0.45
    G.sim.player.m.x = 44 * 16 + 8
    G.sim.player.m.y = 38 * 16 + 8
  })
  await shot('entrance')
  const enter = async (depth) => {
    await g((depth) => {
      window.__game.paused = false
      window.__game.enterLevel({
        kind: 'dungeon',
        seed: 'grotto',
        depth,
        region: 'mossvale',
        biome: 'grotto',
      })
    }, depth)
    for (let i = 0; i < 80 && (await g(() => window.__game.loading)); i++)
      await p.waitForTimeout(100)
  }
  await enter(1)
  await g(() => (window.__game.sim.player.hp = 99999))
  await shot('start', 1200)
  // Stand below a stalactite that has water within a few tiles, else the first stalactite.
  const spot = await g(() => {
    const G = window.__game
    const m = G.level.map
    const drips = m.objects.filter((o) => o.type === 'drip')
    const near =
      drips.find((d) => {
        const tx = Math.floor(d.x / 16),
          ty = Math.floor(d.y / 16)
        for (let dy = 0; dy < 8; dy++)
          for (let dx = -6; dx < 6; dx++) if (m.water[(ty + dy) * m.width + tx + dx]) return true
        return false
      }) ?? drips[0]
    G.sim.player.m.x = near.x
    G.sim.player.m.y = near.y + 40
    for (const u of G.sim.units) if (u !== G.sim.player) u.hp = 0 // empty scene, no fights
    return [near.x, near.y, drips.length]
  })
  console.log('drip spot', spot)
  await shot('drips', 2500)
  await shot('drips2', 700)
  await enter(3)
  await g(() => (window.__game.sim.player.hp = 99999))
  await shot('arena', 1500)
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
