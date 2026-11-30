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

// Companions (Phase 8)
sprite("portrait_brann", { w: 32, h: 32 }, ...bust("M", "m"),
  // dwarf: wide braided red-brown beard down to the chest, horned iron cap, broad pauldrons
  poly([8, 11, 9, 5, 16, 2, 23, 5, 24, 11], "m"), poly([9, 10, 10, 6, 16, 3, 22, 6, 23, 10], "M"), hline(9, 4, 14, "s"),
  line(8, 9, 4, 4, "e", 2), line(24, 9, 28, 4, "e", 2), px(4, 3, "E"), px(28, 3, "E"),
  poly([9, 15, 23, 15, 24, 22, 19, 29, 13, 29, 8, 22], "r"), poly([10, 16, 22, 16, 22, 21, 18, 27, 14, 27, 10, 21], "o"),
  vline(13, 22, 6, "y"), vline(19, 22, 6, "y"), hline(14, 17, 5, "R"), px(13, 13, "k"), px(19, 13, "k"),
  rect(2, 25, 7, 5, "s"), rect(23, 25, 7, 5, "s"), hline(2, 25, 7, "w"), hline(23, 25, 7, "w"))

sprite("portrait_lys", { w: 32, h: 32 }, ...bust("g", "G"),
  // elf: long silver-blond hair, pointed ears, green hood down on the shoulders, quiver strap
  poly([7, 24, 8, 8, 16, 3, 24, 8, 25, 24, 22, 12, 10, 12], "E"), hline(11, 5, 10, "w"), vline(9, 13, 10, "e"), vline(23, 13, 10, "e"),
  poly([5, 13, 8, 12, 8, 16], "c"), poly([27, 13, 24, 12, 24, 16], "c"), px(5, 13, "C"), px(27, 13, "C"),
  px(13, 13, "g"), px(19, 13, "g"), hline(15, 18, 3, "C"),
  line(9, 32, 21, 25, "l", 1), rect(22, 22, 3, 3, "y"))

sprite("portrait_innkeeper", { w: 32, h: 32 }, ...bust("q", "R"),
  // plump innkeeper: auburn bun, rosy cheeks, apron collar, tankard
  circ(16, 4, 4, "r"), poly([8, 14, 9, 7, 16, 5, 23, 7, 24, 14, 21, 9, 11, 9], "r"), px(15, 2, "o"),
  px(11, 16, "Q"), px(21, 16, "Q"), hline(14, 18, 5, "t"),
  poly([10, 32, 12, 26, 20, 26, 22, 32], "E"),
  rect(25, 23, 5, 7, "s"), rect(26, 24, 3, 5, "y"), hline(25, 22, 5, "w"))

sprite("portrait_merc_fighter", { w: 32, h: 32 }, ...bust("u", "m"),
  // sellsword: short black hair, scar, leather collar, steel gorget
  poly([9, 12, 10, 6, 16, 4, 22, 6, 23, 12, 21, 8, 11, 8], "k"), line(19, 10, 21, 15, "Q", 1),
  rect(11, 24, 10, 3, "M"), hline(11, 24, 10, "s"))

sprite("portrait_merc_archer", { w: 32, h: 32 }, ...bust("G", "g"),
  // bowhand: brown hood up, feather, bow stave over the shoulder
  poly([7, 22, 8, 7, 16, 2, 24, 7, 25, 22, 22, 10, 10, 10], "l"), hline(10, 4, 12, "n"),
  line(26, 2, 29, 9, "E", 1), px(28, 3, "Q"),
  line(4, 30, 8, 18, "b", 1), line(8, 18, 6, 10, "b", 1))

sprite("portrait_merc_cleric", { w: 32, h: 32 }, ...bust("E", "e"),
  // hedge cleric: white cowl, gold circlet with a gem, holy symbol
  poly([7, 24, 8, 8, 16, 2, 24, 8, 25, 24, 22, 11, 10, 11], "E"), hline(10, 9, 13, "y"), px(16, 9, "U"),
  vline(16, 25, 5, "y"), hline(14, 27, 5, "y"))

// Creature companions: same backdrop as the busts, creature centered.
const backdrop = [rect(0, 0, 32, 32, "v"), circ(16, 15, 13, "V")]

sprite("portrait_wisp", { w: 32, h: 32 }, ...backdrop,
  // a soft ball of light with a trailing tail and two calm eyes
  circ(16, 14, 9, "u"), circ(16, 14, 7, "U"), circ(15, 13, 5, "w"), circ(14, 12, 2, "h"),
  poly([10, 20, 16, 23, 22, 20, 19, 28, 16, 25, 13, 29], "U"), px(16, 27, "w"),
  px(13, 14, "u"), px(19, 14, "u"), px(4, 6, "w"), px(27, 9, "U"), px(6, 24, "U"))
glow("whU", { where: [0, 0, 32, 32], r: 3, strength: 0.35 })

sprite("portrait_owl", { w: 32, h: 32 }, ...backdrop,
  // brass owl: round body, big lens eyes, gear-tooth ear tufts, riveted belly
  ellipse(16, 18, 9, 10, "Y"), ellipse(16, 18, 8, 9, "y"), ellipse(16, 21, 5, 6, "z"),
  poly([8, 10, 10, 4, 13, 9], "Y"), poly([24, 10, 22, 4, 19, 9], "Y"),
  circ(12, 14, 4, "k"), circ(20, 14, 4, "k"), circ(12, 14, 3, "s"), circ(20, 14, 3, "s"),
  circ(12, 14, 1, "U"), circ(20, 14, 1, "U"), px(11, 13, "w"), px(19, 13, "w"),
  poly([15, 17, 17, 17, 16, 20], "o"), px(14, 22, "Y"), px(18, 22, "Y"), px(16, 25, "Y"),
  hline(12, 29, 8, "Y"))

sprite("portrait_bat", { w: 32, h: 32 }, ...backdrop,
  // wide scalloped wings, small furry body, red eyes, fangs
  poly([1, 12, 6, 9, 11, 13, 14, 12, 14, 20, 10, 18, 7, 21, 4, 18, 1, 20], "p"),
  poly([31, 12, 26, 9, 21, 13, 18, 12, 18, 20, 22, 18, 25, 21, 28, 18, 31, 20], "p"),
  vline(6, 10, 9, "u"), vline(26, 10, 9, "u"), line(1, 12, 6, 9, "P"), line(31, 12, 26, 9, "P"),
  ellipse(16, 17, 5, 6, "M"), ellipse(16, 16, 4, 4, "s"), poly([12, 12, 13, 7, 15, 11], "M"), poly([20, 12, 19, 7, 17, 11], "M"),
  px(14, 15, "Q"), px(18, 15, "Q"), px(15, 19, "w"), px(17, 19, "w"))

sprite("portrait_boneling", { w: 32, h: 32 }, ...backdrop,
  // a small skeleton: big skull, glowing violet eye sockets, ribcage
  ellipse(16, 12, 8, 7, "e"), ellipse(16, 11, 7, 6, "E"), rect(12, 16, 8, 3, "E"),
  rect(12, 10, 3, 3, "k"), rect(17, 10, 3, 3, "k"), px(13, 11, "P"), px(18, 11, "P"),
  px(16, 14, "k"), hline(13, 18, 6, "k"), px(14, 17, "k"), px(17, 17, "k"),
  vline(16, 20, 8, "e"), hline(12, 22, 9, "e"), hline(13, 24, 7, "e"), hline(14, 26, 5, "e"))
glow("P", { where: [0, 0, 32, 32], r: 2, strength: 0.5 })

sprite("portrait_ember", { w: 32, h: 32 }, ...backdrop,
  // a flame sprite: teardrop of fire with a hot core and cheeky eyes
  poly([16, 3, 22, 12, 24, 19, 21, 26, 16, 28, 11, 26, 8, 19, 10, 12], "f"),
  poly([16, 7, 20, 14, 21, 20, 16, 25, 11, 20, 12, 14], "F"), ellipse(16, 20, 3, 4, "h"),
  px(14, 17, "k"), px(18, 17, "k"), px(5, 8, "F"), px(26, 6, "f"), px(27, 22, "F"))
glow("Fh", { where: [0, 0, 32, 32], r: 3, strength: 0.4 })

sprite("portrait_slimeling", { w: 32, h: 32 }, ...backdrop,
  // little green slime with a shine and a smile
  ellipse(16, 20, 10, 8, "g"), ellipse(16, 19, 9, 7, "G"), rect(6, 22, 21, 6, "g"), rect(7, 22, 19, 4, "G"),
  ellipse(12, 16, 2, 1, "w"), px(13, 20, "k"), px(19, 20, "k"), hline(15, 23, 3, "g"))

sprite("portrait_piglet", { w: 32, h: 32 }, ...backdrop,
  // pink-brown piglet: round head, floppy ears, snout, tiny tusks
  ellipse(16, 18, 10, 8, "r"), ellipse(16, 17, 9, 7, "o"), poly([7, 13, 8, 7, 12, 11], "r"), poly([25, 13, 24, 7, 20, 11], "r"),
  ellipse(16, 21, 4, 3, "a"), px(14, 21, "q"), px(18, 21, "q"), px(12, 16, "k"), px(20, 16, "k"),
  px(11, 23, "E"), px(21, 23, "E"))

// Rift Shard currency: a violet crystal sliver.
sprite("shard", { outline: "k" }, `
  ..P..
  .PpP.
  .Pph.
  PpPpP
  PpppP
  .Ppp.
  .pp..
  ..p..`)

// --- companion & pet UI icons (16×16) ------------------------------------------
sprite("bond_heart", { outline: "k" }, `
  .QQ.QQ.
  QaQQQQQ
  QaQQQQQ
  QQQQQQq
  .QQQQq.
  ..QQq..
  ...q...`)
sprite("charm", { w: 16, h: 16 },
  // taming charm: a bone token on a cord, a green leaf rune
  line(4, 1, 8, 5, "l", 1), line(12, 1, 8, 5, "l", 1),
  circ(8, 9, 5, "k"), circ(8, 9, 4, "e"), circ(8, 9, 3, "E"),
  line(6, 11, 10, 7, "g", 1), px(8, 9, "G"), px(7, 8, "G"), px(9, 10, "G"))
sprite("paw", { outline: "k" }, `
  .n.n.
  n.n.n
  .nnn.
  nnnnn
  .nnn.`)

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

// --- world events (Phase 9): tracker icons and the off-screen pointer --------------
sprite("event_rift", { w: 16, h: 16 },
  // violet tear in the air with sparks
  ellipse(8, 8, 6, 7, "k"), ellipse(8, 8, 5, 6, "u"), ellipse(8, 8, 3, 5, "p"), ellipse(8, 8, 1, 3, "P"),
  vline(8, 4, 8, "h"), px(2, 2, "P"), px(13, 3, "p"), px(14, 12, "P"), px(1, 13, "p"))
sprite("event_thief", { w: 16, h: 16, outline: "k" },
  // bulging gold sack tied with a cord, a coin escaping
  ellipse(7, 10, 5, 4, "l"), ellipse(7, 9, 4, 3, "n"), rect(5, 4, 5, 3, "l"), hline(4, 6, 7, "y"),
  px(6, 9, "z"), px(9, 11, "y"), circ(13, 4, 1, "y"), px(13, 3, "z"))
sprite("event_caravan", { w: 16, h: 16, outline: "k" },
  // covered wagon
  rect(1, 7, 13, 4, "d"), hline(1, 7, 13, "b"), poly([2, 7, 3, 2, 12, 2, 13, 7], "E"), hline(3, 3, 9, "w"),
  vline(5, 3, 4, "e"), vline(9, 3, 4, "e"), circ(4, 12, 2, "D"), circ(11, 12, 2, "D"), px(4, 12, "y"), px(11, 12, "y"))
sprite("event_arrow", { outline: "k" }, `
  zz...
  yzz..
  yyzz.
  yyyzz
  yyYY.
  yYY..
  YY...`)

sheet("town", ["portrait_*", "marker_*", "prompt_f", "bounty_board", "stash", "anvil", "scrap", "bond_heart", "charm", "paw", "event_*", "shard"], { pad: 1 })
