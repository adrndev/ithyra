// Town art: NPC portraits (32×32, shown in the dialogue box), quest markers, town props.

// --- portraits: shared bust, then per-NPC hair/headwear/clothes --------------
const bust = (cloth, clothD) => [
  rect(0, 0, 32, 32, "v"), circ(16, 13, 13, "V"), // backdrop glow
  poly([3, 32, 7, 25, 25, 25, 29, 32], clothD), poly([5, 32, 8, 26, 24, 26, 27, 32], cloth), // shoulders
  rect(13, 21, 6, 5, "C"), // neck
  ellipse(16, 14, 7, 8, "C"), ellipse(16, 13, 6, 7, "c"), // face
  px(13, 13, "k"), px(19, 13, "k"), hline(12, 11, 3, "t"), hline(18, 11, 3, "t"), // eyes, brows
  px(16, 15, "C"), hline(15, 18, 3, "t"), // nose, mouth
]

sprite("portrait_elder", { w: 32, h: 32 }, ...bust("p", "u"),
  // long white hair and beard
  poly([8, 6, 16, 3, 24, 6, 25, 20, 22, 12, 10, 12, 7, 20], "E"), hline(10, 5, 12, "w"),
  poly([11, 17, 21, 17, 20, 25, 16, 28, 12, 25], "E"), hline(15, 18, 3, "e"), px(16, 22, "e"),
  vline(9, 12, 10, "e"), vline(23, 12, 10, "e"))

sprite("portrait_guard", { w: 32, h: 32 }, ...bust("M", "m"),
  // steel helm with nasal guard and cheek plates
  poly([8, 13, 9, 5, 16, 2, 23, 5, 24, 13], "M"), poly([9, 12, 10, 6, 16, 3, 22, 6, 23, 12], "s"),
  hline(8, 11, 17, "m"), vline(16, 3, 13, "M"), rect(8, 11, 3, 8, "M"), rect(21, 11, 3, 8, "M"), px(16, 3, "w"),
  hline(14, 19, 5, "t"), rect(6, 25, 5, 3, "s"), rect(21, 25, 5, 3, "s"))

sprite("portrait_trader", { w: 32, h: 32 }, ...bust("g", "G"),
  // green hood, brown beard, gold earring
  poly([7, 22, 8, 7, 16, 2, 24, 7, 25, 22, 22, 9, 10, 9], "g"), hline(10, 4, 12, "G"),
  poly([12, 16, 20, 16, 19, 22, 16, 24, 13, 22], "d"), hline(15, 18, 3, "b"), px(9, 16, "y"))

sprite("portrait_smith", { w: 32, h: 32 }, ...bust("l", "L"),
  // bald, big red beard, soot smudge, apron strap
  ellipse(16, 8, 6, 3, "c"), px(13, 7, "w"),
  poly([10, 15, 22, 15, 23, 22, 16, 27, 9, 22], "r"), poly([11, 16, 21, 16, 21, 21, 16, 25, 11, 21], "o"),
  hline(15, 18, 3, "R"), px(19, 10, "M"), px(20, 11, "M"), vline(10, 26, 6, "d"), vline(22, 26, 6, "d"))

sprite("portrait_fisher", { w: 32, h: 32 }, ...bust("u", "k"),
  // wide straw hat, gray stubble
  poly([2, 10, 16, 4, 30, 10, 26, 11, 6, 11], "y"), poly([9, 9, 10, 3, 22, 3, 23, 9], "y"),
  hline(9, 8, 15, "Y"), hline(3, 10, 27, "Y"), dither(11, 16, 10, 5, "c", "e", 0.5), hline(15, 18, 3, "t"))

// --- quest markers (above NPC heads) -----------------------------------------
sprite("marker_quest", { outline: "k" }, `
  zy
  zy
  zy
  yY
  yY
  ..
  zy`)
sprite("marker_turnin", { outline: "k" }, `
  .zzy.
  z...Y
  ....Y
  ..yY.
  ..y..
  .....
  ..y..`)
sprite("marker_bounty", { base: "marker_quest", swap: { z: "a", y: "Q", Y: "q" } })

// --- interaction prompt: keycap with F ---------------------------------------
sprite("prompt_f", { w: 11, h: 11 },
  rect(0, 0, 11, 11, "k"), rect(1, 1, 9, 9, "x"), hline(1, 1, 9, "i"), hline(1, 9, 9, "v"), vline(9, 1, 9, "v"),
  text(4, 3, "F", "w"))

// --- props --------------------------------------------------------------------
sprite("bounty_board", { w: 24, h: 26, outline: "k" },
  rect(3, 12, 2, 14, "d"), rect(19, 12, 2, 14, "d"), // posts
  rect(0, 1, 24, 15, "d"), rect(1, 2, 22, 13, "b"), hline(1, 2, 22, "o"), // board
  hline(0, 0, 24, "D"), // roof plank
  rect(3, 4, 5, 6, "E"), rect(10, 3, 5, 7, "E"), rect(17, 5, 4, 5, "e"), // notices
  hline(4, 6, 3, "t"), hline(4, 8, 2, "t"), hline(11, 5, 3, "t"), hline(11, 7, 3, "t"), px(12, 3, "q"),
  px(5, 4, "q"), px(18, 5, "q"))

sprite("stash", { mx: true, outline: "k" }, `
  .mmmmmmmmm
  mMMMMMMMMM
  mMsMMMMMMM
  kkkkkkkkky
  mMMMMMMMMz
  mMsMMMMMMz
  mMMMMMMMMM
  mMMMMMMMMM
  kkkkkkkkkk
  .k........`)

sprite("anvil", { mx: true, outline: "k" }, `
  ssssssssss
  MMMMMMMMMM
  ..mMMMMMMM
  .....MMMMM
  .....mMMMM
  ...mmmmmmm
  ..mmmmmmmm`)

sprite("scrap", { w: 16, h: 16, outline: "k" },
  // a heap of salvage: bent plate, a gear, a rusty bar
  poly([1, 14, 4, 8, 9, 7, 12, 10, 14, 14], "M"), poly([3, 13, 5, 9, 9, 8, 11, 11, 12, 13], "s"),
  line(2, 6, 9, 2, "r", 2), px(8, 2, "o"),
  ring(11, 8, 3, "m"), circ(11, 8, 1, "M"), px(10, 5, "w"), px(5, 10, "w"))

sheet("town", ["portrait_*", "marker_*", "prompt_f", "bounty_board", "stash", "anvil", "scrap"], { pad: 1 })
