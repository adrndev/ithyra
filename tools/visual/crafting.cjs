// Visual test: node tools/visual/crafting.cjs <outdir> <prefix> (with `pnpm dev` running).
// Phase 11: gathering (channel + depleted node), fishing (cast, bite, reel minigame played by a
// scripted "player"), alchemy crafting + buff icons, forge sockets/gems/reforge, codex, materials.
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
  const tp = (tx, ty, facing = 'up') =>
    g(
      ([x, y, f]) =>
        Object.assign(window.__game.sim.player.m, { x: x * 16 + 8, y: y * 16 + 15, facing: f }),
      [tx, ty, facing],
    )
  await g(() => {
    const G = window.__game
    G.forceWeather = 'clear'
    G.timeOfDay = 0.45
  })

  // Gathering: copper vein at (6,5); stand just below it.
  await tp(6, 6)
  await p.waitForTimeout(400)
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(700)
  await shot('gather')
  await p.waitForTimeout(1500)
  await shot('gathered')
  await tp(3, 31) // oak
  await p.waitForTimeout(400)
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(2200)
  console.log('mats', await g(() => window.__game.char.materials))

  // Fishing at the lake's south shore, facing north.
  await tp(46, 15, 'up')
  await p.waitForTimeout(500)
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(500)
  console.log('fishing', await g(() => window.__game.activity && window.__game.activity.phase))
  await shot('cast')
  await g(() => (window.__game.activity.t = 0.05))
  for (let i = 0; i < 40 && (await g(() => window.__game.activity?.phase)) !== 'bite'; i++)
    await p.waitForTimeout(50)
  await shot('bite')
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(200)
  // A scripted angler running in the page every frame: hold while the fish is above the zone's middle.
  await g(() => {
    const G = window.__game
    const tick = () => {
      const a = G.activity
      if (!a || !a.reel) return G.touchButton('interact', false)
      G.touchButton('interact', a.reel.fish > a.reel.zone + a.reel.size / 2)
      requestAnimationFrame(tick)
    }
    tick()
  })
  await p.waitForTimeout(600)
  await shot('reel')
  for (let i = 0; i < 60 && (await g(() => !!window.__game.activity)); i++)
    await p.waitForTimeout(500)
  await p.keyboard.up('KeyF')
  console.log(
    'fish log',
    await g(() => window.__game.char.codex.fish),
    await g(() => window.__game.char.professions.fishing),
  )

  // Alchemy table at (18,28): craft a potion and an elixir.
  await g(() => {
    const G = window.__game
    Object.assign(G.char.materials, {
      sunroot: 8,
      moonpetal: 3,
      perch: 2,
      iron_ore: 2,
      ruby_1: 3,
      sapphire_2: 1,
    })
    G.char.professions.alchemy.level = 3
    G.char.gold = 3000
    G.char.scrap = 300
    G.emitCharacter()
  })
  await tp(18, 29)
  await p.waitForTimeout(400)
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(500)
  await shot('alchemy')
  await p.getByRole('button', { name: 'Make' }).nth(0).click()
  await p.getByRole('button', { name: 'Make' }).nth(1).click()
  await p.waitForTimeout(300)
  await p.keyboard.press('Escape')
  await p.waitForTimeout(400)
  await shot('buffs')
  console.log(
    'buffs',
    await g(() => window.__game.char.buffs.map((b) => b.id)),
    'potions',
    await g(() => window.__game.char.potions),
  )

  // Forge: socket a sword, set a gem, open the codex.
  await g(() => {
    const G = window.__game
    G.char.bag[0] = {
      id: 'sw',
      base: 'iron_sword',
      rarity: 'rare',
      ilvl: 8,
      name: 'Cruel Iron Sword',
      affixes: [
        { stat: 'damagePct', value: 12, tier: 2 },
        { stat: 'critChance', value: 3, tier: 1 },
      ],
    }
    G.addSocket({ bag: 0 })
    G.addSocket({ bag: 0 })
    G.insertGem({ bag: 0 }, 0, 'sapphire_2')
  })
  await tp(27, 19)
  await p.waitForTimeout(400)
  await p.keyboard.press('KeyF')
  await p.waitForTimeout(900)
  await p.getByText('I need the forge').click()
  await p.waitForTimeout(300)
  await p.locator('.bag .px-slot').first().click()
  await p.waitForTimeout(300)
  await shot('forge')
  await p.keyboard.press('Escape')
  await p.keyboard.press('KeyI')
  await p.waitForTimeout(400)
  await p.locator('.bag .px-slot').first().hover()
  await p.waitForTimeout(300)
  await shot('inventory')
  await p.keyboard.press('Escape')
  await g(() => {
    const G = window.__game
    for (let i = 0; i < 12; i++) window.__shared.recordKill(G.char, 'slime', false)
    G.emitCharacter()
  })
  await p.keyboard.press('KeyO')
  await p.waitForTimeout(400)
  await shot('codex')
  await p.getByRole('button', { name: 'Fishing' }).click()
  await p.waitForTimeout(200)
  await shot('codex-fish')
  await p.getByRole('button', { name: 'Feats' }).click()
  await p.waitForTimeout(200)
  await shot('codex-feats')
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
