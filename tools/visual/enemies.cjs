// Visual test: node tools/visual/enemies.cjs <outdir> <prefix> (with `pnpm dev` running). Uses window.__game (dev only).
// Captures: firebolt in flight, burn hit (aberration), boar charge telegraph, death overlay; logs respawn.
const { chromium } = require('playwright')
const [SP, pre] = process.argv.slice(2)
;(async () => {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  await p.goto('http://localhost:5173')
  await p.waitForTimeout(2500)
  await p.addStyleTag({ content: '.overlay:not(.dead) { display: none !important }' })
  const until = (cond, extra) =>
    p.evaluate(
      async ([cond, extra]) => {
        const g = window.__game,
          raf = () => new Promise((r) => requestAnimationFrame(r))
        g.paused = false
        const f = new Function('g', `return ${cond}`)
        let i = 0
        for (; i < 600 && !f(g); i++) await raf()
        for (let k = 0; k < extra; k++) await raf()
        g.paused = true
        return i
      },
      [cond, extra],
    )
  await p.evaluate(() => {
    const m = window.__game.sim.player.m
    m.x = 21 * 16
    m.y = 10 * 16
  })
  console.log('bolt frames', await until('g.sim.projectiles.length > 0', 4))
  await p.screenshot({
    path: `${SP}/${pre}-bolt.png`,
    clip: { x: 320, y: 180, width: 480, height: 300 },
  })
  console.log('burn hit', await until("g.sim.player.statuses.some(s => s.kind === 'burn')", 1))
  await p.screenshot({
    path: `${SP}/${pre}-burnhit.png`,
    clip: { x: 320, y: 180, width: 480, height: 300 },
  })
  await p.evaluate(() => {
    const m = window.__game.sim.player.m
    m.x = 49 * 16
    m.y = 33 * 16
  })
  console.log(
    'charge windup',
    await until(
      "g.sim.units.some(u => u.kind === 'boar' && u.action && !u.action.fired && u.action.t > 0.3)",
      0,
    ),
  )
  await p.screenshot({
    path: `${SP}/${pre}-telegraph.png`,
    clip: { x: 400, y: 200, width: 480, height: 300 },
  })
  await p.evaluate(() => {
    window.__game.sim.player.hp = 1
  })
  console.log('death', await until('g.sim.player.dead', 10))
  await p.screenshot({ path: `${SP}/${pre}-dead.png` })
  console.log(
    'respawn',
    await until('!g.sim.player.dead', 5),
    await p.evaluate(() => window.__game.sim.player.hp),
  )
  await b.close()
})()
