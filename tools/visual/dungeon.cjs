// Visual test: node tools/visual/dungeon.cjs <outdir> <prefix> (with `pnpm dev` running). Uses window.__game (dev only).
// Overworld entrance → floor 1 (chest, elite, minimap) → floors 2-3 → boss telegraph → kill → portal → town; reseed check.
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
  const g = (fn, arg) => p.evaluate(fn, arg)
  const tp = (x, y) =>
    g(
      ([x, y]) => {
        const m = window.__game.sim.player.m
        m.x = x
        m.y = y
      },
      [x, y],
    )
  const waitLevel = async (want) => {
    for (let i = 0; i < 100; i++) {
      const id = await g(() => JSON.stringify(window.__game.levelId) + window.__game.loading)
      if (id.includes(want) && id.endsWith('false')) return
      await p.waitForTimeout(100)
    }
    throw new Error('level ' + want)
  }
  const invuln = () =>
    g(() => {
      window.__game.sim.player.hp = 99999
    })
  // 1. overworld entrance
  await tp(24.5 * 16, 33 * 16)
  await p.waitForTimeout(800)
  await shot('1-entrance')
  await tp(24.5 * 16, 31 * 16 - 4)
  await waitLevel('"depth":1')
  await p.waitForTimeout(800)
  const seed1 = await g(() => window.__game.levelId.seed)
  await shot('2-floor1')
  // 2. open the nearest chest
  const chest = await g(() => {
    const g = window.__game,
      pl = g.sim.player.m
    const c = g.sim.chests.sort(
      (a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y),
    )[0]
    return c && [c.x, c.y, c.tier, c.mimic]
  })
  console.log('chest', chest)
  if (chest) {
    await invuln()
    await tp(chest[0], chest[1] + 2)
    await p.waitForTimeout(900)
    await shot('3-chest')
  }
  // 3. an elite, if any
  const elite = await g(() => {
    const u = window.__game.sim.units.find((u) => u.elite)
    return u && [u.m.x, u.m.y, u.elite]
  })
  console.log('elite', elite)
  if (elite) {
    await invuln()
    await tp(elite[0] - 40, elite[1])
    await p.waitForTimeout(500)
    await g(() => {
      window.__game.paused = true
    })
    await p.waitForTimeout(200)
    await shot('4-elite')
    await g(() => {
      window.__game.paused = false
    })
  }
  // 4. stairs down twice
  for (const d of [2, 3]) {
    await invuln()
    await g(() => {
      const e = window.__game.level.map.objects.find((o) => o.type === 'exit')
      const m = window.__game.sim.player.m
      m.x = e.x
      m.y = e.y - 4
    })
    await waitLevel(`"depth":${d}`)
    await p.waitForTimeout(600)
  }
  await shot('5-floor3')
  // 5. boss: stand on an open tile beside it (arena has pillars), freeze mid-slam windup
  const t = await g(async () => {
    const g = window.__game
    const raf = () => new Promise((r) => requestAnimationFrame(r))
    const b = g.sim.units.find((u) => u.kind === 'boss')
    const map = g.level.map
    const bx = Math.floor(b.m.x / 16)
    const by = Math.floor(b.m.y / 16)
    const spot = [
      [2, 0],
      [-2, 0],
      [0, 2],
      [2, 1],
      [-2, 1],
      [1, 2],
    ]
      .map(([dx, dy]) => [bx + dx, by + dy])
      .find(([x, y]) => !map.solid[y * map.width + x])
    b.aggro = true
    for (let i = 0; i < 600; i++) {
      g.sim.player.hp = 99999
      g.sim.player.m.x = (spot[0] + 0.5) * 16
      g.sim.player.m.y = (spot[1] + 1) * 16 - 1
      if (b.action && !b.action.fired && b.action.skill.id === 'boss_slam' && b.action.t > 0.55) {
        g.paused = true
        return i
      }
      await raf()
    }
    return -1
  })
  console.log('slam frames', t)
  await p.waitForTimeout(200)
  await shot('6-boss-slam')
  await g(() => {
    window.__game.paused = false
  })
  // 6. kill the boss → portal
  await g(() => {
    const b = window.__game.sim.units.find((u) => u.kind === 'boss')
    b.hp = 0
  })
  await p.waitForTimeout(1500)
  await shot('7-portal')
  console.log('summons/units', await g(() => window.__game.sim.units.map((u) => u.kind).join(',')))
  await g(() => {
    const pr = window.__game.props.find((p) => p.kind === 'portal')
    const m = window.__game.sim.player.m
    m.x = pr.x
    m.y = pr.y
  })
  await waitLevel('overworld')
  console.log('back in town')
  // 7. reseed: a new run must have a different layout
  await tp(24.5 * 16, 31 * 16 - 4)
  await waitLevel('"depth":1')
  console.log('seeds differ', seed1 !== (await g(() => window.__game.levelId.seed)))
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
