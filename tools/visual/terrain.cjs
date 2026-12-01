// Visual test: node tools/visual/terrain.cjs <outdir> <prefix> (with `pnpm dev` running).
// Blended terrain edges + rounded water: lake by day/night, road/plaza crossing, a crypt pool.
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
  const view = async (name, tx, ty, tod) => {
    await g(
      ([x, y, tod]) => {
        const G = window.__game
        G.paused = false
        G.sim.player.m.x = x * 16 + 8
        G.sim.player.m.y = y * 16 + 8
        G.sim.player.hp = 99999
        if (tod !== undefined) G.timeOfDay = tod
        G.forceWeather = 'clear'
      },
      [tx, ty, tod],
    )
    await p.waitForTimeout(900)
    await g(() => (window.__game.paused = true))
    await p.waitForTimeout(150)
    await p.screenshot({ path: `${SP}/${pre}-${name}.png` })
  }
  console.log(
    'bake ms',
    await g(async () => {
      const t = performance.now()
      await window.__game.enterLevel({ kind: 'overworld', region: 'mossvale' })
      return Math.round(performance.now() - t)
    }),
  )
  await view('lake-day', 46, 4, 0.45)
  await view('lake-night', 46, 4, 0.9)
  await view('roads', 26, 23, 0.45)
  // Dungeon: enter floor 1 and look at a water pool if the floor has one.
  await g(() => {
    window.__game.paused = false
    window.__game.enterLevel({ kind: 'dungeon', seed: 'terrain', depth: 1, region: 'mossvale' })
  })
  for (let i = 0; i < 60 && (await g(() => window.__game.loading)); i++) await p.waitForTimeout(100)
  await p.waitForTimeout(500)
  const pool = await g(() => {
    const m = window.__game.level.map
    const i = m.water.indexOf(1)
    return i < 0 ? null : [i % m.width, Math.floor(i / m.width)]
  })
  console.log('dungeon pool', pool)
  if (pool) {
    await g(([x, y]) => {
      const m = window.__game.level.map
      // stand on the nearest floor tile south of the pool
      for (let yy = y; yy < m.height; yy++)
        if (!m.solid[yy * m.width + x]) {
          window.__game.sim.player.m.y = yy * 16 + 8
          window.__game.sim.player.m.x = x * 16 + 8
          return
        }
    }, pool)
    await p.waitForTimeout(900)
    await g(() => (window.__game.paused = true))
    await p.screenshot({ path: `${SP}/${pre}-crypt.png` })
  }
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
