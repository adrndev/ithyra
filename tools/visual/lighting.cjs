// Visual check: node tools/visual/lighting.cjs <outdir> <prefix> (with `pnpm dev` running).
// Route on test-field: ruin at night, then the lake's north shore at night. Analyze the screenshots, don't just take them.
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
  await p.waitForTimeout(2500)
  const hold = async (k, ms) => {
    await p.keyboard.down(k)
    await p.waitForTimeout(ms)
    await p.keyboard.up(k)
  }
  const hud = async () => (await p.textContent('.hud')).replace(/\s+/g, ' ').slice(0, 60)
  await hold('KeyT', 2500)
  await hold('KeyA', 3000)
  await hold('KeyS', 1400)
  console.log('ruin', await hud())
  await p.screenshot({ path: `${SP}/${pre}-ruin.png` })
  await hold('KeyW', 1400)
  await hold('KeyD', 3000)
  await hold('KeyW', 3300)
  await hold('KeyD', 2600)
  console.log('lake', await hud())
  await p.screenshot({ path: `${SP}/${pre}-lake-night.png` })
  console.log('errors', errs.slice(0, 5))
  await b.close()
})()
