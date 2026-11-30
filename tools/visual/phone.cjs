// Visual test: node tools/visual/phone.cjs <outdir> <prefix> (with `pnpm dev` running).
// Phone in landscape (touch, high DPI): world fills the screen, joystick moves, buttons attack,
// panels fit; plus portrait (tall view, controls below it).
const { chromium } = require('playwright')
const [SP, pre] = process.argv.slice(2)
;(async () => {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const ctx = await b.newContext({
    viewport: { width: 915, height: 412 },
    deviceScaleFactor: 2.625,
    isMobile: true,
    hasTouch: true,
  })
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  p.on(
    'console',
    (m) => m.type() === 'error' && !/ReadPixels/.test(m.text()) && errs.push(m.text()),
  )
  await p.goto('http://localhost:5173')
  await p.waitForTimeout(3500)
  const g = (fn, arg) => p.evaluate(fn, arg)
  await g(() => {
    window.__game.forceWeather = 'clear'
    window.__game.timeOfDay = 0.45
  })
  await p.waitForTimeout(500)
  await p.screenshot({ path: `${SP}/${pre}-start.png` })
  const pos = () => g(() => [window.__game.sim.player.m.x | 0, window.__game.sim.player.m.y | 0])
  // Joystick: press on the left half and drag right.
  const before = await pos()
  await p.mouse.move(150, 300)
  await p.mouse.down()
  await p.mouse.move(200, 300, { steps: 4 })
  await p.waitForTimeout(900)
  await p.screenshot({ path: `${SP}/${pre}-stick.png` })
  await p.mouse.up()
  console.log('moved', before, '→', await pos())
  // Attack button.
  await p
    .locator('[aria-label="Attack"]')
    .dispatchEvent('pointerdown', { pointerId: 9, pointerType: 'touch' })
  await p.waitForTimeout(300)
  await p
    .locator('[aria-label="Attack"]')
    .dispatchEvent('pointerup', { pointerId: 9, pointerType: 'touch' })
  // Panels (on phones they close with their own X; the touch controls hide meanwhile).
  await p.locator('[aria-label="Bag"]').tap()
  await p.waitForTimeout(500)
  await p.screenshot({ path: `${SP}/${pre}-bag.png` })
  await p.locator('.px-btn.close').first().tap()
  await p.locator('[aria-label="Companions"]').tap()
  await p.waitForTimeout(500)
  await p.screenshot({ path: `${SP}/${pre}-company.png` })
  await p.locator('.px-btn.close').first().tap()
  // Talk to the elder with the interact button; the dialogue hides the button mid-press.
  await g(() => Object.assign(window.__game.sim.player.m, { x: 15 * 16 + 8, y: 32 * 16 + 4 }))
  await p.waitForTimeout(600)
  await p
    .locator('[aria-label="Interact"]')
    .dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch' })
  await p.waitForTimeout(1500)
  await p.screenshot({ path: `${SP}/${pre}-talk.png` })
  console.log('interact released', await g(() => !window.__game.input.isDown('interact')))
  await p.setViewportSize({ width: 412, height: 915 })
  await p.waitForTimeout(600)
  await p.screenshot({ path: `${SP}/${pre}-portrait.png` })
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
