// Visual test: node tools/visual/world.cjs <outdir> <prefix> (with `pnpm dev` running). Uses window.__game.
// Phase 9: sun shadows, weather looks (storm at dusk + lightning, night rain puddles, fog, Veil Storm),
// night spawns, world events, and a day-cycle contact sheet.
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
  // Set the scene, let a second of simulation settle weather/particles, then freeze for the shot.
  const scene = async (name, { tx, ty, tod, wx, settle = 1200, before }) => {
    await g(
      ([tx, ty, tod, wx]) => {
        const G = window.__game
        G.paused = false
        G.forceWeather = wx
        G.timeOfDay = tod
        G.sim.player.hp = 99999
        if (tx !== null) Object.assign(G.sim.player.m, { x: tx * 16 + 8, y: ty * 16 + 15 })
      },
      [tx ?? null, ty ?? null, tod, wx],
    )
    await p.waitForTimeout(settle)
    if (before) await g(before)
    await g(() => (window.__game.paused = true))
    await p.waitForTimeout(150)
    await shot(name)
  }
  await scene('noon-ruin', { tx: 22, ty: 30, tod: 0.5, wx: 'clear' })
  await scene('dawn-ruin', { tx: 22, ty: 30, tod: 0.31, wx: 'clear' })
  await scene('dusk-storm', { tx: 46, ty: 16, tod: 0.74, wx: 'storm', settle: 2000 })
  await scene('dusk-lightning', {
    tx: 46,
    ty: 16,
    tod: 0.74,
    wx: 'storm',
    settle: 300,
    before: () => (window.__game.flash = 1),
  })
  await scene('night-rain', { tx: 26, ty: 23, tod: 0.92, wx: 'rain', settle: 2000 })
  await scene('fog-morning', { tx: 40, ty: 24, tod: 0.38, wx: 'fog' })
  await scene('veil', { tx: 40, ty: 24, tod: 0.55, wx: 'veil', settle: 2000 })
  await g(() => window.__game.cancelEvent())
  await scene('night-shades', {
    tx: 36,
    ty: 16,
    tod: 0.95,
    wx: 'clear',
    settle: 30000,
    before: () => (window.__game.sim.player.hp = 180),
  })
  console.log(
    'shades',
    await g(() => window.__game.sim.units.filter((u) => u.kind === 'shade').length),
  )
  console.log('mf', await g(() => window.__game.stats.magicFind))
  // Day contact sheet: dawn → night with a thunderstorm rolling in at dusk.
  const day = [0.28, 0.4, 0.55, 0.68, 0.74, 0.79, 0.86, 0.02]
  for (const [i, t] of day.entries())
    await scene(`day-${i}`, {
      tx: 44,
      ty: 17,
      tod: t,
      wx: t >= 0.68 && t < 0.86 ? 'storm' : t >= 0.86 ? 'rain' : 'clear',
      settle: 900,
    })
  // Events
  await g(() => {
    const G = window.__game
    G.paused = false
    G.forceWeather = 'clear'
    G.timeOfDay = 0.6
    Object.assign(G.sim.player.m, { x: 14 * 16, y: 17 * 16 })
    G.cancelEvent()
    G.startEvent('rift')
  })
  await p.waitForTimeout(2500)
  await g(() => (window.__game.paused = true))
  await shot('event-rift')
  console.log(
    'event',
    await g(
      () =>
        window.__game.event && [
          window.__game.event.kind,
          window.__game.event.wave,
          window.__game.event.units.length,
        ],
    ),
  )
  await g(() => {
    const G = window.__game
    G.cancelEvent()
    for (const u of G.sim.units) if (u.team === 'enemy') u.dead = true
    G.paused = false
    Object.assign(G.sim.player.m, { x: 4 * 16, y: 21 * 16 })
    G.startEvent('caravan')
  })
  await p.waitForTimeout(10000)
  await g(() => (window.__game.paused = true))
  await shot('event-caravan')
  console.log(
    'cart',
    await g(
      () =>
        window.__game.event && [
          window.__game.event.status,
          Math.round(window.__game.event.main.m.x),
          window.__game.event.units.length,
        ],
    ),
  )
  await g(() => {
    const G = window.__game
    G.cancelEvent()
    G.paused = false
    Object.assign(G.sim.player.m, { x: 38 * 16, y: 30 * 16 })
    G.startEvent('thief')
  })
  await p.waitForTimeout(1500)
  await g(() => (window.__game.paused = true))
  await shot('event-thief')
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
