// Visual test: node tools/visual/party.cjs <outdir> <prefix> (with `pnpm dev` running). Uses window.__game.
// Phase 8: tavern hiring, party fighting + healing, company panel, downed/revive, taming a pet.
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
  await p.addStyleTag({ content: '.center { display: none !important }' }) // keep "Paused" off the close-ups
  const g = (fn, arg) => p.evaluate(fn, arg)
  const shot = (n) => p.screenshot({ path: `${SP}/${pre}-${n}.png` })
  const tp = (tx, ty) =>
    g(
      ([x, y]) => Object.assign(window.__game.sim.player.m, { x: x * 16 + 8, y: y * 16 + 15 }),
      [tx, ty],
    )
  const freeze = async (ms = 0) => {
    await p.waitForTimeout(ms)
    await g(() => (window.__game.paused = true))
    await p.waitForTimeout(120)
  }
  const go = () => g(() => (window.__game.paused = false))

  // 1. Tavern: talk to Mags, open the hiring screen, hire a sellsword and a cleric.
  await g(() => {
    window.__game.char.gold = 5000
    window.__game.timeOfDay = 0.42
    window.__game.emitCharacter()
  })
  await tp(39, 26)
  await p.waitForTimeout(400)
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(1200)
  await shot('dialogue')
  await p.getByText('Who is looking for work?').click()
  await p.waitForTimeout(400)
  await shot('tavern')
  const mercs = await g(() => window.__game.char.tavern.list.map((m) => m.cls))
  console.log('tavern', mercs)
  await g(() => {
    const G = window.__game
    G.hire(G.char.tavern.list.findIndex((m) => m.cls === 'fighter'))
    G.hire(G.char.tavern.list.findIndex((m) => m.cls === 'cleric'))
  })
  await p.waitForTimeout(300)
  await shot('tavern-hired')
  await p.keyboard.press('Escape')

  // 2. Fight slimes east of town with the party; the player takes a beating so the cleric heals.
  await tp(46, 29)
  await p.waitForTimeout(600)
  await g(() => {
    window.__evs = []
    const G = window.__game
    const orig = G.onEvent.bind(G)
    G.onEvent = (e) => (window.__evs.push(e.type), orig(e))
    G.sim.player.hp = G.sim.player.stats.maxHp * 0.4
  })
  await freeze(2500)
  await shot('fight')
  await go()
  await p.waitForTimeout(6000)
  const counts = await g(() => {
    const c = {}
    for (const t of window.__evs) c[t] = (c[t] ?? 0) + 1
    return c
  })
  console.log('events', counts)
  console.log(
    'party',
    await g(() =>
      window.__game.char.companions.map((c) => `${c.name} L${c.level} xp${c.xp} bond${c.bondXp}`),
    ),
  )

  // 3. Downed: drop the sellsword, check the prompt, revive by holding F.
  await g(() => {
    const G = window.__game
    for (const u of G.sim.units) if (u.team === 'enemy') u.dead = true
    const f = [...G.companionUnits.values()][0]
    f.hp = -5 // below zero: regen ticks before the downed check
  })
  await p.waitForTimeout(300)
  const down = await g(() => {
    const f = [...window.__game.companionUnits.values()][0]
    return [f.downed, f.m.x, f.m.y]
  })
  console.log('downed', down)
  await g(
    ([x, y]) => Object.assign(window.__game.sim.player.m, { x: x + 10, y }),
    [down[1], down[2]],
  )
  await p.keyboard.down('KeyF')
  await freeze(700)
  console.log(
    'revive progress',
    await g(() => [...window.__game.companionUnits.values()][0].reviveT),
  )
  await shot('downed')
  await go()
  await p.waitForTimeout(1200)
  await p.keyboard.up('KeyF')
  console.log(
    'revived',
    await g(() => [...window.__game.companionUnits.values()][0].downed === false),
  )

  // 4. Company panel.
  await p.keyboard.press('KeyU')
  await p.waitForTimeout(400)
  await shot('company')
  await p.keyboard.press('Escape')

  // 5. Taming: a slime at low health next to the player, then G.
  await g(() => {
    const G = window.__game
    G.char.charms = 1
    const s = G.sim.spawners.find((x) => x.kind === 'slime')
    s.timer = 0
  })
  const slime = await g(() => {
    const G = window.__game
    const s = G.sim.spawners.find((x) => x.kind === 'slime')
    return [s.x, s.y]
  })
  await g(([x, y]) => Object.assign(window.__game.sim.player.m, { x: x + 400, y }), slime)
  await p.waitForTimeout(500)
  await g(([x, y]) => {
    const G = window.__game
    const u = G.sim.units.find((u) => u.kind === 'slime' && !u.dead)
    if (u) {
      u.hp = 3
      Object.assign(G.sim.player.m, { x: u.m.x + 14, y: u.m.y })
    } else Object.assign(G.sim.player.m, { x, y })
  }, slime)
  await p.keyboard.press('KeyG')
  await p.waitForTimeout(1500)
  console.log('pet', await g(() => window.__game.char.pet))
  await freeze(200)
  await shot('pet')
  await go()

  // 6. Into the crypt with the party.
  await g(() => window.__game.enterLevel({ kind: 'dungeon', seed: 'party', depth: 1 }))
  for (let i = 0; i < 60 && (await g(() => window.__game.loading)); i++) await p.waitForTimeout(100)
  await p.waitForTimeout(2500)
  await freeze()
  await shot('crypt')
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
