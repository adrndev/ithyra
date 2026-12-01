// Phase 10 classes: class weapons, skill tiles, talent glyphs and class portraits.
// Uses icon()/variant()/tileBg from ui.px.js and bust() from town.px.js (included first).

// --- weapons ---------------------------------------------------------------
icon('short_bow', O, `
  ......dd.....
  ....dd.w.....
  ...d...w.....
  ..d....w.....
  ..d....w.....
  .d.....w.....
  .y.....w.....
  .y.....w.....
  .d.....w.....
  ..d....w.....
  ..d....w.....
  ...d...w.....
  ....dd.w.....
  ......dd.....`)
variant('hunting_bow', 'short_bow', { d: 'b', y: 'l' })
variant('longbow', 'short_bow', { d: 'D', y: 'z', w: 's' })

icon('apprentice_wand', O, `
  ..........UU
  .........UwU
  ........dUU.
  .......dd...
  ......dd....
  .....dd.....
  ....dd......
  ...dd.......
  ..yd........
  .dd.........
  dd..........`)
glow('U', { where: [10, 0, 6, 6], r: 2, strength: 0.3 })
variant('oak_wand', 'apprentice_wand', { d: 'b', U: 'g', w: 'G' })
variant('crystal_wand', 'apprentice_wand', { d: 'm', U: 'p', w: 'P', y: 'z' })

icon('rusty_dagger', O, `
  .........oo
  ........orR
  .......orR.
  ......orR..
  .....orR...
  ..y.orR....
  ...yrR.....
  ...yy......
  ..l.y......
  .l.........
  l..........`)
variant('stiletto', 'rusty_dagger', { o: 'w', r: 's', R: 'M', y: 'u', l: 'k' })
variant('kris', 'rusty_dagger', { o: 'w', r: 'U', R: 'u', y: 'z', l: 'q' })

// --- skill tiles (20×20, same frame as the Warden's) ----------------------
const arrow = (x0, y0, x1, y1, head) => [line(x0, y0, x1, y1, 'b'), px(x1, y1, head), px(x0, y0, 'w')]

// Ranger
sprite('skill_shot', { w: 20, h: 20 }, ...tileBg,
  line(3, 16, 15, 4, 'b'), line(14, 4, 16, 3, 'w'), px(16, 3, 'w'), px(15, 5, 's'), px(13, 4, 's'),
  px(3, 15, 'Q'), px(4, 17, 'Q'), px(2, 16, 'Q'),
  line(5, 17, 2, 14, 'x'))
sprite('skill_multishot', { w: 20, h: 20 }, ...tileBg,
  ...arrow(3, 16, 15, 3, 'w'), ...arrow(3, 16, 17, 9, 'w'), ...arrow(3, 16, 11, 2, 'w'),
  px(2, 17, 'Q'), px(4, 17, 'Q'))
sprite('skill_tumble', { w: 20, h: 20 }, ...tileBg, (c) => {
  // a looping roll arrow with dust behind
  for (let t = 0; t < 1; t += 0.01) {
    const a = Math.PI * (0.9 + t * 1.5)
    c.px(Math.round(11 + Math.cos(a) * 6), Math.round(10 + Math.sin(a) * 6), t > 0.5 ? 'G' : 'g')
  }
  c.poly([15, 13, 19, 12, 15, 17], 'G')
  c.hline(1, 16, 4, 's')
  c.hline(2, 13, 3, 'x')
  c.px(5, 17, 'x')
})
sprite('skill_flare', { w: 20, h: 20 }, ...tileBg,
  line(3, 17, 12, 8, 'b'), circ(14, 6, 3, 'F'), circ(14, 6, 1, 'h'),
  px(10, 4, 'F'), px(18, 9, 'F'), px(17, 3, 'h'), px(12, 11, 'f'), px(8, 12, 'f'))
glow('Fh', { where: [9, 1, 11, 11], r: 3, strength: 0.35 })

// Arcanist
sprite('skill_spark', { w: 20, h: 20 }, ...tileBg,
  line(11, 2, 7, 9, 'U'), line(7, 9, 12, 10, 'U'), line(12, 10, 8, 18, 'U'),
  line(11, 3, 8, 9, 'w'), line(11, 11, 9, 16, 'w'), px(14, 5, 'U'), px(5, 13, 'U'))
glow('Uw', { r: 3, strength: 0.3 })
sprite('skill_fireball', { w: 20, h: 20 }, ...tileBg,
  poly([2, 17, 8, 9, 11, 12], 'f'), poly([3, 16, 9, 10, 10, 12], 'F'),
  circ(12, 8, 5, 'f'), circ(12, 8, 4, 'F'), circ(13, 7, 2, 'h'))
glow('Fh', { where: [6, 2, 12, 12], r: 3, strength: 0.3 })
sprite('skill_frost_nova', { w: 20, h: 20 }, ...tileBg, (c) => {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    c.line(10, 10, Math.round(10 + Math.cos(a) * 8), Math.round(10 + Math.sin(a) * 8), i % 2 ? 'U' : 's')
  }
  c.ring(10, 10, 4, 'w')
  c.px(10, 10, 'w')
})
sprite('skill_arc_burst', { w: 20, h: 20 }, ...tileBg,
  line(3, 16, 9, 10, 'P'), line(9, 10, 8, 6, 'P'), line(8, 6, 16, 2, 'P'),
  line(9, 10, 14, 9, 'P'), line(14, 9, 18, 6, 'P'), line(9, 10, 12, 15, 'P'), line(12, 15, 18, 14, 'P'),
  px(9, 10, 'w'), px(16, 2, 'w'), px(18, 6, 'w'), px(18, 14, 'w'))
glow('Pw', { r: 2, strength: 0.3 })

// Shade
sprite('skill_stab', { w: 20, h: 20 }, ...tileBg,
  stamp('stiletto', 1, 2), line(14, 3, 18, 1, 'x'), line(15, 5, 18, 4, 'x'))
sprite('skill_shadowstep', { w: 20, h: 20 }, ...tileBg,
  ellipse(5, 11, 3, 6, 'i'), ellipse(10, 11, 3, 6, 'x'), ellipse(15, 11, 3, 6, 'p'),
  px(15, 8, 'P'), px(16, 8, 'P'), hline(1, 17, 18, 'j'))
sprite('skill_fan_of_knives', { w: 20, h: 20 }, ...tileBg, (c) => {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2
    const [cx, cy] = [Math.cos(a), Math.sin(a)]
    c.line(Math.round(10 + cx * 4), Math.round(10 + cy * 4), Math.round(10 + cx * 8), Math.round(10 + cy * 8), 's')
    c.px(Math.round(10 + cx * 8), Math.round(10 + cy * 8), 'w')
  }
  c.circ(10, 10, 2, 'p')
})
sprite('skill_eviscerate', { w: 20, h: 20 }, ...tileBg,
  line(3, 3, 16, 16, 'Q'), line(4, 3, 17, 16, 'q'), line(16, 3, 3, 16, 'Q'), line(17, 3, 4, 16, 'q'),
  px(10, 10, 'w'), px(9, 9, 'a'), px(11, 11, 'a'))

// --- talent glyphs (stat nodes) ------------------------------------------
icon('talent_armor', MX, `
  .mmmmm
  mssssw
  mssUUw
  mssUUs
  .msss.
  ..mss.
  ...mm.`)
icon('talent_damage', O, `
  .....ww
  ....wsM
  ...wsM.
  .QwsM..
  ..QM...
  .Q.Q...
  Q......`)
icon('talent_crit', O, `
  ...z...
  ...z...
  ..zhz..
  zzhhhzz
  ..zhz..
  ...z...
  ...z...`)
icon('talent_health', MX, `
  .qq.qq
  qQQqQQ
  qQaQQQ
  qQQQQQ
  .qQQQQ
  ..qQQQ
  ...qQQ
  ....qq`)
icon('talent_regen', O, `
  ....GGG
  ..GGGgG
  .GGgGgG
  .GgGgG.
  GgGgG..
  .gGG...
  g......`)
icon('talent_speed', O, `
  ....lll.
  ...lnnl.
  ...lnl..
  ..lnnl..
  .llnnll.
  lnnnnnnl
  llllllll`)
icon('talent_cdr', O, `
  yyyyyyy
  .yzzzy.
  ..yzy..
  ...y...
  ..y.y..
  .yzzzy.
  yyyyyyy`)
icon('talent_lifesteal', MX, `
  ....qq
  ...qQq
  ..qQQq
  .qQaQq
  .qQQQq
  ..qqq.`)
icon('talent_burn', MX, `
  ....f.
  ...fF.
  ..fFf.
  .fFhF.
  .fFhhF
  ..fFF.`)
icon('talent_light', MX, `
  ...MMM
  ..M...
  .MMMMM
  .MFFhh
  .MFhhh
  .MFFhh
  .MMMMM`)
glow('h', { where: [0, 0, 16, 16], r: 2, strength: 0.2 })

// --- class portraits (character creation) --------------------------------
sprite('class_warden', { w: 32, h: 32 }, ...bust('U', 'u'),
  poly([8, 13, 9, 5, 16, 2, 23, 5, 24, 13], 'M'), poly([9, 12, 10, 6, 16, 3, 22, 6, 23, 12], 's'),
  hline(8, 11, 17, 'm'), rect(8, 11, 3, 7, 'M'), rect(21, 11, 3, 7, 'M'), px(16, 3, 'w'),
  rect(4, 24, 7, 6, 's'), rect(21, 24, 7, 6, 's'), hline(4, 24, 7, 'w'), hline(21, 24, 7, 'w'), px(16, 28, 'y'))
sprite('class_ranger', { w: 32, h: 32 }, ...bust('g', 'G'),
  poly([7, 22, 8, 7, 16, 2, 24, 7, 25, 22, 22, 10, 10, 10], 'g'), hline(10, 4, 12, 'G'),
  poly([10, 10, 22, 10, 21, 12, 11, 12], 'l'), px(13, 13, 'k'), px(19, 13, 'k'),
  line(25, 32, 30, 18, 'd', 1), px(30, 17, 'w'), px(28, 16, 'Q'), px(29, 15, 'Q'), line(6, 32, 18, 25, 'l', 1))
sprite('class_arcanist', { w: 32, h: 32 }, ...bust('p', 'u'),
  poly([6, 13, 16, 0, 26, 13], 'p'), poly([8, 12, 16, 2, 24, 12], 'P'), hline(5, 12, 23, 'u'), px(16, 1, 'z'),
  poly([9, 16, 23, 16, 22, 22, 16, 27, 10, 22], 'E'), hline(15, 18, 3, 'e'),
  circ(27, 22, 2, 'U'), px(27, 21, 'w'))
glow('Uw', { where: [22, 17, 10, 10], r: 3, strength: 0.35 })
sprite('class_shade', { w: 32, h: 32 }, ...bust('k', 'j'),
  poly([6, 24, 7, 8, 16, 2, 25, 8, 26, 24, 22, 11, 10, 11], 'j'), poly([8, 22, 9, 9, 16, 4, 23, 9, 24, 22, 21, 12, 11, 12], 'V'),
  rect(10, 15, 13, 6, 'j'), hline(11, 15, 11, 'V'), px(13, 13, 'P'), px(19, 13, 'P'),
  line(3, 31, 8, 26, 's', 1), px(8, 26, 'w'))
glow('P', { where: [10, 10, 12, 6], r: 2, strength: 0.4 })

sheet('classes', ['short_bow', 'hunting_bow', 'longbow', 'apprentice_wand', 'oak_wand', 'crystal_wand',
  'rusty_dagger', 'stiletto', 'kris', 'skill_shot', 'skill_multishot', 'skill_tumble', 'skill_flare',
  'skill_spark', 'skill_fireball', 'skill_frost_nova', 'skill_arc_burst', 'skill_stab', 'skill_shadowstep',
  'skill_fan_of_knives', 'skill_eviscerate', 'talent_*', 'class_*'], { pad: 1 })
