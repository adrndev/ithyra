// Phase 10 regions: Act 2 portraits and the cave / sunken temple entrances.
// Uses bust() from town.px.js (included first).

sprite('portrait_maera', { w: 32, h: 32 }, ...bust('g', 'G'),
  // forest warden: braided auburn hair, leaf circlet, mossy cloak clasp
  poly([7, 22, 8, 7, 16, 3, 24, 7, 25, 22, 22, 10, 10, 10], 'r'), hline(10, 5, 12, 'o'),
  hline(9, 8, 15, 'G'), px(12, 7, 'g'), px(16, 6, 'g'), px(20, 7, 'g'),
  vline(8, 14, 12, 'R'), vline(24, 14, 12, 'R'), px(8, 26, 'o'), px(24, 26, 'o'),
  px(13, 13, 'g'), px(19, 13, 'g'), rect(15, 26, 3, 2, 'y'))
sprite('portrait_harbormaster', { w: 32, h: 32 }, ...bust('u', 'k'),
  // weathered harbormaster: tricorn, gray braid, brass buttons
  poly([4, 10, 16, 3, 28, 10, 24, 11, 8, 11], 'k'), poly([9, 9, 10, 4, 22, 4, 23, 9], 'V'), px(16, 4, 'y'),
  vline(24, 12, 12, 'e'), vline(25, 14, 8, 'E'), px(13, 13, 'u'), px(19, 13, 'u'),
  hline(15, 18, 3, 'C'), px(16, 28, 'y'), px(16, 30, 'y'))
sprite('portrait_mirelle', { w: 32, h: 32 }, ...bust('E', 'e'),
  // fae-touched: pale gold hair, glowing freckles, a little lantern
  poly([7, 24, 8, 8, 16, 3, 24, 8, 25, 24, 22, 11, 10, 11], 'z'), hline(11, 5, 10, 'h'),
  px(13, 13, 'U'), px(19, 13, 'U'), px(12, 15, 'z'), px(20, 15, 'z'), px(11, 16, 'z'), px(21, 16, 'z'),
  rect(25, 21, 4, 5, 'y'), rect(26, 22, 2, 3, 'h'))
glow('h', { where: [24, 20, 6, 7], r: 3, strength: 0.4 })
sprite('portrait_kett', { w: 32, h: 32 }, ...bust('R', 'k'),
  // corsair: red bandana, eyepatch, scar, gold earring
  poly([8, 10, 9, 5, 16, 3, 23, 5, 25, 10], 'q'), poly([23, 6, 29, 9, 26, 12], 'q'), hline(9, 9, 15, 'Q'),
  rect(17, 12, 4, 3, 'k'), line(17, 11, 24, 8, 'k'), line(12, 16, 14, 19, 'C'),
  px(13, 13, 'k'), px(9, 16, 'y'), hline(14, 19, 5, 't'))

// Hollowroot: a cave mouth tangled in roots, pale webbing across the dark.
sprite('cave_entrance', { w: 32, h: 28 },
  ellipse(16, 18, 15, 11, 'D'), ellipse(16, 18, 13, 9, 'd'), ellipse(16, 19, 9, 8, 'k'),
  line(3, 10, 12, 4, 'b', 2), line(29, 9, 20, 3, 'b', 2), line(6, 14, 2, 26, 'D', 2), line(26, 14, 30, 26, 'D', 2),
  line(10, 14, 22, 24, 'w'), line(22, 14, 10, 24, 'w'), line(16, 12, 16, 26, 's'),
  px(12, 20, 'G'), px(20, 17, 'G'), hline(1, 27, 30, 'k'))
glow('G', { r: 3, strength: 0.4 })
// Sunken Temple: teal pillars with gold bands over steps sinking into water.
sprite('temple_entrance', { w: 32, h: 28 },
  rect(2, 4, 28, 3, 'u'), hline(2, 4, 28, 'U'), hline(2, 6, 28, 'y'),
  rect(3, 7, 5, 21, 'u'), rect(24, 7, 5, 21, 'u'), vline(3, 7, 21, 'U'), vline(24, 7, 21, 'U'),
  hline(3, 14, 5, 'y'), hline(24, 14, 5, 'y'),
  rect(8, 7, 16, 21, 'k'), rect(9, 16, 14, 2, 'x'), rect(10, 19, 12, 2, 'V'),
  rect(9, 22, 14, 6, 'u'), hline(9, 22, 14, 'U'), px(12, 24, 'w'), px(18, 25, 'w'),
  rect(14, 0, 4, 4, 'u'), px(15, 1, 'z'), px(16, 1, 'z'))
glow('z', { where: [12, 0, 8, 4], r: 2, strength: 0.4 })

// A stalactite: 3 wide at the root, a 1 px point, a wet white tip.
const tooth = (x, y, len) => [
  rect(x - 1, y, 3, Math.ceil(len / 2), 'e'), vline(x - 1, y, Math.ceil(len / 2), 'E'),
  vline(x + 1, y, Math.ceil(len / 2), 'M'), vline(x, y, len, 'e'), px(x, y + len - 1, 'w'),
]
// Dripstone Grotto: a pale limestone mouth with stalactite teeth, wet glint and cyan crystals.
sprite('grotto_entrance', { w: 32, h: 28 },
  ellipse(16, 17, 15, 11, 'M'), ellipse(16, 16, 14, 10, 's'), ellipse(16, 15, 12, 7, 'e'),
  ellipse(16, 20, 10, 8, 'k'), rect(6, 20, 20, 8, 'k'), hline(8, 12, 16, 'e'),
  // stalactite teeth over the dark mouth
  ...tooth(9, 12, 7), ...tooth(13, 12, 10), ...tooth(18, 12, 6), ...tooth(22, 12, 8),
  // a falling drop and a puddle glint at the threshold
  px(13, 25, 'U'), hline(11, 27, 6, 'u'), hline(12, 27, 3, 'U'),
  // crystals at the feet of the arch
  poly([3, 27, 4, 21, 6, 27], 'U'), poly([5, 27, 6, 23, 8, 27], 'w'), poly([26, 27, 28, 22, 29, 27], 'U'),
  line(3, 8, 9, 5, 'M', 2), line(29, 9, 23, 5, 'M', 2), hline(1, 27, 2, 'm'), hline(29, 27, 2, 'm'))
glow('Uw', { where: [0, 20, 32, 8], r: 2, strength: 0.35 })

sheet('regions', ['portrait_maera', 'portrait_harbormaster', 'portrait_mirelle', 'portrait_kett', 'cave_entrance', 'temple_entrance', 'grotto_entrance'], { pad: 1 })
