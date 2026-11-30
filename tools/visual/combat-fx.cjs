// Visual test: node tools/visual/combat-fx.cjs <outdir> <prefix> (with `pnpm dev` running). Uses window.__game (dev only).
// Trigger a skill, freeze the game a few frames after its effect spawns, screenshot. Deterministic despite low FPS.
const { chromium } = require('playwright')
const [SP, pre] = process.argv.slice(2)
;(async () => {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  await p.goto('http://localhost:5173')
  await p.waitForTimeout(2500)
  await p.addStyleTag({ content: '.overlay { display: none !important }' })
  await p.evaluate(() => {
    const m = window.__game.sim.player.m
    m.x = 47.5 * 16
    m.y = 29 * 16
  }) // next to the slime pack
  await p.mouse.move(700, 380)
  await p.waitForTimeout(1200) // let them aggro and close in
  const shot = async (name, trigger, frames, skill = name) => {
    await p.evaluate(
      async ([trigger, frames, skill]) => {
        const g = window.__game
        g.paused = false
        if (trigger === 'Mouse0')
          g.viewport.dispatchEvent(new MouseEvent('mousedown', { button: 0 }))
        else window.dispatchEvent(new KeyboardEvent('keydown', { code: trigger }))
        const raf = () => new Promise((r) => requestAnimationFrame(r))
        const fired = () => g.sim.player.action?.skill.id === skill && g.sim.player.action.fired
        for (let i = 0; i < 200 && !fired(); i++) await raf()
        for (let i = 0; i < frames; i++) await raf()
        g.paused = true
        window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }))
        window.dispatchEvent(new KeyboardEvent('keyup', { code: trigger }))
      },
      [trigger, frames, skill],
    )
    await p.waitForTimeout(150)
    await p.screenshot({
      path: `${SP}/${pre}-${name}.png`,
      clip: { x: 480, y: 220, width: 320, height: 240 },
    })
  }
  await shot('slash', 'Mouse0', 1)
  await shot('whirl', 'KeyQ', 1, 'whirlwind')
  await shot('slam', 'KeyE', 1)
  await b.close()
})()
