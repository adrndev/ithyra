// UI pixel art: item icons, skill icons, pickups, panel frames.
// Build: pnpm art   (pxl skill, .claude/skills/pxl-pixel-art) → apps/client/public/assets/ui/
// Icons are drawn 14×14 and outlined, so every exported icon is 16×16.

pal({
  k: '#1b1420', // outline
  // steel
  m: '#3a4152',
  M: '#6b7488',
  s: '#a7b0c2',
  w: '#eef2f8',
  // rust / copper
  R: '#4a2a1e',
  r: '#8a5236',
  o: '#c07a48',
  // wood
  D: '#3e2416',
  d: '#6e4426',
  b: '#a06a38',
  // leather
  L: '#3c2618',
  l: '#6c4a30',
  n: '#9a7048',
  // gold / brass
  Y: '#7a4e10',
  y: '#c89020',
  z: '#ffe070',
  // gems / accents
  q: '#8a2030',
  Q: '#e04858',
  u: '#24427a',
  U: '#4f86d8',
  g: '#2f6a3a',
  G: '#62b85a',
  // fire / light
  f: '#d0521c',
  F: '#ffa838',
  h: '#fff2a8',
  // bone
  e: '#b8ad92',
  E: '#ece2c8',
  // UI
  v: '#1e1828',
  V: '#2e2440',
  x: '#433657',
  p: '#7a3ac8',
  P: '#c890ff',
})
ramps('kmMsw', 'kRro', 'kDdb', 'kLln', 'kYyz', 'kqQ', 'kuU', 'kgG', 'fFh', 'keE')

// Draw an outlined part, then center it in a fixed 16×16 icon.
function icon(name, opts, grid) {
  const rows = grid
    .split('\n')
    .map((r) => r.trim())
    .filter(Boolean)
  const w = Math.max(...rows.map((r) => r.length)) * (opts.mx ? 2 : 1) + 2
  const h = rows.length + 2
  sprite('_' + name, { ...opts, outline: 'k' }, grid)
  sprite(
    name,
    { w: 16, h: 16 },
    stamp('_' + name, Math.floor((16 - w) / 2), Math.floor((16 - h) / 2)),
  )
}
const variant = (name, of, swap) => sprite(name, { base: of, swap })
const O = {}
const MX = { mx: true }

// --- weapons -------------------------------------------------------------
icon(
  'iron_sword',
  O,
  `
  ............ww
  ...........wsM
  ..........wsM.
  .........wsM..
  ........wsM...
  .......wsM....
  ......wsM.....
  ..y..wsM......
  ...yysM.......
  ...yyM........
  ...ly.y.......
  ..l....y......
  .l............
  y.............`,
)
variant('rusty_sword', 'iron_sword', { w: 'o', s: 'r', M: 'R', y: 'd' })
variant('steel_sword', 'iron_sword', { s: 'w', M: 's', y: 'z', l: 'u' })

icon(
  'hand_axe',
  O,
  `
  ....b......
  ....b...ww.
  ....b..Msw.
  ....b.Mssw.
  ....bMsssw.
  ....bMsssw.
  ....bMsssw.
  ....b.Mssw.
  ....b..Msw.
  ....b...ww.
  ....d......
  ....d......
  ...ddd.....`,
)

// --- shields --------------------------------------------------------------
icon(
  'wooden_shield',
  MX,
  `
  .dbbbbb
  dbdbbbb
  dbdbyyb
  dbdbyzy
  dbdbyyb
  dbdbbbb
  .dbdbbb
  .dbdbbb
  ..dbdbb
  ...dbbb
  ....dbb
  ......d`,
)
variant('iron_shield', 'wooden_shield', { d: 'M', b: 's', y: 'u', z: 'U' })

// --- armor ----------------------------------------------------------------
icon(
  'leather_cap',
  MX,
  `
  ....ll
  ..llnn
  .lnnnn
  .lnnnn
  lnnnnn
  lnnnnn
  lnLLLL
  lL....`,
)
variant('chain_coif', 'leather_cap', { l: 'M', n: 's', L: 'm' })

icon(
  'leather_vest',
  MX,
  `
  .llll..
  lnnnnl.
  lnnnnnl
  lnnnnnn
  lLnnnnn
  .lnnnnn
  .lnnnLn
  .lnnnnn
  .lnnnLn
  .lnnnnn
  .LLLLLy
  .lnnnnn
  .llllll`,
)
variant('chain_mail', 'leather_vest', { l: 'M', n: 's', L: 'm' })

icon(
  'leather_gloves',
  O,
  `
  ...n.n.n..
  ..nn.nn.n.
  ..nnnnnnn.
  ..nnnnnnn.
  ..lnnnnnnn
  ..lnnnnnn.
  ..llnnnnn.
  ...LLLLL..
  ...lllll..`,
)
variant('chain_gauntlets', 'leather_gloves', { l: 'M', n: 's', L: 'm' })

icon(
  'leather_pants',
  MX,
  `
  LLLLLLy
  lnnnnnn
  lnnnnnn
  lnnnnn.
  lnnnn..
  lnnnn..
  lnnnn..
  lnnnn..
  lnnnn..
  lnnnn..
  lnnnn..
  LLLLL..`,
)
variant('chain_leggings', 'leather_pants', { l: 'M', n: 's', L: 'm' })

icon(
  'leather_boots',
  O,
  `
  ...LLLL...
  ...lnnn...
  ...lnnn...
  ...lnnn...
  ...lnnn...
  ...lnnnn..
  ...lnnnnnn
  ...lnnnnnn
  ...LLLLLLL`,
)
variant('iron_greaves', 'leather_boots', { l: 'M', n: 's', L: 'm' })

icon(
  'cord_belt',
  O,
  `
  dddddddddddddd
  bbbbbyyyybbbbb
  bbbbby..ybbbbb
  dddddyyyyddddd`,
)

// --- jewelry ----------------------------------------------------------------
icon(
  'bone_amulet',
  MX,
  `
  l......
  .l.....
  ..l....
  ...l...
  ....l..
  .....eE
  ....eEE
  ....eEq
  ....eEE
  .....ee`,
)
icon(
  'copper_ring',
  MX,
  `
  .....qQ
  ....qQQ
  ...rooo
  ..ro...
  ..r....
  ..r....
  ..ro...
  ...rrro`,
)

// --- lanterns ---------------------------------------------------------------
icon(
  'tin_lantern',
  MX,
  `
  .....MM
  ....M..
  ...MMMM
  ...MFFh
  ...MFhh
  ...MFFh
  ...MMMM
  ....MMM`,
)
variant('brass_lantern', 'tin_lantern', { M: 'y' })

// --- skills (20×20 tiles for the HUD) -------------------------------------
const tileBg = [rect(0, 0, 20, 20, 'V'), grad(1, 1, 18, 18, 'Vx', 'v', 0.6), box(0, 0, 20, 20, 'k')]

sprite(
  'skill_slash',
  { w: 20, h: 20 },
  ...tileBg,
  // swing trail behind the blade, brightest at the leading edge
  clip(
    (x, y) =>
      (x - 4) ** 2 + (y - 16) ** 2 <= 196 && (x - 4) ** 2 + (y - 16) ** 2 > 110 && x + y > 14,
    rect(0, 0, 20, 20, 'x'),
  ),
  clip(
    (x, y) =>
      (x - 4) ** 2 + (y - 16) ** 2 <= 196 && (x - 4) ** 2 + (y - 16) ** 2 > 160 && x + y > 16,
    rect(0, 0, 20, 20, 's'),
  ),
  stamp('_iron_sword', 2, 2),
  px(16, 3, 'h'),
)

sprite(
  'skill_bash',
  { w: 20, h: 20 },
  ...tileBg,
  poly([3, 4, 11, 4, 11, 12, 7, 16, 3, 12], 'M'),
  poly([4, 5, 10, 5, 10, 11, 7, 14, 4, 11], 's'),
  rect(6, 7, 2, 4, 'U'),
  rect(5, 8, 4, 2, 'U'),
  line(13, 6, 17, 3, 'F'),
  line(13, 10, 18, 10, 'h'),
  line(13, 14, 17, 17, 'F'),
  px(12, 10, 'z'),
)

sprite('skill_whirlwind', { w: 20, h: 20 }, ...tileBg, (c) => {
  // Two-armed spiral swirling out from the center.
  for (let arm = 0; arm < 2; arm++)
    for (let t = 0; t < 1; t += 0.01) {
      const a = t * Math.PI * 3.2 + arm * Math.PI
      const r = 1 + t * 7.5
      c.px(
        Math.round(10 + Math.cos(a) * r),
        Math.round(10 + Math.sin(a) * r),
        t > 0.6 ? 'w' : t > 0.3 ? 's' : 'U',
      )
    }
  c.px(10, 10, 'h')
})

sprite(
  'skill_slam',
  { w: 20, h: 20 },
  ...tileBg,
  rect(1, 15, 18, 4, 'D'),
  hline(1, 15, 18, 'd'),
  line(10, 15, 6, 18, 'k'),
  line(10, 15, 14, 18, 'k'),
  line(10, 16, 10, 18, 'k'),
  rect(9, 3, 2, 10, 'b'),
  rect(5, 9, 10, 5, 'M'),
  rect(6, 10, 8, 3, 's'),
  hline(6, 10, 8, 'w'),
  px(3, 13, 'F'),
  px(16, 12, 'F'),
  px(2, 11, 'h'),
  px(17, 10, 'h'),
  px(4, 9, 'F'),
  px(15, 8, 'F'),
)

icon(
  'potion',
  MX,
  `
  .....ss
  .....kk
  .....qq
  ....qQQ
  ...qQQh
  ..qQQQQ
  ..qQQQQ
  ..qqQQQ
  ...qqqq`,
)
glow('Qh', { where: [0, 0, 16, 16], r: 3, strength: 0.25 })

icon(
  'gold',
  O,
  `
  ...yyyy..
  ..yzzzzy.
  ..yzyyzy.
  .YYyzzyyy
  YyyYyyyY.
  YzzzyYY..
  .YyyyY...`,
)

// --- UI frames (9-slice: 8px corners) ---------------------------------------
sprite(
  'panel',
  { w: 24, h: 24 },
  rect(0, 0, 24, 24, 'v'),
  box(0, 0, 24, 24, 'k'),
  box(1, 1, 22, 22, 'Y'),
  box(2, 2, 20, 20, 'k'),
  hline(3, 3, 18, 'x'),
  vline(3, 3, 18, 'x'),
  px(1, 1, 'z'),
  px(22, 1, 'z'),
  px(1, 22, 'z'),
  px(22, 22, 'z'),
)
sprite(
  'slot',
  { w: 20, h: 20 },
  rect(0, 0, 20, 20, 'v'),
  box(0, 0, 20, 20, 'k'),
  hline(1, 1, 18, 'k'),
  vline(1, 1, 18, 'k'),
  hline(1, 18, 18, 'x'),
  vline(18, 1, 18, 'x'),
)

sheet('skills', ['skill_*', 'potion', 'gold'], { pad: 1 })
sheet('frames', ['panel', 'slot'], { pad: 1 })

sheet(
  'items',
  [
    'rusty_sword',
    'iron_sword',
    'steel_sword',
    'hand_axe',
    'wooden_shield',
    'iron_shield',
    'leather_cap',
    'chain_coif',
    'leather_vest',
    'chain_mail',
    'leather_gloves',
    'chain_gauntlets',
    'leather_pants',
    'chain_leggings',
    'leather_boots',
    'iron_greaves',
    'cord_belt',
    'bone_amulet',
    'copper_ring',
    'tin_lantern',
    'brass_lantern',
  ],
  { pad: 1 },
)

// --- world props (chests, crypt entrance, portal) ----------------------------
// Chest: lid + body + lock; tiers by recolor. 16×14 incl. outline.
sprite("chest_wooden", { mx: true, outline: "k" }, `
  .ddddd
  dbbbbb
  dbbbbb
  DDDDDy
  dbbbbz
  dbbbbz
  dbbbbb
  dbbbbb
  DDDDDD
  .D....`)
sprite("chest_iron", { base: "chest_wooden", swap: { d: "m", b: "M", D: "k", y: "s", z: "w" } })
sprite("chest_gilded", { base: "chest_wooden", swap: { d: "Y", b: "y", D: "D", z: "h" } })
sprite("chest_open", { mx: true, outline: "k" }, `
  .ddddd
  dDDDDD
  dkkkkk
  dzFzFz
  dbbbbb
  dbbbbb
  dbbbbb
  DDDDDD
  .D....`)
glow("zF", { where: [0, 0, 16, 6], r: 3, strength: 0.3 })

// Crypt entrance: stone arch over stairs descending into darkness. 32×28.
sprite("crypt_entrance", { w: 32, h: 28 },
  rect(2, 6, 28, 22, "m"), rect(4, 4, 24, 4, "M"), rect(10, 0, 12, 6, "M"),
  hline(10, 0, 12, "s"), hline(4, 4, 6, "s"), hline(22, 4, 6, "s"),
  ellipse(16, 14, 8, 9, "k"), rect(8, 14, 16, 14, "k"),
  rect(9, 18, 14, 2, "x"), rect(10, 21, 12, 2, "V"), rect(11, 24, 10, 2, "v"),
  vline(2, 6, 22, "k"), vline(29, 6, 22, "k"), hline(2, 27, 28, "k"),
  px(6, 10, "M"), px(25, 12, "M"), px(5, 18, "s"), px(26, 20, "s"),
  stamp("_skull", 13, 1))
sprite("_skull", { mx: true }, `
  .EE
  EkE
  .EE`)

// Return portal: swirling ring of violet light.
sprite("portal", { w: 20, h: 24 }, (c) => {
  c.ellipse(10, 12, 8, 11, "u")
  c.ellipse(10, 12, 6, 9, "p")
  c.ellipse(10, 12, 4, 7, "P")
  c.ellipse(10, 12, 2, 4, "h")
}, glow("Ph", { r: 4, strength: 0.6 }))

sheet("props", ["chest_*", "crypt_entrance", "portal"], { pad: 1 })
