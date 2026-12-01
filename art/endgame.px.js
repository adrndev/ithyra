// Endgame art (Phase 12): Rift Cache chest, Undercroft rift obelisk, Rift Sigil, Paragon star.

// Rift Cache: dark iron chest banded in violet with a glowing rift seam. 16×14 like the other chests.
sprite("chest_cache", { mx: true, outline: "k" }, `
  .VVVVV
  Vxixxx
  Vxxxxx
  pppppP
  VxxxxP
  Vxxxxh
  Vxxxxx
  Vxxxxx
  pppppp
  .V....`)
glow("Ph", { r: 3, strength: 0.5 })

// The Undercroft: a cracked black obelisk over a swirling rift pool. 24×40.
sprite("_obelisk", { mx: true, outline: "k" }, `
  ....x
  ...xV
  ...xV
  ..xVV
  ..xVV
  ..xVV
  ..xVV
  ..xVV
  ..xVV
  ..xVV
  ..xVV
  .xVVV
  .xVVV
  .xVVV
  .xVVV
  .xVVV
  .xVVV
  .xVVV
  .xVVV
  .xVVV
  .xVVV
  .xVVV
  .xVVV
  xVVVV
  xVVVV
  xVVVV
  xVVVV
  xVVVV
  xxxxx`)
sprite("rift_entrance", { w: 24, h: 40 },
  ellipse(12, 34, 11, 5, "k"), ellipse(12, 34, 10, 4, "u"), ellipse(12, 34, 8, 3, "p"), ellipse(12, 34, 5, 2, "P"), ellipse(12, 34, 2, 1, "h"),
  stamp("_obelisk", 6, 2),
  rect(12, 4, 5, 28, "v"), vline(17, 14, 18, "k"),
  vline(11, 9, 5, "p"), px(12, 14, "p"), vline(12, 15, 6, "P"), px(11, 21, "p"), vline(11, 22, 4, "P"), px(12, 26, "p"),
  rect(10, 7, 4, 1, "P"), px(11, 6, "h"), px(12, 6, "h"),
  rect(4, 31, 16, 2, "x"), hline(4, 33, 16, "k"), hline(5, 31, 14, "i"))
glow("Ph", { r: 5, strength: 0.6 })

// Rift Sigil: a violet stone tablet with one glowing rune. 13×14.
sprite("sigil", { outline: "k" }, `
  ..xxxxxxx
  .xVVVVVVVx
  xVVVVPVVVVx
  xVVVPhPVVVx
  xVVVVPVVVVx
  xVVPVPVPVVx
  xVVVPPPVVVx
  xVVVVPVVVVx
  xVVVPVPVVVx
  xVVVVVVVVVx
  .xxxxxxxxx`)
glow("Ph", { r: 3, strength: 0.4 })

// Paragon: a pale gold four-point star.
sprite("paragon", { mx: true, outline: "k" }, `
  .....z
  .....z
  ....yz
  ....yh
  ..yyzh
  zyyzhh
  ....yh
  ....yz
  .....z
  .....z`)

sheet("endgame", ["rift_entrance", "sigil", "paragon"], { pad: 1 })
